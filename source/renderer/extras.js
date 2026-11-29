"use strict";
/* HELIOS 2.0: tools, system tiles, the appearance studio and automations. Loaded after panel.js. */
const save = (k, v) => H.act("settings.set", k, v);
const copyText = t => H.act("clip.copy", t);
const confirmBtn = (b, label, fn) => { if (b.dataset.arm) { delete b.dataset.arm; b.textContent = label; fn(); } else { b.dataset.arm = 1; b.textContent = "Click again"; setTimeout(() => { if (b.dataset.arm) { delete b.dataset.arm; b.textContent = label; } }, 2500); } };
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

/* ---------- tools ---------- */
tile("launcher", "Launcher", { w: 2 }, el => {
  el.innerHTML = `<header><h2>Launcher</h2><small>your apps, folders and links</small></header><div class="lgrid" id="l-grid"></div>
  <div class="btns"><button class="btn" id="l-add">Add app, file or folder</button><button class="btn" id="l-url">Add link</button></div>
  <div class="row" id="l-row" hidden><input type="text" id="l-in" placeholder="example.com" aria-label="Web address"><button class="btn primary" id="l-ok">Add</button></div>`;
  $("#l-add", el).onclick = () => H.act("launcher.pick");
  $("#l-url", el).onclick = () => { const r = $("#l-row", el); r.hidden = !r.hidden; if (!r.hidden) $("#l-in", el).focus(); };
  const add = () => { const v = $("#l-in", el).value.trim(); if (v) { H.act("launcher.url", v); $("#l-in", el).value = ""; $("#l-row", el).hidden = true; } };
  $("#l-ok", el).onclick = add; $("#l-in", el).addEventListener("keydown", e => { if (e.key === "Enter") add(); e.stopPropagation(); });
  $("#l-grid", el).addEventListener("click", e => { const x = e.target.closest("b[data-i]"); if (x) { e.stopPropagation(); return H.act("launcher.remove", +x.dataset.i); } const b = e.target.closest("[data-o]"); if (b) H.act("launcher.open", +b.dataset.o); });
}, (el, s) => {
  const L = s.settings.launcher || [], key = JSON.stringify(L); if (el._k === key) return; el._k = key;
  $("#l-grid", el).innerHTML = L.length ? L.map((x, i) => `<button class="lbtn" data-o="${i}" title="${esc(x.target)}"><i>${esc((x.name[0] || "?").toUpperCase())}</i><span>${esc(x.name)}</span><b data-i="${i}" aria-label="Remove">✕</b></button>`).join("") : `<div class="empty" style="grid-column:1/-1">Pin the apps, folders and sites you open most.</div>`;
});

tile("notes", "Notes", {}, el => {
  el.innerHTML = `<header><h2>Quick note</h2><small id="nt-s"></small></header><textarea id="nt" placeholder="Type anything. It saves as you go." aria-label="Quick note"></textarea>`;
  const t = $("#nt", el), sv = debounce(() => { save("notes", t.value); $("#nt-s", el).textContent = "saved"; }, 500);
  t.addEventListener("input", () => { $("#nt-s", el).textContent = "…"; sv(); }); t.addEventListener("keydown", e => e.stopPropagation());
}, (el, s) => { const t = $("#nt", el); if (document.activeElement !== t && t.value !== s.settings.notes) t.value = s.settings.notes || ""; });

tile("snippets", "Snippets", {}, el => {
  el.innerHTML = `<header><h2>Snippets</h2><small>click to copy</small></header><div class="list" id="sn-list"></div><div class="row"><input type="text" id="sn-in" placeholder="New snippet" aria-label="New snippet"><button class="btn primary" id="sn-add">Add</button></div>`;
  const add = () => { const v = $("#sn-in", el).value.trim(); if (v) { save("snippets", [v, ...st.settings.snippets].slice(0, 30)); $("#sn-in", el).value = ""; } };
  $("#sn-add", el).onclick = add; $("#sn-in", el).addEventListener("keydown", e => { if (e.key === "Enter") add(); e.stopPropagation(); });
  $("#sn-list", el).addEventListener("click", e => { const x = e.target.closest("button[data-i]"); if (x) return save("snippets", st.settings.snippets.filter((_, i) => i !== +x.dataset.i)); const it = e.target.closest("[data-c]"); if (it) copyText(st.settings.snippets[+it.dataset.c]); });
}, (el, s) => { const a = s.settings.snippets || [], key = a.join("\u0000"); if (el._k === key) return; el._k = key; $("#sn-list", el).innerHTML = a.map((t, i) => `<div class="item clipitem" data-c="${i}"><span>${esc(t)}</span><button data-i="${i}" aria-label="Remove">✕</button></div>`).join("") || `<div class="empty">Save phrases you type often.</div>`; });

