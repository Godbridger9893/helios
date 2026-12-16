"use strict";
const H = window.helios;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const pad = n => String(n).padStart(2, "0");
const fmtRate = b => b > 1e6 ? (b / 1e6).toFixed(1) + " MB/s" : b > 1e3 ? Math.round(b / 1e3) + " KB/s" : Math.round(b) + " B/s";
const base = p => String(p).split("/").pop();
let st = null, page = "home";
const MACUI = H.platform === "darwin";
const cap = k => !st || !st.caps || st.caps[k] !== false;
const dockName = () => (st && st.caps && st.caps.dockName) || "Dock";
if (H.platform !== "darwin") document.body.classList.add("nomac");

/* ---------- pages and actions ---------- */
const CUSTOM = {};
const PAGES = [
  ["home", "Home", "", null], ["studio", "Apps", "A", null], ["face", "Face Unlock", "", null], ["sound", "Sound", "S", ["sound", "media"]], ["display", "Display", "D", ["display", "quick"]],
  ["windows", "Windows", "W", ["snap"]], ["network", "Network", "N", ["network", "quick"]], ["power", "Power", "P", ["power", "stats"]],
  ["files", "Files", "F", ["shelf", "clipboard", "finder"]], ["media", "Media", "M", ["media"]], ["focus", "Focus", "Q", ["focus", "sounds", "scenes"]],
  ["tools", "Tools", "T", ["launcher", "notes", "snippets", "texttools", "generator", "colors", "clocks", "stopwatch", "calendar", "symbols"]], ["system", "System", "I", ["sysinfo", "apps", "stats", "shortcuts", "session"]],
  ["look", "Appearance", "", null], ["automate", "Automations", "", null], ["customise", "Customise", ",", null]];
const A = (d, k, label, id, ...args) => ({ d, k, label, id, args });
const ACTIONS = [
  A("S", "M", "Mute or unmute sound", "mute.toggle"), A("S", "I", "Mute or unmute microphone", "mic.toggle"),
  A("S", "U", "Volume up", "volume.up"), A("S", "J", "Volume down", "volume.down"), A("S", "O", "Next audio output", "output.next"),
  A("D", "K", "Dark mode on or off", "dark.toggle"), A("D", "B", "Brightness up", "brightness.step", 1), A("D", "V", "Brightness down", "brightness.step", -1),
  A("D", "S", "Sleep the displays", "display.sleep"), A("D", "H", "Hide or show the Dock", "dock.toggle"),
  A("W", "L", "Snap window: left half", "snap", "left"), A("W", "R", "Snap window: right half", "snap", "right"), A("W", "T", "Snap window: top half", "snap", "top"),
  A("W", "B", "Snap window: bottom half", "snap", "bottom"), A("W", "M", "Snap window: maximise", "snap", "max"), A("W", "C", "Snap window: centre", "snap", "center"),
  A("W", "1", "Snap window: left third", "snap", "third1"), A("W", "2", "Snap window: middle third", "snap", "third2"), A("W", "3", "Snap window: right third", "snap", "third3"),
  A("W", "N", "Move window to next display", "snap", "nextDisplay"),
  A("N", "W", "Wi‑Fi on or off", "wifi.toggle"), A("N", "B", "Bluetooth on or off", "bt.toggle"),
  A("P", "A", "Keep awake for 1 hour", "awake.set", 60), A("P", "I", "Keep awake indefinitely", "awake.set", -1), A("P", "X", "Allow sleep again", "awake.set", 0),
  A("P", "S", "Sleep now", "sleep.now"), A("P", "L", "Lock screen", "lock.now"),
  A("F", "T", "Empty the Trash", "trash.empty"), A("F", "E", "Eject all disks", "eject.all"), A("F", "H", "Show or hide hidden files", "hidden.toggle"),
  A("F", "D", "Show or hide desktop icons", "desktop.toggle"), A("F", "A", "Screenshot an area to clipboard", "shot.area"), A("F", "S", "Screenshot the screen to clipboard", "shot.screen"),
  A("F", "C", "Clear the file shelf", "shelf.clear"),
  A("M", "P", "Play or pause", "media.cmd", "playpause"), A("M", "N", "Next track", "media.cmd", "next"), A("M", "B", "Previous track", "media.cmd", "prev"),
  A("Q", "T", "Focus timer 25 minutes", "timer.start", 25), A("Q", "F", "Focus timer 50 minutes", "timer.start", 50), A("Q", "X", "Stop the focus timer", "timer.start", 0),
  A("Q", "E", "Eye-break reminders on or off", "eye.toggle"),
  A("Q", "1", "Scene: Deep work", "scene", "Deep work"), A("Q", "2", "Scene: Present", "scene", "Present"), A("Q", "3", "Scene: Night", "scene", "Night"),
  A("Q", "4", "Scene: Daylight", "scene", "Daylight"), A("Q", "5", "Scene: Wind down", "scene", "Wind down"), A("Q", "0", "Scene: Reset", "scene", "Reset")];
ACTIONS.push(A("T", "P", "Generate a password", "gen", "password", 20), A("T", "U", "Generate a UUID", "gen", "uuid"), A("T", "J", "Clipboard: format JSON", "clip.transform", "json"), A("T", "C", "Clipboard: UPPERCASE", "clip.transform", "upper"),
  A("T", "L", "Clipboard: lowercase", "clip.transform", "lower"), A("T", "T", "Clipboard: trim spaces", "clip.transform", "trim"), A("T", "W", "Clipboard: count words", "clip.transform", "count"),
  A("I", "S", "Open Sound settings", "pane.open", "sound"), A("I", "D", "Open Display settings", "pane.open", "display"), A("I", "N", "Open Network settings", "pane.open", "network"), A("I", "B", "Open Bluetooth settings", "pane.open", "bluetooth"),
  A("I", "K", "Open Keyboard settings", "pane.open", "keyboard"), A("I", "W", "Open Wallpaper settings", "pane.open", "wallpaper"));
/* a tiny safe calculator for the search bar: + - * / % ^ and brackets, no eval */
const calcTry = src => { if (!/^[\d\s+\-*/().%^]+$/.test(src) || !/[+\-*/%^]/.test(src.trim().slice(1))) return null; let i = 0; const ws = () => { while (src[i] === " ") i++; };
  const atom = () => { ws(); if (src[i] === "(") { i++; const v = expr(); ws(); if (src[i++] !== ")") throw 0; return v; } if (src[i] === "-") { i++; return -atom(); } const m = /^\d*\.?\d+/.exec(src.slice(i)); if (!m) throw 0; i += m[0].length; return parseFloat(m[0]); };
  const pow = () => { const b = atom(); ws(); if (src[i] === "^") { i++; return Math.pow(b, pow()); } return b; };
  const term = () => { let v = pow(); for (;;) { ws(); const c = src[i]; if (c === "*") { i++; v *= pow(); } else if (c === "/") { i++; v /= pow(); } else if (c === "%") { i++; v %= pow(); } else return v; } };
  const expr = () => { let v = term(); for (;;) { ws(); const c = src[i]; if (c === "+") { i++; v += term(); } else if (c === "-") { i++; v -= term(); } else return v; } };
  try { const v = expr(); ws(); return i === src.length && isFinite(v) ? Math.round(v * 1e10) / 1e10 : null; } catch (e) { return null; } };
