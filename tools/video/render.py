"""Renders rust-ground-up's own animated video lessons: Pillow draws each frame, FFmpeg encodes H.264.
Every lesson is a list of scenes in tools/video/lessons/<name>.py. Run:
    python3 tools/video/render.py move-clone-copy
Output: videos/<name>.mp4, videos/<name>.vtt (captions) and videos/<name>.jpg (poster).
No network and no third-party footage: everything on screen is drawn here.

Voiceover (Kokoro, Apache-2.0, runs offline on CPU): pass --voice am_michael [--models DIR].
DIR holds kokoro-v1.0.onnx and voices-v1.0.bin (github.com/thewh1teagle/kokoro-onnx, release model-files-v1.0).
Every caption sentence is spoken on its own; scenes stretch to fit the narration and each caption cue is timed to its
sentence, so captions stay in sync. Scenes are authored on a 1280x720 grid and drawn at 1920x1080 (scale S)."""
import importlib.util, math, pathlib, subprocess, sys, tempfile, wave
from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parents[2]
import functools, os, re
W, H, FPS = 1280, 720, 30   # layout grid used by the lesson files
S = 1.5                      # output is 1920x1080
if os.name == "nt":
    F = "C:/Windows/Fonts/"; SANS, BOLD, MONO = F + "segoeui.ttf", F + "segoeuib.ttf", F + "consola.ttf"
else:
    F = "/usr/share/fonts/truetype/dejavu/"; SANS, BOLD, MONO = F + "DejaVuSans.ttf", F + "DejaVuSans-Bold.ttf", F + "DejaVuSansMono.ttf"
@functools.lru_cache(maxsize=None)
def _ft(p, size): return ImageFont.truetype(p, size)
font = lambda p, s: _ft(p, round(s * S))   # fonts are drawn at output size

class Scaled:
    """Wraps ImageDraw so lesson code keeps using 1280x720 coordinates while pixels are 1920x1080."""
    def __init__(self, d): self.d = d
    def _p(self, v): return [x * S for x in v] if not isinstance(v[0], (tuple, list)) else [(a * S, b * S) for a, b in v]
    def text(self, xy, t, font=None, fill=None, anchor=None): self.d.text((xy[0] * S, xy[1] * S), t, font=font, fill=fill, anchor=anchor)
    def textlength(self, t, font=None): return self.d.textlength(t, font=font) / S
    def line(self, xy, fill=None, width=1): self.d.line(self._p(xy), fill=fill, width=round(width * S))
    def polygon(self, xy, fill=None): self.d.polygon(self._p(xy), fill=fill)
    def rounded_rectangle(self, xy, r, fill=None, outline=None, width=1): self.d.rounded_rectangle(self._p(xy), round(r * S), fill=fill, outline=outline, width=round(width * S))
C = dict(bg=(20, 19, 27), card=(32, 31, 43), ink=(236, 234, 244), muted=(161, 158, 178), accent=(255, 106, 43),
         teal=(45, 212, 191), violet=(167, 139, 250), bad=(248, 113, 113), good=(74, 222, 128), stack=(56, 189, 248), heap=(251, 191, 36))

KW = {"fn", "let", "mut", "println!", "String", "from", "clone", "struct", "impl", "return", "if", "else", "for", "in", "match", "use"}

def ease(t):  # smooth 0..1
    t = max(0.0, min(1.0, t)); return t * t * (3 - 2 * t)

def code_line(d, x, y, text, size=30, upto=None):
    """Draws one line of Rust with light syntax colours; upto = characters shown (typing effect)."""
    f = font(MONO, size); text = text if upto is None else text[:upto]
    cx, i = x, 0
    while i < len(text):
        ch = text[i]
        if ch == '"':
            j = text.find('"', i + 1); j = len(text) if j < 0 else j + 1
            tok, col = text[i:j], C["good"]
        elif ch.isalpha() or ch == "_":
            j = i
            while j < len(text) and (text[j].isalnum() or text[j] in "_!"): j += 1
            tok = text[i:j]; col = C["accent"] if tok in KW else C["ink"]
        elif ch == "/" and text[i:i + 2] == "//":
            tok, col = text[i:], C["muted"]; j = len(text)
        else:
            tok, col, j = ch, C["ink"], i + 1
        d.text((cx, y), tok, font=f, fill=col); cx += d.textlength(tok, font=f); i = j
    return cx

def box(d, xy, fill, outline=None, r=14, w=2):
    d.rounded_rectangle(xy, r, fill=fill, outline=outline, width=w)

def arrow(d, a, b, col, w=4):
    d.line([a, b], fill=col, width=w)
    ang = math.atan2(b[1] - a[1], b[0] - a[0]); L = 14
    d.polygon([b, (b[0] - L * math.cos(ang - .45), b[1] - L * math.sin(ang - .45)), (b[0] - L * math.cos(ang + .45), b[1] - L * math.sin(ang + .45))], fill=col)

def caption(d, text, t):
    if not text: return
    f = font(SANS, 30); a = ease(t * 4)
    lines, line = [], ""
    for w in text.split():
        if d.textlength(line + " " + w, font=f) > W - 220: lines.append(line); line = w
        else: line = (line + " " + w).strip()
    lines.append(line)
    h = 46 * len(lines) + 28; y0 = H - h - 26
    box(d, (90, y0, W - 90, H - 26), (10, 10, 16), None, 16)
    for k, l in enumerate(lines):
        col = tuple(int(c * a + 10 * (1 - a)) for c in C["ink"])
        d.text((W / 2, y0 + 16 + 46 * k), l, font=f, fill=col, anchor="ma")