const TT = [["upper", "UPPERCASE"], ["lower", "lowercase"], ["title", "Title Case"], ["trim", "Trim spaces"], ["json", "Format JSON"], ["sort", "Sort lines"], ["dedupe", "Remove duplicates"], ["b64e", "Base64 encode"], ["b64d", "Base64 decode"], ["urle", "URL encode"], ["urld", "URL decode"], ["count", "Count words"]];
tile("texttools", "Text tools", {}, el => {
  el.innerHTML = `<header><h2>Text tools</h2><small>act on the clipboard</small></header><div class="gen" id="tt-p"></div><div class="seg" id="tt">${TT.map(t => `<button data-k="${t[0]}">${t[1]}</button>`).join("")}</div>`;
  $("#tt", el).onclick = e => { const b = e.target.closest("[data-k]"); if (b) H.act("clip.transform", b.dataset.k); };
}, (el, s) => { $("#tt-p", el).textContent = s.clip[0] ? s.clip[0].replace(/\s+/g, " ").slice(0, 110) : "Copy some text, then pick a tool."; });

tile("generator", "Generator", {}, el => {
  el.innerHTML = `<header><h2>Generator</h2><small>copies the result</small></header><div class="gen" id="g-out">—</div><div class="row"><label for="g-len">Length</label><input type="range" id="g-len" min="8" max="48" value="20"><output id="g-o">20</output></div>
  <div class="seg"><button data-g="password">Password</button><button data-g="uuid">UUID</button><button data-g="number">1–100</button><button data-g="hex">Colour</button></div>`;
  const l = $("#g-len", el); live(l); l.style.setProperty("--pct", "30%"); l.addEventListener("input", () => ($("#g-o", el).textContent = l.value));
  $(".seg", el).onclick = e => { const b = e.target.closest("[data-g]"); if (b) H.act("gen", b.dataset.g, +l.value); };
}, (el, s) => { $("#g-out", el).textContent = s.lastGen || "—"; });

tile("colors", "Colour picker", {}, el => {
  el.innerHTML = `<header><h2>Colour picker</h2><small>click a swatch to copy</small></header><div class="btns"><button class="btn primary" id="c-pick">Pick from screen</button><input type="color" id="c-in" aria-label="Choose a colour"></div><div class="swrow" id="c-sw"></div>`;
  const add = hex => save("colors", [hex, ...(st.settings.colors || []).filter(c => c !== hex)].slice(0, 16)).then(() => copyText(hex));
  $("#c-pick", el).onclick = async () => { if (!window.EyeDropper) return toast({ msg: "Screen picking isn't available here. Use the colour box.", kind: "warn" }); await H.act("panel.hold", true); try { const r = await new EyeDropper().open(); add(r.sRGBHex); } catch (e) {} H.act("panel.hold", false); };
  $("#c-in", el).addEventListener("change", e => add(e.target.value));
  $("#c-sw", el).onclick = e => { const b = e.target.closest("[data-c]"); if (b) copyText(b.dataset.c); };
}, (el, s) => { const a = s.settings.colors || [], key = a.join(); if (el._k === key) return; el._k = key; $("#c-sw", el).innerHTML = a.map(c => `<button style="background:${esc(c)}" data-c="${esc(c)}" title="${esc(c)}" aria-label="${esc(c)}"></button>`).join("") || `<span class="hint">Picked colours are kept here.</span>`; });

