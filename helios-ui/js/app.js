(() => {
"use strict";
const D = window.HELIOS;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const pad = n => String(n).padStart(2, "0");
const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
const FINE = matchMedia("(pointer: fine)").matches;
const wide = matchMedia("(min-width: 821px)");
const root = document.documentElement;
const mouse = { x: innerWidth / 2, y: innerHeight * .3, active: false, moved: true, t: -1e5 };
const P = { x: innerWidth / 2, y: innerHeight * .3, active: false, ghost: false }; /* effective pointer: the mouse, or a wandering ghost when idle */
let vel = 0, docP = 0, dayOrb = null;
const chord = (d, k) => `<span class="chord"><kbd>${d}</kbd><kbd>${k}</kbd></span>`;
const all = D.domains.flatMap(d => D.atlas[d.k].map(([k, name, desc]) => ({ d: d.k, dn: d.name, k, name, desc })));
const slider = (id, label, val, min = 0, max = 100) =>
  `<div class="row"><label for="${id}">${label}</label><input type="range" id="${id}" min="${min}" max="${max}" value="${val}"><output for="${id}" id="${id}-o">${val}</output></div>`;
const sw = (id, label, on, meta = "") =>
  `<div class="row"><span id="${id}-l">${label}</span><small id="${id}-m">${meta}</small><button type="button" role="switch" id="${id}" aria-checked="${on}" aria-labelledby="${id}-l"></button></div>`;
const pressOne = (group, btn) => $$("button", group).forEach(b => b.setAttribute("aria-pressed", b === btn));

/* ---------- build content ---------- */
$("#deck").innerHTML = D.domains.map(d => `<div class="cell"><b><span>${d.name}</span><span>${d.k}</span></b><span>${d.read}</span></div>`).join("") +
  `<div class="cell wide"><em>Bar ready. Press a domain key.</em><em id="now" class="mono"></em></div>`;
const tick = () => { const n = new Date(); $("#now").textContent = pad(n.getHours()) + ":" + pad(n.getMinutes()); };
tick(); setInterval(tick, 20000);

const man = $("#manifesto");
man.innerHTML = man.textContent.trim().split(/\s+/).map(w => `<span>${w}</span>`).join(" ");
const manWords = $$("span", man);

const scatter = [[-60, -42, -24], [0, -72, 12], [60, -42, 20], [-76, 0, -14], [0, 0, 0], [76, 0, 16], [-60, 46, 18], [0, 76, -10], [60, 46, -22]];
const order = [...D.domains.slice(0, 4), null, ...D.domains.slice(4)];
$("#asm").innerHTML = order.map((d, i) => {
  const [x, y, r] = scatter[i];
  const st = `style="--dx:${x}vw;--dy:${y}vh;--r:${r}deg"`;
  return d ? `<div class="piece glass" ${st}><small>${d.k}</small><b>${d.name}</b></div>`
           : `<div class="piece glass core" ${st}><small>Bar</small><b>Three keys</b></div>`;
}).join("");

/* domain miniatures: each mirrors a real tile in the HELIOS app */
const demos = {
  W(h) {
    h.innerHTML = `<div class="scr" data-l="halves"><i></i><i></i><i></i></div><div class="seg" role="group" aria-label="Window layout">${[["halves", "Halves"], ["thirds", "Thirds"], ["centre", "Centre"]].map((n, i) => `<button type="button" aria-pressed="${!i}" data-v="${n[0]}">${n[1]}</button>`).join("")}</div>`;
    h.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; pressOne(h, b); $(".scr", h).dataset.l = b.dataset.v; });
  },
  S(h) {
    h.innerHTML = slider("s-vol", "Volume", 62) + sw("s-mute", "Mute", false) + sw("s-mic", "Microphone off", false) + `<p class="note" id="s-note"></p>`;
    const on = id => $("#" + id).getAttribute("aria-checked") === "true";
    const say = () => { $("#s-note").textContent = on("s-mute") ? "Sound is muted." : `Volume ${$("#s-vol").value}%.` + (on("s-mic") ? " Microphone is off." : ""); };
    h.addEventListener("input", e => { $("#" + e.target.id + "-o").textContent = e.target.value; say(); });
    h.addEventListener("click", e => { const b = e.target.closest("[role=switch]"); if (!b) return; b.setAttribute("aria-checked", !on(b.id)); say(); }); say();
  },
  D(h) {
    h.innerHTML = `<div class="mini" id="d-mini"></div>` + slider("d-bri", "Brightness", 72, 10) + sw("d-dark", "Dark mode", false);
    const set = () => { const m = $("#d-mini"), dark = $("#d-dark").getAttribute("aria-checked") === "true"; m.style.filter = `brightness(${(.35 + $("#d-bri").value / 100 * .75) * (dark ? .45 : 1)})`; };
    h.addEventListener("input", e => { $("#" + e.target.id + "-o").textContent = e.target.value; set(); });
    h.addEventListener("click", e => { const b = e.target.closest("[role=switch]"); if (!b) return; b.setAttribute("aria-checked", b.getAttribute("aria-checked") !== "true"); set(); }); set();
  },
  F(h) {
    h.innerHTML = `<ul class="files" id="f-list"></ul><div class="seg"><button type="button" id="f-add">Add a file</button><button type="button" id="f-clear">Clear shelf</button></div><p class="note" id="f-note"></p>`;
    let shelf = ["brief.pdf", "hero-final.png", "budget.xlsx"], n = 0;
    const draw = () => { $("#f-list").innerHTML = shelf.length ? shelf.map(f => `<li>${f}</li>`).join("") : "<li><s>The shelf is empty.</s></li>"; $("#f-note").textContent = `${shelf.length} on the shelf. Drag them out into any app.`; };
    $("#f-add", h).onclick = () => { shelf.unshift(["notes.md", "logo.svg", "clip.mov"][n++ % 3]); shelf = shelf.slice(0, 5); draw(); };
    $("#f-clear", h).onclick = () => { shelf = []; draw(); }; draw();
  },
  M(h) {
    const tracks = [["Low Tide", "Example Artist"], ["Glasswork", "Example Artist"], ["Aerogel", "Example Artist"]];
    let i = 0, playing = true;
    h.innerHTML = `<div class="mini" style="display:grid;place-items:center;font-weight:700" id="m-now"></div><div class="seg" style="justify-content:center"><button type="button" data-c="prev">Previous</button><button type="button" data-c="play" aria-pressed="true">Pause</button><button type="button" data-c="next">Next</button></div><p class="note">Example tracks.</p>`;
    const draw = () => { $("#m-now").textContent = `${tracks[i][0]} · ${tracks[i][1]}`; const p = $("[data-c=play]", h); p.textContent = playing ? "Pause" : "Play"; p.setAttribute("aria-pressed", playing); };
    h.addEventListener("click", e => { const b = e.target.closest("[data-c]"); if (!b) return; const c = b.dataset.c; if (c === "play") playing = !playing; else { i = (i + (c === "next" ? 1 : tracks.length - 1)) % tracks.length; playing = true; } draw(); }); draw();
  },
  N(h) {
    h.innerHTML = sw("n-wifi", "Wi‑Fi", true, "Studio 5G") + sw("n-bt", "Bluetooth", true) + `<p class="note" id="n-note"></p>`;
    const on = id => $("#" + id).getAttribute("aria-checked") === "true";
    const say = () => { $("#n-note").textContent = (on("n-wifi") ? "Wi‑Fi on." : "Wi‑Fi off.") + (on("n-bt") ? " Bluetooth on." : " Bluetooth off."); $("#n-wifi-m").textContent = on("n-wifi") ? "Studio 5G" : ""; };
    h.addEventListener("click", e => { const b = e.target.closest("[role=switch]"); if (!b) return; b.setAttribute("aria-checked", !on(b.id)); say(); }); say();
  },
  P(h) {
    h.innerHTML = `<div class="batt" style="--lim:84%"><i></i></div><div class="seg" role="group" aria-label="Keep awake">${[[0, "Off"], [30, "30 min"], [60, "1 h"], [-1, "Always"]].map((a, i) => `<button type="button" data-m="${a[0]}" aria-pressed="${!i}">${a[1]}</button>`).join("")}</div><p class="note" id="p-note">84%, on battery. Sleep allowed.</p>`;
    h.addEventListener("click", e => { const b = e.target.closest("[data-m]"); if (!b) return; pressOne(h, b); const m = +b.dataset.m; $("#p-note").textContent = "84%, on battery. " + (m === 0 ? "Sleep allowed." : m < 0 ? "Staying awake until you turn it off." : `Staying awake for ${m >= 60 ? "an hour" : m + " minutes"}.`); });
  },
  Q(h) {
    h.innerHTML = `<div class="timer" id="q-time" role="timer" aria-live="off">25:00</div><div class="seg" style="justify-content:center"><button type="button" id="q-go" aria-pressed="false">Start</button><button type="button" id="q-reset" aria-pressed="false">Reset</button></div>`;
    let left = 1500, id = 0;
    const draw = () => { $("#q-time").textContent = pad(left / 60 | 0) + ":" + pad(left % 60); };
    const stop = () => { clearInterval(id); id = 0; $("#q-go").textContent = "Start"; $("#q-go").setAttribute("aria-pressed", false); };
    $("#q-go", h).addEventListener("click", () => {
      if (id) return stop();
      $("#q-go").textContent = "Pause"; $("#q-go").setAttribute("aria-pressed", true);
      id = setInterval(() => { left = Math.max(0, left - 1); draw(); if (!left) stop(); }, 1000);
    });
    $("#q-reset", h).addEventListener("click", () => { stop(); left = 1500; draw(); });
  }
};
const track = $("#track");
track.innerHTML = D.domains.map(d => `<article class="dom glass"><header><kbd>${d.k}</kbd><h3>${d.name}</h3></header><strong>${d.line}</strong><p>${d.body}</p><div class="demo" data-demo="${d.k}"></div></article>`).join("");
$$(".demo", track).forEach(h => demos[h.dataset.demo](h));

