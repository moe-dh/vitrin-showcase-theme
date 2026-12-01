"""Studio catalog shots: cut-out on a lit backdrop with floor, contact shadow and reflection."""
import sys, random
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageEnhance
S = 1200
def hexrgb(h): h = h.lstrip('#'); return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))
def lerp(a, b, t): return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))

def backdrop(top, bottom, floor, glow, horizon):
    top, bottom, floor, glow = map(hexrgb, (top, bottom, floor, glow))
    im = Image.new('RGB', (S, S)); d = ImageDraw.Draw(im)
    hy = int(S * horizon)
    for y in range(hy):
        d.line([(0, y), (S, y)], fill=lerp(top, bottom, y / hy))
    for y in range(hy, S):
        t = (y - hy) / (S - hy)
        d.line([(0, y), (S, y)], fill=lerp(floor, lerp(floor, (0, 0, 0), 0.35), t ** 1.4))
    # soft horizon line blend
    band = im.crop((0, hy - 30, S, hy + 30)).filter(ImageFilter.GaussianBlur(14)); im.paste(band, (0, hy - 30))
    # glow behind product
    g = Image.new('L', (S, S), 0); gd = ImageDraw.Draw(g)
    gd.ellipse([S * .14, S * .05, S * .86, S * .78], fill=255); g = g.filter(ImageFilter.GaussianBlur(S * .12))
    im = Image.composite(Image.new('RGB', (S, S), glow), im, g.point(lambda v: int(v * .55)))
    # vignette
    v = Image.new('L', (S, S), 0); vd = ImageDraw.Draw(v); vd.ellipse([-S * .25, -S * .2, S * 1.25, S * 1.2], fill=255)
    v = v.filter(ImageFilter.GaussianBlur(S * .12))
    im = Image.composite(im, ImageEnhance.Brightness(im).enhance(.62), v)
    return im

def place(bg, cut, horizon, height=.6, maxw=.66, shadow=.55):
    cut = cut.crop(cut.getbbox())
    w, h = cut.size; k = min(S * height / h, S * maxw / w); cut = cut.resize((int(w * k), int(h * k)), Image.LANCZOS)
    w, h = cut.size; x = (S - w) // 2; base = int(S * (horizon + .07)); y = base - h
    # reflection
    ref = cut.transpose(Image.FLIP_TOP_BOTTOM).filter(ImageFilter.GaussianBlur(1.5))
    a = ref.split()[3]; grad = Image.new('L', (w, h)); gd = ImageDraw.Draw(grad)
    for yy in range(h): gd.line([(0, yy), (w, yy)], fill=int(255 * max(0, .22 - yy / h * .5)))
    ref.putalpha(ImageChops.multiply(a, grad))
    bg.paste(ref, (x, base), ref)
    # contact shadow
    sh = Image.new('L', (S, S), 0); sd = ImageDraw.Draw(sh)
    sd.ellipse([x + w * .1, base - S * .026, x + w * .9, base + S * .01], fill=int(255 * shadow))
    sh = sh.filter(ImageFilter.GaussianBlur(S * .016))
    bg = Image.composite(Image.new('RGB', (S, S), (0, 0, 0)), bg, sh)
    bg.paste(cut, (x, y), cut)
    return bg

def grain(im, amt=5):
    random.seed(7); n = Image.effect_noise((S, S), 40).point(lambda v: 128 + (v - 128) * amt // 40)
    return ImageChops.add(im, Image.merge('RGB', (n, n, n)), 1, -128)

if __name__ == '__main__':
    src, out, top, bottom, floor, glow = sys.argv[1:7]
    horizon = float(sys.argv[7]) if len(sys.argv) > 7 else .7
    height = float(sys.argv[8]) if len(sys.argv) > 8 else .6
    bg = backdrop(top, bottom, floor, glow, horizon)
    im = place(bg, Image.open(src).convert('RGBA'), horizon, height)
    grain(im).save(out, quality=92)