const ZONES_TZ = (() => { try { return Intl.supportedValuesOf("timeZone"); } catch (e) { return ["Europe/London", "Europe/Paris", "America/New_York", "America/Los_Angeles", "Asia/Tokyo", "Asia/Dubai", "Australia/Sydney"]; } })();
const tzTime = z => { try { return new Intl.DateTimeFormat("en-GB", { timeZone: z, hour: "2-digit", minute: "2-digit", weekday: "short" }).formatToParts(new Date()); } catch (e) { return null; } };
const drawClocks = el => { $("#ck-list", el).innerHTML = (st.settings.clocks || []).map((z, i) => { const p = tzTime(z); if (!p) return ""; const g = t => (p.find(x => x.type === t) || {}).value; return `<div class="clockrow"><span>${esc(z.split("/").pop().replace(/_/g, " "))}</span><small>${g("weekday")}</small><b>${g("hour")}:${g("minute")}</b><button data-i="${i}" aria-label="Remove" style="opacity:.5">✕</button></div>`; }).join(""); };
tile("clocks", "World clock", {}, el => {
  el.innerHTML = `<header><h2>World clock</h2></header><div id="ck-list"></div><div class="row"><select id="ck-sel" aria-label="Time zone">${ZONES_TZ.map(z => `<option>${z}</option>`).join("")}</select><button class="btn" id="ck-add">Add</button></div>`;
  $("#ck-add", el).onclick = () => { const z = $("#ck-sel", el).value; if (!st.settings.clocks.includes(z)) save("clocks", [...st.settings.clocks, z].slice(0, 8)); };
  $("#ck-list", el).onclick = e => { const b = e.target.closest("[data-i]"); if (b) save("clocks", st.settings.clocks.filter((_, i) => i !== +b.dataset.i)); };
}, el => drawClocks(el));

const SW = { run: false, t0: 0, acc: 0, laps: [] };
const swNow = () => SW.acc + (SW.run ? Date.now() - SW.t0 : 0);
const swFmt = ms => `${pad(ms / 60000 | 0)}:${pad((ms / 1000 | 0) % 60)}.${pad((ms / 10 | 0) % 100)}`;
tile("stopwatch", "Stopwatch", {}, el => {
  el.innerHTML = `<header><h2>Stopwatch</h2></header><div class="timer" id="sw-t" style="font-size:40px">00:00.00</div><div class="seg"><button id="sw-go">Start</button><button id="sw-lap">Lap</button><button id="sw-rs">Reset</button></div><div class="list" id="sw-l"></div>`;
  const draw = () => { $("#sw-go", el).textContent = SW.run ? "Stop" : "Start"; $("#sw-l", el).innerHTML = SW.laps.map((l, i) => `<div class="item"><span>Lap ${SW.laps.length - i}</span><b class="mono">${swFmt(l)}</b></div>`).join(""); };
  $("#sw-go", el).onclick = () => { if (SW.run) { SW.acc = swNow(); SW.run = false; } else { SW.t0 = Date.now(); SW.run = true; } draw(); };
  $("#sw-lap", el).onclick = () => { if (swNow()) { SW.laps.unshift(swNow()); SW.laps = SW.laps.slice(0, 20); draw(); } };
  $("#sw-rs", el).onclick = () => { Object.assign(SW, { run: false, acc: 0, laps: [] }); draw(); $("#sw-t", el).textContent = swFmt(0); }; draw();
}, el => { $("#sw-t", el).textContent = swFmt(swNow()); });

let calOff = 0;
const drawCal = el => {
  const n = new Date(), d = new Date(n.getFullYear(), n.getMonth() + calOff, 1), first = (d.getDay() + 6) % 7, days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  $("#cal-m", el).textContent = d.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  let h = ["M", "T", "W", "T", "F", "S", "S"].map(x => `<span class="h">${x}</span>`).join("") + "<span></span>".repeat(first);
  for (let i = 1; i <= days; i++) h += `<span class="${!calOff && i === n.getDate() ? "t" : ""}">${i}</span>`;
  $("#cal", el).innerHTML = h;
};
tile("calendar", "Calendar", {}, el => {
  el.innerHTML = `<header><h2 id="cal-m"></h2><div class="btns" style="margin-left:auto"><button class="btn" id="cal-p" aria-label="Previous month">‹</button><button class="btn" id="cal-t">Today</button><button class="btn" id="cal-n" aria-label="Next month">›</button></div></header><div class="cal" id="cal"></div>`;
  $("#cal-p", el).onclick = () => { calOff--; drawCal(el); }; $("#cal-n", el).onclick = () => { calOff++; drawCal(el); }; $("#cal-t", el).onclick = () => { calOff = 0; drawCal(el); }; drawCal(el);
}, () => {});

