/**
 * Smart store features: compare tray + side-by-side view, recently viewed, scent finder,
 * "most ordered" toast. Everything is skipped when its markup is absent.
 */
const store = {
  get(k, d) {
    try {
      return JSON.parse(localStorage.getItem(k)) ?? d;
    } catch {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {}
  }
};
const sess = {
  get(k, d) {
    try {
      return JSON.parse(sessionStorage.getItem(k)) ?? d;
    } catch {
      return d;
    }
  },
  set(k, v) {
    try {
      sessionStorage.setItem(k, JSON.stringify(v));
    } catch {}
  }
};
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const safeUrl = (u) => {
  try {
    const x = new URL(u, location.href);
    return x.origin === location.origin || /^https:$/.test(x.protocol) ? x.href : "#";
  } catch {
    return "#";
  }
};

/* ============================ compare ============================ */
const CMP_KEY = "axCompare";
const CMP_MAX = 3;

function initCompare() {
  const tray = document.querySelector("[data-ax-compare-tray]");
  if (!tray) return;
  const t = tray.dataset;
  let list = store.get(CMP_KEY, []).filter((x) => x && x.url);

  const sync = () => {
    store.set(CMP_KEY, list);
    document.querySelectorAll("[data-ax-compare]").forEach((b) => {
      b.setAttribute("aria-pressed", list.some((x) => x.url === b.dataset.axCompare) ? "true" : "false");
    });
    if (!list.length) {
      tray.hidden = true;
      return;
    }
    tray.hidden = false;
    const slots = [...list.map((x) => (x.img ? `<img src="${esc(x.img)}" alt="${esc(x.name)}">` : "<i></i>"))];
    while (slots.length < 2) slots.push("<i></i>");
    tray.innerHTML = `<div class="axcmp__thumbs">${slots.join("")}</div>
      ${list.length < 2 ? `<span class="axcmp__msg">${esc(t.tPick)}</span>` : ""}
      <button type="button" class="axcmp__clear" data-cmp-clear>${esc(t.tClear)}</button>
      <button type="button" class="axcmp__go" data-cmp-go ${list.length < 2 ? "disabled" : ""}>${esc(t.tCompare)} (${list.length})</button>`;
  };

  document.addEventListener("click", (e) => {
    const b = e.target instanceof Element && e.target.closest("[data-ax-compare]");
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    const url = b.dataset.axCompare;
    const i = list.findIndex((x) => x.url === url);
    if (i >= 0) list.splice(i, 1);
    else {
      if (list.length >= CMP_MAX) list.shift();
      list.push({ url, name: b.dataset.name, img: b.dataset.img });
    }
    sync();
  }, true); // capture: runs before the card link / quick-open handlers
  tray.addEventListener("click", (e) => {
    if (e.target.closest("[data-cmp-clear]")) {
      list = [];
      sync();
    } else if (e.target.closest("[data-cmp-go]")) openCompare(list, t);
  });
  window.addEventListener("storage", (e) => {
    if (e.key === CMP_KEY) {
      list = store.get(CMP_KEY, []);
      sync();
    }
  });
  window.addEventListener("content:loaded", sync);
  sync();
}

const pageCache = new Map();
async function fetchProduct(url) {
  if (pageCache.has(url)) return pageCache.get(url);
  const p = fetch(url, { credentials: "same-origin" })
    .then((r) => (r.ok ? r.text() : Promise.reject(r.status)))
    .then((html) => {
      const doc = new DOMParser().parseFromString(html, "text/html");
      const main = doc.getElementById("product-main-section") || doc;
      const txt = (sel) => (main.querySelector(sel)?.textContent || "").replace(/\s+/g, " ").trim();
      const img = main.querySelector("img[src]")?.getAttribute("src") || "";
      return {
        name: txt("h1"),
        price: txt("[data-product-price]"),
        img,
        desc: (main.querySelector(".prose")?.textContent || "").trim().slice(0, 260),
        notes: main.querySelector("[data-sg-notes]")
      };
    });
  pageCache.set(url, p);
  return p;
}

function openCompare(list, t) {
  const view = document.createElement("div");
  view.className = "axcmp-view";
  view.setAttribute("role", "dialog");
  view.setAttribute("aria-modal", "true");
  view.setAttribute("aria-label", t.tTitle);
  view.innerHTML = `<div class="axcmp-view__panel">
      <div class="axcmp-view__head"><h2>${esc(t.tTitle)}</h2><button type="button" class="axcmp-view__close" aria-label="${esc(t.tClose)}">×</button></div>
      <div class="axcmp-view__grid">${list.map(() => '<div class="axcmp-col is-loading"></div>').join("")}</div>
    </div>`;
  document.body.appendChild(view);
  document.documentElement.style.overflow = "hidden";
  const close = () => {
    view.remove();
    document.documentElement.style.overflow = "";
    document.removeEventListener("keydown", onKey);
  };
  const onKey = (e) => e.key === "Escape" && close();
  document.addEventListener("keydown", onKey);
  view.addEventListener("click", (e) => (e.target === view || e.target.closest(".axcmp-view__close")) && close());
  view.querySelector(".axcmp-view__close").focus();

  const cols = view.querySelectorAll(".axcmp-col");
  list.forEach(async (item, i) => {
    const col = cols[i];
    let d;
    try {
      d = await fetchProduct(item.url);
    } catch {
      d = { name: item.name, price: "", img: item.img, desc: "", notes: null };
    }
    col.classList.remove("is-loading");
    col.innerHTML = `<img src="${esc(d.img || item.img)}" alt="">
      <h3>${esc(d.name || item.name)}</h3>
      ${d.price ? `<p class="axcmp-col__price">${esc(d.price)}</p>` : ""}
      ${d.desc ? `<p class="axcmp-col__label">${esc(t.tDesc)}</p><p class="axcmp-col__desc">${esc(d.desc)}</p>` : ""}
      <div data-notes-slot></div>
      <a class="axcmp-col__open" href="${esc(safeUrl(item.url))}" data-no-quick>${esc(t.tOpen)}</a>`;
    if (d.notes) col.querySelector("[data-notes-slot]").replaceWith(document.importNode(d.notes, true));
    window.dispatchEvent(new CustomEvent("content:loaded"));
  });
}

/* ============================ recently viewed ============================ */
const RV_KEY = "axRecent";
function initRecent() {
  const box = document.querySelector("[data-ax-recent]");
  if (!box) return;
  let list = store.get(RV_KEY, []).filter((x) => x && x.url);
  let current = null;
  if (box.dataset.axRecord) {
    try {
      current = JSON.parse(box.dataset.axRecord);
    } catch {}
  }
  const shown = list.filter((x) => !current || x.url !== current.url).slice(0, 10);
  if (current) {
    list = [current, ...list.filter((x) => x.url !== current.url)].slice(0, 12);
    store.set(RV_KEY, list);
  }
  if (shown.length < 2) return;
  box.innerHTML = `<div class="theme-container"><h2 class="axrv__title">${esc(box.dataset.title)}</h2>
    <ul class="axrv__row" role="list">${shown
      .map(
        (x) => `<li><a href="${esc(safeUrl(x.url))}">${x.img ? `<img src="${esc(x.img)}" alt="" loading="lazy">` : ""}<b>${esc(x.name)}</b><small>${esc(x.price)}</small></a></li>`
      )
      .join("")}</ul></div>`;
  box.hidden = false;
}

/* ============================ scent finder ============================ */
const norm = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[ً-ْ]/g, "");

