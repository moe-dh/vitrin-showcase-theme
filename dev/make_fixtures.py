"""Generate placeholder transparent product images (perfume bottles) for local preview."""
import os
from PIL import Image, ImageDraw, ImageFilter
out = os.path.join(os.path.dirname(__file__), "fixtures")
colors = [(196,160,92),(40,40,44),(176,60,52),(120,150,170),(150,120,170),(90,110,70)]
for i, c in enumerate(colors):
    W = 900
    im = Image.new("RGBA", (W, W), (0,0,0,0))
    d = ImageDraw.Draw(im)
    w, h = (360, 440) if i % 2 == 0 else (300, 500)
    x0, y0 = (W-w)//2, W-h-120
    d.rounded_rectangle([x0, y0, x0+w, y0+h], radius=60, fill=c+(235,))
    d.rounded_rectangle([x0+30, y0+30, x0+70, y0+h-30], radius=20, fill=(255,255,255,60))
    d.rectangle([W//2-40, y0-50, W//2+40, y0], fill=(210,190,150,255))
    d.rounded_rectangle([W//2-70, y0-170, W//2+70, y0-50], radius=24, fill=tuple(max(0,v-40) for v in c)+(255,))
    d.rounded_rectangle([x0+60, y0+h//2-50, x0+w-60, y0+h//2+50], radius=8, fill=(245,240,230,230))
    im.save(os.path.join(out, f"bottle-{i+1}.png"))
print("ok")

# ---- Customizer layers: base bottle + body mask + cap mask (light grey, shaded) ----
from PIL import ImageChops
W = 1200
def shaded(size, box, radius, light=235, dark=170):
    """Rounded shape filled with a horizontal light→dark gradient (for shading)."""
    w, h = size
    grad = Image.new("L", size)
    for x in range(w):
        t = abs((x - box[0]) / max(1, (box[2] - box[0])) - 0.35)
        v = int(light - (light - dark) * min(1, t * 1.6))
        ImageDraw.Draw(grad).line([(x, 0), (x, h)], fill=v)
    mask = Image.new("L", size, 0)
    ImageDraw.Draw(mask).rounded_rectangle(box, radius=radius, fill=255)
    rgb = Image.merge("RGBA", (grad, grad, grad, mask))
    return rgb
body_box = (370, 430, 830, 1040)
neck_box = (540, 360, 660, 440)
cap_box = (480, 170, 720, 370)
body = shaded((W, W), body_box, 90)
cap = shaded((W, W), cap_box, 36, 225, 150)
neck = shaded((W, W), neck_box, 8, 210, 160)
base = Image.new("RGBA", (W, W), (0, 0, 0, 0))
for part in (body, neck, cap):
    base = Image.alpha_composite(base, part)
d = ImageDraw.Draw(base)
d.rounded_rectangle((420, 470, 470, 1000), radius=24, fill=(255, 255, 255, 90))  # glass highlight
base.save(os.path.join(out, "dz-base.png"))
body.save(os.path.join(out, "dz-layer-body.png"))
cap.save(os.path.join(out, "dz-layer-cap.png"))
back = base.transpose(Image.FLIP_LEFT_RIGHT)
ImageDraw.Draw(back).rounded_rectangle((470, 640, 730, 800), radius=10, fill=(250, 248, 240, 230))
back.save(os.path.join(out, "dz-back.png"))
print("customizer fixtures ok")
