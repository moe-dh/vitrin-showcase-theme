/**
 * Listing spotlight: hovering (or keyboard-focusing) a product card swaps the big preview panel.
 * Event delegation, so AJAX-filtered grids keep working without re-binding.
 */
const desktop = () => matchMedia("(min-width: 1024px) and (hover: hover)").matches;
let current = null;
let timer = null;

function show(card) {
  const wrap = card.closest(".ax-spot-wrap");
  const spot = wrap && wrap.querySelector("[data-ax-spot]");
  if (!spot || card === current) return;
  current = card;
  wrap.querySelectorAll(".ax-card.is-spot").forEach((c) => c.classList.remove("is-spot"));
  card.classList.add("is-spot");
  const d = card.dataset;
  const img = spot.querySelector("[data-spot-img]");
  const set = () => {
    if (d.spotImg) img.src = d.spotImg;
    img.alt = d.spotName || "";
    spot.querySelector("[data-spot-name]").textContent = d.spotName || "";
    spot.querySelector("[data-spot-price]").textContent = d.spotPrice || "";
    spot.querySelector("[data-spot-desc]").textContent = d.spotDesc || "";
    spot.querySelectorAll("[data-spot-link]").forEach((a) => (a.href = d.spotUrl || a.href));
  };
  img.classList.add("is-swap");
  clearTimeout(timer);
  timer = setTimeout(() => {
    set();
    const done = () => img.classList.remove("is-swap");
    if (img.complete) requestAnimationFrame(done);
    else img.addEventListener("load", done, { once: true });
  }, 140);
  // warm the cache for snappy swaps
  if (d.spotImg) new Image().src = d.spotImg;
}

function pick(e) {
  if (!desktop() || !(e.target instanceof Element)) return;
  const card = e.target.closest(".ax-spot-wrap [data-product-card]");
  if (card) show(card);
}

document.addEventListener("mouseover", pick);
document.addEventListener("focusin", pick);
window.addEventListener("content:loaded", () => (current = null));