const NEEDS = { "mic.toggle": ["mic"], "output.next": ["outputs"], "dark.toggle": ["dark"], "brightness.step": ["brightnessStep", "brightnessExact"], "display.sleep": ["displaySleep"], "dock.toggle": ["dock"], snap: ["snap"], "wifi.toggle": ["wifi"], "bt.toggle": ["bt"], "sleep.now": ["sleep"], "lock.now": ["lock"], "trash.empty": ["trash"], "eject.all": ["eject"], "hidden.toggle": ["hidden"], "desktop.toggle": ["desktop"], "shot.area": ["shotArea"], "shot.screen": ["shotScreen"], "media.cmd": ["media"] };
const usable = a => !NEEDS[a.id] || NEEDS[a.id].some(cap) || (a.id === "bt.toggle" && MACUI);
const labelOf = a => a.label.replace("the Dock", "the " + dockName()).replace("Empty the Trash", st && st.caps.os === "win" ? "Empty the Recycle Bin" : "Empty the Trash");
const run = async (id, ...args) => {
  if (id === "volume.up" || id === "volume.down") return H.act("volume.set", Math.max(0, Math.min(100, ((st.sound && st.sound.volume) || 0) + (id === "volume.up" ? 10 : -10))));
  if (id === "output.next") { const o = st.outputs; if (!o.available || !o.list.length) return toast({ msg: "Install SwitchAudioSource to switch outputs (see Customise).", kind: "warn" }); return H.act("output.set", o.list[(o.list.indexOf(o.current) + 1) % o.list.length]); }
  if (id === "eye.toggle") return H.act("eye.set", !st.settings.eye.on);
  return H.act(id, ...args);
};

/* ---------- tiles ---------- */
const TILES = {};
const tile = (id, name, opts, build, update) => (TILES[id] = { id, name, opts, build, update });
const sw = (id, on, label) => `<button role="switch" id="${id}" aria-checked="${!!on}" aria-label="${esc(label)}"></button>`;
const setSw = (el, on) => el && el.setAttribute("aria-checked", !!on);
const setRange = (el, v) => { if (!el || el.matches(":active") || document.activeElement === el && el._drag) return; el.value = v; el.style.setProperty("--pct", ((v - el.min) / (el.max - el.min)) * 100 + "%"); };
const live = el => { el.addEventListener("input", () => el.style.setProperty("--pct", ((el.value - el.min) / (el.max - el.min)) * 100 + "%")); };
const spark = (cv, data, max, color) => {
  if (!cv) return; const r = devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight; if (!w) return;
  if (cv.width !== w * r) { cv.width = w * r; cv.height = h * r; }
  const c = cv.getContext("2d"); c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, w, h);
  if (data.length < 2) return; const m = max || Math.max(1, ...data), step = w / (40 - 1), x0 = w - (data.length - 1) * step;
  c.beginPath(); data.forEach((v, i) => { const x = x0 + i * step, y = h - 2 - (v / m) * (h - 4); i ? c.lineTo(x, y) : c.moveTo(x, y); });
  c.strokeStyle = color; c.lineWidth = 1.8; c.stroke(); c.lineTo(w, h); c.lineTo(x0, h); c.closePath(); c.globalAlpha = .16; c.fillStyle = color; c.fill(); c.globalAlpha = 1;
};
const accent = () => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();

tile("media", "Now playing", { w: 2 }, el => {
  el.innerHTML = `<header><h2>Now playing</h2><small id="m-app"></small></header><div class="media"><div class="art" id="m-art"></div><div style="min-width:0"><div class="mt" id="m-t"></div><div class="muted" id="m-a"></div>
  <div class="mctl"><button id="m-prev" aria-label="Previous track">${ICON("prev", 16)}</button><button class="play" id="m-play" aria-label="Play or pause">${ICON("play", 18)}</button><button id="m-next" aria-label="Next track">${ICON("next", 16)}</button></div></div></div>`;
  $("#m-prev", el).onclick = () => run("media.cmd", "prev"); $("#m-play", el).onclick = () => run("media.cmd", "playpause"); $("#m-next", el).onclick = () => run("media.cmd", "next");
}, (el, s) => {
  const m = s.media;
  $("#m-t", el).textContent = m ? m.title || "Nothing playing" : "Nothing playing";
  $("#m-a", el).textContent = m ? m.artist || "" : s.caps.os === "mac" ? "Play something in Spotify or Music to control it here." : s.caps.os === "win" ? "Play something in any app to control it here." : s.caps.media === false ? "Install playerctl to control playback here." : "Play something in any music or video player.";
  $("#m-app", el).textContent = m ? `${m.app} · ${m.state}` : "";
  $("#m-play", el).innerHTML = ICON(m && m.state === "playing" ? "pause" : "play", 18);
  $("#m-art", el).style.backgroundImage = m && m.art ? `url("${m.art}")` : "";
  $$(".mctl button", el).forEach(b => (b.disabled = !m));
});

tile("sound", "Sound", {}, el => {
  if (!cap("volume")) { el.innerHTML = `<header><h2>Sound</h2><small>S</small></header><p class="muted">No sound control was found on this computer.${st.caps.os === "linux" ? " Install <code>pulseaudio-utils</code> (it works with PipeWire too)." : ""}</p>`; return; }
  el.innerHTML = `<header><h2>Sound</h2><small>S</small></header>
  <div class="row"><label for="vol">Volume</label><input type="range" id="vol" min="0" max="100" class="big-range"><output id="vol-o"></output></div>
  <div class="row"><span>Output muted</span>${sw("mute", false, "Mute sound")}</div>
  ${cap("mic") ? `<div class="row"><span>Microphone off</span>${sw("mic", false, "Mute microphone")}</div>` : ""}
  <div class="row" id="outrow"><label for="out">Output</label><select id="out"></select></div>`;
  const v = $("#vol", el); live(v);
  v.addEventListener("pointerdown", () => (v._drag = true)); v.addEventListener("pointerup", () => (v._drag = false));
  v.addEventListener("input", () => { $("#vol-o", el).textContent = v.value + "%"; clearTimeout(v._t); v._t = setTimeout(() => H.act("volume.set", +v.value), 60); });
  $("#mute", el).onclick = () => run("mute.toggle"); if ($("#mic", el)) $("#mic", el).onclick = () => run("mic.toggle");
  $("#out", el).onchange = e => H.act("output.set", e.target.value);
}, (el, s) => {
  if (!$("#vol", el)) return;
  if (s.sound) { setRange($("#vol", el), s.sound.volume); if (!$("#vol", el)._drag) $("#vol-o", el).textContent = s.sound.volume + "%"; setSw($("#mute", el), s.sound.muted); }
  setSw($("#mic", el), s.micMuted);
  const o = s.outputs, sel = $("#out", el);
  $("#outrow", el).style.display = o.available ? "" : "none";
  if (o.available && sel.dataset.v !== o.list.join("|") + o.current) { sel.dataset.v = o.list.join("|") + o.current; sel.innerHTML = o.list.map(n => `<option ${n === o.current ? "selected" : ""}>${esc(n)}</option>`).join(""); }
});

