/**
 * "Design it yourself" product customizer
 *
 * Markup: components/customizer/stage.jinja + components/customizer/controls.jinja
 *
 * How it stays wired to Zid:
 * - The platform renders the real option list (ul[name] > li[value] with onclick
 *   productOptionListItemClicked) inside #product-form, hidden behind [data-dz-native].
 * - Our controls are built from that markup; picking one clicks the matching platform <li>,
 *   so the platform resolves the variant and calls window.productOptionsChanged.
 * - Engraving writes into the platform's own custom input field (oninput =
 *   productOptionInputChanged), so the text travels with the order.
 * - Add to cart stays the theme's button (zid.cart.addProduct({ form_id: 'product-form' })).
 *
 * No dependencies.
 */

const norm = (s) => (s || "").toString().replace(/\s+/g, " ").trim().toLowerCase();

function isTransparent(c) {
  return !c || c === "transparent" || /rgba?\(\s*0,\s*0,\s*0,\s*0\s*\)/.test(c);
}

function cssColor(value) {
  return value && window.CSS && CSS.supports("color", value) ? value : null;
}

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "text") node.textContent = v;
    else if (k === "style") node.setAttribute("style", v);
    else node.setAttribute(k, v === true ? "" : v);
  }
  children.forEach((c) => c && node.append(c));
  return node;
}

/** Read option groups from the platform markup (list style, with <select> fallback). */
function readNativeGroups(form) {
  return [...form.querySelectorAll(".product-options__group")].map((group, index) => {
    const list = group.querySelector("ul[name]");
    const select = group.querySelector("select");
    const labelEl = group.querySelector(".product-options__label");
    let label = "";
    if (labelEl) {
      const clone = labelEl.cloneNode(true);
      clone.querySelector("[data-selected-option-value]")?.remove();
      label = clone.textContent.trim();
    }
    const name = list?.getAttribute("name") || select?.getAttribute("name") || label || `#${index + 1}`;

    let choices = [];
    if (list) {
      choices = [...list.querySelectorAll("li[value]")].map((li) => {
        const swatch = li.querySelector(".product-options__swatch");
        const bg = swatch ? getComputedStyle(swatch).backgroundColor : "";
        return {
          value: li.getAttribute("value"),
          swatch: isTransparent(bg) ? null : bg,
          isColor: li.classList.contains("product-options__item--color"),
          disabled: li.hasAttribute("disabled") || /disabled|unavailable|out-of-stock/.test(li.className),
          active: li.classList.contains("active")
        };
      });
    } else if (select) {
      choices = [...select.options]
        .filter((o) => o.value)
        .map((o) => ({ value: o.value, swatch: null, isColor: false, disabled: o.disabled, active: o.selected }));
    }
    return { index, name, label: label || name, choices };
  });
}

function findNativeGroup(form, index) {
  return form.querySelectorAll(".product-options__group")[index] || null;
}

/** Select a value in the platform's markup the same way a shopper would. */
function selectNative(form, groupIndex, value) {
  const group = findNativeGroup(form, groupIndex);
  if (!group) return;
  const li = [...group.querySelectorAll("li[value]")].find((x) => x.getAttribute("value") === value);
  if (li) {
    if (!li.classList.contains("active")) li.click();
    return;
  }
  const select = group.querySelector("select");
  if (select && select.value !== value) {
    select.value = value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
    select.dispatchEvent(new Event("input", { bubbles: true }));
  }
}

function findEngravingField(form, wanted) {
  const fields = [
    ...form.querySelectorAll(
      'input[data-type="TEXT"], textarea[data-type="TEXTAREA"], .custom-field input[type="text"], .custom-field textarea'
    )
  ];
  if (!fields.length) return null;
  if (wanted) {
    const w = norm(wanted);
    const byName = fields.find((f) => {
      const label = f.id ? form.querySelector(`label[for="${CSS.escape(f.id)}"]`) : null;
      return norm(f.name) === w || norm(label?.textContent).replace("*", "").trim() === w;
    });
    if (byName) return byName;
  }
  return fields[0];
}

