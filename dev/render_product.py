"""Render the customizer (stage + controls) on a mock product page for local testing.
The platform parts (option list, custom field, cart) are simulated in dev/mock-platform.js,
following the markup in docs/headless/*.md. The real theme bundle (assets/dist/theme.js) runs on top."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from render import env_for, OUT

def native_options(lang):
    body = "لون الزجاجة" if lang == "ar" else "Bottle color"
    cap = "لون الغطاء" if lang == "ar" else "Cap color"
    size = "الحجم" if lang == "ar" else "Size"
    bodies = [("Amber", "#B07A3B"), ("Rose", "#C98A94"), ("Smoke", "#4A4E57"), ("Emerald", "#2F6B52"), ("Clear", "#D9DCD6")]
    caps = ["Gold", "Black", "Silver"]
    sizes = ["50 ml", "100 ml"]
    def li(v, active, swatch=None):
        sw = f'<span class="product-options__swatch" style="background-color:{swatch}"></span><span class="product-options__item-text product-options__item-text--sr">{v}</span>' if swatch else f'<span class="product-options__item-text">{v}</span>'
        cls = "product-options__item" + (" product-options__item--color" if swatch else "") + (" active" if active else "")
        return f'<li value="{v}" onclick="productOptionListItemClicked(event)" class="{cls}">{sw}</li>'
    def group(i, name, items):
        return f'<div class="product-options__group" index="{i}"><label class="product-options__label">{name}</label><ul name="{name}" index="{i}" class="product-options__list">{"".join(items)}</ul></div>'
    return ('<input id="product-parent-id" type="hidden" value="100" />'
        '<div id="product-variants-options" class="product-options product-options--list">'
        + group(0, body, [li(v, i == 0, c) for i, (v, c) in enumerate(bodies)])
        + group(1, cap, [li(v, i == 0) for i, v in enumerate(caps)])
        + group(2, size, [li(v, False) for v in sizes])
        + '</div>')

def custom_field(lang):
    label = "النقش" if lang == "ar" else "Engraving"
    return (f'<div class="custom-field custom-field--text" id="product-custom-user-input-fields">'
            f'<label class="custom-field__label" for="cf-1">{label}</label>'
            f'<input id="cf-1" name="{label}" data-type="TEXT" class="custom-field__input" maxlength="20" oninput="productOptionInputChanged(event)" /></div>'
            f'<div class="custom-field custom-field--text"><label class="custom-field__label" for="cf-2">{"ملاحظة" if lang=="ar" else "Note"}</label>'
            f'<input id="cf-2" name="note" data-type="TEXTAREA" class="custom-field__input" oninput="productOptionInputChanged(event)" /></div>')

for lang in ("ar", "en"):
    env = env_for(lang)
    product = {"id": 100, "slug": "oud-bottle", "name": "زجاجة عطر مخصصة" if lang == "ar" else "Custom perfume bottle",
               "formatted_price": "320 SAR", "formatted_sale_price": None}
    dz = {"base_image": "/dev/fixtures/dz-base.png", "back_image": "/dev/fixtures/dz-back.png",
          "layer1_option": "لون الزجاجة" if lang == "ar" else "Bottle color", "layer1_image": "/dev/fixtures/dz-layer-body.png",
          "layer2_option": "", "layer2_image": "/dev/fixtures/dz-layer-cap.png",
          "blend": "multiply", "engraving_field": "النقش" if lang == "ar" else "Engraving", "engraving_max": 14,
          "engraving_y": 72, "engraving_x": 50, "engraving_size": 4, "engraving_color": "#FFF8EE"}
    settings = {"customizer_heading": "", "customizer_intro": ("اختر لون الزجاجة والغطاء والحجم، وأضف نقشك الخاص." if lang == "ar" else "Pick the bottle, cap and size, then add your own engraving."),
                "customizer_engraving_placeholder": "", "customizer_tilt_enabled": True, "customizer_stage_background": "",
                "customizer_colors": [{"name": "Gold", "color": "#C9A55A"}, {"name": "Black", "color": "#1E1E1E"}, {"name": "Silver", "color": "#B8BCC2"}]}
    ctx = dict(product=product, dz=dz, settings=settings)
    stage = env.get_template("components/customizer/stage.jinja").render(**ctx)
    controls = env.get_template("components/customizer/controls.jinja").render(**ctx)
    d = "rtl" if lang == "ar" else "ltr"
    add = "أضف للسلة" if lang == "ar" else "Add to cart"
    html = f"""<!doctype html><html lang="{lang}" dir="{d}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>:root{{--font-family: system-ui, sans-serif; --background:#fff; --foreground:#0B0A09; --primary:#0B0A09; --primary-foreground:#fff; --secondary:#F6F5F4; --muted:#545352; --border:#B5B5B5; --radius:4px}} body{{margin:0;font-family:var(--font-family);background:var(--background)}}</style>
<link rel="stylesheet" href="/assets/styles.css">
<script src="/dev/mock-platform.js"></script></head>
<body data-template="product_details">
<section class="px-4 pb-6 md:px-16 md:pb-16 pt-6"><div class="theme-container">
<div id="product-main-section" class="grid grid-cols-1 gap-6 sm:grid-cols-2">
  <div class="product-gallery-column">{stage}</div>
  <div class="product-details-column flex flex-col gap-4">
    <h1 class="text-2xl font-semibold">{product['name']}</h1>
    <span data-product-price class="text-xl">{product['formatted_price']}</span>
    {controls}
    <form id="product-form" class="space-y-4">
      <input type="hidden" name="product_id" id="product-id" value="101" />
      {custom_field(lang)}
      <div class="dz-native" data-dz-native hidden>{native_options(lang)}</div>
      <div data-in-stock class="flex items-center gap-2"><button type="button" data-add-to-cart-form="product-form" data-success-text="✓" class="btn btn-filled btn-lg flex-1">{add}</button></div>
    </form>
  </div>
</div></div></section>
<script defer src="/assets/dist/theme.js"></script></body></html>"""
    open(os.path.join(OUT, f"product-{lang}.html"), "w", encoding="utf-8").write(html)
print("ok")
