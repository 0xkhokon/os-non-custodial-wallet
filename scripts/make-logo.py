#!/usr/bin/env python3
"""Render the OS Non-custodial Wallet logo (symbol only, no text) to SVG/PNG.

The mark is a faithful vector trace of the approved artwork
(brand/logo-source.webp); PATH below is that trace on a 512 grid.
Regenerates brand files, colour variants, and every app/extension/
mobile/desktop icon. Requires Pillow + numpy.
"""
import pathlib, re
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
PATH = "M316.1 425.8C308.3 423.3 302.4 416 300.8 406.7C299.7 400.9 299.9 391.1 301.1 382.9C302.7 371.5 304.2 367.6 310.9 357.3C322.9 338.9 330.5 322.1 333.1 308.4C334.5 301 333.6 294.4 330 286.5C323.4 271.9 314.4 255.9 310.6 252C304.8 246 298.2 244.7 282.4 246.5C278.7 246.9 269.6 248 262.2 248.8C249.3 250.3 248.6 250.4 247.3 251.6C244.7 254.3 246.3 260.8 250.9 265.9C257 272.8 268.1 276.5 282.7 276.5C287.4 276.5 287.8 276.4 291 274.7C294.7 272.7 296.5 272.5 297.5 273.7C298.7 275.1 297.6 276.9 294.6 278.6C291.4 280.4 291.3 280.8 292.9 285.8C294.2 290 296.3 293.6 299.5 297.1C302.1 299.9 302.6 301.3 301.5 302.5C299.8 304.1 296.3 302 293.1 297.5C292.3 296.3 291.4 295.4 291 295.4C290.7 295.4 289.1 296.1 287.7 297C268.6 308.2 257.6 326.4 256.7 347.9C256.5 351.6 256.1 354.8 255.9 355.2C255.1 356.2 253.1 355.9 252.2 354.7C250.5 352.2 251.8 339 254.8 329.7C259.6 314.3 270.9 300.6 285.1 292.8C287.1 291.6 288.8 290.4 288.8 290C288.8 289.6 288.3 287.5 287.7 285.5L286.5 281.7L281.1 281.5C278.1 281.4 275.5 281.4 275.2 281.5C274.9 281.6 274.3 282.5 273.8 283.7C270.7 290.3 261 295.1 253.7 293.4C252.2 293.1 249.6 292.1 247.9 291.3C246.3 290.5 245 289.8 244.9 289.8C244.9 289.8 244.2 290.8 243.5 292C241.7 295.2 237.5 298.8 234.1 300.1C229.9 301.8 224 301.7 220.2 300.1L217.5 298.8L216.5 300.1C212.4 305.4 208.8 307.3 203.1 307.6C195.3 308 192.1 306 187.7 297.8C184.9 292.7 180.2 281.2 177.9 274.1C177.1 271.5 176.2 269.5 176 269.7C175.2 270.1 175.9 295 176.9 302.8C178.7 317.5 181.9 330.7 186.6 342.1C190.6 351.8 193.7 357.4 201 367.6C204.7 373 208 379.9 209.4 385.2C210 387.4 210.7 392.2 211 396C211.5 401.7 211.5 403.4 210.8 408C209.4 416.8 206.7 421.1 201.1 423.9C198.3 425.3 197.5 425.5 193 425.5C183.7 425.5 173.7 422.7 165.1 417.9C143.4 405.7 123.4 388 108.3 367.6C88.9 341.5 77.9 314 73.2 280.1C71.5 268.1 71.5 248.4 73.2 236.1C77.9 201 90.7 171 112.4 143.9C139.8 109.9 178.4 86.5 220.9 78.1C242.4 73.9 266.2 73.7 288.5 77.6C333.6 85.4 376.3 111.8 404 148.7C426.8 179.3 438.9 213.3 440.6 251.9C441.5 273.5 437.2 300 429.3 321.2C416.1 356.8 393.9 385.6 362.4 408.2C352.1 415.6 335.8 424.1 329 425.7C325.2 426.7 318.9 426.7 316.1 425.8ZM330.6 420.1C341.6 416.4 358.6 405.9 372.2 394.6C382.8 385.8 396.2 370.9 404.5 358.9C415.6 342.6 424.9 322.1 430.1 302.5C437.5 274.1 437.5 242.1 430.3 214.5C420.7 178.5 401.3 147.1 373.8 123.4C333.2 88.6 280.8 73.4 228.9 81.6C197.2 86.6 169.1 99.2 143.4 119.8C135.6 126.1 124.3 137.2 118.6 144C93.6 174.4 79.6 209.6 77.2 247.6C74.7 288.1 87.2 330.5 111.1 362.8C124.7 381.2 138.9 394.8 157.7 407.4C171.6 416.7 183 420.8 194.1 420.3C197.6 420.1 198.3 419.9 200 418.5C203.6 415.6 204.8 413.2 205.9 406.3C206.5 402.4 205.8 393.5 204.5 387.3C203.3 382.2 199.4 374.4 194.6 367.6C182 350 174.6 328.6 171.4 301.3C170.6 293.6 170.5 266.4 171.4 260.1C172.9 249.1 175.6 242.4 179.6 239.2C183.9 235.8 190.6 233.8 196.1 234.1L198.9 234.2L199.5 231.1C201.3 222.4 207.9 216.3 216.7 215C220 214.6 225.6 215.1 227.4 216.1C228.9 216.9 229.3 216.7 229.8 214.8C231.2 209.9 235.1 205.7 240.6 203.1C243.8 201.6 244.3 201.5 249.9 201.5C255.3 201.5 256 201.6 258.9 202.9C260.7 203.7 262.5 204.8 263 205.4C265.3 207.9 265.2 208.4 265.2 170.9C265.2 133.2 265.3 132.4 267.8 125.8C269.2 121.9 273.1 117.7 276.6 116.2C284.5 112.8 293.8 117 296.6 125.4C297.5 128.3 298.3 132 299 137.7C299.9 144.9 302 169.6 302.6 179.5C303.9 202.6 304.7 217.8 305.2 228.9C305.5 235.5 305.8 241.3 306 241.8C306.1 242.2 307.3 243.2 308.6 244C313.5 246.9 317.1 251.4 323.7 262.9C327.3 269.1 335.1 285.4 336.7 290C338.1 293.9 338.2 294.7 338.2 302.1C338.2 308.9 338 310.6 337 314.1C332.6 329.4 327.4 340.5 316.5 357.8C309.4 369.3 308.6 371 306.9 378.2C305.8 382.7 305.5 385.5 305.3 393.3C305 403.2 305.3 405.6 307.2 410.7C309 415.6 314 420.2 318.6 421.4C321.2 422.1 326.6 421.5 330.6 420.1ZM207.8 301.3C209.5 300.5 211.7 298.2 212.6 296.3C213.3 295 213.2 294.4 211.2 288.1C206.6 274 203.4 262.1 201 249.9C200.2 246.1 199.4 242.1 199.2 241.2L198.9 239.4L195.6 239.2C188.8 238.9 182 242.4 179.6 247.6C178.4 250.3 178.4 256.1 179.7 261.1C183.9 277.9 193.1 299.7 196.7 301.6C199.5 303.1 204.7 303 207.8 301.3ZM231.5 295.7C234.4 294.7 237.8 291.8 239.1 289.3C240.8 285.9 240.9 284.2 239.2 280C235.8 271.2 233.5 262.2 230.9 246.8C230.4 244.1 229.3 233.7 228.6 225.9C228.4 223.9 228 222 227.6 221.7C226.3 220.6 220.6 219.6 217.9 219.9C210.1 220.9 205.1 226.2 204.4 234C203.8 241.4 207.8 259.9 215.1 283.4C217.4 290.8 217.8 291.8 219.6 293.4C222.9 296.4 227.1 297.2 231.5 295.7ZM262.9 287.4C265.3 286.2 269.5 281.9 269.2 281C269.1 280.7 267.2 280 264.9 279.5C258.3 277.9 252.9 275 248.3 270.4C244 266.1 242 262.5 241 257.5C240.4 253.9 241 251.3 243 248.8C245.2 246.2 247 245.7 257.2 244.4C262.5 243.8 266.9 243.2 267.1 243C267.4 242.7 266.5 233.1 265.4 224.6C264.1 214.1 262.2 210.4 256.8 207.6C251.2 204.8 243.6 205.9 238.5 210.4C234.1 214.2 233.1 218.7 234 229.4C235.4 246.9 239.1 264.8 243.8 277.4C246.1 283.6 247.7 285.6 251.6 287.6C253.8 288.6 254.8 288.8 257.5 288.6C259.5 288.5 261.7 288 262.9 287.4ZM281.9 241.6C283.8 241.3 288.9 241 293.1 240.9L300.8 240.7L300.7 237.2C300.6 235.3 300.3 229.5 300 224.3C299.7 219 299 205.9 298.5 195.1C296.9 164.7 294.8 140.2 293.1 131.8C292.1 127.3 290.2 123.2 288.3 121.9C282.9 118.1 276.2 120.2 272.9 126.7C269.8 132.9 269.8 132.9 269.9 180.1C270.1 221.3 270.1 223.3 271.3 232.2C271.9 237.3 272.5 241.7 272.7 242.1C272.9 242.8 274.5 242.7 281.9 241.6Z"

