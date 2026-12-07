/**
 * Listing "display stand": on desktop, clicking a product's image flies it onto the stand beside the
 * grid instead of leaving the page. The stand's buttons open the quick view. Event delegation,
 * registered in the capture phase so it runs before the quick-open handler.
 */
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
let current = null;

function fill(spot, d) {
  const img = spot.querySelector("[data-spot-img]");
  if (d.spotImg) img.src = d.spotImg;
  img.alt = d.spotName || "";
  spot.querySelector("[data-spot-name]").textContent = d.spotName || "";
  spot.querySelector("[data-spot-price]").textContent = d.spotPrice || "";
  spot.querySelector("[data-spot-desc]").textContent = d.spotDesc || "";
  spot.querySelectorAll("[data-spot-link]").forEach((a) => d.spotUrl && (a.href = d.spotUrl));
  const hint = spot.querySelector(".ax-spot__hint");
  if (hint) hint.hidden = true;
}

function place(card) {
  const wrap = card.closest(".ax-spot-wrap");
  const spot = wrap && wrap.querySelector("[data-ax-spot]");
  if (!spot || card === current) return false;
  current = card;
  wrap.querySelectorAll(".ax-card.is-spot").forEach((c) => c.classList.remove("is-spot"));
  card.classList.add("is-spot");
  const d = card.dataset;
  const caseEl = spot.querySelector("[data-spot-case]");
  const img = spot.querySelector("[data-spot-img]");
  const from = card.querySelector("a img");
  if (d.spotImg) new Image().src = d.spotImg;

  if (reduced() || !from) {
    fill(spot, d);
    return true;
  }
  // fly a copy of the card image onto the stand
  const a = from.getBoundingClientRect();
  const b = caseEl.getBoundingClientRect();
  const fly = from.cloneNode();
  fly.className = "ax-fly";
  Object.assign(fly.style, { left: a.left + "px", top: a.top + "px", width: a.width + "px", height: a.height + "px" });
  document.body.appendChild(fly);
  img.classList.add("is-swap");
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const sx = b.width / a.width;
      const sy = b.height / a.height;
      fly.style.transformOrigin = "0 0";
      fly.style.transform = `translate(${b.left - a.left}px, ${b.top - a.top}px) scale(${sx}, ${sy})`;
      fly.style.borderRadius = "999px 999px 18px 18px";
      fly.style.opacity = "0";
    })
  );
  setTimeout(() => {
    fill(spot, d);
    const done = () => {
      img.classList.remove("is-swap");
      caseEl.classList.remove("is-landed");
      void caseEl.offsetWidth;
      caseEl.classList.add("is-landed");
    };
    if (img.complete) requestAnimationFrame(done);
    else img.addEventListener("load", done, { once: true });
  }, 520);
  setTimeout(() => fly.remove(), 900);
  return true;
}

document.addEventListener(
  "click",
  (e) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
    if (!(e.target instanceof Element)) return;
    const link = e.target.closest(".ax-spot-wrap [data-product-card] > a:first-child");
    if (!link || e.target.closest("button")) return;
    const card = link.closest("[data-product-card]");
    const spot = card.closest(".ax-spot-wrap").querySelector("[data-ax-spot]");
    if (!spot || !spot.offsetParent) return;
    e.preventDefault();
    e.stopPropagation();
    // already on the stand: second click opens the quick view
    if (!place(card) && window.quickViewManager) {
      window.quickViewManager.open(null, new URL(link.href, location.href).pathname);
    }
  },
  true
);
window.addEventListener("content:loaded", () => (current = null));

// keep the pinned stand just under the sticky header
function headH() {
  const h = document.querySelector(".ax-header-wrap");
  if (h) document.documentElement.style.setProperty("--ax-head", h.getBoundingClientRect().height + "px");
}
headH();
window.addEventListener("resize", headH, { passive: true });
window.addEventListener("scroll", headH, { passive: true });