/* command bar */
const barIn = $("#bar-input"), barList = $("#bar-list"), barNote = $("#bar-note");
let barSel = 0, barHits = [];
const score = (c, q) => { const hay = (c.name + " " + c.dn + " " + c.desc).toLowerCase(); if (!q) return 1; const n = c.name.toLowerCase(); return n.startsWith(q) ? 4 : n.includes(q) ? 3 : c.dn.toLowerCase().startsWith(q) ? 2 : hay.includes(q) ? 1 : 0; };
const drawBar = () => {
  const q = barIn.value.trim().toLowerCase();
  barHits = all.map(c => [score(c, q), c]).filter(x => x[0]).sort((a, b) => b[0] - a[0]).slice(0, 5).map(x => x[1]);
  barSel = clamp(barSel, 0, Math.max(0, barHits.length - 1));
  barList.innerHTML = barHits.length ? barHits.map((c, i) => `<li role="option" id="bo-${i}" data-i="${i}" aria-selected="${i === barSel}">${chord(c.d, c.k)}<b>${c.dn} › ${c.name}</b><em>${c.desc}</em></li>`).join("") : `<li><em>No control matches. Try “dark” or “snap”.</em></li>`;
  barIn.setAttribute("aria-activedescendant", barHits.length ? "bo-" + barSel : "");
};
const runBar = i => { const c = barHits[i]; if (c) { barNote.textContent = `Demo: HELIOS would run ${c.dn} › ${c.name}.`; if (window.siteToast) window.siteToast(`${c.dn} › ${c.name}`, "ok"); } };
barIn.addEventListener("input", () => { barSel = 0; drawBar(); });
barIn.addEventListener("keydown", e => {
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); barSel = clamp(barSel + (e.key === "ArrowDown" ? 1 : -1), 0, barHits.length - 1); drawBar(); }
  else if (e.key === "Enter") { e.preventDefault(); runBar(barSel); }
});
barList.addEventListener("click", e => { const li = e.target.closest("li[data-i]"); if (!li) return; barSel = +li.dataset.i; drawBar(); runBar(barSel); });
drawBar();