const SYMS = "→ ← ↑ ↓ ↔ ⌘ ⌥ ⇧ ⌃ ⏎ ✓ ✗ • … — – × ÷ ± ≈ ≠ ≤ ≥ ° € £ ¥ © ® ™ § ¶ ★ ☆ ♥ ∞ √ π µ Ω ½ ¼".split(" ");
tile("symbols", "Symbols", {}, el => {
  el.innerHTML = `<header><h2>Symbols</h2><small>click to copy</small></header><div class="sym">${SYMS.map(c => `<button aria-label="Copy ${c}">${c}</button>`).join("")}</div>`;
  $(".sym", el).onclick = e => { const b = e.target.closest("button"); if (b) copyText(b.textContent); };
}, () => {});

/* focus sounds: generated on this computer, no files or streaming */
let actx = null, noiseNode = null, noiseGain = null, noiseKind = "off", noiseVol = 35;
const noise = kind => {
  if (noiseNode) { try { noiseNode.stop(); } catch (e) {} noiseNode = null; }
  noiseKind = kind; if (kind === "off") return;
  actx = actx || new AudioContext(); if (actx.state === "suspended") actx.resume();
  const n = actx.sampleRate * 4, buf = actx.createBuffer(2, n, actx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); let b0 = 0, b1 = 0, b2 = 0, last = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1;
      if (kind === "white") d[i] = w * .3; else if (kind === "pink") { b0 = .99765 * b0 + w * .099046; b1 = .963 * b1 + w * .2965164; b2 = .57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * .1848) * .08; } else { last = (last + .02 * w) / 1.02; d[i] = last * 3.2; } } }
  noiseNode = actx.createBufferSource(); noiseNode.buffer = buf; noiseNode.loop = true;
  if (!noiseGain) { noiseGain = actx.createGain(); noiseGain.connect(actx.destination); }
  noiseGain.gain.value = noiseVol / 100; noiseNode.connect(noiseGain); noiseNode.start();
};
tile("sounds", "Focus sounds", {}, el => {
  el.innerHTML = `<header><h2>Focus sounds</h2><small>made on this computer</small></header><div class="seg" id="ns">${[["off", "Off"], ["brown", "Brown noise"], ["pink", "Pink noise"], ["white", "White noise"]].map(k => `<button data-k="${k[0]}">${k[1]}</button>`).join("")}</div>
  <div class="row"><label for="ns-v">Level</label><input type="range" id="ns-v" min="0" max="100"><output id="ns-o"></output></div><p class="muted">Keeps playing while HELIOS is closed. Brown is deepest, white is brightest.</p>`;
  $("#ns", el).onclick = e => { const b = e.target.closest("[data-k]"); if (b) { noise(b.dataset.k); TILES.sounds.update(el); } };
  const v = $("#ns-v", el); live(v); v.addEventListener("input", () => { noiseVol = +v.value; if (noiseGain) noiseGain.gain.value = noiseVol / 100; $("#ns-o", el).textContent = v.value + "%"; });
}, el => { $$("#ns button", el).forEach(b => b.setAttribute("aria-pressed", b.dataset.k === noiseKind)); setRange($("#ns-v", el), noiseVol); $("#ns-o", el).textContent = noiseVol + "%"; });

/* ---------- system ---------- */
tile("sysinfo", "This computer", {}, el => {
  el.innerHTML = `<header><h2>This computer</h2></header><div class="kv" id="si"></div><div class="btns"><button class="btn" id="si-c">Copy details</button><button class="btn" id="si-ip">Copy IP address</button></div>`;
  $("#si-c", el).onclick = () => copyText($$("#si span", el).map((s, i) => `${s.textContent}: ${$$("#si b", el)[i].textContent}`).join("\n"));
  $("#si-ip", el).onclick = () => copyText(st.sys.ip);
}, (el, s) => { const y = s.sys || {}, up = y.uptime || 0; const rows = [["Name", y.host], ["System", y.os], ["Processor", y.cpu], ["Cores", y.cores], ["Memory", y.memGB + " GB"], ["Chip type", y.arch], ["IP address", y.ip], ["Up for", `${up / 86400 | 0}d ${(up / 3600 | 0) % 24}h ${(up / 60 | 0) % 60}m`], ["HELIOS", y.app]]; $("#si", el).innerHTML = rows.map(r => `<span>${r[0]}</span><b title="${esc(r[1])}">${esc(r[1])}</b>`).join(""); });

