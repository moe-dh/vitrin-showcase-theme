"""Render the Signature Hero in all three styles with sample data: dev/out/sig-{style}-{lang}.html"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from render import env_for, OUT  # noqa: E402

NAMES = {
    "ar": ["مبخرة الليل", "المبخرة الذهبية", "قارورة الخشب", "عطر السهرة", "قطن ناعم", "ليل نجد"],
    "en": ["Night Burner", "Golden Burner", "Wooden Flacon", "Soirée", "Soft Cotton", "Najd Night"],
}
IMGS = ["2", "5", "8", "12", "13", "14"]
COLORS = ["#3a2f25", "#5c4320", "#5a3b28", "#6d5458", "#4f5862", "#1f2a3c"]
WORDS = ["BURNER", "GOLDEN", "WOODEN", "SOIREE", "COTTON", "NAJD"]


def page(lang, body, style):
    d = "rtl" if lang == "ar" else "ltr"
    return f"""<!doctype html><html lang="{lang}" dir="{d}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>:root{{--font-family:system-ui,sans-serif;--font-accent:serif;--radius:14px}}body{{margin:0;font-family:var(--font-family)}}</style>
<link rel="stylesheet" href="/assets/styles.css"></head>
<body class="ax" data-style="{style}" data-palette="style" data-motion="full">{body}<div style="height:400px"></div>
<script type="module" src="/assets/js/sections/signature-hero.js"></script></body></html>"""


NOTES = [
    {"tier": "top", "name": "زعفران", "value": 80},
    {"tier": "top", "name": "برغموت", "value": 55},
    {"tier": "heart", "name": "ورد طائفي", "value": 90},
    {"tier": "heart", "name": "ياسمين", "value": 50},
    {"tier": "base", "name": "عود", "value": 95},
    {"tier": "base", "name": "عنبر", "value": 70},
]

for lang in ("ar", "en"):
    env = env_for(lang)
    for style in ("orbit", "noir", "gallery"):
        prods = [
            {
                "id": i,
                "slug": f"p{i}",
                "name": n,
                "formatted_price": f"{(i + 2) * 60} SAR",
                "formatted_sale_price": None,
                "has_options": False,
                "has_fields": False,
                "in_stock": True,
                "main_image": {"image": {"large": f"/dev/fixtures/cut/{IMGS[i]}.webp"}},
                "images": [],
            }
            for i, n in enumerate(NAMES[lang])
        ]
        order = [5, 0, 1, 2, 3, 4] if style == "noir" else list(range(6))
        prods = [prods[i] for i in order]
        items = [{"label": WORDS[i], "color": COLORS[i], "tagline": "أو دو بارفان" if lang == "ar" else "Eau de parfum"} for i in order]
        ar = lang == "ar"
        settings = {
            "style": style,
            "products": {"results": prods},
            "touches": items,
            "kicker": "EAU DE PARFUM · 100ML",
            "title": ("ليل نجد" if ar else "Najd Night") if style == "noir" else ("ست قطع." if ar else "Six pieces."),
            "accent": ("عطرٌ يُروى ولا يُوصف" if ar else "Told, never described") if style == "noir" else ("روائح لا تُنسى." if ar else "Unforgettable."),
            "description": "عطر داكن بمقدمة من الزعفران وقلب من الورد الطائفي وقاعدة من العود." if ar else "Saffron, Taif rose and oud.",
            "button_text": "",
            "autoplay": True,
            "height": 720,
            "notes": NOTES,
            "marquee": "عود · Oud · مسك · Musk · عنبر · Amber · ورد · Rose",
        }
        html = env.get_template("sections/signature-hero.jinja").render(settings=settings, sectionId="sig")
        with open(os.path.join(OUT, f"sig-{style}-{lang}.html"), "w", encoding="utf-8") as f:
            f.write(page(lang, html, style))
print("ok")