function initFinder(root) {
  const items = [...(root.querySelector("[data-ax-finder-data]")?.content.children || [])].map((d) => ({
    ...d.dataset,
    hay: norm(d.dataset.text)
  }));
  if (!items.length) return;
  const steps = [...root.querySelectorAll(".axf__q")];
  const out = root.querySelector("[data-result]");
  let picks = [];

  const show = (n) => steps.forEach((s, i) => (s.hidden = i !== n));
  const finish = () => {
    const words = picks.flatMap((k) =>
      k
        .split(/[,،]/)
        .map((w) => norm(w).trim())
        .filter(Boolean)
    );
    const scored = items
      .map((it, idx) => ({ it, idx, s: words.reduce((a, w) => a + (it.hay.includes(w) ? 1 : 0), 0) }))
      .sort((a, b) => b.s - a.s || a.idx - b.idx)
      .slice(0, 3);
    steps.forEach((s) => (s.hidden = true));
    out.innerHTML = `<p class="axf__rt">${esc(root.dataset.tResult)}</p>
      <ul class="axf__picks" role="list">${scored
        .map(
          ({ it }) => `<li><a class="axf__pick" href="${esc(safeUrl(it.url))}">
            ${it.img ? `<img src="${esc(it.img)}" alt="" loading="lazy">` : ""}
            <b>${esc(it.name)}</b><small>${esc(it.price)}</small><em>${esc(root.dataset.tView)} ←</em></a></li>`
        )
        .join("")}</ul>
      <button type="button" class="axf__again">${esc(root.dataset.tAgain)}</button>`;
    out.hidden = false;
    out.querySelector(".axf__again").addEventListener("click", () => {
      picks = [];
      out.hidden = true;
      show(0);
    });
  };
  steps.forEach((s, i) =>
    s.querySelectorAll(".axf__opt").forEach((b) =>
      b.addEventListener("click", () => {
        picks[i] = b.dataset.kw || "";
        if (i + 1 < steps.length) show(i + 1);
        else finish();
      })
    )
  );
}

