"""Render a section with sample data into dev/out/*.html for local browser testing.
Mocks only the Vitrin helpers the section uses (url_for, image_url, _, asset_url)."""
import os, re, sys, json
from jinja2 import Environment, FileSystemLoader
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT = os.path.join(ROOT, "dev", "out"); os.makedirs(OUT, exist_ok=True)

def load_po(lang):
    p = os.path.join(ROOT, "locale", lang, "LC_MESSAGES", "messages.po")
    if not os.path.exists(p): return {}
    txt = open(p, encoding="utf-8").read()
    return {m[0]: m[1] for m in re.findall(r'msgid "(.*)"\nmsgstr "(.*)"', txt) if m[1]}

def env_for(lang):
    env = Environment(loader=FileSystemLoader(ROOT), autoescape=True)
    tr = load_po(lang) if lang != "en" else {}
    env.globals.update(
        _=lambda s, **kw: tr.get(s, s),
        url_for=lambda name, **kw: f"#{name}/{kw.get('slug','')}",
        image_url=lambda src, **kw: src,
    )
    env.filters["asset_url"] = lambda p: f"/assets/{p}"
    return env

NAMES = {"ar": ["عود ملكي","مسك أبيض","ورد طائفي","عنبر الليل","زهر البنفسج","نسيم الصباح"],
         "en": ["Royal Oud","White Musk","Taif Rose","Night Amber","Violet Bloom","Morning Breeze"]}
COLORS = ["#7A6440","#2B2B30","#8A3B33","#4F6878","#6B5A80","#55663F"]

def products(lang):
    out = []
    for i, name in enumerate(NAMES[lang]):
        out.append({"id": i+1, "slug": f"p{i+1}", "name": name,
            "formatted_price": f"{(i+3)*45} SAR", "formatted_sale_price": "99 SAR" if i == 2 else None,
            "main_image": {"image": {"large": f"/dev/fixtures/bottle-{i+1}.png"}}, "images": []})
    return out

def page(lang, body):
    d = "rtl" if lang == "ar" else "ltr"
    return f"""<!doctype html><html lang="{lang}" dir="{d}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>:root{{--font-family: system-ui, sans-serif}} body{{margin:0;font-family:var(--font-family)}}</style>
<link rel="stylesheet" href="/assets/styles.css"></head><body>
<div style="height:56px;display:flex;align-items:center;padding:0 24px;background:#f4f1ec">header</div>
{body}
<div style="height:600px;padding:24px">{'محتوى' if lang=='ar' else 'content'}</div>
<script type="module" src="/assets/js/sections/showcase-hero.js"></script></body></html>"""

for lang in ("ar", "en"):
    tpl = env_for(lang).get_template("sections/showcase-hero.jinja")
    settings = {"products": {"results": products(lang), "url": "#"},
        "slides": [{"background_color": c, "big_text": n.split()[0] if lang=='en' else None,
                    "subtitle": "Eau de Parfum · 100ml" if lang=='en' else "أو دو بارفان · ١٠٠ مل"} for c, n in zip(COLORS, NAMES['en'])],
        "eyebrow": "New collection" if lang=='en' else "المجموعة الجديدة",
        "button_text": "", "show_price": True, "show_big_text": True, "default_background": "#3E4A42",
        "text_color": "#FFFFFF", "big_text_opacity": 14, "side_scale": 50, "height_desktop": 640,
        "height_mobile": 560, "autoplay_enabled": True, "autoplay_delay": 4000, "order": 1}
    html = tpl.render(settings=settings, sectionId="hero-1")
    open(os.path.join(OUT, f"hero-{lang}.html"), "w", encoding="utf-8").write(page(lang, html))
print("rendered", os.listdir(OUT))