tile("display", "Display", {}, el => {
  el.innerHTML = `<header><h2>Display</h2><small>D</small></header>
  <div class="row" id="br-exact"><label for="br">Brightness</label><input type="range" id="br" min="0" max="100" class="big-range"><output id="br-o"></output></div>
  <div class="row" id="br-step"><span>Brightness</span><div class="btns" style="margin-left:auto"><button class="btn" id="br-d" aria-label="Brightness down">−</button><button class="btn" id="br-u" aria-label="Brightness up">+</button></div></div>
  <p class="muted" id="br-none">This display doesn't let apps change its brightness. Use its own buttons.</p>
  ${cap("dark") ? `<div class="row"><span>Dark mode</span>${sw("dark", false, "Dark mode")}</div>` : ""}
  ${cap("dock") ? `<div class="row"><span>Hide the ${dockName()}</span>${sw("dock", false, "Hide the " + dockName())}</div>` : ""}
  ${cap("displaySleep") ? `<div class="btns"><button class="btn" id="dsleep">Sleep displays</button></div>` : ""}`;
  const b = $("#br", el); live(b);
  b.addEventListener("pointerdown", () => (b._drag = true)); b.addEventListener("pointerup", () => (b._drag = false));
  b.addEventListener("input", () => { $("#br-o", el).textContent = b.value + "%"; clearTimeout(b._t); b._t = setTimeout(() => H.act("brightness.set", +b.value), 80); });
  $("#br-d", el).onclick = () => run("brightness.step", -1); $("#br-u", el).onclick = () => run("brightness.step", 1);
  [["#dark", "dark.toggle"], ["#dock", "dock.toggle"], ["#dsleep", "display.sleep"]].forEach(([q, a]) => { const b = $(q, el); if (b) b.onclick = () => run(a); });
}, (el, s) => {
  const exact = s.brightness != null;
  $("#br-exact", el).style.display = exact ? "" : "none"; $("#br-step", el).style.display = !exact && cap("brightnessStep") ? "" : "none"; $("#br-none", el).style.display = !exact && !cap("brightnessStep") ? "" : "none";
  if (exact) { setRange($("#br", el), s.brightness); if (!$("#br", el)._drag) $("#br-o", el).textContent = s.brightness + "%"; }
  setSw($("#dark", el), s.dark); setSw($("#dock", el), s.dockHide);
});

const QUICK_ALL = [["wifi", "Wi‑Fi", "wifi", s => s.wifi && s.wifi.on, "wifi.toggle"], ["bt", "Bluetooth", "bt", s => s.bt && s.bt.on, "bt.toggle"], ["dark", "Dark", "moon", s => s.dark, "dark.toggle"],
  ["awake", "Awake", "cup", s => s.awake.on, null], ["mute", "Mute", "mute", s => s.sound && s.sound.muted, "mute.toggle"], ["mic", "Mic off", "mic", s => s.micMuted, "mic.toggle"],
  ["dock", "Hide Dock", "dock", s => s.dockHide, "dock.toggle"], ["hidden", "Hidden files", "eye", s => s.hiddenFiles, "hidden.toggle"], ["desk", "Clean desk", "spark", s => s.desktopIcons === false, "desktop.toggle"]];
const QUICK_CAP = { wifi: "wifi", bt: "bt", dark: "dark", mute: "volume", mic: "mic", dock: "dock", hidden: "hidden", desk: "desktop" };
let QUICK = QUICK_ALL;
tile("quick", "Quick toggles", { w: 2 }, el => {
  QUICK = QUICK_ALL.filter(q => !QUICK_CAP[q[0]] || cap(QUICK_CAP[q[0]]) || (q[0] === "bt" && MACUI)).map(q => q[0] === "dock" ? [q[0], "Hide " + dockName(), ...q.slice(2)] : q);
  el.innerHTML = `<header><h2>Quick toggles</h2></header><div class="qgrid">${QUICK.map(q => `<button class="q" id="q-${q[0]}" aria-pressed="false"><i>${ICON(q[2])}</i>${q[1]}<small></small></button>`).join("")}</div>`;
  QUICK.forEach(q => ($("#q-" + q[0], el).onclick = () => q[0] === "awake" ? run("awake.set", st.awake.on ? 0 : 60) : run(q[4])));
}, (el, s) => {
  QUICK.forEach(q => { const b = $("#q-" + q[0], el); b.setAttribute("aria-pressed", !!q[3](s)); });
  const qs = (id, t) => { const x = $("#q-" + id + " small", el); if (x) x.textContent = t; };
  qs("wifi", s.wifi && s.wifi.on ? (s.wifi.ssid || "On") : "Off");
  qs("bt", s.bt.available ? (s.bt.on ? "On" : "Off") : MACUI ? "Needs blueutil" : "Unavailable");
  qs("awake", s.awake.on ? (s.awake.until ? Math.max(1, Math.round((s.awake.until - s.now) / 60000)) + " min" : "∞") : "Off");
});

const ZONES = [["left", "0 50% 0 0", "L"], ["right", "0 0 0 50%", "R"], ["top", "0 0 50% 0", "T"], ["bottom", "50% 0 0 0", "B"], ["third1", "0 66.6% 0 0", "1"], ["third2", "0 33.3% 0 33.3%", "2"], ["third3", "0 0 0 66.6%", "3"], ["max", "0", "M"],
  ["q1", "0 50% 50% 0", ""], ["q2", "0 0 50% 50%", ""], ["q3", "50% 50% 0 0", ""], ["q4", "50% 0 0 50%", ""], ["twoThirdsL", "0 33.3% 0 0", ""], ["twoThirdsR", "0 0 0 33.3%", ""], ["center", "8% 15%", "C"], ["nextDisplay", "", "N"]];