/* day */
const meterNames = ["Brightness", "Volume", "Dark mode", "Keep awake"];
$("#meters").innerHTML = meterNames.map(n => `<div class="meter"><span>${n}</span><i></i><output></output></div>`).join("");
const meters = $$(".meter", $("#meters")).map(m => ({ bar: $("i", m), out: $("output", m) }));
$("#caps").innerHTML = D.day.map(s => `<li><h3>${s.name}</h3><p>${s.text}</p></li>`).join("");
const caps = $$("#caps li"), clock = $("#clock"), sky = $(".sky");

/* Sonner-style clear liquid glass toasts for interactive website demos */
window.siteToast = (msg, kind = "info") => {
  const stack = $("#site-toast"); if (!stack || !msg) return;
  const ic = kind === "ok"
    ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>'
    : kind === "warn"
      ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>'
      : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>';
  const el = document.createElement("div");
  el.className = "sn-toast"; el.dataset.kind = kind;
  el.innerHTML = `${ic}<span></span>`; el.lastElementChild.textContent = msg;
  stack.appendChild(el);
  while (stack.children.length > 3) stack.firstElementChild.remove();
  requestAnimationFrame(() => el.classList.add("on"));
  setTimeout(() => { el.classList.remove("on"); setTimeout(() => el.remove(), 260); }, 2600);
};

