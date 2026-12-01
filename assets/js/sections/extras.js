/**
 * Extra sections: stories viewer, coupon copy + days left, shop-the-look hotspots.
 * No dependencies; each part is skipped when its markup is absent.
 */
const ready = new WeakSet();

/* ---------------- stories ---------------- */
function initStories(root) {
  const data = [...(root.querySelector("[data-ax-story-data]")?.content.children || [])].map((d) => ({ ...d.dataset }));
  if (!data.length) return;
  let i = 0;
  let timer = null;
  let view = null;

  const close = () => {
    clearTimeout(timer);
    view?.remove();
    view = null;
    document.documentElement.style.overflow = "";
  };

  const show = (k) => {
    if (k < 0) k = 0;
    if (k >= data.length) return close();
    i = k;
    clearTimeout(timer);
    const s = data[i];
    const frame = view.querySelector(".axs-view__frame");
    frame.querySelector(".axs-view__media")?.remove();
    let media;
    if (s.video) {
      media = document.createElement("video");
      media.src = s.video;
      media.autoplay = true;
      media.muted = true;
      media.playsInline = true;
      media.poster = s.src;
      media.addEventListener("ended", () => show(i + 1));
    } else {
      media = document.createElement("img");
      media.src = s.src;
      media.alt = s.label || "";
    }
    media.className = "axs-view__media";
    frame.prepend(media);
    const cta = view.querySelector(".axs-view__cta");
    if (s.url) {
      cta.href = s.url;
      cta.hidden = false;
    } else cta.hidden = true;
    view.querySelectorAll(".axs-view__bars b").forEach((b, n) => {
      b.style.transition = "none";
      b.style.width = n < i ? "100%" : "0";
    });
    const bar = view.querySelectorAll(".axs-view__bars b")[i];
    const dur = s.video ? 15000 : 5000;
    requestAnimationFrame(() => {
      bar.style.transition = `width ${dur}ms linear`;
      bar.style.width = "100%";
    });
    if (!s.video) timer = setTimeout(() => show(i + 1), dur);
  };

  const open = (k) => {
    view = document.createElement("div");
    view.className = "axs-view";
    view.setAttribute("role", "dialog");
    view.setAttribute("aria-modal", "true");
    view.innerHTML = `<div class="axs-view__frame">
        <div class="axs-view__bars">${data.map(() => "<i><b></b></i>").join("")}</div>
        <button type="button" class="axs-view__close" aria-label="×">×</button>
        <button type="button" class="axs-view__nav axs-view__nav--prev" aria-label="‹"></button>
        <button type="button" class="axs-view__nav axs-view__nav--next" aria-label="›"></button>
        <a class="axs-view__cta" hidden>${root.dataset.shop || "تسوّق الآن"}</a>
      </div>`;
    document.body.appendChild(view);
    document.documentElement.style.overflow = "hidden";
    view.querySelector(".axs-view__close").addEventListener("click", close);
    view.querySelector(".axs-view__nav--prev").addEventListener("click", () => show(i - 1));
    view.querySelector(".axs-view__nav--next").addEventListener("click", () => show(i + 1));
    view.addEventListener("click", (e) => e.target === view && close());
    document.addEventListener("keydown", function esc(e) {
      if (!view) return document.removeEventListener("keydown", esc);
      if (e.key === "Escape") close();
    });
    show(k);
  };

  root.querySelectorAll("[data-ax-story]").forEach((b) => b.addEventListener("click", () => open(Number(b.dataset.axStory))));
}

/* ---------------- coupons ---------------- */
function initCoupons(root) {
  root.querySelectorAll("[data-ax-copy]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const code = btn.dataset.axCopy;
      try {
        await navigator.clipboard.writeText(code);
      } catch {
        const t = document.createElement("textarea");
        t.value = code;
        document.body.appendChild(t);
        t.select();
        document.execCommand("copy");
        t.remove();
      }
      const small = btn.querySelector("small");
      const was = small.textContent;
      small.textContent = btn.dataset.copied || "✓";
      btn.classList.add("is-copied");
      setTimeout(() => {
        small.textContent = was;
        btn.classList.remove("is-copied");
      }, 1800);
    });
  });
  root.querySelectorAll("[data-ax-ends]").forEach((card) => {
    const end = new Date(`${card.dataset.axEnds}T23:59:59`);
    const out = card.querySelector("[data-ax-left]");
    if (!out || isNaN(end)) return;
    const days = Math.ceil((end - new Date()) / 86400000);
    if (days < 0) card.remove();
    else out.textContent = days <= 1 ? root.dataset.tToday || "" : (root.dataset.tDays || "%s").replace("%s", days);
  });
}

/* ---------------- shop the look ---------------- */
function initLook(root) {
  const dots = [...root.querySelectorAll("[data-ax-dot]")];
  const closeAll = () =>
    dots.forEach((d) => {
      d.setAttribute("aria-expanded", "false");
      d.nextElementSibling.hidden = true;
    });
  dots.forEach((d) =>
    d.addEventListener("click", (e) => {
      e.stopPropagation();
      const open = d.getAttribute("aria-expanded") === "true";
      closeAll();
      if (!open) {
        d.setAttribute("aria-expanded", "true");
        d.nextElementSibling.hidden = false;
      }
    })
  );
  document.addEventListener("click", (e) => !root.contains(e.target) && closeAll());
}

function init() {
  const run = (sel, fn) =>
    document.querySelectorAll(sel).forEach((el) => {
      if (ready.has(el)) return;
      ready.add(el);
      fn(el);
    });
  run("[data-ax-stories]", initStories);
  run("[data-ax-coupons]", initCoupons);
  run("[data-ax-look]", initLook);
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
else init();
window.addEventListener("content:loaded", init);
if ("MutationObserver" in window)
  new MutationObserver(() => init()).observe(document.documentElement, { childList: true, subtree: true });

/* ---------------- header touches ---------------- */
(function headerFx() {
  const run = () => {
    const wrap = document.querySelector(".ax-header-wrap");
    if (!wrap || wrap.dataset.fx) return;
    wrap.dataset.fx = "1";
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        wrap.classList.toggle("is-scrolled", window.scrollY > 12);
        ticking = false;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    // mark the current page in the main menu
    const here = decodeURI(location.pathname).replace(/\/$/, "") || "/";
    wrap.querySelectorAll(".ax-nav a[href]").forEach((a) => {
      try {
        const p = decodeURI(new URL(a.href, location.href).pathname).replace(/\/$/, "") || "/";
        if (p === here) a.setAttribute("aria-current", "page");
      } catch {}
    });
    // bump the cart counter when it changes
    wrap.querySelectorAll("[data-cart-badge]").forEach((b) => {
      let last = b.textContent.trim();
      new MutationObserver(() => {
        const now = b.textContent.trim();
        if (now === last) return;
        last = now;
        b.classList.remove("is-bump");
        void b.offsetWidth;
        b.classList.add("is-bump");
      }).observe(b, { childList: true, characterData: true, subtree: true });
    });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run);
  else run();
})();