tile("snap", "Snap zones", { w: 2 }, el => {
  el.innerHTML = `<header><h2>Snap zones</h2><small>${esc(snapHint())}</small></header>
  <p class="muted" id="snap-for">${cap("snap") ? "Pick a zone for the window you were using." : esc((st.caps && st.caps.snapNote) || "Window snapping is not available here.")}</p>
  <div class="zones2" style="${cap("snap") ? "" : "opacity:.35;pointer-events:none"}">${ZONES.map(z => `<button data-z="${z[0]}" style="--z:${z[1] || "30% 30%"}" aria-label="Snap ${z[0]}" title="${z[0]}${z[2] ? " · W " + z[2] : ""}"></button>`).join("")}</div>`;
  $(".zones2", el).onclick = e => { const b = e.target.closest("[data-z]"); if (b) run("snap", b.dataset.z); };
}, (el, s) => { if (!cap("snap")) return; $("#snap-for", el).textContent = s.lastApp && MACUI ? `Snaps ${s.lastApp}. The shortcuts work in any app.` : "Snaps the window you were using before opening HELIOS. The shortcuts work in any app."; });

tile("stats", "System", { w: 2 }, el => {
  el.innerHTML = `<header><h2>System</h2><small>live</small></header><div class="stats">
  <div class="stat"><span>CPU</span><b id="s-cpu"></b><canvas id="c-cpu"></canvas></div><div class="stat"><span>Memory</span><b id="s-mem"></b><canvas id="c-mem"></canvas></div>
  <div class="stat"><span>Network ↓</span><b id="s-down"></b><canvas id="c-down"></canvas></div><div class="stat"><span>Disk</span><b id="s-disk"></b><span id="s-free"></span></div></div>`;
}, (el, s) => {
  const t = s.stats; $("#s-cpu", el).textContent = t.cpu + "%"; $("#s-mem", el).textContent = t.mem + "%"; $("#s-down", el).textContent = fmtRate(t.down);
  $("#s-disk", el).textContent = t.disk ? t.disk.pct + "%" : "—"; $("#s-free", el).textContent = t.disk ? t.disk.freeGB + " GB free" : "";
  spark($("#c-cpu", el), t.hist.cpu, 100, accent()); spark($("#c-mem", el), t.hist.mem, 100, "#ff8652"); spark($("#c-down", el), t.hist.down, 0, accent());
});

tile("power", "Power", {}, el => {
  el.innerHTML = `<header><h2>Power</h2><small>P</small></header><div class="batt" id="batt"><i></i><b></b></div><p class="muted" id="batt-t"></p>
  <span class="muted">Keep awake</span><div class="seg" id="awake">${[[0, "Off"], [30, "30 min"], [60, "1 h"], [120, "2 h"], [-1, "∞"]].map(a => `<button data-m="${a[0]}">${a[1]}</button>`).join("")}</div>
  <div class="btns">${cap("lock") ? `<button class="btn" id="lock">Lock</button>` : ""}${cap("sleep") ? `<button class="btn" id="sleep">Sleep</button>` : ""}</div>`;
  $("#awake", el).onclick = e => { const b = e.target.closest("[data-m]"); if (b) run("awake.set", +b.dataset.m); };
  if ($("#lock", el)) $("#lock", el).onclick = () => run("lock.now"); if ($("#sleep", el)) $("#sleep", el).onclick = () => run("sleep.now");
}, (el, s) => {
  const b = s.battery;
  if (b && b.present) { $("#batt i", el).style.width = b.pct + "%"; $("#batt b", el).textContent = b.pct + "%"; $("#batt-t", el).textContent = `${b.state}${b.remaining ? " · " + b.remaining + " left" : ""} · on ${b.source}`; }
  else { $("#batt i", el).style.width = "100%"; $("#batt b", el).textContent = "AC"; $("#batt-t", el).textContent = "No battery. Running on power."; }
  const cur = !s.awake.on ? 0 : s.awake.until ? null : -1;
  $$("#awake button", el).forEach(x => x.setAttribute("aria-pressed", cur === null ? false : +x.dataset.m === cur));
});

tile("shelf", "File shelf", {}, el => {
  el.innerHTML = `<header><h2>File shelf</h2><small id="sh-n"></small></header><div class="drop" id="drop">Drop files here to park them</div><div class="list" id="sh-list"></div>
  <div class="btns"><button class="btn" id="sh-clear">Clear shelf</button></div>`;
  const d = $("#drop", el);
  d.addEventListener("dragover", e => { e.preventDefault(); d.classList.add("over"); });
  d.addEventListener("dragleave", () => d.classList.remove("over"));
  d.addEventListener("drop", e => { e.preventDefault(); d.classList.remove("over"); const ps = [...e.dataTransfer.files].map(f => H.pathFor(f)).filter(Boolean); if (ps.length) H.act("shelf.add", ps); });
  $("#sh-clear", el).onclick = () => run("shelf.clear");
  $("#sh-list", el).addEventListener("click", e => { const b = e.target.closest("button[data-a]"); if (b) H.act(b.dataset.a, b.closest("[data-p]").dataset.p); });
  $("#sh-list", el).addEventListener("dragstart", e => { const it = e.target.closest("[data-p]"); if (it) { e.preventDefault(); H.dragShelf([it.dataset.p]); } });
}, (el, s) => {
  const sh = s.settings.shelf, key = sh.join("|"); $("#sh-n", el).textContent = sh.length ? sh.length + " items" : "";
  if (el._k === key) return; el._k = key;
  $("#sh-list", el).innerHTML = sh.length ? sh.map(p => `<div class="item" draggable="true" data-p="${esc(p)}" title="${esc(p)}"><span>${esc(base(p))}</span><button data-a="shelf.open" aria-label="Open">Open</button><button data-a="shelf.reveal" aria-label="Show in Finder">Show</button><button data-a="shelf.remove" aria-label="Remove">✕</button></div>`).join("") : `<div class="empty">Drag files out of the shelf into any app.</div>`;
});

tile("clipboard", "Clipboard", {}, el => {
  el.innerHTML = `<header><h2>Clipboard history</h2><small id="cl-n"></small></header><div class="list" id="cl-list"></div><div class="btns"><button class="btn" id="cl-clear">Clear history</button></div>`;
  $("#cl-list", el).addEventListener("click", e => { const it = e.target.closest("[data-i]"); if (it) H.act("clip.copy", st.clip[+it.dataset.i]); });
  $("#cl-clear", el).onclick = () => run("clip.clear");
}, (el, s) => {
  const key = s.clip.join("\u0000"); if (el._k === key) return; el._k = key; $("#cl-n", el).textContent = s.clip.length ? s.clip.length + " saved" : "";
  $("#cl-list", el).innerHTML = s.clip.length ? s.clip.map((t, i) => `<div class="item clipitem" data-i="${i}" title="Click to copy"><span>${esc(t.replace(/\s+/g, " ").slice(0, 120))}</span></div>`).join("") : `<div class="empty">Text you copy appears here. Click an item to copy it again. History stays on this Mac and clears when HELIOS quits.</div>`;
});