/* sync custom liquid glass range slider fill tracks across the whole site */
const syncRange = r => { const min = +r.min || 0, max = +r.max || 100; r.style.setProperty("--pct", (((+r.value - min) / (max - min)) * 100).toFixed(1) + "%"); };
$$("input[type=range]").forEach(r => { syncRange(r); r.addEventListener("input", () => syncRange(r)); });

/* Liquid Glass Material Lab: blur, tint, refraction, presets + 1:1 draggable optical lens */
const applyGlass = (blur, tint, sat) => {
  root.style.setProperty("--blur", blur + "px");
  root.style.setProperty("--fill", (tint / 100).toFixed(2));
  root.style.setProperty("--sat", (sat / 100).toFixed(2));
  const d = $("#density"), c = $("#clarity"), rf = $("#refract");
  if (d) { d.value = blur; $("#density-o").textContent = blur + "px"; syncRange(d); }
  if (c) { c.value = tint; $("#clarity-o").textContent = tint + "%"; syncRange(c); }
  if (rf) { rf.value = sat; $("#refract-o").textContent = sat + "%"; syncRange(rf); }
};
const GLASS_PRESETS = { crystal: [22, 18, 215], water: [10, 8, 260], ice: [34, 34, 175], smoke: [26, 12, 140] };
$("#density").addEventListener("input", e => applyGlass(+e.target.value, +($("#clarity") ? $("#clarity").value : 18), +($("#refract") ? $("#refract").value : 215)));
if ($("#clarity")) $("#clarity").addEventListener("input", e => applyGlass(+$("#density").value, +e.target.value, +$("#refract").value));
if ($("#refract")) $("#refract").addEventListener("input", e => applyGlass(+$("#density").value, +$("#clarity").value, +e.target.value));
if ($("#glass-presets")) {
  $("#glass-presets").addEventListener("click", e => {
    const b = e.target.closest("button[data-p]"); if (!b) return;
    pressOne($("#glass-presets"), b);
    const p = GLASS_PRESETS[b.dataset.p]; if (p) { applyGlass(...p); window.siteToast(`Liquid Glass: ${b.textContent}`, "ok"); }
  });
}
const lgStage = $("#lg-stage"), lgDrop = $("#lg-droplet");
if (lgStage && lgDrop) {
  let drag = false, ox = 0, oy = 0;
  const moveDrop = (cx, cy) => {
    const sr = lgStage.getBoundingClientRect(), dr = lgDrop.getBoundingClientRect();
    const padX = dr.width / 2 + 10, padY = dr.height / 2 + 10;
    const x = clamp(cx - sr.left - ox, padX, sr.width - padX);
    const y = clamp(cy - sr.top - oy, padY, sr.height - padY);
    lgDrop.style.left = x + "px"; lgDrop.style.top = y + "px";
  };
  lgDrop.addEventListener("pointerdown", e => {
    drag = true; lgDrop.classList.add("dragging"); lgDrop.setPointerCapture(e.pointerId);
    const dr = lgDrop.getBoundingClientRect();
    ox = e.clientX - (dr.left + dr.width / 2); oy = e.clientY - (dr.top + dr.height / 2);
  });
  lgDrop.addEventListener("pointermove", e => { if (drag) moveDrop(e.clientX, e.clientY); });
  const endDrop = () => { drag = false; lgDrop.classList.remove("dragging"); };
  lgDrop.addEventListener("pointerup", endDrop); lgDrop.addEventListener("pointercancel", endDrop);
}
const M = { radius: 230, mode: "spot" };
const modeNotes = { spot: "Spot: tiles flip under the pointer and close quickly.", wake: "Wake: tiles stay open and leave a long trail behind the pointer.", tide: "Tide: slow waves cross the field while the pointer still works." };
$("#mode").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; pressOne($("#mode"), b); M.mode = b.dataset.v; $("#mode-note").textContent = modeNotes[M.mode]; });
$("#radius").addEventListener("input", e => { M.radius = +e.target.value; $("#radius-o").textContent = e.target.value; });

