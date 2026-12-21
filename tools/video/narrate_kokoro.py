"""Speaks a lesson with Kokoro (free, local, ONNX; no network once the model files are downloaded).
    python narrate_kokoro.py move-clone-copy [--voice am_michael] [--speed 0.95]
Reads lessons/<name>.json, writes remotion/public/<name>/voice.wav (whole track) and remotion/public/<name>/timeline.json
(per-scene and per-sentence frame ranges, so scenes fit the speech and captions follow it).
Model files: set KOKORO_DIR to a folder holding kokoro-v1.0.onnx and voices-v1.0.bin
(https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0)."""
import json, os, pathlib, sys, time
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

ROOT = pathlib.Path(__file__).resolve().parent
FPS, SR = 30, 24000
LEAD, GAP, TAIL = 0.45, 0.35, 0.8   # quiet before a scene, between sentences, after a scene (seconds)

def main():
    a = sys.argv[1:]
    voice = a[a.index("--voice") + 1] if "--voice" in a else "am_puck"
    speed = float(a[a.index("--speed") + 1]) if "--speed" in a else 1.05
    name = a[0]
    kd = pathlib.Path(os.environ.get("KOKORO_DIR", "."))
    k = Kokoro(str(kd / "kokoro-v1.0.onnx"), str(kd / "voices-v1.0.bin"))
    lesson = json.loads((ROOT / "lessons" / f"{name}.json").read_text(encoding="utf-8"))
    out = ROOT / "remotion" / "public" / name; out.mkdir(parents=True, exist_ok=True)
    t0 = time.time(); audio, scenes, cursor = [], [], 0   # cursor in samples
    for sc in lesson["scenes"]:
        start = cursor; parts = [np.zeros(int(LEAD * SR), np.float32)]; sents = []; pos = parts[0].size
        for i, s in enumerate(sc["sentences"]):
            x, sr = k.create(s.get("s", s["c"]), voice=voice, speed=speed, lang="en-us"); assert sr == SR
            x = x.astype(np.float32)
            sents.append(dict(c=s["c"], f0=(start + pos) / SR * FPS)); pos += x.size
            sents[-1]["f1"] = (start + pos) / SR * FPS; parts.append(x)
            gap = np.zeros(int((GAP if i < len(sc["sentences"]) - 1 else TAIL) * SR), np.float32); parts.append(gap); pos += gap.size
        n_frames = int(np.ceil(pos / SR * FPS)); total = int(n_frames / FPS * SR)   # pad so a scene is a whole number of frames
        parts.append(np.zeros(total - pos, np.float32)); audio.extend(parts)
        scenes.append(dict(id=sc["id"], kind=sc.get("kind"), data=sc.get("data"), from_=start * FPS // SR, frames=n_frames, sentences=sents)); cursor += total
    for sc in scenes:
        sc["from"] = sc.pop("from_")
        for s in sc["sentences"]: s["f0"] = int(round(s["f0"])); s["f1"] = int(round(s["f1"]))
    # from_ is derived from cumulative frames so audio and video never drift
    f = 0
    for sc in scenes:
        shift = f - sc["from"]; sc["from"] = f
        for s in sc["sentences"]: s["f0"] += shift; s["f1"] += shift
        f += sc["frames"]
    sf.write(out / "voice.wav", np.concatenate(audio), SR)
    (out / "timeline.json").write_text(json.dumps(dict(name=name, title=lesson["title"], fps=FPS, frames=f, voice=voice, speed=speed, scenes=scenes), indent=1), encoding="utf-8")
    print(f"voice {voice} x{speed}: {f / FPS:.1f} s of video, generated in {time.time() - t0:.1f} s")

main()