tile("focus", "Focus", {}, el => {
  el.innerHTML = `<header><h2>Focus</h2><small>Q</small></header><div class="timer" id="tm">25:00</div>
  <div class="seg" id="tm-b"><button data-m="25">25 min</button><button data-m="50">50 min</button><button data-m="90">90 min</button><button data-m="0">Stop</button></div>
  <div class="row"><span>Eye breaks</span>${sw("eye", false, "Eye-break reminders")}</div>
  <div class="row"><label for="eye-n">Every</label><input type="range" id="eye-n" min="5" max="60" step="5"><output id="eye-o"></output></div><p class="muted" id="eye-next"></p>`;
  $("#tm-b", el).onclick = e => { const b = e.target.closest("[data-m]"); if (b) run("timer.start", +b.dataset.m); };
  $("#eye", el).onclick = () => run("eye.toggle");
  const n = $("#eye-n", el); live(n); n.addEventListener("input", () => ($("#eye-o", el).textContent = n.value + " min")); n.addEventListener("change", () => H.act("eye.every", +n.value));
}, (el, s) => {
  const left = s.timer.endsAt ? Math.max(0, Math.round((s.timer.endsAt - Date.now()) / 1000)) : 0;
  $("#tm", el).textContent = left ? pad(left / 60 | 0) + ":" + pad(left % 60) : pad(s.timer.minutes) + ":00";
  setSw($("#eye", el), s.settings.eye.on); setRange($("#eye-n", el), s.settings.eye.every); $("#eye-o", el).textContent = s.settings.eye.every + " min";
  $("#eye-next", el).textContent = s.settings.eye.on && s.eye.next ? `Next break in ${Math.max(1, Math.round((s.eye.next - Date.now()) / 60000))} min. Look 20 feet away for 20 seconds.` : "Every interval, HELIOS reminds you to look away for 20 seconds.";
});

const SCENE_INFO = [["Deep work", "Awake 2 h, mute, 50-min timer, eye breaks"], ["Present", "Awake, clean desktop, hide the Dock, mute"], ["Daylight", "Light mode, bright screen, sound on"], ["Wind down", "Dark mode, volume 30, timers off"], ["Night", "Dark mode, volume 25, dim screen"], ["Reset", "Undo scene changes and timers"]];
tile("scenes", "Scenes", {}, el => {
  el.innerHTML = `<header><h2>Scenes</h2><small>Q 1–5</small></header><div class="scenes"></div>`;
  $(".scenes", el).onclick = e => { const b = e.target.closest("[data-s]"); if (b) run("scene", b.dataset.s); };
}, (el, s) => { const mine = s.settings.scenes || [], key = mine.map(x => x.name).join("|") + dockName(); if (el._k === key) return; el._k = key;
  $(".scenes", el).innerHTML = [...SCENE_INFO.map(x => [x[0], x[1].replace("the Dock", "the " + dockName())]), ...mine.map(x => [x.name, x.steps.length + " steps · yours"])].map(x => `<button class="scene" data-s="${esc(x[0])}"><b>${esc(x[0])}</b><small>${esc(x[1])}</small></button>`).join(""); });

tile("network", "Network", {}, el => {
  el.innerHTML = `<header><h2>Network</h2><small>N</small></header><div class="row"><span>Wi‑Fi</span><b id="n-ssid" style="font-size:13px"></b>${sw("n-wifi", false, "Wi‑Fi")}</div>
  <div class="row"><span>Bluetooth</span>${sw("n-bt", false, "Bluetooth")}</div><div class="list" id="n-devs"></div><p class="muted" id="n-hint"></p>`;
  $("#n-wifi", el).onclick = () => run("wifi.toggle"); $("#n-bt", el).onclick = () => run("bt.toggle");
  $("#n-devs", el).addEventListener("click", e => { const b = e.target.closest("[data-id]"); if (b) H.act("bt.connect", b.dataset.id, b.dataset.c !== "1"); });
}, (el, s) => {
  setSw($("#n-wifi", el), s.wifi && s.wifi.on); $("#n-ssid", el).textContent = s.wifi && s.wifi.on ? s.wifi.ssid || "" : "Off";
  setSw($("#n-bt", el), s.bt.on); $("#n-bt", el).disabled = !s.bt.available;
  const key = JSON.stringify(s.bt.devices); if (el._k !== key) { el._k = key; $("#n-devs", el).innerHTML = s.bt.devices.map(d => `<div class="item"><span>${esc(d.name)}</span><button data-id="${esc(d.id)}" data-c="${d.connected ? 1 : 0}">${d.connected ? "Disconnect" : "Connect"}</button></div>`).join(""); }
  $("#n-hint", el).textContent = s.bt.available ? (s.caps.os === "win" ? "Pair and connect devices from Windows Bluetooth settings." : "") : MACUI ? "Bluetooth control needs the free blueutil tool. Customise › Extras shows the one-line install." : "No Bluetooth control was found on this computer.";
});

tile("finder", "Finder", {}, el => {
  const trash = st && st.caps.os === "win" ? "Empty Recycle Bin…" : "Empty Trash…";
  el.innerHTML = `<header><h2>${MACUI ? "Finder & files" : "Files"}</h2><small>F</small></header>
  ${cap("hidden") ? `<div class="row"><span>Hidden files</span>${sw("f-hid", false, "Show hidden files")}</div>` : ""}${cap("desktop") ? `<div class="row"><span>Desktop icons</span>${sw("f-desk", true, "Desktop icons")}</div>` : ""}
  <div class="btns">${cap("shotArea") ? `<button class="btn" id="f-shot">Screenshot area</button>` : ""}${cap("eject") ? `<button class="btn" id="f-eject">Eject all</button>` : ""}${cap("trash") ? `<button class="btn" id="f-trash">${trash}</button>` : ""}</div>`;
  [["#f-hid", "hidden.toggle"], ["#f-desk", "desktop.toggle"], ["#f-shot", "shot.area"], ["#f-eject", "eject.all"]].forEach(([q, a]) => { const b = $(q, el); if (b) b.onclick = () => run(a); });
  const tb = $("#f-trash", el); if (tb) tb.onclick = e => { const b = e.currentTarget; if (b.dataset.arm) { delete b.dataset.arm; b.textContent = trash; run("trash.empty"); } else { b.dataset.arm = 1; b.textContent = "Click again to empty"; setTimeout(() => { delete b.dataset.arm; b.textContent = trash; }, 3000); } };
}, (el, s) => { setSw($("#f-hid", el), s.hiddenFiles); setSw($("#f-desk", el), s.desktopIcons !== false); });