# name: (background, line) — background None = transparent
VARIANTS = {
    "logo-gold-on-deep-green": ("#002d2a", "#e6c584"),   # primary
    "logo-white-on-black": ("#0a0a0a", "#ffffff"),
    "logo-black-on-white": ("#ffffff", "#1a1a1a"),
    "logo-deep-green-on-cream": ("#faf3e3", "#0f483e"),
    "logo-gold-on-navy": ("#0a1f44", "#e0b96f"),
    "logo-white-on-emerald": ("#047857", "#ffffff"),
    "logo-black-on-gold": ("#d9b36a", "#17130c"),
    "logo-teal-on-white": ("#ffffff", "#147d74"),
}
PRIMARY_BG, PRIMARY_LINE = VARIANTS["logo-gold-on-deep-green"]


def hex_rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) + (255,)


def polygons():
    """Sample PATH into polygons (512 grid)."""
    tokens = re.findall(r"[MCLZ]|-?\d*\.?\d+", PATH)
    polys, poly, cur, i = [], [], (0.0, 0.0), 0
    while i < len(tokens):
        cmd = tokens[i]; i += 1
        if cmd == "M":
            if poly: polys.append(poly)
            cur = (float(tokens[i]), float(tokens[i + 1])); i += 2; poly = [cur]
        elif cmd == "L":
            cur = (float(tokens[i]), float(tokens[i + 1])); i += 2; poly.append(cur)
        elif cmd == "C":
            p0 = np.array(cur)
            p1 = np.array([float(tokens[i]), float(tokens[i + 1])])
            p2 = np.array([float(tokens[i + 2]), float(tokens[i + 3])])
            p3 = np.array([float(tokens[i + 4]), float(tokens[i + 5])]); i += 6
            for t in np.linspace(0, 1, 25)[1:]:
                p = (1-t)**3*p0 + 3*(1-t)**2*t*p1 + 3*(1-t)*t*t*p2 + t**3*p3
                poly.append(tuple(p))
            cur = tuple(p3)
        elif cmd == "Z":
            if poly: polys.append(poly); poly = []
    if poly: polys.append(poly)
    return polys


