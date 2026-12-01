/**
 * Quick open: a click on any product link outside the product's own page area opens the
 * existing quick-view modal instead of navigating. The phone/browser Back button closes
 * the modal and keeps the shopper where they were. Ctrl/Cmd/middle clicks still open a tab.
 * Turned off by the merchant via body[data-quick-open="0"].
 */
const MODAL_ID = "product-quick-view-modal";
let pushed = false;
let lastPointer = false;

function productHref(a) {
  if (!a || !a.href || a.target === "_blank" || a.hasAttribute("download")) return null;
  let url;
  try {
    url = new URL(a.href, location.href);
  } catch {
    return null;
  }
  if (url.origin !== location.origin) return null;
  // /products/<slug> (optionally prefixed by a language segment), never the /products listing itself
  if (!/\/products\/[^/]+\/?$/.test(decodeURI(url.pathname))) return null;
  return url.pathname + url.search;
}

function onClick(e) {
  if (document.body.dataset.quickOpen === "0") return;
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target instanceof Element ? e.target.closest("a[href]") : null;
  if (!a) return;
  // leave header/footer menus, the modal's own "full page" link and the product page's main area alone
  if (a.closest(`#${MODAL_ID}, header, footer, nav, #product-main-section, [data-no-quick]`)) return;
  const href = productHref(a);
  const qv = window.quickViewManager;
  if (!href || !qv || !document.getElementById(MODAL_ID)) return;
  e.preventDefault();
  qv.open(null, href);
  if (!pushed) {
    history.pushState({ axQuick: true }, "", location.href);
    pushed = true;
  }
}

function init() {
  document.addEventListener("pointerdown", () => (lastPointer = true), true);
  document.addEventListener("keydown", () => (lastPointer = false), true);
  document.addEventListener("click", onClick);
  window.addEventListener("popstate", () => {
    if (!pushed) return;
    pushed = false;
    window.quickViewManager?.close();
  });
  document.getElementById(MODAL_ID)?.addEventListener("close", () => {
    // the dialog hands focus back to the tapped card; drop it after a pointer tap so no ring is drawn
    if (lastPointer) requestAnimationFrame(() => document.activeElement?.closest?.("[data-product-card], main")?.contains(document.activeElement) && document.activeElement.blur());
    if (!pushed) return;
    pushed = false;
    history.back();
  });
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
else init();
