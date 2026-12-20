#!/usr/bin/env python3
"""Soft mesh-gradient backgrounds per theme (glass look without a blur/gradient library).
   assets/bg/<theme>.jpg  540x1170, heavily blurred → tiny files, stretched full-screen.
Run: python3 scripts/gen_backgrounds.py"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parents[1] / "assets" / "bg"
W, H = 540, 1170

# base color + blobs (x, y, radius, rgba) in relative units
THEMES = {
    "dark": ((11, 18, 32), [(0.10, 0.08, 0.55, (79, 70, 229, 120)), (0.95, 0.30, 0.50, (20, 184, 166, 90)), (0.30, 0.95, 0.60, (219, 39, 119, 80)), (0.85, 0.85, 0.35, (59, 130, 246, 60))]),
    "ict": ((14, 14, 14), [(0.05, 0.05, 0.50, (8, 153, 129, 70)), (0.95, 0.95, 0.55, (242, 54, 69, 60)), (0.90, 0.25, 0.30, (60, 60, 60, 80))]),
    "black": ((0, 0, 0), [(0.15, 0.10, 0.45, (255, 255, 255, 18)), (0.90, 0.90, 0.50, (255, 255, 255, 12))]),
    "red": ((18, 7, 9), [(0.10, 0.08, 0.55, (225, 29, 72, 120)), (0.95, 0.40, 0.45, (249, 115, 22, 70)), (0.25, 0.95, 0.60, (157, 23, 77, 110))]),
    "light": ((245, 247, 251), [(0.05, 0.05, 0.55, (165, 180, 252, 150)), (0.95, 0.35, 0.50, (153, 246, 228, 150)), (0.30, 0.98, 0.60, (251, 207, 232, 160))]),
}


def render(base, blobs):
    img = Image.new("RGB", (W, H), base)
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for x, y, r, col in blobs:
        cx, cy, rr = x * W, y * H, r * W
        d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=col)
    layer = layer.filter(ImageFilter.GaussianBlur(110))
    img.paste(layer, (0, 0), layer)
    return img.filter(ImageFilter.GaussianBlur(6))


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, (base, blobs) in THEMES.items():
        p = OUT / f"{name}.jpg"
        render(base, blobs).save(p, quality=82, optimize=False, progressive=True)
        print(name, p.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
