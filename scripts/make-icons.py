#!/usr/bin/env python3
"""Generate wallet icons (green rounded square + white key) at all sizes."""
from PIL import Image, ImageDraw
import pathlib
OUT = pathlib.Path(__file__).resolve().parent.parent / "public" / "icons"
OUT.mkdir(parents=True, exist_ok=True)
S = 1024
img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(img)
d.rounded_rectangle([0, 0, S, S], radius=210, fill=(14, 122, 79, 255))
# key: ring + shaft + teeth, rotated feel via diagonal shaft
cx, cy, r = 400, 400, 185
d.ellipse([cx-r, cy-r, cx+r, cy+r], outline=(255,255,255,255), width=92)
d.line([cx+120, cy+120, 790, 790], fill=(255,255,255,255), width=92)
d.line([690, 690, 690, 830], fill=(255,255,255,255), width=84)
d.line([790, 790, 660, 790], fill=(255,255,255,255), width=84)
for size in [16, 32, 48, 128, 180, 192, 512]:
    img.resize((size, size), Image.LANCZOS).save(OUT / f"icon-{size}.png")
# maskable: full-bleed background, glyph inside safe zone
m = Image.new("RGBA", (S, S), (14, 122, 79, 255))
glyph = img.resize((720, 720), Image.LANCZOS)
m.alpha_composite(glyph, (152, 152))
m.resize((512, 512), Image.LANCZOS).save(OUT / "icon-maskable-512.png")
print("icons written to", OUT)