/* chords */
const capsRow = $("#caps-row"), keylist = $("#keylist"), keyNote = $("#key-note");
capsRow.innerHTML = D.domains.map(d => `<button type="button" class="keycap glass" data-k="${d.k}" aria-pressed="false">${d.k}<small>${d.name}</small></button>`).join("");
let kd = null, keysVis = false, kdDone = false;
const setDom = k => {
  kd = k; kdDone = false; $$(".keycap", capsRow).forEach(b => b.setAttribute("aria-pressed", b.dataset.k === k));
  if (!k) { keylist.innerHTML = ""; keyNote.textContent = "Waiting for a domain key."; return; }
  const d = D.domains.find(x => x.k === k);
  keylist.innerHTML = D.atlas[k].map(c => `<div data-c="${c[0]}"><kbd>${c[0]}</kbd>${c[1]}</div>`).join("");
  keyNote.textContent = `${d.name}. Now press a control key.`;
};
const fire = (k, c) => {
  $$("div", keylist).forEach(x => x.classList.toggle("hit", x.dataset.c === c[0]));
  keyNote.textContent = `${k} ${c[0]} runs ${c[1]}. ${c[2]} Press a domain key for the next chord.`; kdDone = true;
  if (window.siteToast) window.siteToast(`${k} ${c[0]} · ${c[1]}`, "ok");
};
capsRow.addEventListener("click", e => { const b = e.target.closest(".keycap"); if (b) setDom(b.dataset.k); });
keylist.addEventListener("click", e => { const x = e.target.closest("[data-c]"); if (x && kd) fire(kd, D.atlas[kd].find(c => c[0] === x.dataset.c)); });
addEventListener("keydown", e => {
  if (!keysVis || document.body.classList.contains("app-open") || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.target.matches && e.target.matches("input,textarea,select,[contenteditable]")) return;
  const k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
  if (k === "Escape") return setDom(null);
  const hit = kd && !kdDone && D.atlas[kd].find(c => c[0] === k);
  if (hit) fire(kd, hit); else if (D.atlas[k]) setDom(k);
});

/* principles, layers, atlas, roadmap, faq */
$("#principles").innerHTML = D.principles.map((p, i) => `<div class="card glass" style="--lag:${i % 3 + 1}"><h3>${p[0]}</h3><p>${p[1]}</p></div>`).join("");
$("#layers").innerHTML = D.layers.map((l, j) => `<div class="layer glass" style="--i:${3 - j}">${l[0]}</div>`).join("");
$("#lyr").innerHTML = D.layers.map(l => `<li><b>${l[0]}</b>${l[1]}</li>`).join("");
const layerEls = $$(".layer"), lyrEls = $$("#lyr li");
$("#filters").innerHTML = `<button type="button" class="chip" data-f="" aria-pressed="true">All ${all.length}</button>` + D.domains.map(d => `<button type="button" class="chip" data-f="${d.k}" aria-pressed="false">${d.name}</button>`).join("");
$("#atlas-list").innerHTML = D.domains.map(d => `<div data-g="${d.k}"><p class="agroup">${d.k} / ${d.name} / ${d.line}</p>${D.atlas[d.k].map(c => `<div class="arow">${chord(d.k, c[0])}<h3>${c[1]}</h3><p class="react">${c[2]}</p></div>`).join("")}</div>`).join("");
$("#filters").addEventListener("click", e => {
  const b = e.target.closest(".chip"); if (!b) return; pressOne($("#filters"), b);
  $$("#atlas-list [data-g]").forEach(g => { g.hidden = !!b.dataset.f && g.dataset.g !== b.dataset.f; });
  dirty = true;
});
$("#road").innerHTML = D.road.map(r => `<li class="glass"><small>${r[0]}</small><div><h3>${r[1]}</h3><p>${r[2]}</p></div></li>`).join("");
$("#faq").innerHTML = D.faq.map(f => `<details class="glass"><summary>${f[0]}</summary><p>${f[1]}</p></details>`).join("");
$("#faq").addEventListener("toggle", () => { dirty = true; }, true);
$("#dl").addEventListener("click", e => { const a = e.target.closest("a[data-os]"); if (!a) return; e.preventDefault(); $("#dl-note").textContent = `The ${a.dataset.os} build is not linked on this page yet.`; });

/* ---------- chapters, reading time ---------- */
const chapters = $$("section[data-ch]");
$("#rail").innerHTML = chapters.map((s, i) => `<a href="#${s.id}" aria-label="${pad(i)} ${s.dataset.ch}"></a>`).join("");
chapters.forEach((c, i) => (c.dataset.n = pad(i)));
const railLinks = $$("#rail a"), where = $("#where"), leftEl = $("#left"), bar = $(".bar");
const words = $("#main").textContent.trim().split(/\s+/).length;
const totalMin = Math.max(1, Math.round(words / 200 + $$(".pin").length * .8 + 3));
let tops = [], curCh = -1;
const chapter = () => {
  const y = scrollY + innerHeight * .4, max = Math.max(1, root.scrollHeight - innerHeight), doc = clamp(scrollY / max);
  let i = 0; for (let j = 0; j < tops.length; j++) if (tops[j] <= y) i = j;
  if (i !== curCh) { curCh = i; where.textContent = `${pad(i)} / ${chapters[i].dataset.ch}`; railLinks.forEach((a, j) => a.setAttribute("aria-current", j === i)); }
  docP = doc; bar.style.setProperty("--doc", doc.toFixed(4));
  const m = Math.ceil(totalMin * (1 - doc)); leftEl.textContent = m > 0 ? `about ${m} min left` : "done";
};

