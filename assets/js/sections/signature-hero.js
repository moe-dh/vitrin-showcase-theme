/**
 * Signature Hero (sections/signature-hero.jinja) — orbit · noir · gallery
 * No dependencies. Respects prefers-reduced-motion and body[data-motion].
 */
const ROOT = "[data-signature-hero]";
const done = new WeakSet();

const motionOff = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.body.dataset.motion === "off";
const isRtl = (el) => getComputedStyle(el).direction === "rtl";

function magnet(scope) {
  if (!window.matchMedia("(hover: hover)").matches) return;
  scope.querySelectorAll(".sg-magnet").forEach((b) => {
    b.addEventListener("pointermove", (e) => {
      const r = b.getBoundingClientRect();
      b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.25}px, ${(e.clientY - r.top - r.height / 2) * 0.35}px)`;
    });
    b.addEventListener("pointerleave", () => (b.style.transform = ""));
  });
}

/* ------------------------------ ORBIT ------------------------------ */
function initOrbit(root) {
  const stage = root.querySelector("[data-sg-orbit]");
  const items = [...root.querySelectorAll("[data-sg-item]")];
  const panels = [...root.querySelectorAll("[data-sg-panel]")];
  const dots = [...root.querySelectorAll("[data-sg-dot]")];
  const word = root.querySelector("[data-sg-word]");
  const cta = root.querySelector("[data-sg-cta]");
  const n = items.length;
  if (!stage || !n) return;
  // at most 7 positions around the ring; the rest wait behind
  const slots = Math.max(n, 5) > 7 ? 7 : Math.max(n, 5);
  const step = (Math.PI * 2) / slots;
  let cur = 0;
  let timer = null;

  const radius = () => Math.min(stage.clientWidth * 0.4, 520);

  function place() {
    const R = radius();
    const dir = isRtl(stage) ? -1 : 1;
    items.forEach((el, i) => {
      let d = (((i - cur) % n) + n) % n;
      if (d > n / 2) d -= n;
      const th = d * step;
      const hidden = Math.abs(d) > 2;
      const z = Math.cos(th);
      const x = Math.sin(th) * R * dir;
      const s = 0.4 + 0.6 * ((z + 1) / 2) ** 1.6;
      el.style.transform = `translate3d(${x}px, ${(1 - z) * -20}px, 0) scale(${s})`;
      el.style.zIndex = String(Math.round(z * 10) + 10);
      el.style.opacity = hidden ? "0" : z < -0.3 ? "0.3" : "1";
      el.style.pointerEvents = hidden ? "none" : "";
    });
  }

  function go(k) {
    cur = k;
    const a = ((k % n) + n) % n;
    place();
    items.forEach((el, i) => {
      el.classList.toggle("is-on", i === a);
      el.tabIndex = i === a ? 0 : -1;
    });
    panels.forEach((p, i) => (p.hidden = i !== a));
    dots.forEach((d, i) => d.classList.toggle("is-on", i === a));
    stage.style.setProperty("--sg-bg", items[a].dataset.color || "#3a2f25");
    if (word) word.textContent = items[a].dataset.word || "";
    if (cta) cta.href = items[a].href;
  }

  const next = () => go(cur + 1);
  const prev = () => go(cur - 1);
  root.querySelector("[data-sg-next]")?.addEventListener("click", () => (stop(), next()));
  root.querySelector("[data-sg-prev]")?.addEventListener("click", () => (stop(), prev()));

  stage.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const fwd = (e.key === "ArrowLeft") === isRtl(stage);
    stop();
    fwd ? next() : prev();
    e.preventDefault();
  });

  // swipe; a click on a side product brings it to the front instead of opening it
  let sx = null;
  let moved = false;
  stage.addEventListener("pointerdown", (e) => {
    sx = e.clientX;
    moved = false;
  });
  stage.addEventListener("pointermove", (e) => {
    if (sx !== null && Math.abs(e.clientX - sx) > 10) moved = true;
    const r = stage.getBoundingClientRect();
    stage.style.setProperty("--mx", `${e.clientX - r.left}px`);
    stage.style.setProperty("--my", `${e.clientY - r.top}px`);
  });
  stage.addEventListener("pointerup", (e) => {
    if (sx !== null && Math.abs(e.clientX - sx) > 40) {
      stop();
      const fwd = e.clientX < sx !== isRtl(stage);
      fwd ? next() : prev();
    }
    sx = null;
  });
  stage.addEventListener(
    "click",
    (e) => {
      const it = e.target.closest("[data-sg-item]");
      if (moved) {
        e.preventDefault();
        return;
      }
      if (it && !it.classList.contains("is-on")) {
        e.preventDefault();
        stop();
        const i = items.indexOf(it);
        const a = ((cur % n) + n) % n;
        let d = i - a;
        if (d > n / 2) d -= n;
        if (d < -n / 2) d += n;
        go(cur + d);
      }
    },
    true
  );

  function stop() {
    clearInterval(timer);
    timer = null;
  }
  function start() {
    if (root.dataset.autoplay === "true" && !motionOff() && n > 1 && !timer) timer = setInterval(next, 4500);
  }
  stage.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && stop());
  stage.addEventListener("pointerleave", (e) => e.pointerType === "mouse" && start());
  new IntersectionObserver(([en]) => (en.isIntersecting ? start() : stop())).observe(stage);
  if ("ResizeObserver" in window) new ResizeObserver(place).observe(stage);

  items.forEach((el) => (el.style.transition = "none"));
  go(0);
  stage.getBoundingClientRect();
  items.forEach((el) => (el.style.transition = ""));
}

/* --------------------------- SCENT NOTES (any page) --------------------------- */
function initNotes(notes) {
  if (notes.dataset.ready) return;
  notes.dataset.ready = "1";
  const tabs = [...notes.querySelectorAll("[data-tier]")];
  const show = (tier) => {
    tabs.forEach((t) => t.setAttribute("aria-selected", t.dataset.tier === tier ? "true" : "false"));
    notes.querySelectorAll("[data-tier-panel]").forEach((p) => {
      const on = p.dataset.tierPanel === tier;
      p.hidden = !on;
      p.classList.remove("is-on");
      if (on) requestAnimationFrame(() => requestAnimationFrame(() => p.classList.add("is-on")));
    });
  };
  tabs.forEach((t) => t.addEventListener("click", () => show(t.dataset.tier)));
  if (!tabs[0]) return;
  // fill the bars when the block scrolls into view
  new IntersectionObserver(([e], o) => {
    if (e.isIntersecting) {
      show(tabs[0].dataset.tier);
      o.disconnect();
    }
  }, { threshold: 0.3 }).observe(notes);
}

/* ------------------------------ NOIR ------------------------------ */
function initNoir(root) {
  // smoke
  const cv = root.querySelector("[data-sg-smoke]");
  if (!cv || motionOff()) return;
  const ctx = cv.getContext("2d");
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let W = 0;
  let H = 0;
  const size = () => {
    W = cv.width = cv.offsetWidth * dpr;
    H = cv.height = cv.offsetHeight * dpr;
  };
  size();
  window.addEventListener("resize", size);
  const count = window.matchMedia("(max-width: 640px)").matches ? 22 : 38;
  const spawn = () => ({
    x: W * (0.2 + Math.random() * 0.6),
    y: H + 40,
    r: (40 + Math.random() * 90) * dpr,
    vx: (Math.random() - 0.5) * 0.4,
    vy: -(0.4 + Math.random() * 0.7) * dpr,
    life: 0
  });
  const parts = Array.from({ length: count }, () => {
    const p = spawn();
    p.y = Math.random() * H;
    p.life = Math.random() * 400;
    return p;
  });
  let visible = true;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(cv);
  (function loop() {
    requestAnimationFrame(loop);
    if (!visible || document.hidden) return;
    ctx.clearRect(0, 0, W, H);
    for (const p of parts) {
      p.x += p.vx + Math.sin(p.life / 60) * 0.3;
      p.y += p.vy;
      p.life++;
      p.r *= 1.0015;
      const k = Math.min(1, p.life / 120) * Math.max(0, 1 - (H - p.y) / (H * 1.05));
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
      g.addColorStop(0, `rgba(230,215,190,${0.06 * k})`);
      g.addColorStop(1, "rgba(230,215,190,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      if (p.y < -p.r) Object.assign(p, spawn());
    }
  })();
}

/* ------------------------------ GALLERY ------------------------------ */
function initGallery(root) {
  const strip = root.querySelector("[data-sg-strip]");
  const cards = [...root.querySelectorAll("[data-sg-card]")];
  const title = root.querySelector("[data-sg-reveal]");

  if (title) {
    title.querySelectorAll("span").forEach((s, i) => (s.style.transitionDelay = `${i * 90}ms`));
    new IntersectionObserver(([e], o) => {
      if (e.isIntersecting) {
        title.classList.add("is-in");
        o.disconnect();
      }
    }, { threshold: 0.4 }).observe(title);
  }

  if (strip) {
    new IntersectionObserver(([e], o) => {
      if (e.isIntersecting) {
        cards.forEach((c, i) => setTimeout(() => c.classList.add("is-in"), i * 110));
        o.disconnect();
      }
    }, { threshold: 0.15 }).observe(strip);

    // touch: the card nearest the centre pops out
    if (window.matchMedia("(hover: none)").matches) {
      const pick = () => {
        const mid = window.innerWidth / 2;
        let best = null;
        let bd = Infinity;
        cards.forEach((c) => {
          const r = c.getBoundingClientRect();
          const d = Math.abs(r.left + r.width / 2 - mid);
          if (d < bd) {
            bd = d;
            best = c;
          }
        });
        cards.forEach((c) => c.classList.toggle("is-focus", c === best));
      };
      strip.addEventListener("scroll", () => requestAnimationFrame(pick), { passive: true });
      pick();
    }

    // mouse drag to scroll; a drag never opens a product
    let down = false;
    let sx = 0;
    let sl = 0;
    let dragged = false;
    strip.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse") return;
      down = true;
      dragged = false;
      sx = e.clientX;
      sl = strip.scrollLeft;
    });
    window.addEventListener("pointerup", () => (down = false));
    strip.addEventListener("pointermove", (e) => {
      if (!down) return;
      if (Math.abs(e.clientX - sx) > 6) dragged = true;
      strip.scrollLeft = sl - (e.clientX - sx);
    });
    strip.addEventListener("click", (e) => dragged && e.preventDefault(), true);
  }

  // marquee: speed follows scroll velocity
  const rows = [...root.querySelectorAll("[data-sg-marquee]")];
  if (!rows.length || motionOff()) return;
  let x = 0;
  let v = 1;
  let last = window.scrollY;
  let visible = true;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(root);
  (function loop() {
    requestAnimationFrame(loop);
    if (!visible || document.hidden) return;
    const dy = window.scrollY - last;
    last = window.scrollY;
    v += (1 + Math.abs(dy) * 0.35 - v) * 0.08;
    rows.forEach((r) => {
      const w = r.scrollWidth / 2 || 1;
      const pos = Number(r.dataset.sgMarquee) > 0 ? -(x % w) : (x % w) - w;
      r.style.transform = `translateX(${pos}px)`;
    });
    x += v;
  })();
}

function init(scope = document) {
  scope.querySelectorAll("[data-sg-notes]").forEach(initNotes);
  scope.querySelectorAll(ROOT).forEach((root) => {
    if (done.has(root)) return;
    done.add(root);
    const style = root.dataset.signatureHero;
    if (style === "orbit") initOrbit(root);
    else if (style === "noir") initNoir(root);
    else initGallery(root);
    magnet(root);
  });
}

function boot() {
  document.querySelectorAll("[data-ax-year]").forEach((el) => (el.textContent = String(new Date().getFullYear())));
  init();
  window.addEventListener("content:loaded", () => init());
  if ("MutationObserver" in window) {
    new MutationObserver((recs) => {
      for (const r of recs)
        for (const nd of r.addedNodes)
          if (nd.nodeType === 1 && (nd.matches?.(ROOT) || nd.querySelector?.(ROOT))) return init();
    }).observe(document.body, { childList: true, subtree: true });
  }
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();