/* ---------- render ---------- */
const grid = $("#grid");
const mounted = new Map();
const renderPage = () => {
  const p = PAGES.find(x => x[0] === page);
  $("#title").textContent = p[1];
  $$(".nav").forEach(n => n.setAttribute("aria-current", n.dataset.p === page ? "page" : "false"));
  grid.innerHTML = ""; mounted.clear();
  if (CUSTOM[page]) { grid.className = "cz"; CUSTOM[page].render(grid); paintChrome(); return; }
  if (page === "customise") { renderCustomise(); return; }
  grid.className = "grid";
  const ids = p[3] || st.settings.tiles.filter(t => !st.settings.hidden.includes(t));
  for (const id of ids) { const t = TILES[id]; if (!t) continue; const el = document.createElement("section"); el.className = "tile" + (t.opts.w === 2 ? " w2" : ""); el.style.animationDelay = mounted.size * 25 + "ms"; t.build(el); grid.appendChild(el); mounted.set(id, el); }
  update();
};
const update = () => { if (!st) return; for (const [id, el] of mounted) { try { TILES[id].update(el, st); } catch (e) { console.error(id, e); } } paintChrome(); };
const paintChrome = () => {
  const ok = st.perms.accessibility || st.preview || !MACUI;
  $("#perm").innerHTML = `<b>${ok ? "Ready" : "One permission needed"}</b>${ok ? `Open with <kbd>${esc(hk(st.settings.panelHotkey))}</kbd>` : `Window snapping and brightness keys need Accessibility access.<button class="btn primary" id="perm-go">Grant access</button>`}`;
  const g = $("#perm-go"); if (g) g.onclick = () => H.act("perms.request");
  $("#preview").hidden = !st.preview;
  const r = document.documentElement, th = st.settings.theme;
  r.dataset.theme = th === "auto" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : th;
  r.style.setProperty("--accent", st.settings.accent);
  const hx = /^#([0-9a-f]{6})$/i.exec(st.settings.accent), lum = hx ? (parseInt(hx[1].slice(0, 2), 16) * .299 + parseInt(hx[1].slice(2, 4), 16) * .587 + parseInt(hx[1].slice(4, 6), 16) * .114) / 255 : 0;
  r.style.setProperty("--on-accent", lum > .62 ? "#0c1a28" : "#fff");
  const gl = st.settings.glass || {}; r.style.setProperty("--ga", (gl.alpha ?? 55) / 100); r.style.setProperty("--gb", (gl.blur ?? 30) + "px"); r.style.setProperty("--tint", gl.tint ?? 205); r.style.setProperty("--rad", (gl.radius ?? 18) + "px"); r.dataset.glow = gl.glow !== false; r.dataset.sheen = gl.sheen !== false;
  if (st.toast && st.toast.at !== lastToast) { lastToast = st.toast.at; toast(st.toast); }
};
const hk = a => MACUI ? String(a).replace(/Control\+?/g, "⌃").replace(/Alt\+?/g, "⌥").replace(/Shift\+?/g, "⇧").replace(/(Command|CommandOrControl|Cmd)\+?/g, "⌘") : String(a).replace(/Control/g, "Ctrl").replace(/Command/g, "Win");
const snapHint = () => MACUI ? "⌃⌥ + arrows, C, D F G, ↩, N" : hk((st && st.snapMod) || "Control+Alt") + " + arrows, C, D F G, Enter, N";
let lastToast = 0;
const toast = t => {
  const stack = $("#toast"); if (!stack || !t || !t.msg) return;
  const kind = t.kind === "warn" ? "warn" : t.kind === "error" ? "error" : t.kind === "info" ? "info" : "ok";
  const ic = kind === "warn" || kind === "error" ? ICON("warn", 15) : kind === "info" ? ICON("info", 15) : ICON("check", 15);
  const item = document.createElement("div");
  item.className = "sn-toast";
  item.dataset.kind = kind;
  item.setAttribute("role", "status");
  item.innerHTML = `<span class="sn-ic">${ic}</span><span class="sn-msg">${esc(t.msg)}</span><button class="sn-x" type="button" aria-label="Dismiss">${ICON("x", 13)}</button>`;
  const dismiss = () => {
    if (item.dataset.out) return;
    item.dataset.out = "1";
    item.classList.remove("on");
    setTimeout(() => item.remove(), 220);
  };
  let timer = setTimeout(dismiss, t.duration || 3200);
  item.addEventListener("pointerenter", () => clearTimeout(timer));
  item.addEventListener("pointerleave", () => { timer = setTimeout(dismiss, 1600); });
  $(".sn-x", item).onclick = dismiss;
  stack.appendChild(item);
  while (stack.children.length > 3) stack.firstElementChild.remove();
  requestAnimationFrame(() => item.classList.add("on"));
};

