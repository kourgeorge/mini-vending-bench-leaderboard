"""Builds public/og-image.png (1200x630) and public/favicon.png from public/vending-ai.png.
Run: python3 scripts/make_og_image.py   (needs Pillow)"""
from PIL import Image, ImageDraw, ImageFont
import os

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = Image.open(os.path.join(root, "public", "vending-ai.png")).convert("RGB")

W, H = 1200, 630
# fill the canvas with the photo (cover crop), anchored right
scale = max(W / src.width, H / src.height)
img = src.resize((round(src.width * scale), round(src.height * scale)), Image.LANCZOS)
left = img.width - W
img = img.crop((left, 0, left + W, H)).convert("RGBA")

# dark gradient from the left so text is readable
overlay = Image.new("RGBA", (W, H))
px = overlay.load()
for x in range(W):
    a = int(235 * max(0.0, 1 - x / 900) + 20)
    for y in range(H):
        px[x, y] = (10, 14, 24, min(a, 245))
img = Image.alpha_composite(img, overlay)

def font(size, bold=True):
    for p in ["/System/Library/Fonts/Helvetica.ttc", "/System/Library/Fonts/Supplemental/Arial Bold.ttf"]:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size, index=1 if bold and p.endswith(".ttc") else 0)
            except Exception:
                pass
    return ImageFont.load_default()

d = ImageDraw.Draw(img)
d.text((70, 170), "Mini Vending Bench", font=font(82), fill="white")
d.text((70, 275), "model leaderboard", font=font(64), fill=(120, 200, 255))
d.text((70, 380), "How well can AI models run a vending machine business?", font=font(30, False), fill=(210, 215, 225))
d.text((70, 540), "vending.kour.me", font=font(30), fill=(160, 170, 185))
img.convert("RGB").save(os.path.join(root, "public", "og-image.png"), optimize=True)

# favicon: square crop of the center of the photo
s = min(src.size)
fav = src.crop(((src.width - s) // 2, (src.height - s) // 2, (src.width + s) // 2, (src.height + s) // 2)).resize((64, 64), Image.LANCZOS)
fav.save(os.path.join(root, "public", "favicon.png"))