/* ============================ most-ordered toast ============================ */
const POP_KEY = "axPopular";
function initPopular() {
  const host = document.querySelector("[data-ax-popular-host]");
  if (!host) return;
  const src = document.querySelector("template[data-ax-popular]");
  if (src) {
    const items = [...src.content.children].map((d) => ({ ...d.dataset }));
    sess.set(POP_KEY, {
      label: src.dataset.label,
      delay: Math.max(8, Number(src.dataset.delay) || 15),
      max: Math.min(6, Number(src.dataset.max) || 3),
      items,
      shown: sess.get(POP_KEY, {}).shown || 0,
      off: sess.get(POP_KEY, {}).off || false
    });
  }
  const cfg = sess.get(POP_KEY, null);
  if (!cfg || !cfg.items?.length || cfg.off) return;
  if (/^cart/.test(document.body.dataset.template || "")) return;

  let timer;
  const hide = () => {
    host.classList.remove("is-on");
    setTimeout(() => (host.hidden = true), 400);
  };
  const tick = () => {
    const c = sess.get(POP_KEY, cfg);
    if (c.off || c.shown >= c.max) return;
    const it = c.items[c.shown % c.items.length];
    c.shown += 1;
    sess.set(POP_KEY, c);
    host.innerHTML = `<a href="${esc(safeUrl(it.url))}">${it.img ? `<img src="${esc(it.img)}" alt="">` : ""}
      <span><em>${esc(c.label)}</em><b>${esc(it.name)}</b><small>${esc(it.price)}</small></span></a>
      <button type="button" aria-label="${esc(host.dataset.tClose)}">×</button>`;
    host.hidden = false;
    requestAnimationFrame(() => host.classList.add("is-on"));
    host.querySelector("button").addEventListener("click", () => {
      const c2 = sess.get(POP_KEY, cfg);
      c2.off = true;
      sess.set(POP_KEY, c2);
      clearTimeout(timer);
      hide();
    });
    setTimeout(hide, 6000);
    timer = setTimeout(tick, c.delay * 1000);
  };
  timer = setTimeout(tick, cfg.delay * 1000);
}

/* ============================ boot ============================ */
const done = new WeakSet();
function init() {
  initCompare();
  initRecent();
  initPopular();
  document.querySelectorAll("[data-ax-finder]").forEach((el) => {
    if (done.has(el)) return;
    done.add(el);
    initFinder(el);
  });
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
else init();