/* ---------- scroll scenes ---------- */
const scenes = $$("[data-scene]").map(el => ({ el, pin: el.dataset.scene === "pin", p: -1, fn: null, vis: false }));
const on = (sel, fn) => { const s = scenes.find(x => x.el.matches(sel)); if (s) s.fn = fn; };
const hero = $("#top"), deck = $("#deck");
on("#premise", p => { const n = Math.round(clamp((p - .16) / .5) * manWords.length); manWords.forEach((w, i) => w.classList.toggle("on", i < n)); });
on("#domains", p => { track.style.transform = wide.matches && !RM ? `translate3d(${-p * Math.max(0, track.scrollWidth - innerWidth)}px,0,0)` : ""; });
on("#day", p => {
  const n = D.day.length, f = p * (n - 1), i = Math.min(n - 2, Math.floor(f)), u = f - i, a = D.day[i], b = D.day[i + 1];
  const m = Math.round(lerp(a.m, b.m, u));
  clock.textContent = pad(m / 60 | 0) + ":" + pad(m % 60);
  clock.style.setProperty("--cw", Math.round(lerp(340, 860, Math.sin(p * Math.PI))));
  clock.style.setProperty("--cd", Math.round(lerp(82, 122, p)));
  a.v.forEach((v, j) => { const x = lerp(v, b.v[j], u); meters[j].bar.style.setProperty("--v", (j >= 2 ? x : x / 100).toFixed(3)); meters[j].out.textContent = j >= 2 ? (x > .5 ? "On" : "Off") : Math.round(x) + "%"; });
  const act = Math.round(f); caps.forEach((li, j) => li.classList.toggle("on", j === act));
  dayOrb = p > 0 && p < 1 ? [10 + p * 80, 70 - Math.sin(p * Math.PI) * 50] : null;
});
on("#engine", p => { const i = Math.min(3, Math.floor(p * 4)); layerEls.forEach((l, j) => l.classList.toggle("on", j === i)); lyrEls.forEach((l, j) => l.classList.toggle("on", j === i)); });
on("#keys", () => {});
const measure = () => {
  const vh = innerHeight;
  hero.style.setProperty("--s", clamp(scrollY / vh).toFixed(4));
  for (const s of scenes) {
    const r = s.el.getBoundingClientRect();
    s.vis = r.bottom > -vh * .25 && r.top < vh * 1.25;
    if (s.el.id === "keys") keysVis = r.bottom > vh * .2 && r.top < vh * .8;
    if (!s.vis && s.p >= 0) continue;
    const p = RM ? 1 : s.pin ? clamp(-r.top / Math.max(1, r.height - vh)) : clamp((vh - r.top) / (vh + r.height));
    if (Math.abs(p - s.p) < .0004) continue;
    s.p = p;
    s.el.style.setProperty("--p", p.toFixed(4));
    s.el.style.setProperty("--e", (s.pin ? ease(p) : ease(clamp(p * 2.4))).toFixed(4));
    if (s.fn) s.fn(p);
  }
};