def load_lesson(name):
    p = ROOT / "tools/video/lessons" / f"{name}.py"
    spec = importlib.util.spec_from_file_location(name, p); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
    return m

def ts(sec):
    return f"{int(sec // 3600):02d}:{int(sec % 3600 // 60):02d}:{sec % 60:06.3f}"

LEAD, GAP, TAIL = 0.35, 0.18, 0.6  # quiet before the first sentence, between sentences, after the last
RATE = 24000

def sentences(text):
    return [x.strip() for x in re.split(r"(?<=[.!?])\s+", text) if x.strip()]

def narrate(scenes, voice, models, speed, tmp):
    """Speaks every caption sentence with Kokoro and gives each scene exact cue times. Returns the WAV track path."""
    import numpy as np, soundfile as sf
    from kokoro_onnx import Kokoro
    tts = Kokoro(str(pathlib.Path(models) / "kokoro-v1.0.onnx"), str(pathlib.Path(models) / "voices-v1.0.bin"))
    for s in scenes:
        s["cues"], parts, t = [], [], 0.0
        if s.get("say"):
            parts.append(np.zeros(int(LEAD * RATE), "float32")); t = LEAD
            for sent in sentences(s["say"]):
                a, sr = tts.create(spoken(sent), voice=voice, speed=speed, lang="en-us"); assert sr == RATE
                s["cues"].append((t, t + len(a) / RATE + GAP / 2, sent))
                parts += [a, np.zeros(int(GAP * RATE), "float32")]; t += len(a) / RATE + GAP
            s["dur"] = max(s["dur"], t + TAIL)
        s["pcm"] = np.concatenate(parts) if parts else np.zeros(0, "float32")
    out = []
    for s in scenes:
        n = int(round(s["dur"] * FPS)) / FPS; s["dur"] = n
        out.append(np.pad(s["pcm"], (0, max(0, int(round(n * RATE)) - len(s["pcm"])))))
    track = tmp / "voice.wav"; sf.write(str(track), np.concatenate(out), RATE); return track

# how a few written things are best said aloud
SAY = [("E0382", "E zero three eight two"), ("let b = a.clone()", "let b equals a dot clone"), ("let b = a", "let b equals a"), ("i32", "i thirty-two")]
def spoken(t):
    for a, b in SAY: t = t.replace(a, b)
    return t

def render(name, voice=None, models=None, speed=0.95):
    lesson = load_lesson(name)
    out = ROOT / "videos"; out.mkdir(exist_ok=True)
    tmp = pathlib.Path(tempfile.mkdtemp(prefix="rgu-video-"))
    audio = narrate(lesson.SCENES, voice, models, speed, tmp) if voice else None
    for s in lesson.SCENES:
        s["dur"] = int(round(s["dur"] * FPS)) / FPS
        if "cues" not in s: s["cues"] = [(0, s["dur"], s["say"])] if s.get("say") else []
    total = sum(s["dur"] for s in lesson.SCENES)
    PW, PH = round(W * S), round(H * S)
    mp4 = out / f"{name}.mp4"
    inputs = ["-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{PW}x{PH}", "-r", str(FPS), "-i", "-"] + (["-i", str(audio)] if audio else [])
    acodec = ["-c:a", "aac", "-b:a", "160k", "-shortest"] if audio else []
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", *inputs,
                           "-c:v", "libx264", "-preset", "medium", "-crf", "21", "-pix_fmt", "yuv420p", "-profile:v", "high", *acodec, "-movflags", "+faststart", str(mp4)], stdin=subprocess.PIPE)
    vtt, t0, poster = ["WEBVTT", ""], 0.0, None
    for k, s in enumerate(lesson.SCENES):
        n = int(round(s["dur"] * FPS))
        for i in range(n):
            sec = i / FPS
            im = Image.new("RGB", (PW, PH), C["bg"]); d = Scaled(ImageDraw.Draw(im))
            s["draw"](d, i / max(1, n - 1), dict(C=C, W=W, H=H, font=font, SANS=SANS, BOLD=BOLD, MONO=MONO, code_line=code_line, box=box, arrow=arrow, ease=ease))
            for a, b, txt in s["cues"]:
                if a <= sec < b + GAP / 2 or (a == s["cues"][-1][0] and sec >= a): caption(d, txt, (sec - a) / 0.5 * 0.25); break
            d.text((W - 24, 20), "rust-ground-up", font=font(BOLD, 18), fill=C["muted"], anchor="ra")
            ff.stdin.write(im.tobytes())
            if poster is None and k == 0 and i == n // 2: poster = im.copy()
        for a, b, txt in s["cues"]: vtt += [f"{ts(t0 + a)} --> {ts(t0 + min(b + GAP / 2, s['dur']))}", txt, ""]
        t0 += s["dur"]
    ff.stdin.close(); ff.wait()
    (out / f"{name}.vtt").write_text("\n".join(vtt), encoding="utf-8")
    poster.save(out / f"{name}.jpg", quality=84)
    print(f"{mp4.name}: {total:.0f} s, {PW}x{PH}, {mp4.stat().st_size / 1e6:.1f} MB{', with voiceover (' + voice + ')' if audio else ''}")

if __name__ == "__main__":
    args = sys.argv[1:]
    def opt(flag, default=None):
        if flag in args:
            i = args.index(flag); v = args[i + 1]; del args[i:i + 2]; return v
        return default
    voice, models, speed = opt("--voice"), opt("--models", "models"), float(opt("--speed", 0.95))
    for n in args: render(n, voice, models, speed)