tile("apps", "Running apps", {}, el => {
  el.innerHTML = `<header><h2>Running apps</h2><small id="ap-h"></small></header><div class="list" id="ap" style="max-height:260px"></div>`;
  $("#ap", el).onclick = e => { const b = e.target.closest("button[data-pid]"); if (b) confirmBtn(b, "Quit", () => H.act("procs.quit", +b.dataset.pid)); };
  H.act("procs.refresh");
}, (el, s) => {
  const P = s.procs || []; $("#ap-h", el).textContent = P[0] && P[0].cpu == null ? "by memory" : "by processor use";
  if ($("#ap [data-arm]", el)) return;
  $("#ap", el).innerHTML = P.map(p => `<div class="proc"><span>${esc(p.name)}</span><em>${p.cpu == null ? "" : p.cpu.toFixed(1) + "%"}</em><em>${p.mem.toFixed(1)}%</em><button data-pid="${p.pid}">Quit</button></div>`).join("") || `<div class="empty">Reading…</div>`;
});

const PANES = [["sound", "Sound"], ["display", "Displays"], ["network", "Network"], ["bluetooth", "Bluetooth"], ["battery", "Battery"], ["keyboard", "Keyboard"], ["wallpaper", "Wallpaper"], ["notifications", "Notifications"], ["privacy", "Privacy"]];
tile("shortcuts", "System settings", {}, el => {
  el.innerHTML = `<header><h2>System settings</h2><small>jump straight in</small></header><div class="seg">${PANES.map(p => `<button data-p="${p[0]}">${p[1]}</button>`).join("")}</div>`;
  $(".seg", el).onclick = e => { const b = e.target.closest("[data-p]"); if (b) H.act("pane.open", b.dataset.p); };
}, () => {});

tile("session", "Session", {}, el => {
  el.innerHTML = `<header><h2>Session</h2></header><div class="btns"><button class="btn" data-a="lock.now">Lock</button><button class="btn" data-a="sleep.now">Sleep</button></div>
  <div class="btns"><button class="btn" data-s="restart">Restart…</button><button class="btn" data-s="shutdown">Shut down…</button><button class="btn" data-s="logout">Log out…</button></div><p class="muted">Restart, shut down and log out ask you to click twice.</p>`;
  el.addEventListener("click", e => { const a = e.target.closest("[data-a]"); if (a) return run(a.dataset.a); const b = e.target.closest("[data-s]"); if (b) confirmBtn(b, { restart: "Restart…", shutdown: "Shut down…", logout: "Log out…" }[b.dataset.s], () => H.act("session", b.dataset.s)); });
}, () => {});

setInterval(() => { if (!st || document.hidden) return; for (const id of ["clocks", "stopwatch"]) { const el = mounted.get(id); if (el) TILES[id].update(el, st); } }, 1000);
setInterval(() => { if (st && mounted.has("apps") && document.hasFocus()) H.act("procs.refresh"); }, 4000);
setInterval(() => { const el = mounted.get("stopwatch"); if (el && SW.run) $("#sw-t", el).textContent = swFmt(swNow()); }, 50);

/* ---------- appearance studio ---------- */
const PRESETS = [
  ["Aerogel", "#2a679b", "light", { alpha: 55, blur: 30, tint: 205 }], ["Clear", "#2a679b", "light", { alpha: 24, blur: 44, tint: 205 }], ["Ember", "#ff6a3d", "light", { alpha: 55, blur: 30, tint: 22 }],
  ["Mint", "#1f9d77", "light", { alpha: 55, blur: 30, tint: 160 }], ["Sakura", "#d6457a", "light", { alpha: 55, blur: 30, tint: 335 }], ["Midnight", "#6ea0ff", "dark", { alpha: 55, blur: 34, tint: 222 }],
  ["Neon", "#b06cff", "dark", { alpha: 45, blur: 40, tint: 275 }], ["Graphite", "#9aa9ba", "dark", { alpha: 85, blur: 20, tint: 212 }], ["Aurora", "#35d0a5", "dark", { alpha: 40, blur: 44, tint: 165 }]];