/* ---------- living type ---------- */
const vf = $$(".vf").map((el, n) => {
  const txt = el.textContent.trim(); el.setAttribute("aria-label", txt); if (!/^H\d$/.test(el.tagName)) el.setAttribute("role", "img");
  el.textContent = "";
  txt.split(" ").forEach((w, i, arr) => {
    const ws = document.createElement("span"); ws.className = "w"; ws.setAttribute("aria-hidden", "true");
    for (const ch of w) { const l = document.createElement("span"); l.className = "l"; l.textContent = ch; ws.appendChild(l); }
    el.appendChild(ws); if (i < arr.length - 1) el.appendChild(document.createTextNode(" "));
  });
  return { el, ls: $$(".l", el), cs: [], vis: false, seed: n * 1.7, base: +el.dataset.base || 560, wd: +el.dataset.wd || 90, amp: +el.dataset.amp || 110 };
});
const play = vf.find(v => v.el.id === "play");
$("#pw").addEventListener("input", e => { play.base = +e.target.value; $("#pw-o").textContent = e.target.value; });
$("#pd").addEventListener("input", e => { play.wd = +e.target.value; $("#pd-o").textContent = e.target.value; });
const reacts = new Set();
const io = new IntersectionObserver(es => es.forEach(e => {
  const v = vf.find(x => x.el === e.target);
  if (v) v.vis = e.isIntersecting; else if (e.isIntersecting) reacts.add(e.target); else { reacts.delete(e.target); e.target.style.removeProperty("--near"); }
}), { rootMargin: "60px" });
vf.forEach(v => io.observe(v.el)); $$(".react").forEach(el => io.observe(el));
let frameN = 0;
const type = (t, moved) => {
  const act = vf.filter(v => v.vis);
  if (frameN % 6 === 0 || moved) for (const v of act) v.cs = v.ls.map(l => { const r = l.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  for (const v of act) for (let i = 0; i < v.ls.length; i++) {
    const c = v.cs[i]; let k = 0;
    if (P.active && c) { k = clamp(1 - Math.hypot(c[0] - P.x, c[1] - P.y) / 280); k *= k; }
    const b = Math.sin(t * .0011 + i * .6 + v.seed);
    const wg = clamp(v.base + b * v.amp + k * (900 - v.base), 100, 900) | 0, wd = clamp(v.wd + b * 7 + k * 32 - Math.min(26, Math.abs(vel) * .5), 50, 140) | 0;
    v.ls[i].style.fontVariationSettings = `"wght" ${wg},"wdth" ${wd}`;
  }
};
const near = () => {
  const els = [...reacts], vals = els.map(el => {
    if (!P.active) return 0;
    const r = el.getBoundingClientRect(), dx = Math.max(r.left - P.x, 0, P.x - r.right), dy = Math.max(r.top - P.y, 0, P.y - r.bottom);
    return clamp(1 - Math.hypot(dx, dy) / 200);
  });
  els.forEach((el, i) => { const v = vals[i].toFixed(2); if (el._n !== v) { el._n = v; el.style.setProperty("--near", v); } });
};

/* ---------- mirror field ---------- */
const cv = $("#mirrors"), cx = cv.getContext("2d");
let S = 56, cols = 0, rows = 0, ang = new Float32Array(0), W = 0, H = 0;
const size = () => {
  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  W = innerWidth; H = innerHeight; S = W < 700 ? 40 : 56; cols = Math.ceil(W / S); rows = Math.ceil(H / S);
  cv.width = W * dpr; cv.height = H * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ang = new Float32Array(cols * rows); cv.style.setProperty("--tile", S + "px");
  tops = chapters.map(s => s.offsetTop);
};
const mirrors = t => {
  cx.clearRect(0, 0, W, H);
  const R = M.radius, tt = t * .001, PI = Math.PI, tide = M.mode === "tide" || P.ghost, close = M.mode === "wake" ? .012 : .05;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const i = r * cols + c, x = c * S + S / 2, y = r * S + S / 2;
    let tg = 0;
    if (P.active) { const d = Math.hypot(x - P.x, y - P.y); if (d < R) tg = PI * Math.min(1, (1 - d / R) * 1.7); }
    if (tide) { const w = Math.sin((x + y * 1.4) * .0055 - tt * .8); if (w > .92) tg = Math.max(tg, PI * (w - .92) / .08); }
    const a = (ang[i] += (tg - ang[i]) * (tg > ang[i] ? .2 : close));
    if (a < .03) continue;
    const co = Math.cos(a), w = Math.max(1, (S - 3) * Math.abs(co)), x0 = x - w / 2, y0 = y - S / 2 + 1.5;
    if (co > 0) cx.fillStyle = `hsl(206 32% ${98 - 30 * (1 - co)}%)`;
    else {
      const k = -co, h = 201 + 10 * Math.sin(x * .004 + tt * .5), l = 76 + 9 * Math.sin((x - y) * .011 + tt * 1.3) + k * 6;
      const g = cx.createLinearGradient(x0, y0, x0 + w, y0 + S);
      g.addColorStop(0, `hsl(${h} 85% ${Math.min(96, l + 22)}%)`); g.addColorStop(.55, `hsl(${h + 5} 55% ${l}%)`); g.addColorStop(1, `hsl(20 100% ${Math.min(90, l + 12)}%)`);
      cx.fillStyle = g;
    }
    cx.fillRect(x0, y0, w, S - 3);
    if (co < 0) { cx.fillStyle = "rgba(255,255,255,.6)"; cx.fillRect(x0 + w * .12, y0, w * .14, S - 3); }
  }
  for (const m of motes) {
    const mx = (((m.x + tt * m.vx) % 1) + 1) % 1 * W, my = (((m.y + tt * m.vy - scrollY * m.z * .0005) % 1) + 1) % 1 * H;
    cx.globalAlpha = m.a * (.55 + .45 * Math.sin(tt * m.f + m.x * 40)); cx.fillStyle = m.c;
    cx.beginPath(); cx.arc(mx, my, m.r, 0, 6.2832); cx.fill();
  }
  cx.globalAlpha = 1;
};
const motes = Array.from({ length: 38 }, (_, i) => ({ x: Math.random(), y: Math.random(), vx: (Math.random() - .5) * .012, vy: -.004 - Math.random() * .012, z: .3 + Math.random() * 1.6, r: 1.2 + Math.random() * 4, a: .25 + Math.random() * .45, f: .4 + Math.random() * 1.4, c: ["#8fc6ee", "#ffab82", "#2a679b"][i % 3] }));

/* ---------- pointer ---------- */
const lens = $(".lens");
let touchT = 0;
addEventListener("pointermove", e => {
  mouse.x = e.clientX; mouse.y = e.clientY; mouse.active = true; mouse.moved = true; mouse.t = performance.now();
  if (e.pointerType !== "mouse") { clearTimeout(touchT); touchT = setTimeout(() => { mouse.active = false; mouse.moved = true; }, 1400); }
  const g = e.target.closest && e.target.closest(".glass");
  if (g) { const r = g.getBoundingClientRect(); g.style.setProperty("--gx", (e.clientX - r.left) + "px"); g.style.setProperty("--gy", (e.clientY - r.top) + "px"); }
}, { passive: true });
document.addEventListener("mouseleave", () => { mouse.active = false; mouse.moved = true; });

/* ---------- loop ---------- */
let lastY = -1, dirty = true, nx = 0, ny = 0, ox = 80, oy = 38;
const orb = $(".orb");
const riseIO = new IntersectionObserver((es, o) => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); o.unobserve(e.target); } }), { threshold: .12 });
$$(".fact,.lab,.card,.road li,details,.cmd,.arow,.agroup").forEach(el => { el.classList.add("rise"); riseIO.observe(el); });
window.HX = { barIn, drawBar, setDom, fire };
addEventListener("resize", () => { size(); dirty = true; scenes.forEach(s => (s.p = -1)); });
wide.addEventListener("change", () => { dirty = true; scenes.forEach(s => (s.p = -1)); });
const frame = t => {
  frameN++;
  const scrolled = scrollY !== lastY || dirty;
  vel += ((lastY < 0 ? 0 : scrollY - lastY) - vel) * .18;
  if (!RM && (!mouse.active || t - mouse.t > 3500)) {
    const gx = W * (.5 + .4 * Math.sin(t * .00021)), gy = H * (.5 + .36 * Math.sin(t * .00033 + 1.3));
    P.x += (gx - P.x) * .05; P.y += (gy - P.y) * .05; P.active = P.ghost = true;
  } else { P.x = mouse.x; P.y = mouse.y; P.active = mouse.active; P.ghost = false; }
  if (scrolled) { if (dirty) tops = chapters.map(s => s.offsetTop); measure(); chapter(); lastY = scrollY; dirty = false; }
  if (!RM) {
    mirrors(t); type(t, scrolled);
    if (scrollY < innerHeight) { nx += ((mouse.x / innerWidth - .5) * 2 - nx) * .08; ny += ((mouse.y / innerHeight - .5) * 2 - ny) * .08; deck.style.setProperty("--nx", nx.toFixed(3)); deck.style.setProperty("--ny", ny.toFixed(3)); }
    if (FINE) { lens.classList.toggle("on", P.active); lens.style.transform = `translate3d(${P.x}px,${P.y}px,0)`; }
    const th = docP * 9.4, tx = dayOrb ? dayOrb[0] : 50 + 36 * Math.cos(th - .6), ty = dayOrb ? dayOrb[1] : 56 - 24 * Math.sin(th + .9);
    ox += (tx - ox) * .05; oy += (ty - oy) * .05;
    orb.style.transform = `translate3d(${(ox / 100 * W).toFixed(1)}px,${(oy / 100 * H + Math.sin(t * .0007) * 14).toFixed(1)}px,0) scale(${(1 + .08 * Math.sin(t * .0005)).toFixed(3)})`;
    if (window.HXtick) window.HXtick(t, vel);
  }
  if (mouse.moved || scrolled || (P.ghost && frameN % 4 === 0)) { near(); mouse.moved = false; }
  requestAnimationFrame(frame);
};
size();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { dirty = true; });
addEventListener("load", () => { dirty = true; });
requestAnimationFrame(frame);
})();