/* ---------- customise ---------- */
const ACCENTS = ["#2a679b", "#ff8652", "#7a5af8", "#2f9e6b", "#d6457a", "#0c1a28"];
const renderCustomise = () => {
  grid.className = "cz";
  const s = st.settings;
  grid.innerHTML = `
  <section><h3>Look</h3><div class="row"><span>Accent</span><div class="swatches" id="acc">${ACCENTS.map(c => `<button class="sw" style="background:${c}" data-c="${c}" aria-label="Accent ${c}" aria-pressed="${c === s.accent}"></button>`).join("")}</div></div>
  <div class="row"><span>Theme</span><div class="seg" id="theme">${["auto", "light", "dark"].map(t => `<button data-t="${t}" aria-pressed="${t === s.theme}">${t[0].toUpperCase() + t.slice(1)}</button>`).join("")}</div></div></section>
  <section><h3>Notch island</h3><div class="row"><span>Show the island at the top of the screen</span>${sw("cz-island", s.island, "Show island")}</div>
  <div class="row"><span>Open it when the pointer reaches it</span>${sw("cz-hover", s.islandHover, "Open island on hover")}</div><p class="muted">The island shows what's playing, timers and battery, takes dropped files and opens HELIOS when clicked.</p></section>
  <section><h3>Shortcuts</h3><div class="row"><span>Open HELIOS</span><button class="rec" id="rec">${esc(hk(s.panelHotkey))}</button><span class="muted">Click, then press the new keys</span></div>
  ${cap("snap") ? `<div class="row"><span>Snap shortcuts in every app (${esc(snapHint())})</span>${sw("cz-snap", s.snapHotkeys, "Snap shortcuts")}</div>` : ""}
  <p class="muted">Inside HELIOS, press a domain letter then an action letter: W L snaps left, S M mutes, Q 1 starts Deep work. Search shows every chord.</p></section>
  <section><h3>Home tiles</h3><div id="tiles" style="display:grid;gap:6px"></div></section>
  ${cap("login") ? `<section><h3>Startup</h3><div class="row"><span>Open HELIOS when you log in</span>${sw("cz-login", s.launchAtLogin, "Launch at login")}</div></section>` : ""}
  ${MACUI || (st.caps.extras && st.caps.extras.length) ? `<section><h3>${MACUI ? "Permissions and extras" : "Extras"}</h3>
  ${MACUI ? `<div class="tool"><span class="dot ${st.perms.accessibility || st.preview ? "ok" : ""}"></span>Accessibility: needed for window snapping and brightness keys.<button class="btn" id="cz-perm" style="margin-left:auto">Open settings</button></div>` : ""}
  ${(st.caps.extras || []).map(t => `<div class="tool"><span class="dot ${t.ok ? "ok" : ""}"></span>${esc(t.label)}: <code>${esc(t.cmd)}</code><button class="btn" data-copy="${esc(t.cmd)}" style="margin-left:auto">Copy</button></div>`).join("")}
  <p class="muted">${MACUI ? "Extras are free command-line tools from Homebrew." : "Extras are standard packages from your distribution."} HELIOS finds them automatically after you install them.</p></section>` : ""}
  <section><h3>Reset</h3><div class="btns"><button class="btn" id="cz-reset">Reset look, tiles and shortcuts</button></div></section>`;
  const set = (k, v) => H.act("settings.set", k, v);
  $("#acc").onclick = e => { const b = e.target.closest("[data-c]"); if (b) set("accent", b.dataset.c); };
  $("#theme").onclick = e => { const b = e.target.closest("[data-t]"); if (b) set("theme", b.dataset.t); };
  $("#cz-island").onclick = () => set("island", !s.island); $("#cz-hover").onclick = () => set("islandHover", !s.islandHover);
  if ($("#cz-snap")) $("#cz-snap").onclick = () => set("snapHotkeys", !s.snapHotkeys); if ($("#cz-login")) $("#cz-login").onclick = () => set("launchAtLogin", !s.launchAtLogin);
  if ($("#cz-perm")) $("#cz-perm").onclick = () => H.act("perms.request"); $("#cz-reset").onclick = () => H.act("settings.reset");
  $$("[data-copy]", grid).forEach(b => (b.onclick = () => H.act("clip.copy", b.dataset.copy)));
  const rec = $("#rec");
  rec.onclick = () => {
    rec.classList.add("on"); rec.textContent = "Press keys…";
    const onKey = e => {
      e.preventDefault(); if (["Control", "Alt", "Shift", "Meta"].includes(e.key)) return;
      const mods = [e.ctrlKey && "Control", e.altKey && "Alt", e.shiftKey && "Shift", e.metaKey && "Command"].filter(Boolean);
      const key = e.code === "Space" ? "Space" : /^Key[A-Z]$/.test(e.code) ? e.code.slice(3) : /^Digit\d$/.test(e.code) ? e.code.slice(5) : e.key.length === 1 ? e.key.toUpperCase() : e.key;
      removeEventListener("keydown", onKey, true); rec.classList.remove("on");
      if (e.key === "Escape" || !mods.length) { rec.textContent = hk(s.panelHotkey); if (!mods.length && e.key !== "Escape") toast({ msg: MACUI ? "Use at least one of ⌃ ⌥ ⇧ ⌘." : "Use at least one of Ctrl, Alt or Shift.", kind: "warn" }); return; }
      set("panelHotkey", [...mods, key].join("+"));
    };
    addEventListener("keydown", onKey, true);
  };
  const drawTiles = () => {
    const S2 = st.settings;
    $("#tiles").innerHTML = S2.tiles.map((t, i) => `<div class="tilerow" data-t="${t}"><b>${TILES[t].name}</b><button class="mv" data-mv="-1" aria-label="Move up" ${i ? "" : "disabled"}>↑</button><button class="mv" data-mv="1" aria-label="Move down" ${i < S2.tiles.length - 1 ? "" : "disabled"}>↓</button>${sw("t-" + t, !S2.hidden.includes(t), "Show " + TILES[t].name)}</div>`).join("");
  };
  drawTiles();
  $("#tiles").onclick = async e => {
    const row = e.target.closest("[data-t]"); if (!row) return; const t = row.dataset.t, S2 = st.settings;
    const mv = e.target.closest("[data-mv]");
    if (mv) { const a = [...S2.tiles], i = a.indexOf(t), j = i + +mv.dataset.mv; [a[i], a[j]] = [a[j], a[i]]; await set("tiles", a); }
    else if (e.target.closest("[role=switch]")) await set("hidden", S2.hidden.includes(t) ? S2.hidden.filter(x => x !== t) : [...S2.hidden, t]);
  };
  grid._drawTiles = drawTiles;
};