const GS = [["alpha", "Frost", 12, 95, "%"], ["blur", "Blur", 0, 60, "px"], ["tint", "Tint", 0, 360, "°"], ["radius", "Corners", 6, 28, "px"]];
const applyGlassLocal = g => { const r = document.documentElement; r.style.setProperty("--ga", g.alpha / 100); r.style.setProperty("--gb", g.blur + "px"); r.style.setProperty("--tint", g.tint); r.style.setProperty("--rad", g.radius + "px"); r.dataset.glow = !!g.glow; r.dataset.sheen = !!g.sheen; };
CUSTOM.look = {
  render(grid) {
    const s = st.settings, g = s.glass;
    grid.innerHTML = `
    <section><h3>Themes</h3><div class="presets" id="lk-p">${PRESETS.map(p => `<button class="preset" data-n="${p[0]}" aria-pressed="${s.preset === p[0]}"><i style="background:linear-gradient(135deg,hsl(${p[3].tint} ${p[2] === "dark" ? "35% 14%" : "60% 94%"}),${p[1]})"></i>${p[0]}</button>`).join("")}</div></section>
    <section><h3>Colour</h3><div class="row"><span>Accent</span><input type="color" id="lk-acc" value="${esc(s.accent)}" aria-label="Accent colour"><code id="lk-hex">${esc(s.accent)}</code><span class="hint">Any colour you like.</span></div>
    <div class="row"><span>Mode</span><div class="seg" id="lk-th">${["auto", "light", "dark"].map(t => `<button data-t="${t}" aria-pressed="${t === s.theme}">${t[0].toUpperCase() + t.slice(1)}</button>`).join("")}</div></div></section>
    <section><h3>Glass</h3>${GS.map(x => `<div class="row"><label for="lk-${x[0]}">${x[1]}</label><input type="range" id="lk-${x[0]}" min="${x[2]}" max="${x[3]}" value="${g[x[0]]}"><output id="lk-${x[0]}-o">${g[x[0]]}${x[4]}</output></div>`).join("")}
    <div class="row"><span>Light inside the glass</span>${sw("lk-glow", g.glow, "Glow")}</div><div class="row"><span>Shine that follows the pointer</span>${sw("lk-sheen", g.sheen, "Sheen")}</div></section>
    <section><h3>Size</h3><div class="row"><span>Interface size</span><div class="seg" id="lk-sc">${[85, 100, 115, 130].map(z => `<button data-z="${z}" aria-pressed="${z === s.scale}">${z}%</button>`).join("")}</div></div></section>
    <section><h3>Island</h3><div class="row"><span>Style</span><div class="seg" id="lk-is">${[["black", "Black"], ["glass", "Glass"]].map(z => `<button data-v="${z[0]}" aria-pressed="${z[0] === s.islandStyle}">${z[1]}</button>`).join("")}</div></div>
    <div class="row"><span>Shows when closed</span><div class="seg" id="lk-im">${[["auto", "Auto"], ["clock", "Clock"], ["battery", "Battery"], ["cpu", "Processor"]].map(z => `<button data-v="${z[0]}" aria-pressed="${z[0] === s.islandMini}">${z[1]}</button>`).join("")}</div></div></section>`;
    const pushGlass = debounce(() => { save("glass", { ...st.settings.glass, ...draft }); save("preset", "Custom"); }, 250); let draft = {};
    GS.forEach(x => { const el = $("#lk-" + x[0]); live(el); el.style.setProperty("--pct", ((g[x[0]] - x[2]) / (x[3] - x[2])) * 100 + "%"); el.addEventListener("input", () => { draft[x[0]] = +el.value; $("#lk-" + x[0] + "-o").textContent = el.value + x[4]; applyGlassLocal({ ...st.settings.glass, ...draft }); pushGlass(); }); });
    $("#lk-p").onclick = async e => { const b = e.target.closest("[data-n]"); if (!b) return; const p = PRESETS.find(x => x[0] === b.dataset.n); draft = {}; await save("accent", p[1]); await save("theme", p[2]); await save("glass", { ...st.settings.glass, ...p[3] }); await save("preset", p[0]); CUSTOM.look.render(grid); };
    const acc = $("#lk-acc"), pushAcc = debounce(() => { save("accent", acc.value); save("preset", "Custom"); }, 120);
    acc.addEventListener("input", () => { document.documentElement.style.setProperty("--accent", acc.value); $("#lk-hex").textContent = acc.value; pushAcc(); });
    $("#lk-th").onclick = e => { const b = e.target.closest("[data-t]"); if (b) save("theme", b.dataset.t); };
    $("#lk-glow").onclick = () => save("glass", { ...st.settings.glass, glow: !st.settings.glass.glow }); $("#lk-sheen").onclick = () => save("glass", { ...st.settings.glass, sheen: !st.settings.glass.sheen });
    $("#lk-sc").onclick = e => { const b = e.target.closest("[data-z]"); if (b) save("scale", +b.dataset.z); };
    $("#lk-is").onclick = e => { const b = e.target.closest("[data-v]"); if (b) save("islandStyle", b.dataset.v); }; $("#lk-im").onclick = e => { const b = e.target.closest("[data-v]"); if (b) save("islandMini", b.dataset.v); };
  },
  update(s) {
    const z = s.settings; $$("#lk-p [data-n]").forEach(b => b.setAttribute("aria-pressed", b.dataset.n === z.preset)); $$("#lk-th [data-t]").forEach(b => b.setAttribute("aria-pressed", b.dataset.t === z.theme));
    $$("#lk-sc [data-z]").forEach(b => b.setAttribute("aria-pressed", +b.dataset.z === z.scale)); $$("#lk-is [data-v]").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === z.islandStyle)); $$("#lk-im [data-v]").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === z.islandMini));
    setSw($("#lk-glow"), z.glass.glow); setSw($("#lk-sheen"), z.glass.sheen);
  }
};

