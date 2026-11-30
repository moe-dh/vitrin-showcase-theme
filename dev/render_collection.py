"""Render the color-shift collection with sample data into dev/out/collection-{ar,en}.html."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from render import env_for, OUT, products, page
for lang in ("ar", "en"):
    tpl = env_for(lang).get_template("sections/showcase-collection.jinja")
    settings = {"products": {"results": products(lang), "url": "#"}, "max_items": "5",
        "kicker": "THE COLLECTION", "title": "ست قطع." if lang == "ar" else "Six pieces.",
        "title_accent": "ألوان لا تُنسى." if lang == "ar" else "Colors you won't forget.",
        "description": ("كل قطعة لها لونها. مرّر عليها وشوف." if lang == "ar" else "Every piece has its color. Move closer and see."),
        "cards": [{"color": c} for c in ["#6B5A80", "#2B3A55", "#7A5230", "#5A2E2E", "#8A3B33", "#55663F"]],
        "accent_color": "#B08A4E", "card_color": "#2A2A2E", "default_hover": "#4E5B4A", "show_price": True, "more_text": "عرض الكل" if lang == "ar" else "View all"}
    html = tpl.render(settings=settings, sectionId="col-1")
    html = page(lang, html).replace("/assets/js/sections/showcase-hero.js", "/assets/js/sections/showcase-collection.js")
    open(os.path.join(OUT, f"collection-{lang}.html"), "w", encoding="utf-8").write(html)
print("ok")