_MASK = None
def mask(size=2048):
    """Even-odd alpha mask of the mark at `size` px (cached)."""
    global _MASK
    if _MASK is None or _MASK.size[0] != size:
        acc = np.zeros((size, size), dtype=bool)
        k = size / 512
        for poly in polygons():
            layer = Image.new("L", (size, size), 0)
            ImageDraw.Draw(layer).polygon([(x * k, y * k) for x, y in poly], fill=255)
            acc ^= np.asarray(layer) > 0
        _MASK = Image.fromarray((acc * 255).astype(np.uint8), "L")
    return _MASK


def render(size, bg=PRIMARY_BG, line=PRIMARY_LINE, scale=1.0, height=None):
    """Square (or size x height) logo; bg=None for transparent."""
    h = height or size
    img = Image.new("RGBA", (size, h), hex_rgb(bg) if bg else (0, 0, 0, 0))
    m = int(min(size, h) * scale)
    alpha = mask().resize((m, m), Image.LANCZOS)
    mark = Image.new("RGBA", (m, m), hex_rgb(line))
    mark.putalpha(alpha)
    img.alpha_composite(mark, ((size - m) // 2, (h - m) // 2))
    return img


def svg(bg, line, label="OS Non-custodial Wallet"):
    rect = f'<rect width="512" height="512" fill="{bg}"/>' if bg else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" '
            f'role="img" aria-label="{label}">{rect}'
            f'<path d="{PATH}" fill="{line}" fill-rule="evenodd"/></svg>\n')


def main():
    brand = ROOT / "brand"; variants = brand / "variants"
    variants.mkdir(parents=True, exist_ok=True)
    # SVGs
    (ROOT / "public" / "logo.svg").write_text(svg(PRIMARY_BG, PRIMARY_LINE))
    (brand / "logo.svg").write_text(svg(PRIMARY_BG, PRIMARY_LINE))
    (brand / "logo-mark.svg").write_text(svg(PRIMARY_BG, PRIMARY_LINE))
    (brand / "logo-mark-dark.svg").write_text(svg(*VARIANTS["logo-white-on-black"]))
    (brand / "logo-mono-black.svg").write_text(svg(None, "#1a1a1a"))
    (brand / "logo-mono-white.svg").write_text(svg(None, "#ffffff"))
    for name, (bg, line) in VARIANTS.items():
        (variants / f"{name}.svg").write_text(svg(bg, line))
        render(1024, bg, line).convert("RGB").save(variants / f"{name}.png")
    # Brand PNGs
    render(512).save(brand / "logo-512.png")
    render(1024).save(brand / "logo-1024.png")
    render(1024, *VARIANTS["logo-white-on-black"]).save(brand / "logo-dark-1024.png")
    render(1024, None, "#1a1a1a").save(brand / "logo-mono-black-1024.png")
    render(1024, None, "#ffffff").save(brand / "logo-mono-white-1024.png")
    # PWA / app icons
    icons = ROOT / "public" / "icons"; icons.mkdir(parents=True, exist_ok=True)
    for s in (16, 32, 48, 128, 180, 192, 512):
        render(s).save(icons / f"icon-{s}.png")
    render(512, scale=0.8).save(icons / "icon-maskable-512.png")
    # Extension icons
    ext = ROOT / "extension" / "icons"
    if ext.parent.exists():
        ext.mkdir(exist_ok=True)
        for s in (16, 32, 48, 128):
            render(s).save(ext / f"icon-{s}.png")
    # Desktop icon asset
    if (ROOT / "desktop").exists():
        render(512).save(ROOT / "desktop" / "icon.png")
    # Android launcher + splash (keep existing dimensions)
    for f in ROOT.glob("android/app/src/main/res/mipmap-*/*.png"):
        w, h = Image.open(f).size
        if "foreground" in f.name:
            render(w, bg=None, scale=0.85, height=h).save(f)
        elif "round" in f.name:
            icon = render(w, height=h)
            m = Image.new("L", (w, h), 0)
            ImageDraw.Draw(m).ellipse([0, 0, w - 1, h - 1], fill=255)
            icon.putalpha(m); icon.save(f)
        else:
            render(w, height=h).save(f)
    for f in ROOT.glob("android/app/src/main/res/drawable*/splash.png"):
        w, h = Image.open(f).size
        render(w, scale=0.42, height=h).convert("RGB").save(f)
    bg_xml = ROOT / "android/app/src/main/res/values/ic_launcher_background.xml"
    if bg_xml.exists():
        bg_xml.write_text('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n'
                          f'    <color name="ic_launcher_background">{PRIMARY_BG.upper()}</color>\n</resources>\n')
    # iOS icon + splash
    ios_icon = ROOT / "ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png"
    if ios_icon.exists():
        render(1024).convert("RGB").save(ios_icon)
    for f in ROOT.glob("ios/App/App/Assets.xcassets/Splash.imageset/*.png"):
        w, h = Image.open(f).size
        render(w, scale=0.42, height=h).convert("RGB").save(f)
    preview(brand / "logo-preview.png")
    print("logo assets written")


def preview(path):
    """Contact sheet: all colour variants + small sizes."""
    names = list(VARIANTS)
    cell, label_h, cols = 420, 56, 4
    rows = (len(names) + cols - 1) // cols
    W, H = cols * cell + 80, rows * (cell + label_h) + 270
    sheet = Image.new("RGB", (W, H), (247, 247, 245))
    d = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf", 26)
    except OSError:
        font = ImageFont.load_default()
    for idx, name in enumerate(names):
        x = 40 + (idx % cols) * cell; y = 40 + (idx // cols) * (cell + label_h)
        tile = render(cell - 24, *VARIANTS[name]).convert("RGB")
        sheet.paste(tile, (x, y))
        d.text((x + 4, y + cell - 16), name.replace("logo-", ""), fill=(26, 31, 28), font=font)
    y = 40 + rows * (cell + label_h) + 10
    d.text((40, y), "Sizes (px)", fill=(26, 31, 28), font=font)
    x = 40
    for s in (16, 32, 64, 128):
        sheet.paste(render(s).convert("RGB"), (x, y + 44))
        d.text((x, y + 52 + s), str(s), fill=(95, 106, 99), font=font)
        x += s + 90
    sheet.save(path)


if __name__ == "__main__":
    main()
