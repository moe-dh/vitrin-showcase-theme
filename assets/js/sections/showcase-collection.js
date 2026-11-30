/**
 * Color-shift collection (sections/showcase-collection.jinja)
 * - Pointer devices: a card takes its color as the pointer comes near it (not only on hover).
 * - Touch devices: the card closest to the middle of the screen takes its color while scrolling.
 * Pure progressive enhancement: without JS, :hover and :focus-visible still work.
 */
const ROOT = "[data-showcase-collection]";
const NEAR_PX = 56;
const ready = new WeakSet();

function initCollection(root) {
  if (ready.has(root)) return;
  ready.add(root);
  const cards = [...root.querySelectorAll("[data-scol-card]")];
  if (!cards.length) return;

  const setNear = (target) => cards.forEach((c) => c.classList.toggle("is-near", c === target));

  const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  if (canHover) {
    let frame = 0;
    root.addEventListener("pointermove", (e) => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        let best = null;
        let bestDist = Infinity;
        for (const card of cards) {
          const r = card.getBoundingClientRect();
          const dx = Math.max(r.left - e.clientX, 0, e.clientX - r.right);
          const dy = Math.max(r.top - e.clientY, 0, e.clientY - r.bottom);
          const d = Math.hypot(dx, dy);
          if (d < bestDist) {
            bestDist = d;
            best = card;
          }
        }
        setNear(bestDist <= NEAR_PX ? best : null);
      });
    });
    root.addEventListener("pointerleave", () => setNear(null));
    return;
  }

  // Touch: the card whose centre is closest to the middle of the screen takes its color.
  let ticking = false;
  const pick = () => {
    ticking = false;
    const mid = window.innerHeight / 2;
    let best = null;
    let bestDist = Infinity;
    for (const card of cards) {
      const r = card.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) continue;
      const d = Math.abs((r.top + r.bottom) / 2 - mid);
      if (d < bestDist) {
        bestDist = d;
        best = card;
      }
    }
    setNear(best && bestDist < window.innerHeight * 0.35 ? best : null);
  };
  const onScroll = () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(pick);
    }
  };
  // Only listen while the section is on screen
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([en]) => {
      if (en.isIntersecting) {
        window.addEventListener("scroll", onScroll, { passive: true });
        pick();
      } else {
        window.removeEventListener("scroll", onScroll);
        setNear(null);
      }
    }).observe(root);
  } else {
    window.addEventListener("scroll", onScroll, { passive: true });
  }
}

export function initShowcaseCollections(scope = document) {
  scope.querySelectorAll(ROOT).forEach(initCollection);
}

function boot() {
  initShowcaseCollections();
  window.addEventListener("content:loaded", () => initShowcaseCollections());
  if ("MutationObserver" in window) {
    new MutationObserver((records) => {
      for (const r of records)
        for (const n of r.addedNodes)
          if (n.nodeType === 1 && (n.matches?.(ROOT) || n.querySelector?.(ROOT))) return initShowcaseCollections();
    }).observe(document.body, { childList: true, subtree: true });
  }
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();
