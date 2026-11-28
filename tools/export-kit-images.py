"""Web images for the site, cut from the Blender concept renders of the v3 ratha.

Run from 06_WEB/folkswithfolks:   python tools/export-kit-images.py
Reads  ../../02_PRODUCTS/Katha_01_Kit-of-Wit/05_Production/2026-11-18_Blender/renders/
Writes site/assets/kit/*.jpg. Re-run after the renders change. To reframe a picture, change its crop box below.
These are concept renders of a box that is not built yet: the pages label them so.
"""
import os

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
RENDERS = os.path.join(HERE, "../../../02_PRODUCTS/Katha_01_Kit-of-Wit/05_Production/2026-11-18_Blender/renders")
OUT = os.path.join(HERE, "../site/assets/kit")
CUTS = {   # file: (render frame, crop box in pixels: left, top, right, bottom, width to save). Hero is 4:5, kit cards 4:3.
    "hero-chanakya.jpg": ("AD02_Performs_9x16/f_0300.png", (0, 300, 1080, 1650), 900),
    "kit-chanakya.jpg": ("AD03_LineUp_16x9/f_0060.png", (148, 150, 1348, 1050), 900),
    "kit-tenali.jpg": ("AD03_LineUp_16x9/f_0150.png", (0, 150, 1120, 990), 900),
    "kit-vikram-betal.jpg": ("AD03_LineUp_16x9/f_0240.png", (277, 150, 1477, 1050), 900),
}

os.makedirs(OUT, exist_ok=True)
for name, (frame, (l, t, r, b), w) in CUTS.items():
    im = Image.open(os.path.join(RENDERS, frame)).convert("RGB").crop((l, t, r, b))
    im = im.resize((w, round(w * (b - t) / (r - l))), Image.LANCZOS)
    im.save(os.path.join(OUT, name), quality=82, optimize=True, progressive=True)
    print(f"{name}: {im.size[0]}x{im.size[1]}, {os.path.getsize(os.path.join(OUT, name)) // 1024} KB")

# How-it-works drawings: the same SVGs the pitch deck uses.
import shutil
DRAW = os.path.join(HERE, "../../../02_PRODUCTS/Katha_01_Kit-of-Wit/05_Production/2026-11-16_Kits_design-v3/kits/chanakya/illustrations")
os.makedirs(os.path.join(OUT, "../flow"), exist_ok=True)
for n in ["setup-1", "setup-3", "setup-6", "build-7", "camera", "film-share", "keep", "niti-table"]:
    shutil.copy(os.path.join(DRAW, n + ".svg"), os.path.join(OUT, "../flow", n + ".svg"))

# Hero: the box-opening film as 60 stills; the visitor drags through them to open the box.
# If you change FRAMES, change OPEN_FRAMES in site/index.html to match.
import glob, subprocess
FRAMES = 60
seq = os.path.join(OUT, "open")
os.makedirs(seq, exist_ok=True)
for f in glob.glob(os.path.join(seq, "f_*.jpg")):
    os.remove(f)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", os.path.join(RENDERS, "2026-11-18_OPEN_9x16_v2.mp4"),
                "-vf", f"fps={FRAMES}/23.4,crop=1080:1350:0:400,scale=600:750", "-frames:v", str(FRAMES),
                "-q:v", "6", "-start_number", "0", os.path.join(seq, "f_%02d.jpg")], check=True)
made = sorted(glob.glob(os.path.join(seq, "f_*.jpg")))
assert len(made) == FRAMES, f"expected {FRAMES} frames, got {len(made)}"
print(f"open/: {len(made)} frames, {sum(map(os.path.getsize, made)) // 1024} KB")
