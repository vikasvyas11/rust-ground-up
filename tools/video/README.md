# Video lesson pipeline (Pillow + FFmpeg)

Pillow draws each frame (1920x1080, 30 fps), FFmpeg encodes H.264 + AAC, Kokoro speaks the captions. All offline, no cloud.

One-time setup (Windows, Python 3.11; Python 3.14 has no onnxruntime wheel for some builds):

    py -3.11 -m venv venv && venv\Scripts\pip install kokoro-onnx soundfile pillow
    # download kokoro-v1.0.onnx and voices-v1.0.bin from
    # https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0 into a models/ folder (not committed)

Render a lesson (needs ffmpeg on PATH):

    venv\Scripts\python tools/video/render.py <lesson-name> --voice am_michael --models models

Voice: Kokoro 82M, voice `am_michael` (American male), speed 0.95. Model Apache-2.0.
Each caption sentence is spoken on its own; scenes stretch to fit, and the .vtt cues use the real sentence times.
Pronunciation fixes live in the `SAY` list in render.py. Scenes are authored on a 1280x720 grid; the renderer scales to 1080p.

---

# Video lesson pipeline (Remotion, the one behind the current lesson 4.2 video)

Vector scenes render crisp at 1920x1080 (30 fps, H.264 CRF 18 + AAC 192k) with the same Kokoro voice (`am_puck`, x1.05: the most expressive male Kokoro voice; run `narrate_kokoro.py <name> --voice am_puck --speed 1.05`).

1. Script: `lessons/<name>.json` (sentences = captions = speech; optional `"s"` is a phonetic spelling for the voice only).
2. Voice: `python narrate_kokoro.py <name>` (needs `kokoro-onnx soundfile`; `KOKORO_DIR` points at the model folder). It writes
   `remotion/public/<name>/voice.wav` and `timeline.json`; scene lengths follow the speech.
3. Video: in `remotion/` run `npm install`, set `props.json` to `{"lesson":"<name>"}`, then
   `npx remotion render src/index.ts Lesson out/<name>.mp4 --props=./props.json --crf=18 --audio-codec=aac --audio-bitrate=192k`,
   then `node finish.mjs <name>` (copies to `videos/`, writes the `.vtt`).

Scene drawings: `remotion/src/scenes.tsx`.

## Render every lesson (phase 2)

All 35 lessons have a script in `lessons/` (format: `SCRIPT-FORMAT.txt`; new scripts use the data-driven scene kinds in `remotion/src/generic.tsx`).
From the repo root, with `KOKORO_DIR` set and `PYTHON` pointing at the venv's python if needed:

    node tools/video/render-all.mjs --dry-run     # list scripts with no video yet
    node tools/video/render-all.mjs               # render them all (or name a few: ... m00-l1 m05-l1)

It skips lessons that already have `videos/<name>.mp4`, writes the MP4, `.vtt` captions and `.jpg` poster, then rebuilds the course data,
so each lesson links its video automatically. Pull first, then commit `videos/` and `js/content/curriculum.js` and push.
The generic scenes were type-checked in the cloud but have not been rendered yet, so watch the first one before running the rest.
