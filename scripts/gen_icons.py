#!/usr/bin/env python3
"""Generates the app icon set (original artwork): four staggered session bars + a "now" line.
   assets/icon.png (1024, opaque), assets/splash-icon.png,
   assets/android-icon-foreground.png / -background.png / -monochrome.png (adaptive, 432 safe-zone aware)
Run: python3 scripts/gen_icons.py"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1] / "assets"
BG = (11, 18, 32, 255)
BARS = [((167, 139, 250), 0.10, 0.52), ((244, 114, 182), 0.24, 0.66), ((96, 165, 250), 0.40, 0.82), ((52, 211, 153), 0.55, 0.92)]
SS = 4  # supersampling for anti-aliased edges


def draw(size: int, box: float, bg, mono=False) -> Image.Image:
    big = size * SS
    img = Image.new("RGBA", (big, big), bg)
    d = ImageDraw.Draw(img)
    pad = big * (1 - box) / 2
    w = big - 2 * pad
    lane = w / 4
    bar_h = lane * 0.62
    for i, (col, a, b) in enumerate(BARS):
        y = pad + i * lane + (lane - bar_h) / 2
        c = (255, 255, 255, 255) if mono else (*col, 255)
        d.rounded_rectangle([pad + a * w, y, pad + b * w, y + bar_h], radius=bar_h / 2, fill=c)
    x = pad + 0.70 * w
    d.rounded_rectangle([x - w * 0.018, pad - lane * 0.15, x + w * 0.018, pad + w + lane * 0.15], radius=w * 0.018, fill=(255, 255, 255, 255))
    return img.resize((size, size), Image.LANCZOS)


def main():
    draw(1024, 0.62, BG).convert("RGB").save(ROOT / "icon.png")
    draw(1024, 0.62, (0, 0, 0, 0)).save(ROOT / "splash-icon.png")
    draw(432, 0.46, (0, 0, 0, 0)).save(ROOT / "android-icon-foreground.png")
    Image.new("RGBA", (432, 432), BG).save(ROOT / "android-icon-background.png")
    draw(432, 0.46, (0, 0, 0, 0), mono=True).save(ROOT / "android-icon-monochrome.png")
    print("icons written to", ROOT)


if __name__ == "__main__":
    main()