function createCustomizer(root) {
  const form = document.getElementById("product-form");
  const stage = document.querySelector("[data-dz-stage]");
  if (!form || !stage) return null;

  let cfg = {};
  try {
    cfg = JSON.parse(root.querySelector("[data-dz-config]")?.textContent || "{}");
  } catch (e) {
    console.warn("[Customizer] invalid config", e);
  }
  const colorMap = cfg.colors || {};
  const i18n = cfg.i18n || {};

  const groupsHost = root.querySelector("[data-dz-groups]");
  const summaryList = root.querySelector("[data-dz-summary-list]");
  const priceEl = root.querySelector("[data-dz-price]");
  const warnEl = root.querySelector("[data-dz-warn]");
  const caption = stage.querySelector("[data-dz-caption]");
  const piece = stage.querySelector("[data-dz-piece]");
  const viewport = stage.querySelector("[data-dz-viewport]");
  const layers = [...stage.querySelectorAll("[data-dz-layer]")];

  const groups = readNativeGroups(form);
  const state = new Map(); // groupIndex -> selected value

  // ---------- Colors ----------
  function colorFor(choice) {
    return choice.swatch || cssColor(colorMap[norm(choice.value)]) || cssColor(choice.value) || null;
  }

  const isColorGroup = (g) =>
    g.choices.length > 0 && (g.choices.some((c) => c.isColor) || g.choices.every((c) => colorFor(c)));

  // Which option drives which layer: by name, else the n-th color group.
  const colorGroups = groups.filter(isColorGroup);
  const layerGroup = new Map();
  layers.forEach((layer, i) => {
    const wanted = norm(layer.dataset.dzOption);
    const g =
      (wanted && groups.find((x) => norm(x.name) === wanted || norm(x.label) === wanted)) || colorGroups[i] || null;
    if (g) layerGroup.set(layer, g);
  });
  const drivesLayer = (g) => [...layerGroup.values()].includes(g);

  function paintLayers() {
    let first = null;
    layers.forEach((layer) => {
      const g = layerGroup.get(layer);
      if (!g) return;
      const value = state.get(g.index) ?? g.choices[0]?.value;
      const choice = g.choices.find((c) => c.value === value);
      const color = (choice && colorFor(choice)) || "#9a9a9a";
      const flood = stage.querySelector(`[data-dz-flood="${layer.dataset.dzLayer}"]`);
      flood?.setAttribute("flood-color", color);
      if (!first) first = color;
    });
    if (first) stage.style.setProperty("--dz-tint", first);
  }

  // ---------- Controls ----------
  function renderGroups() {
    groupsHost.replaceChildren();
    groups.forEach((g) => {
      const asColor = isColorGroup(g) || drivesLayer(g);
      const meta = el("span", { class: "dz-group__meta", "data-dz-meta": g.index });
      const head = el("div", { class: "dz-group__head" }, [
        el("span", { class: "dz-group__label", id: `dz-g${g.index}`, text: g.label }),
        meta
      ]);
      const choices = el("div", {
        class: asColor ? "dz-choices dz-choices--swatches" : "dz-choices",
        role: "radiogroup",
        "aria-labelledby": `dz-g${g.index}`
      });
      g.choices.forEach((c) => {
        const color = colorFor(c);
        const swatch = asColor && color;
        const btn = el(
          "button",
          {
            type: "button",
            role: "radio",
            class: swatch ? "dz-swatch" : "dz-chip",
            style: swatch ? `--c: ${color}` : null,
            "aria-label": swatch ? c.value : null,
            title: swatch ? c.value : null,
            "aria-checked": "false",
            "data-value": c.value,
            disabled: c.disabled || null,
            text: swatch ? null : c.value
          },
          []
        );
        btn.addEventListener("click", () => choose(g, c.value));
        choices.append(btn);
      });
      // Arrow keys move within a radiogroup
      choices.addEventListener("keydown", (e) => {
        if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
        const btns = [...choices.querySelectorAll("button:not([disabled])")];
        const i = btns.indexOf(document.activeElement);
        if (i < 0) return;
        const rtl = getComputedStyle(choices).direction === "rtl";
        const fwd = e.key === "ArrowDown" || e.key === (rtl ? "ArrowLeft" : "ArrowRight");
        const next = btns[(i + (fwd ? 1 : -1) + btns.length) % btns.length];
        next.focus();
        next.click();
        e.preventDefault();
      });
      groupsHost.append(el("div", { class: "dz-group", "data-dz-group": g.index }, [head, choices]));
    });
  }

  function syncControls() {
    groups.forEach((g) => {
      const value = state.get(g.index);
      const wrap = groupsHost.querySelector(`[data-dz-group="${g.index}"]`);
      if (!wrap) return;
      let anyChecked = false;
      wrap.querySelectorAll("[data-value]").forEach((b) => {
        const on = b.dataset.value === value;
        anyChecked ||= on;
        b.setAttribute("aria-checked", on ? "true" : "false");
        b.tabIndex = on ? 0 : -1;
      });
      if (!anyChecked) {
        const firstBtn = wrap.querySelector("[data-value]:not([disabled])");
        if (firstBtn) firstBtn.tabIndex = 0;
      }
      wrap.querySelector("[data-dz-meta]").textContent = value || "";
      wrap.classList.remove("is-missing");
    });
  }

  function choose(g, value, fromNative = false) {
    state.set(g.index, value);
    syncControls();
    paintLayers();
    renderSummary();
    hideWarn();
    if (!fromNative) selectNative(form, g.index, value);
  }

  // ---------- Engraving ----------
  const engraving = root.querySelector("[data-dz-engraving]");
  const engravingInput = root.querySelector("[data-dz-engraving-input]");
  const engravingCount = root.querySelector("[data-dz-engraving-count]");
  const engravingPreview = stage.querySelector("[data-dz-engrave-preview]");
  const nativeField = findEngravingField(form, cfg.engravingField);
  let engravingLabel = i18n.engraving || "Engraving";

  if (nativeField && engraving && engravingInput) {
    const label = nativeField.id ? form.querySelector(`label[for="${CSS.escape(nativeField.id)}"]`) : null;
    engravingLabel = (label?.textContent || nativeField.name || engravingLabel).replace("*", "").trim();
    root.querySelector("[data-dz-engraving-label]").textContent = engravingLabel;
    const nativeMax = nativeField.maxLength > 0 ? nativeField.maxLength : Infinity;
    const max = Math.min(cfg.engravingMax || 16, nativeMax);
    engravingInput.maxLength = max;
    engravingInput.required = nativeField.required;
    engravingInput.value = nativeField.value || "";
    (nativeField.closest(".custom-field") || nativeField).setAttribute("hidden", "");
    engraving.hidden = false;

    const update = () => {
      const v = engravingInput.value;
      nativeField.value = v;
      // The platform field has an inline oninput="productOptionInputChanged(event)"; that function is not
      // always defined on the storefront, so only fire "input" when it exists (the form value is what
      // zid.cart.addProduct reads either way).
      if (typeof window.productOptionInputChanged === "function") {
        nativeField.dispatchEvent(new Event("input", { bubbles: true }));
      }
      nativeField.dispatchEvent(new Event("change", { bubbles: true }));
      if (engravingPreview) engravingPreview.textContent = v;
      if (engravingCount) engravingCount.textContent = `${v.length}/${max}`;
      renderSummary();
    };
    engravingInput.addEventListener("input", update);
    update();
  }

  // ---------- Summary ----------
  function renderSummary() {
    summaryList.replaceChildren();
    const parts = [];
    groups.forEach((g) => {
      const v = state.get(g.index);
      if (v) parts.push(v);
      summaryList.append(el("dt", { text: g.label }), el("dd", { text: v || "—" }));
    });
    const text = engravingInput && !engraving.hidden ? engravingInput.value.trim() : "";
    if (text) {
      summaryList.append(el("dt", { text: engravingLabel }), el("dd", { text: `“${text}”` }));
    }
    if (caption) caption.textContent = parts.join(" · ");
  }

  // ---------- Warnings / validation ----------
  function showWarn(msg) {
    if (!warnEl) return;
    warnEl.textContent = msg;
    warnEl.hidden = false;
  }
  function hideWarn() {
    if (warnEl) warnEl.hidden = true;
  }

  document.addEventListener(
    "click",
    (e) => {
      const btn = e.target.closest("[data-add-to-cart-form='product-form'], [data-buy-now-form='product-form']");
      if (!btn) return;
      const missing = groups.find((g) => g.choices.length && !state.get(g.index));
      const needsText = engravingInput?.required && !engraving.hidden && !engravingInput.value.trim();
      if (!missing && !needsText) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (missing) {
        const wrap = groupsHost.querySelector(`[data-dz-group="${missing.index}"]`);
        wrap?.classList.add("is-missing");
        showWarn((i18n.selectRequired || "Please choose %s").replace("%s", missing.label));
        wrap?.querySelector("button:not([disabled])")?.focus();
      } else {
        showWarn((i18n.selectRequired || "Please choose %s").replace("%s", engravingLabel));
        engravingInput.focus();
      }
    },
    true
  );

  // ---------- Variant updates from the platform ----------
  const previous = window.productOptionsChanged;
  window.productOptionsChanged = function (selectedProduct) {
    if (typeof previous === "function") previous.apply(this, arguments);
    if (!selectedProduct) {
      showWarn(i18n.unavailable || "This combination is unavailable");
      return;
    }
    hideWarn();
    if (priceEl) priceEl.textContent = selectedProduct.formatted_sale_price || selectedProduct.formatted_price || priceEl.textContent;
  };

  // The platform may re-render or re-mark its options (availability): mirror its state.
  const native = form.querySelector("[data-dz-native]");
  if (native && "MutationObserver" in window) {
    let queued = false;
    new MutationObserver(() => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        readNativeGroups(form).forEach((ng) => {
          const g = groups[ng.index];
          if (!g) return;
          const active = ng.choices.find((c) => c.active);
          if (active && state.get(g.index) !== active.value) choose(g, active.value, true);
          ng.choices.forEach((c) => {
            const b = groupsHost.querySelector(`[data-dz-group="${g.index}"] [data-value="${CSS.escape(c.value)}"]`);
            if (b) b.disabled = c.disabled;
          });
        });
      });
    }).observe(native, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "disabled"] });
  }

  // ---------- Tilt & rotate ----------
  const tiltEnabled = stage.dataset.dzTilt !== "false";
  const hasBack = stage.querySelector("[data-dz-rotate]")?.dataset.hasBack === "true";
  piece.classList.toggle("has-back", hasBack);
  let rx = 0;
  let ry = 0;
  let turn = 0;
  const apply = () => {
    piece.style.transform = `rotateX(${rx}deg) rotateY(${ry + turn}deg)`;
  };

  if (tiltEnabled && viewport) {
    let start = null;
    viewport.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      start = { x: e.clientX, y: e.clientY, rx, ry, id: e.pointerId, moved: false };
    });
    viewport.addEventListener("pointermove", (e) => {
      if (!start || e.pointerId !== start.id) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (!start.moved) {
        if (Math.abs(dx) < 4 && Math.abs(dy) < 4) return;
        if (e.pointerType !== "mouse" && Math.abs(dy) > Math.abs(dx)) {
          start = null; // vertical swipe = page scroll
          return;
        }
        start.moved = true;
        viewport.setPointerCapture(e.pointerId);
        piece.classList.add("is-dragging");
        stage.querySelector("[data-dz-hint]")?.classList.add("is-hidden");
      }
      ry = Math.max(-40, Math.min(40, start.ry + dx * 0.35));
      rx = Math.max(-25, Math.min(25, start.rx - dy * 0.25));
      apply();
    });
    const end = (e) => {
      if (!start || e.pointerId !== start.id) return;
      start = null;
      piece.classList.remove("is-dragging");
      rx = 0;
      ry = 0;
      apply();
    };
    viewport.addEventListener("pointerup", end);
    viewport.addEventListener("pointercancel", end);
  } else {
    stage.querySelector("[data-dz-hint]")?.remove();
  }

  stage.querySelector("[data-dz-rotate]")?.addEventListener("click", () => {
    turn += hasBack ? 180 : 360;
    apply();
  });
  stage.querySelector("[data-dz-reset]")?.addEventListener("click", () => {
    rx = 0;
    ry = 0;
    turn = hasBack ? Math.round(turn / 360) * 360 : turn;
    apply();
  });

  // ---------- Pin the preview below the sticky site header ----------
  const siteHeader = document.querySelector("body .sticky.top-0");
  if (siteHeader) {
    const syncHeader = () => document.documentElement.style.setProperty("--header-h", `${siteHeader.offsetHeight}px`);
    syncHeader();
    if ("ResizeObserver" in window) new ResizeObserver(syncHeader).observe(siteHeader);
  }

  // ---------- Start ----------
  groups.forEach((g) => {
    const active = g.choices.find((c) => c.active);
    if (active) state.set(g.index, active.value);
  });
  renderGroups();
  syncControls();
  paintLayers();
  renderSummary();
  root.classList.add("is-ready");

  return { groups, state };
}

function boot() {
  const root = document.querySelector("[data-dz]");
  if (!root || root.dataset.dzReady) return;
  root.dataset.dzReady = "true";
  window.zidCustomizer = createCustomizer(root);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}
