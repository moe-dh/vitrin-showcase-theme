/**
 * Interactive product hero (sections/showcase-hero.jinja)
 *
 * - Centre product large, side products scaled down (scale from section settings)
 * - Section background follows the active product's color (data-sh-color)
 * - Large faded word, counter, progress bar, arrows, keyboard, swipe/drag, autoplay
 * - RTL aware: "next" goes towards the reading direction
 *
 * No dependencies. Self-initialising; safe to call init more than once.
 */

const ROOT = "[data-showcase-hero]";
const instances = new WeakMap();
const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function pad(n) {
  return String(n).padStart(2, "0");
}

function createHero(root) {
  const stage = root.querySelector("[data-sh-stage]");
  const items = [...root.querySelectorAll("[data-sh-item]")];
  const n = items.length;
  if (!stage || n === 0) return null;

  const words = [...root.querySelectorAll(".sh__bigword")];
  const panels = [...root.querySelectorAll("[data-sh-panel]")];
  const ctas = [...root.querySelectorAll("[data-sh-cta]")];
  const current = root.querySelector("[data-sh-current]");
  const progress = root.querySelector("[data-sh-progress]");
  const prevBtn = root.querySelector("[data-sh-prev]");
  const nextBtn = root.querySelector("[data-sh-next]");
  const delay = parseInt(root.dataset.autoplay || "0", 10);
  const autoplay = delay > 0 && n > 1 && !reduceMotion();
  const isRtl = () => getComputedStyle(root).direction === "rtl";

  let active = 0;
  let positions = items.map(() => 0);
  let dragX = 0;
  let timer = null;
  let paused = false;
  let inView = true;

  root.style.setProperty("--sh-autoplay", `${delay}ms`);

  /** Signed distance of item i from the active one, wrapped around the loop. */
  function relPos(i) {
    let p = (((i - active) % n) + n) % n;
    if (p > n / 2) p -= n;
    return p;
  }

  function layout() {
    const w = items[0].offsetWidth || 1;
    const side = parseFloat(getComputedStyle(root).getPropertyValue("--sh-side")) || 0.5;
    const gap = w * 0.08;
    const dir = isRtl() ? -1 : 1;

    items.forEach((item, i) => {
      const p = relPos(i);
      const abs = Math.abs(p);
      const x = p === 0 ? 0 : Math.sign(p) * (w / 2 + (w * side) / 2 + gap + (abs - 1) * (w * side + gap));
      const scale = p === 0 ? 1 : side;

      // An item that wraps from one end to the other jumps instead of sliding across.
      const wrapped = Math.abs(p - positions[i]) > 1;
      if (wrapped) item.style.transition = "none";

      item.style.transform = `translate3d(${x * dir + dragX}px, 0, 0) scale(${scale})`;
      item.style.opacity = abs <= 2 ? "1" : "0";
      item.style.zIndex = String(10 - abs);
      item.style.visibility = abs <= 2 ? "visible" : "hidden";
      item.dataset.pos = String(p);
      if (abs <= 3) {
        const img = item.querySelector("img[data-sh-src]");
        if (img) {
          img.src = img.dataset.shSrc;
          img.removeAttribute("data-sh-src");
        }
      }
      item.tabIndex = p === 0 ? 0 : -1;
      item.setAttribute("aria-hidden", p === 0 ? "false" : "true");

      if (wrapped) {
        item.getBoundingClientRect(); // flush so the jump is not animated
        item.style.transition = "";
      }
      positions[i] = p;
    });
  }

  function fitWords() {
    const max = root.clientWidth * 0.96;
    words.forEach((w) => {
      w.style.setProperty("--sh-fit", "1");
      const width = w.scrollWidth;
      if (width > max) w.style.setProperty("--sh-fit", String(Math.max(0.35, max / width)));
    });
  }

  function syncContent() {
    const color = items[active].dataset.shColor;
    if (color) root.style.setProperty("--sh-bg", color);

    const toggle = (list, attrHidden) =>
      list.forEach((el) => {
        const on = Number(el.dataset.shIndex) === active;
        el.toggleAttribute("data-active", on);
        if (attrHidden) el.hidden = !on;
        else el.setAttribute("aria-hidden", on ? "false" : "true");
      });
    toggle(words, false);
    toggle(panels, false);
    toggle(ctas, true);

    if (current) current.textContent = pad(active + 1);
  }

  function go(index) {
    active = ((index % n) + n) % n;
    dragX = 0;
    layout();
    syncContent();
    restart();
  }

  const next = () => go(active + 1);
  const prev = () => go(active - 1);

  // ---------- Autoplay ----------
  function stop() {
    clearTimeout(timer);
    timer = null;
    progress?.classList.remove("is-running");
  }

  function restart() {
    stop();
    if (!autoplay || paused || !inView || document.hidden) return;
    if (progress) {
      progress.getBoundingClientRect();
      progress.classList.add("is-running");
    }
    timer = setTimeout(next, delay);
  }

  function setPaused(value) {
    paused = value;
    root.classList.toggle("is-paused", value);
    if (value) stop();
    else restart();
  }

  // ---------- Buttons & keyboard ----------
  nextBtn?.addEventListener("click", next);
  prevBtn?.addEventListener("click", prev);

  root.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const forward = (e.key === "ArrowRight") !== isRtl();
    forward ? next() : prev();
    e.preventDefault();
  });

  // ---------- Drag / swipe ----------
  let startX = 0;
  let startY = 0;
  let pointerId = null;
  let dragging = false;
  let suppressClick = false;

  stage.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || n < 2) return;
    pointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    dragging = false;
    suppressClick = false;
  });

  stage.addEventListener("pointermove", (e) => {
    if (e.pointerId !== pointerId) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (!dragging) {
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 8) {
        pointerId = null; // vertical scroll, let the page handle it
        return;
      }
      if (Math.abs(dx) < 8) return;
      dragging = true;
      stage.setPointerCapture(e.pointerId);
      stage.classList.add("is-dragging");
      stop();
    }
    dragX = dx;
    layout();
  });

  function endDrag(e) {
    if (e.pointerId !== pointerId) return;
    pointerId = null;
    if (!dragging) return;
    dragging = false;
    suppressClick = true;
    stage.classList.remove("is-dragging");
    const threshold = Math.min(80, items[0].offsetWidth * 0.2);
    const dx = dragX;
    dragX = 0;
    if (Math.abs(dx) > threshold) {
      const forward = dx < 0 !== isRtl();
      forward ? next() : prev();
    } else {
      layout();
      restart();
    }
  }

  stage.addEventListener("pointerup", endDrag);
  stage.addEventListener("pointercancel", endDrag);

  // Side product click = bring it to the centre; centre product click = open it.
  stage.addEventListener(
    "click",
    (e) => {
      const item = e.target.closest("[data-sh-item]");
      if (suppressClick) {
        suppressClick = false;
        e.preventDefault();
        return;
      }
      if (item && item.dataset.pos !== "0") {
        e.preventDefault();
        go(Number(item.dataset.shIndex));
      }
    },
    true
  );

  // ---------- Pause when not useful ----------
  root.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && setPaused(true));
  root.addEventListener("pointerleave", (e) => e.pointerType === "mouse" && setPaused(false));
  root.addEventListener("focusin", () => setPaused(true));
  root.addEventListener("focusout", (e) => !root.contains(e.relatedTarget) && setPaused(false));

  const onVisibility = () => (document.hidden ? stop() : restart());
  document.addEventListener("visibilitychange", onVisibility);

  const io =
    "IntersectionObserver" in window
      ? new IntersectionObserver(([entry]) => {
          inView = entry.isIntersecting;
          inView ? restart() : stop();
        })
      : null;
  io?.observe(root);

  const ro = "ResizeObserver" in window ? new ResizeObserver(() => { layout(); fitWords(); }) : null;
  ro?.observe(stage);

  // First paint without animating items into place.
  items.forEach((item) => (item.style.transition = "none"));
  layout();
  syncContent();
  fitWords();
  document.fonts?.ready?.then(fitWords);
  stage.getBoundingClientRect();
  items.forEach((item) => (item.style.transition = ""));
  root.classList.add("is-ready");
  restart();

  return {
    go,
    next,
    prev,
    destroy() {
      stop();
      io?.disconnect();
      ro?.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    }
  };
}

export function initShowcaseHeroes(scope = document) {
  scope.querySelectorAll(ROOT).forEach((root) => {
    if (instances.has(root)) return;
    const instance = createHero(root);
    if (instance) instances.set(root, instance);
  });
}

function boot() {
  initShowcaseHeroes();
  window.addEventListener("content:loaded", () => initShowcaseHeroes());

  // Theme editor re-renders sections in place: pick up new heroes as they appear.
  if ("MutationObserver" in window) {
    new MutationObserver((records) => {
      for (const r of records) {
        for (const node of r.addedNodes) {
          if (node.nodeType === 1 && (node.matches?.(ROOT) || node.querySelector?.(ROOT))) {
            initShowcaseHeroes();
            return;
          }
        }
      }
    }).observe(document.body, { childList: true, subtree: true });
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}
