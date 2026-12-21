"""Renders rust-ground-up's own animated video lessons: Pillow draws each frame, FFmpeg encodes H.264.
Every lesson is a list of scenes in tools/video/lessons/<name>.py. Run:
    python3 tools/video/render.py move-clone-copy
Output: videos/<name>.mp4, videos/<name>.vtt (captions) and videos/<name>.jpg (poster).
No network and no third-party footage: everything on screen is drawn here."""
import importlib.util, math, pathlib, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parents[2]
W, H, FPS = 1280, 720, 30
F = "/usr/share/fonts/truetype/dejavu/"
SANS, BOLD, MONO = F + "DejaVuSans.ttf", F + "DejaVuSans-Bold.ttf", F + "DejaVuSansMono.ttf"
font = lambda p, s: ImageFont.truetype(p, s)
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

def render(name):
    lesson = load_lesson(name)
    out = ROOT / "videos"; out.mkdir(exist_ok=True)
    total = sum(s["dur"] for s in lesson.SCENES)
    mp4 = out / f"{name}.mp4"
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                           "-c:v", "libx264", "-preset", "slow", "-crf", "26", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(mp4)], stdin=subprocess.PIPE)
    vtt, t0, poster = ["WEBVTT", ""], 0.0, None
    for k, s in enumerate(lesson.SCENES):
        n = int(s["dur"] * FPS)
        for i in range(n):
            im = Image.new("RGB", (W, H), C["bg"]); d = ImageDraw.Draw(im)
            s["draw"](d, i / max(1, n - 1), dict(C=C, W=W, H=H, font=font, SANS=SANS, BOLD=BOLD, MONO=MONO, code_line=code_line, box=box, arrow=arrow, ease=ease))
            caption(d, s.get("say", ""), i / max(1, n - 1))
            d.text((W - 24, 20), "rust-ground-up", font=font(BOLD, 18), fill=C["muted"], anchor="ra")
            ff.stdin.write(im.tobytes())
            if poster is None and k == 0 and i == n // 2: poster = im.copy()
        if s.get("say"): vtt += [f"{ts(t0)} --> {ts(t0 + s['dur'])}", s["say"], ""]
        t0 += s["dur"]
    ff.stdin.close(); ff.wait()
    (out / f"{name}.vtt").write_text("\n".join(vtt), encoding="utf-8")
    poster.save(out / f"{name}.jpg", quality=82)
    print(f"{mp4.name}: {total:.0f} s, {mp4.stat().st_size / 1e6:.1f} MB")

if __name__ == "__main__":
    for n in sys.argv[1:]: render(n)
