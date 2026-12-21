# Video lesson pipeline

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