/* ---------- command bar, palette, chords ---------- */
const q = $("#q"), pal = $("#pal"), palList = $("#pal-list");
let hits = [], sel = 0, chordD = null, chordT = 0;
const navMatches = PAGES.filter(p => p[0] !== "home").map(p => ({ label: "Go to " + p[1], go: p[0], d: p[2], k: "" }));
const palDraw = () => {
  const s = q.value.trim().toLowerCase(); if (!s) { pal.hidden = true; return; }
  const words = s.split(/\s+/);
  const mine = (st.settings.scenes || []).map(x => ({ label: "Scene: " + x.name, id: "scene", args: [x.name], d: "", k: "" }));
  hits = [...ACTIONS.filter(usable), ...mine, ...navMatches, ...(window.STUDIO_HITS || [])].map(a => { const l = (a.go ? a.label : labelOf(a)).toLowerCase(); const score = words.every(w => l.includes(w)) ? (l.startsWith(s) ? 3 : l.split(/\W+/).some(x => x.startsWith(words[0])) ? 2 : 1) : 0; return [score, a]; }).filter(x => x[0]).sort((a, b) => b[0] - a[0]).slice(0, 9).map(x => x[1]);
  const cv = calcTry(q.value.trim()); if (cv !== null) hits.unshift({ label: `${q.value.trim()} = ${cv}`, id: "clip.copy", args: [String(cv)], d: "", k: "", calc: true });
  sel = Math.min(sel, Math.max(0, hits.length - 1));
  palList.innerHTML = hits.length ? hits.map((a, i) => `<li role="option" data-i="${i}" aria-selected="${i === sel}">${esc(a.go ? a.label : labelOf(a))}<em>${a.calc ? "↩ copies" : a.d ? `<kbd>${a.d}</kbd> <kbd>${a.k || "↩"}</kbd>` : ""}</em></li>`).join("") : `<li>No match. Try “snap”, “mute”, “dark”, “awake”.</li>`;
  pal.hidden = false;
};
const palRun = i => { const a = hits[i]; if (!a) return; q.value = ""; pal.hidden = true; if (a.go) { go(a.go); } else run(a.id, ...a.args); };
q.addEventListener("input", () => { sel = 0; palDraw(); });
q.addEventListener("keydown", e => {
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); sel = Math.max(0, Math.min(hits.length - 1, sel + (e.key === "ArrowDown" ? 1 : -1))); palDraw(); }
  else if (e.key === "Enter") { e.preventDefault(); palRun(sel); }
  else if (e.key === "Escape") { if (q.value) { e.stopPropagation(); q.value = ""; pal.hidden = true; } }
});
palList.addEventListener("click", e => { const li = e.target.closest("[data-i]"); if (li) palRun(+li.dataset.i); });
const go = p => { if (String(p).startsWith("app:")) { const id = String(p).slice(4); if (page !== "studio") { page = "studio"; window.STUDIO_WANT = id; renderPage(); } else if (window.STUDIO) window.STUDIO.open(id); return; } if (page === "studio" && p === "studio" && window.STUDIO) { window.STUDIO.open(""); return; } page = p; renderPage(); $("#scroll").scrollTop = 0; };
const showChord = t => { const el = $("#chord"); el.textContent = t; el.classList.toggle("on", !!t); };
addEventListener("keydown", e => {
  if (H.solo) { if (e.key === "Escape" && !pal.hidden) { pal.hidden = true; q.value = ""; } return; }
  if (e.key === "Escape") { if (e.defaultPrevented) return; if (!pal.hidden) { pal.hidden = true; q.value = ""; return; } if (chordD) { chordD = null; showChord(""); return; } H.act("panel.hide"); return; }
  const mod = MACUI ? e.metaKey : e.ctrlKey;
  if (mod && e.key === ",") { e.preventDefault(); go("customise"); return; }
  if (mod && e.key.toLowerCase() === "k") { e.preventDefault(); q.focus(); return; }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const t = e.target; if (t.matches && t.matches("input:not([type=range]),select,textarea")) return;
  const k = e.key.length === 1 ? e.key.toUpperCase() : "";
  if (!k) return;
  if (chordD && Date.now() - chordT < 3000) { const a = ACTIONS.find(x => x.d === chordD && x.k === k && usable(x)); chordD = null; showChord(""); if (a) { e.preventDefault(); run(a.id, ...a.args); } return; }
  const pg = PAGES.find(p => p[2] === k);
  if (pg) { e.preventDefault(); chordD = k; chordT = Date.now(); showChord(`${pg[1]}: ${ACTIONS.filter(a => a.d === k && usable(a)).map(a => a.k).join(" ")}`); return; }
  if (/^[A-Z0-9]$/.test(k)) { q.focus(); }
});

/* ---------- nav ---------- */
$("#nav").innerHTML = PAGES.map(p => `<button class="nav" data-p="${p[0]}"><span class="nav-ic">${ICON(p[0], 15)}</span><span class="nav-lbl">${p[1]}</span>${p[2] && p[2] !== "," ? `<kbd>${p[2]}</kbd>` : p[2] === "," ? `<kbd>${MACUI ? "⌘," : "Ctrl ,"}</kbd>` : ""}</button>`).join("");
$("#nav").onclick = e => { const b = e.target.closest("[data-p]"); if (b) go(b.dataset.p); };
$("#close").onclick = () => H.act("panel.hide");
/* quitting: a button in the sidebar, one in the top bar, ${MACUI ? "⌘" : "Ctrl+"}Q, and "Quit HELIOS" in the command bar */
const quitApp = () => { toast({ msg: "Quitting HELIOS…" }); setTimeout(() => H.act("app.quit"), 150); };
$("#quit").onclick = quitApp; $("#quit2").onclick = quitApp; ACTIONS.push(A("I", "Q", "Quit HELIOS", "app.quit"));
$("#quit").title = `Quit HELIOS completely (${MACUI ? "⌘Q" : "Ctrl+Q"})`;
addEventListener("keydown", e => { if ((MACUI ? e.metaKey : e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "q") { e.preventDefault(); quitApp(); } }, true);
document.addEventListener("pointermove", e => { const t = e.target.closest && e.target.closest(".tile,.btn,.sx-app,.sx-card"); if (t) { const r = t.getBoundingClientRect(); t.style.setProperty("--mx", (e.clientX - r.left) + "px"); t.style.setProperty("--my", (e.clientY - r.top) + "px"); } }, { passive: true });

/* ---------- live ---------- */
let capsKey = "";
H.on("state", s => { const prevTiles = st && JSON.stringify([st.settings.tiles, st.settings.hidden]); st = s; const ck = JSON.stringify(s.caps); if (ck !== capsKey) { capsKey = ck; renderPage(); return; } if (CUSTOM[page]) { paintChrome(); CUSTOM[page].update(s); return; } if (page === "customise") { const k = JSON.stringify([s.settings.tiles, s.settings.hidden]); if (k !== prevTiles && grid._drawTiles) grid._drawTiles(); else if (prevTiles !== k) renderPage(); paintChrome(); $$("#acc [data-c]").forEach(b => b.setAttribute("aria-pressed", b.dataset.c === s.settings.accent)); $$("#theme [data-t]").forEach(b => b.setAttribute("aria-pressed", b.dataset.t === s.settings.theme)); ["island", "hover:islandHover", "snap:snapHotkeys", "login:launchAtLogin"].forEach(x => { const [id, key] = x.includes(":") ? x.split(":") : [x, x]; setSw($("#cz-" + id), s.settings[key]); }); const r = $("#rec"); if (r && !r.classList.contains("on")) r.textContent = hk(s.settings.panelHotkey); return; } if (prevTiles && prevTiles !== JSON.stringify([s.settings.tiles, s.settings.hidden]) && page === "home") return renderPage(); update(); });
H.on("panel", d => { if (d.focusSearch) { q.value = ""; pal.hidden = true; setTimeout(() => q.focus(), 30); } });
H.on("route", p => go(p));
setInterval(() => { if (st && (st.timer.endsAt || st.awake.until)) { const f = mounted.get("focus"); if (f) TILES.focus.update(f, st); } }, 1000);
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => st && paintChrome());
H.state().then(s => { st = s; capsKey = JSON.stringify(s.caps); renderPage(); });
