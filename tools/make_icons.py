"""Draws the Fire TV banner (320x180) and launcher icons for Final Approach."""
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.join(os.path.dirname(__file__), "..", "app", "src", "main", "res")
BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"


def scene(w, h, horizon=0.62):
    img = Image.new("RGB", (w, h))
    px = img.load()
    top, mid, low = (10, 20, 36), (34, 49, 90), (242, 166, 90)
    hy = int(h * horizon)
    for y in range(h):
        if y < hy:
            t = y / hy
            if t < 0.6:
                k = t / 0.6
                c = tuple(int(top[i] + (mid[i] - top[i]) * k) for i in range(3))
            else:
                k = (t - 0.6) / 0.4
                c = tuple(int(mid[i] + (low[i] - mid[i]) * k) for i in range(3))
        else:
            c = (27, 42, 46)
        for x in range(w):
            px[x, y] = c
    d = ImageDraw.Draw(img)
    # mountains
    pts = [(0, hy)]
    for i in range(9):
        pts.append((w * i / 8, hy - h * (0.06 + 0.07 * ((i * 37) % 5) / 4)))
    pts += [(w, hy)]
    d.polygon(pts, fill=(42, 47, 74))
    # runway in perspective
    cx = w * 0.5
    d.polygon([(cx - w * 0.03, hy), (cx + w * 0.03, hy), (cx + w * 0.32, h), (cx - w * 0.32, h)], fill=(58, 63, 72))
    for i in range(4):
        y0 = hy + (h - hy) * (i * 0.27 + 0.05)
        y1 = y0 + (h - hy) * 0.13
        s0 = 0.004 + 0.01 * i
        d.polygon([(cx - w * s0, y0), (cx + w * s0, y0), (cx + w * (s0 + 0.008), y1), (cx - w * (s0 + 0.008), y1)], fill=(232, 238, 246))
    return img, d


def plane(d, x, y, s):
    d.polygon([(x - 60 * s, y), (x + 60 * s, y - 4 * s), (x + 72 * s, y), (x + 60 * s, y + 5 * s)], fill=(10, 20, 36))
    d.polygon([(x - 8 * s, y - 2 * s), (x - 40 * s, y - 60 * s), (x - 24 * s, y - 60 * s), (x + 14 * s, y - 2 * s)], fill=(10, 20, 36))
    d.polygon([(x - 8 * s, y + 3 * s), (x - 30 * s, y + 44 * s), (x - 18 * s, y + 44 * s), (x + 10 * s, y + 3 * s)], fill=(10, 20, 36))
    d.polygon([(x - 56 * s, y), (x - 70 * s, y - 24 * s), (x - 62 * s, y - 24 * s), (x - 46 * s, y)], fill=(10, 20, 36))


def banner():
    img, d = scene(320, 180, 0.66)
    plane(d, 238, 52, 0.55)
    f1 = ImageFont.truetype(BOLD, 30)
    f2 = ImageFont.truetype(BOLD, 11)
    d.text((18, 40), "FINAL", font=f1, fill=(255, 255, 255))
    d.text((18, 72), "APPROACH", font=f1, fill=(255, 255, 255))
    d.text((20, 22), "FLIGHT SIM", font=f2, fill=(255, 181, 71))
    out = os.path.join(ROOT, "drawable-xhdpi")
    os.makedirs(out, exist_ok=True)
    img.save(os.path.join(out, "banner.png"))


def icons():
    big, d = scene(512, 512, 0.6)
    plane(d, 300, 170, 2.2)
    for name, size in [("mdpi", 48), ("hdpi", 72), ("xhdpi", 96), ("xxhdpi", 144), ("xxxhdpi", 192)]:
        out = os.path.join(ROOT, "mipmap-" + name)
        os.makedirs(out, exist_ok=True)
        big.resize((size, size), Image.LANCZOS).save(os.path.join(out, "ic_launcher.png"))


if __name__ == "__main__":
    banner()
    icons()
    print("icons written")