/* ---------- automations ---------- */
let sceneDraft = [];
const actOptions = () => ACTIONS.filter(a => usable(a) && a.id !== "scene").map((a, i) => `<option value="${ACTIONS.indexOf(a)}">${esc(labelOf(a))}</option>`).join("");
const allScenes = () => [...SCENE_INFO.map(x => x[0]), ...(st.settings.scenes || []).map(x => x.name)];
const accelOf = e => { const mods = [e.ctrlKey && "Control", e.altKey && "Alt", e.shiftKey && "Shift", e.metaKey && "Command"].filter(Boolean); const key = e.code === "Space" ? "Space" : /^Key[A-Z]$/.test(e.code) ? e.code.slice(3) : /^Digit\d$/.test(e.code) ? e.code.slice(5) : /^F\d+$/.test(e.key) ? e.key : e.key.length === 1 ? e.key.toUpperCase() : e.key.replace("Arrow", ""); return mods.length ? [...mods, key].join("+") : null; };
CUSTOM.automate = {
  render(grid) {
    grid.innerHTML = `
    <section><h3>Your scenes</h3><p class="hint">A scene runs several controls in order. Yours appear in search, in the Scenes tile and in schedules.</p><div class="steps" id="au-sc"></div>
    <div class="row"><input type="text" id="au-name" placeholder="Scene name" maxlength="30" aria-label="Scene name"></div><div class="steps" id="au-draft"></div>
    <div class="row"><select id="au-act" class="grow" aria-label="Control to add">${actOptions()}</select><button class="btn" id="au-step">Add step</button><button class="btn primary" id="au-save">Save scene</button></div></section>
    <section><h3>Schedules</h3><p class="hint">Run a scene at the same time every day while HELIOS is open.</p><div class="steps" id="au-sch"></div>
    <div class="row"><input type="time" id="au-time" value="22:00" aria-label="Time" style="flex:none"><select id="au-scene" class="grow" aria-label="Scene"></select><button class="btn primary" id="au-add">Add</button></div></section>
    <section><h3>Global shortcuts</h3><p class="hint">Give any control its own shortcut that works in every app.</p><div class="steps" id="au-hk"></div>
    <div class="row"><select id="au-hact" class="grow" aria-label="Control">${actOptions()}</select><button class="rec" id="au-rec">Record shortcut</button></div></section>`;
    const drawDraft = () => { $("#au-draft").innerHTML = sceneDraft.map((x, i) => `<div class="item"><span>${i + 1}. ${esc(x.label)}</span><button data-i="${i}" aria-label="Remove step">✕</button></div>`).join(""); };
    $("#au-name").addEventListener("keydown", e => e.stopPropagation());
    $("#au-step").onclick = () => { const a = ACTIONS[+$("#au-act").value]; if (a && sceneDraft.length < 12) { sceneDraft.push({ id: a.id, args: a.args, label: labelOf(a) }); drawDraft(); } };
    $("#au-draft").onclick = e => { const b = e.target.closest("[data-i]"); if (b) { sceneDraft.splice(+b.dataset.i, 1); drawDraft(); } };
    $("#au-save").onclick = async () => { const n = $("#au-name").value.trim(); if (!n || !sceneDraft.length) return toast({ msg: "Name the scene and add at least one step.", kind: "warn" }); await H.act("scene.save", n, sceneDraft); sceneDraft = []; $("#au-name").value = ""; drawDraft(); };
    $("#au-sc").onclick = e => { const r = e.target.closest("[data-run]"), d = e.target.closest("[data-del]"); if (r) H.act("scene", r.dataset.run); if (d) H.act("scene.delete", d.dataset.del); };
    $("#au-add").onclick = () => H.act("schedule.add", $("#au-time").value, $("#au-scene").value);
    $("#au-sch").onclick = e => { const b = e.target.closest("[data-i]"); if (b) H.act("schedule.remove", +b.dataset.i); };
    $("#au-hk").onclick = e => { const b = e.target.closest("[data-l]"); if (b) H.act("hotkey.remove", b.dataset.l); };
    const rec = $("#au-rec");
    rec.onclick = () => { rec.classList.add("on"); rec.textContent = "Press keys…";
      const onKey = e => { e.preventDefault(); e.stopPropagation(); if (["Control", "Alt", "Shift", "Meta"].includes(e.key)) return; removeEventListener("keydown", onKey, true); rec.classList.remove("on"); rec.textContent = "Record shortcut";
        const acc = accelOf(e); if (e.key === "Escape") return; if (!acc) return toast({ msg: "Hold Ctrl, Alt, Shift or ⌘ with the key.", kind: "warn" }); const a = ACTIONS[+$("#au-hact").value]; H.act("hotkey.set", labelOf(a), a.id, a.args, acc); };
      addEventListener("keydown", onKey, true); };
    drawDraft(); CUSTOM.automate.update(st);
  },
  update(s) {
    const z = s.settings; if (!$("#au-sc")) return;
    $("#au-sc").innerHTML = (z.scenes || []).map(x => `<div class="item"><span><b>${esc(x.name)}</b> · ${esc(x.steps.map(y => y.label).join(", "))}</span><button data-run="${esc(x.name)}">Run</button><button data-del="${esc(x.name)}" aria-label="Delete scene">✕</button></div>`).join("") || `<div class="empty">No scenes of your own yet.</div>`;
    const sel = $("#au-scene"), key = allScenes().join("|"); if (sel.dataset.k !== key) { sel.dataset.k = key; sel.innerHTML = allScenes().map(n => `<option>${esc(n)}</option>`).join(""); }
    $("#au-sch").innerHTML = (z.schedules || []).map((x, i) => `<div class="item"><span><b class="mono">${esc(x.time)}</b> · ${esc(x.scene)}</span><button data-i="${i}" aria-label="Remove schedule">✕</button></div>`).join("") || `<div class="empty">Nothing scheduled.</div>`;
    $("#au-hk").innerHTML = (z.hotkeys || []).map(x => `<div class="item"><span>${esc(x.label)}</span><kbd>${esc(hk(x.accel))}</kbd><button data-l="${esc(x.label)}" aria-label="Remove shortcut">✕</button></div>`).join("") || `<div class="empty">No shortcuts of your own yet.</div>`;
  }
};
