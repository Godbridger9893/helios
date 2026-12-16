/* Ambient motion: everything here runs without the visitor doing anything. */
(() => {
"use strict";
const D = window.HELIOS, HX = window.HX;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
const rnd = a => a[Math.random() * a.length | 0];
const watch = (el, fn) => new IntersectionObserver(es => es.forEach(e => fn(e.isIntersecting)), { threshold: .25 }).observe(el);

/* orbiting domain keys in the hero */
$("#orbit").innerHTML = D.domains.map((d, i) => `<b style="--i:${i}"><span>${d.k}</span></b>`).join("");

/* marquee bands: drift on their own, speed up and narrow with scroll */
const bands = $$(".band").map((el, i) => {
  const inn = $(".band-in", el); inn.innerHTML += inn.innerHTML;
  return { inn, x: 0, dir: i % 2 ? 1 : -1, half: 1, wd: 125 };
});
const sizeBands = () => bands.forEach(b => (b.half = b.inn.scrollWidth / 2));
addEventListener("resize", sizeBands); addEventListener("load", sizeBands);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(sizeBands);
sizeBands();

/* hero deck: values change by themselves */
const pools = [["16 zones", "Left half", "Thirds", "Centre"], ["62%", "58%", "Muted", "64%"], ["72%", "Dark", "Light", "80%"], ["Shelf: 3", "Shelf: 4", "Copied"], ["Playing", "Paused", "Next track"], ["Wi‑Fi", "Bluetooth on", "Studio 5G"], ["84%", "Awake 1 h", "Charging"], ["25:00", "24:10", "Deep work"]];
const cells = $$("#deck .cell:not(.wide)");
setInterval(() => {
  if (document.hidden || scrollY > innerHeight) return;
  const i = Math.random() * cells.length | 0, v = $(":scope > span", cells[i]);
  v.textContent = rnd(pools[i]); cells[i].classList.remove("tick"); void cells[i].offsetWidth; cells[i].classList.add("tick");
}, 1700);

/* command bar types by itself until someone uses it */
let barVis = false, barUser = false, qi = 0, ci = 0, hold = 0;
const queries = ["dark", "snap", "mute", "wi", "awake", "timer", "thirds", "shelf"];
watch($("#command"), v => (barVis = v));
HX.barIn.addEventListener("focus", () => { if (!barUser) { barUser = true; HX.barIn.value = ""; HX.drawBar(); } });
setInterval(() => {
  if (!barVis || barUser || document.hidden) return;
  if (hold > 0) { hold--; return; }
  const q = queries[qi % queries.length];
  if (ci <= q.length) { HX.barIn.value = q.slice(0, ci++); HX.drawBar(); if (ci > q.length) hold = 9; }
  else { ci = 0; qi++; }
}, 170);

/* chords play by themselves until someone presses a key */
let keysVis = false, keysUser = false, step = 0, dom = null;
const keysEl = $("#keys");
watch(keysEl, v => (keysVis = v));
keysEl.addEventListener("click", e => { if (e.isTrusted) keysUser = true; }, true);
addEventListener("keydown", e => { if (!keysUser && e.isTrusted && e.key.length === 1 && !(e.target.matches && e.target.matches("input,textarea"))) { keysUser = true; HX.setDom(null); } }, true);
setInterval(() => {
  if (!keysVis || keysUser || document.hidden || window.__film) return;
  if (step++ % 2 === 0) { dom = rnd(D.domains).k; HX.setDom(dom); }
  else HX.fire(dom, rnd(D.atlas[dom]));
}, 1500);

/* numbers count up when their card arrives */
$$(".fact b").forEach(b => {
  const txt = b.textContent, n = parseFloat(txt); if (isNaN(n)) return;
  const suf = txt.replace(/^[\d.]+/, ""), dec = (txt.split(".")[1] || "").replace(/\D/g, "").length;
  new IntersectionObserver((es, o) => es.forEach(e => {
    if (!e.isIntersecting) return; o.disconnect(); const t0 = performance.now();
    const run = t => { const k = Math.min(1, (t - t0) / 1400), v = n * (1 - Math.pow(1 - k, 3)); b.textContent = v.toFixed(dec) + suf; if (k < 1) requestAnimationFrame(run); else b.textContent = txt; };
    requestAnimationFrame(run);
  }), { threshold: .6 }).observe(b);
});

/* magnetic liquid-glass buttons + pointer-tracked specular caustic refraction */
document.addEventListener("pointermove", e => {
  const surf = e.target.closest && e.target.closest(".btn,.glass");
  if (surf) {
    const r = surf.getBoundingClientRect();
    surf.style.setProperty("--mx", `${(e.clientX - r.left).toFixed(1)}px`);
    surf.style.setProperty("--my", `${(e.clientY - r.top).toFixed(1)}px`);
    if (surf.classList.contains("btn")) {
      surf.style.translate = `${((e.clientX - r.left - r.width / 2) * .18).toFixed(2)}px ${((e.clientY - r.top - r.height / 2) * .24).toFixed(2)}px`;
      surf._mag = true;
    }
  }
}, { passive: true });
document.addEventListener("pointerout", e => { const b = e.target.closest && e.target.closest(".btn"); if (b && b._mag && !b.contains(e.relatedTarget)) { b.style.translate = ""; b._mag = false; } });

/* per-frame hook from the main loop */
window.HXtick = (t, vel) => {
  const av = Math.min(60, Math.abs(vel));
  for (const b of bands) {
    const r = b.inn.parentNode.getBoundingClientRect(); if (r.bottom < -50 || r.top > innerHeight + 50) continue;
    b.x += b.dir * (.6 + av * .55);
    if (b.x <= -b.half) b.x += b.half; if (b.x > 0) b.x -= b.half;
    b.inn.style.transform = `translate3d(${b.x.toFixed(1)}px,0,0) skewX(${(-vel * .25 * b.dir).toFixed(2)}deg)`;
    const wd = Math.round(125 - av * 1.1); if (wd !== b.wd) { b.wd = wd; b.inn.style.fontVariationSettings = `"wght" 800,"wdth" ${wd}`; }
  }
};
})();
