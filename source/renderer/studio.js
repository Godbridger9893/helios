"use strict";
/* HELIOS Studio: 30 full apps inside the control centre, each one able to pop out into its own window.
   This file is the frame: the app grid, opening and closing apps, storage, icons and shared helpers.
   The apps themselves live in apps-*.js and register with defApp(). */
const SX = { apps: [], byId: {}, cur: null, inst: null, root: null, cache: {}, wantSolo: H.solo };
const CATS = [["write", "Write and plan"], ["time", "Time"], ["make", "Make and capture"], ["work", "Everyday tools"], ["dev", "For makers"], ["world", "Web and money"], ["system", "This computer"]];
const ICONS = {
  notes: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 12h7M9 16h5"/>',
  tasks: '<path d="m4 7 2 2 4-4M4 16l2 2 4-4M13 7h7M13 16h7"/>',
  board: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M15 4v16M5 8h2M11 8h2M11 11h2M17 8h2"/>',
  planner: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2"/>',
  journal: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11M9 8h6"/>',
  habits: '<path d="M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10z"/><path d="m9 12 2 2 4-4"/>',
  focus: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>',
  countdown: '<path d="M6 3h12M6 21h12M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9"/>',
  calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h1M12 12h1M16 12h0M8 16h1M12 16h1M16 15v2"/>',
  convert: '<path d="M4 8h14l-4-4M20 16H6l4 4"/>',
  weather: '<path d="M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9.5 4.3 4.3 0 0 0 7 18z"/>',
  sketch: '<path d="m4 20 4-1 11-11-3-3L5 16z"/><path d="m14 7 3 3"/>',
  voice: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  recorder: '<rect x="3" y="5" width="13" height="14" rx="2"/><path d="m16 10 5-3v10l-5-3"/><circle cx="9.5" cy="12" r="2" fill="currentColor"/>',
  clipboard: '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h4"/>',
  snippets: '<path d="M8 6 3 12l5 6M16 6l5 6-5 6M14 4l-4 16"/>',
  generator: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
  devtools: '<path d="M14.5 6.5a4 4 0 0 0-5 5L3 18l3 3 6.5-6.5a4 4 0 0 0 5-5L15 12l-3-3z"/>',
  colors: '<path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2s-1-2 0-3 4 0 5-1 2-3 2-4a9 9 0 0 0-9-8z"/><circle cx="8" cy="10" r="1.2" fill="currentColor"/><circle cx="12" cy="7" r="1.2" fill="currentColor"/><circle cx="16" cy="10" r="1.2" fill="currentColor"/>',
  images: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
  reader: '<path d="M5 19a1 1 0 1 0 0-.01M4 11a9 9 0 0 1 9 9M4 4a16 16 0 0 1 16 16"/>',
  later: '<path d="M6 3h12v18l-6-4-6 4z"/>',
  money: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M16 15h2"/>',
  monitor: '<path d="M3 12h4l3-7 4 14 3-7h4"/>',
  speed: '<path d="M4 18a9 9 0 1 1 16 0"/><path d="m12 14 4-5"/><circle cx="12" cy="15" r="1.4" fill="currentColor"/>',
  breathe: '<path d="M12 20c-4 0-7-3-7-7 3 0 5 1 7 4 2-3 4-4 7-4 0 4-3 7-7 7z"/><path d="M12 13c-2-2-2-6 0-9 2 3 2 7 0 9z"/>',
  writer: '<path d="M4 20h16M6 16 16 6l2 2L8 18H6z"/>',
  cards: '<rect x="3" y="7" width="13" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-3"/>',
  renamer: '<path d="M4 7h10M4 12h7M4 17h10M17 5v14M15 5h4M15 19h4"/>',
  back: '<path d="M15 5 8 12l7 7"/>', pop: '<path d="M14 4h6v6M20 4l-8 8M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', pin: '<path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v8"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>', star: '<path d="m12 3 2.8 5.8 6.2.9-4.5 4.4 1 6.3L12 17.5 6.5 20.4l1-6.3L3 9.7l6.2-.9z"/>'
};
const SVG = (n, s = 20, w = 2) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ""}</svg>`;
const defApp = a => { SX.apps.push(a); SX.byId[a.id] = a; };

/* ---------- shared helpers for the apps ---------- */
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const DAY = 864e5;
const dayKey = (d = new Date()) => { d = new Date(d); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const fromKey = k => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
const fmtDay = (d, o = { weekday: "short", day: "numeric", month: "short" }) => new Date(d).toLocaleDateString(undefined, o);
const fmtTime = d => new Date(d).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
const ago = t => { const s = (Date.now() - t) / 1000; if (s < 60) return "just now"; if (s < 3600) return Math.floor(s / 60) + " min ago"; if (s < 86400) return Math.floor(s / 3600) + " h ago"; if (s < 7 * 86400) return Math.floor(s / 86400) + " d ago"; return fmtDay(t, { day: "numeric", month: "short", year: "numeric" }); };
const dur = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return h ? `${h}:${pad(m)}:${pad(x)}` : `${pad(m)}:${pad(x)}`; };
const bytes = n => n > 1e9 ? (n / 1e9).toFixed(2) + " GB" : n > 1e6 ? (n / 1e6).toFixed(1) + " MB" : n > 1e3 ? Math.round(n / 1e3) + " KB" : n + " B";
const say = (msg, kind) => toast({ msg, kind });
const copy = (t, msg = "Copied.") => { H.act("clip.copy", String(t)); if (msg !== "Copied.") say(msg); };
const debounced = (fn, ms = 300) => { let t; const f = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; f.flush = (...a) => { clearTimeout(t); fn(...a); }; return f; };
const arm = (btn, fn, label = "Click again") => { if (btn.dataset.arm) { delete btn.dataset.arm; btn.innerHTML = btn.dataset.l; fn(); return; } btn.dataset.l = btn.innerHTML; btn.dataset.arm = 1; btn.textContent = label; setTimeout(() => { if (btn.dataset.arm) { delete btn.dataset.arm; btn.innerHTML = btn.dataset.l; } }, 2600); };
const saveFile = async (name, data, opts = {}) => { const r = await H.file.save(name, data, opts); if (r && r.ok) { say(`Saved ${String(r.path).split(/[\\/]/).pop()}.`); return r.path; } if (r && r.error) say("Couldn't save: " + r.error, "warn"); return null; };
const blobB64 = blob => new Promise(res => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1] || ""); r.readAsDataURL(blob); });
const fileUrl = p => "file://" + (p.startsWith("/") ? "" : "/") + p.replace(/\\/g, "/").split("/").map(encodeURIComponent).join("/");
const openUrl = u => { u = String(u); if (/^https?:\/\//i.test(u)) H.act("open.url", u.replace(/^http:/i, "https:")); };
const hue = s => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
const TAGCOLORS = ["#2a679b", "#ff8652", "#7a5af8", "#2f9e6b", "#d6457a", "#d9a21b", "#0aa5b5", "#64748b"];

/* storage: one value per key, cached here, synced across windows */
const db = {
  async get(key, def) { if (key in SX.cache) return SX.cache[key]; let v = null; try { v = await H.store.get(key); } catch (e) {} SX.cache[key] = v == null ? (typeof def === "function" ? def() : def) : v; return SX.cache[key]; },
  set(key, v) { SX.cache[key] = v; H.store.set(key, v); },
  later: {}, soon(key, v) { SX.cache[key] = v; (db.later[key] = db.later[key] || debounced(x => H.store.set(key, x), 350))(v); }
};
H.on("store", ({ key, value }) => { SX.cache[key] = value; if (SX.inst && SX.inst.store) { try { SX.inst.store(key, value); } catch (e) {} } if (key === "studio-recent" && !SX.cur && SX.root) renderHome(); });
H.on("reminder", r => { say(`${r.title}${r.body ? " · " + r.body : ""}`); if (SX.inst && SX.inst.reminder) SX.inst.reminder(r); });

/* a small markdown renderer: headings, lists, tasks, quotes, code, links, bold, italic, #tags */
const mdInline = s => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<i>$2</i>").replace(/~~([^~]+)~~/g, "<s>$1</s>")
  .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a data-href="$2">$1</a>').replace(/(^|\s)(https?:\/\/[^\s<]+)/g, '$1<a data-href="$2">$2</a>').replace(/(^|\s)#([\p{L}\d_-]+)/gu, '$1<span class="tag">#$2</span>');
const md = src => {
  const L = String(src || "").split("\n"); let out = "", list = null, code = null;
  const close = () => { if (list) { out += `</${list}>`; list = null; } };
  L.forEach((l, i) => {
    if (code !== null) { if (/^```/.test(l)) { out += `<pre>${esc(code)}</pre>`; code = null; } else code += (code ? "\n" : "") + l; return; }
    if (/^```/.test(l)) { close(); code = ""; return; }
    let m;
    if ((m = /^(#{1,3})\s+(.*)/.exec(l))) { close(); out += `<h${m[1].length}>${mdInline(m[2])}</h${m[1].length}>`; }
    else if ((m = /^\s*[-*]\s+\[( |x|X)\]\s*(.*)/.exec(l))) { if (list !== "ul") { close(); out += "<ul>"; list = "ul"; } const on = m[1] !== " "; out += `<li class="task${on ? " done" : ""}"><button class="sx-check" role="checkbox" aria-checked="${on}" data-line="${i}"></button><span>${mdInline(m[2])}</span></li>`; }
    else if ((m = /^\s*[-*]\s+(.*)/.exec(l))) { if (list !== "ul") { close(); out += "<ul>"; list = "ul"; } out += `<li>${mdInline(m[1])}</li>`; }
    else if ((m = /^\s*\d+[.)]\s+(.*)/.exec(l))) { if (list !== "ol") { close(); out += "<ol>"; list = "ol"; } out += `<li>${mdInline(m[1])}</li>`; }
    else if ((m = /^>\s?(.*)/.exec(l))) { close(); out += `<blockquote>${mdInline(m[1])}</blockquote>`; }
    else if (/^(-{3,}|\*{3,})$/.test(l.trim())) { close(); out += "<hr>"; }
    else if (!l.trim()) { close(); }
    else { close(); out += `<p>${mdInline(l)}</p>`; }
  });
  if (code !== null) out += `<pre>${esc(code)}</pre>`; close(); return out;
};
const mdWire = (el, getText, setText) => el.addEventListener("click", e => {
  const a = e.target.closest("a[data-href]"); if (a) { e.preventDefault(); openUrl(a.dataset.href); return; }
  const c = e.target.closest("[data-line]"); if (c && setText) { const L = getText().split("\n"), i = +c.dataset.line; L[i] = L[i].replace(/\[( |x|X)\]/, m => (m === "[ ]" ? "[x]" : "[ ]")); setText(L.join("\n")); }
});
const mdHtml = (title, src) => `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>body{font:16px/1.65 -apple-system,system-ui,sans-serif;max-width:720px;margin:48px auto;padding:0 20px;color:#0c1a28}pre{background:#f2f5f8;padding:12px;border-radius:8px;white-space:pre-wrap}blockquote{border-left:3px solid #2a679b;margin:0;padding-left:12px;color:#56708a}li.task{list-style:none}button{all:unset}button[aria-checked=true]::before{content:"☑ "}button[aria-checked=false]::before{content:"☐ "}</style></head><body>${md(src).replace(/ data-line="\d+"/g, "")}</body></html>`;

/* a tiny chart for the apps: bars or a line, drawn into a canvas */
const chart = (cv, vals, { kind = "bar", max, color, labels } = {}) => {
  const r = devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
  cv.width = w * r; cv.height = h * r; const c = cv.getContext("2d"); c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, w, h);
  const col = color || accent(), lb = labels ? 16 : 0, H2 = h - lb - 4, m = max || Math.max(1e-9, ...vals);
  c.font = "600 10px JetBrains Mono, monospace"; c.textAlign = "center"; c.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--mist");
  if (kind === "bar") { const bw = w / Math.max(1, vals.length); vals.forEach((v, i) => { const bh = Math.max(v ? 3 : 0, (v / m) * H2); c.fillStyle = col; c.globalAlpha = i === vals.length - 1 ? 1 : .55; const x = i * bw + bw * .18, y = 4 + H2 - bh; c.beginPath(); c.roundRect(x, y, bw * .64, bh, 4); c.fill(); c.globalAlpha = 1; if (labels) { c.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--mist"); c.fillText(labels[i], x + bw * .32, h - 3); } }); }
  else { if (vals.length < 2) return; const st2 = w / (vals.length - 1); c.beginPath(); vals.forEach((v, i) => { const x = i * st2, y = 4 + H2 - (v / m) * H2; i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.strokeStyle = col; c.lineWidth = 2; c.stroke(); c.lineTo(w, h - lb); c.lineTo(0, h - lb); c.closePath(); c.globalAlpha = .15; c.fillStyle = col; c.fill(); c.globalAlpha = 1;
    if (labels) labels.forEach((t, i) => { if (t) c.fillText(t, clamp(i * st2, 14, w - 14), h - 3); }); }
};
const ring = (pct, size = 220, stroke = 12, inner = "") => { const R = (size - stroke) / 2, C = 2 * Math.PI * R; return `<div class="sx-ring" style="width:${size}px;height:${size}px"><svg width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${R}" fill="none" stroke="var(--fill)" stroke-width="${stroke}"/><circle class="ring-fg" cx="${size / 2}" cy="${size / 2}" r="${R}" fill="none" stroke="var(--accent)" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - clamp(pct, 0, 1))}" style="transition:stroke-dashoffset .5s"/></svg><div>${inner}</div></div>`; };
const setRing = (el, pct) => { const c = el.querySelector(".ring-fg"); if (!c) return; const C = +c.getAttribute("stroke-dasharray"); c.setAttribute("stroke-dashoffset", C * (1 - clamp(pct, 0, 1))); };

/* ---------- the frame ---------- */
const appHit = a => ({ label: `Open ${a.name} (replaces ${a.replaces})`, go: "app:" + a.id, d: "", k: "" });
const recent = async () => (await db.get("studio-recent", [])).filter(id => SX.byId[id]);
const renderHome = async () => {
  const el = SX.root; if (!el) return; SX.cur = null; $("#title").textContent = "Apps";
  const rec = await recent(), qv = SX.q || "";
  el.innerHTML = `<div class="sx-home sx">
    <div class="sx-hero"><div><h2>${SX.apps.length} apps. One sheet of glass.</h2><p>Everything you used a separate app for, built in and sharing your theme. Open one here, or pop it out into its own window.</p></div>
      <input type="search" id="sx-q" placeholder="Find an app…" value="${esc(qv)}" aria-label="Find an app"></div>
    ${rec.length && !qv ? `<div class="sx-cat"><h3>Recent</h3><div class="sx-recent">${rec.slice(0, 8).map(id => { const a = SX.byId[id]; return `<button class="sx-chip" data-app="${a.id}"><i class="sx-ic" style="--h:${a.h}">${SVG(a.icon || a.id, 13)}</i>${esc(a.name)}</button>`; }).join("")}</div></div>` : ""}
    ${CATS.map(([c, label]) => { const list = SX.apps.filter(a => a.cat === c && (!qv || (a.name + " " + a.replaces + " " + (a.keys || "")).toLowerCase().includes(qv.toLowerCase()))); return list.length ? `<div class="sx-cat"><h3>${label}</h3><div class="sx-apps">${list.map((a, i) => `<button class="sx-app" data-app="${a.id}" style="animation-delay:${i * 18}ms" title="${esc(a.blurb || "")}"><i class="sx-ic" style="--h:${a.h}">${SVG(a.icon || a.id, 20)}</i><span><b>${esc(a.name)}</b><small>Replaces ${esc(a.replaces)}</small></span></button>`).join("")}</div></div>` : ""; }).join("")}
  </div>`;
  const qi = $("#sx-q", el); qi.addEventListener("input", () => { SX.q = qi.value; renderHome().then(() => { const n = $("#sx-q", el); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }); });
  qi.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter") { const b = $("[data-app]", $(".sx-apps", el) || el); if (b) openApp(b.dataset.app); } if (e.key === "Escape" && qi.value) { e.preventDefault(); SX.q = ""; renderHome(); } });
  el.onclick = e => { const b = e.target.closest("[data-app]"); if (b) openApp(b.dataset.app); };
};
const closeApp = () => { if (SX.inst && SX.inst.destroy) { try { SX.inst.destroy(); } catch (e) { console.error(e); } } SX.inst = null; SX.cur = null; };
const openApp = async id => {
  const a = SX.byId[id]; if (!SX.root) return; closeApp(); if (!a) return renderHome();
  SX.cur = id; $("#title").textContent = a.name;
  const rec = (await recent()).filter(x => x !== id); rec.unshift(id); db.set("studio-recent", rec.slice(0, 12));
  const el = SX.root; el.onclick = null;
  el.innerHTML = `<div class="sx-view sx">${H.solo ? "" : `<div class="sx-bar"><button class="sx-back" id="sx-back" aria-label="All apps">${SVG("back", 16)}</button><i class="sx-ic lg" style="--h:${a.h}">${SVG(a.icon || a.id, 16)}</i><b>${esc(a.name)}</b><small>replaces ${esc(a.replaces)}</small><span class="grow"></span><span id="sx-extra" class="sx-row"></span><button class="btn sm" id="sx-pop" title="Open in its own window that stays open">${SVG("pop", 14)} Pop out</button></div>`}
    <div class="sx-body" id="sx-body"></div></div>`;
  if (!H.solo) { $("#sx-back", el).onclick = () => { closeApp(); renderHome(); }; $("#sx-pop", el).onclick = () => { closeApp(); renderHome(); H.win.popout(id); }; }
  const body = $("#sx-body", el);
  try { SX.inst = (await a.mount(body, { extra: $("#sx-extra", el) || document.createElement("span") })) || {}; if (SX.inst.state && st) SX.inst.state(st); }
  catch (e) { console.error(e); body.innerHTML = `<div class="sx-empty"><b>${esc(a.name)} hit a problem.</b>${esc(e.message)}</div>`; }
};
window.STUDIO = { open: id => { if (!SX.root || !SX.root.isConnected) { go(id ? "app:" + id : "studio"); return; } return id ? openApp(id) : (closeApp(), renderHome()); } };
CUSTOM.studio = {
  render(g) {
    g.className = "studio-page";
    const want = window.STUDIO_WANT || (!SX.root && H.solo) || ""; window.STUDIO_WANT = "";
    if (SX.root) { g.appendChild(SX.root); if (want && want !== SX.cur) openApp(want); else if (SX.inst && SX.inst.state && st) SX.inst.state(st); return; }
    SX.root = document.createElement("div"); g.appendChild(SX.root);
    if (want) openApp(want); else renderHome();
  },
  update(s) { if (SX.inst && SX.inst.state) { try { SX.inst.state(s); } catch (e) { console.error(e); } } }
};

/* solo windows: one app, its own title bar, stays open */
if (H.solo) {
  document.body.classList.add("solo"); page = "studio";
  const bar = document.createElement("div"); bar.className = "sx-solo-bar";
  bar.innerHTML = `<button class="dot" id="sx-x" aria-label="Close window"></button><button class="dot min" id="sx-m" aria-label="Minimise window"></button><span style="width:8px"></span><b id="sx-solo-t" style="font:700 14px var(--display)"></b><span class="grow" style="flex:1"></span><span class="sx-kbd-hint">HELIOS</span>`;
  $(".main").prepend(bar); $(".main").style.gridTemplateRows = "auto 1fr";
  $("#sx-x").onclick = () => { closeApp(); H.win.close(); }; $("#sx-m").onclick = () => H.win.min();
  setTimeout(() => { const x = SX.byId[H.solo]; if (x) { $("#sx-solo-t").textContent = x.name; document.title = x.name + " · HELIOS"; } }, 0);
  addEventListener("beforeunload", () => closeApp());
}
addEventListener("load", () => {
  window.STUDIO_HITS = SX.apps.map(appHit);
  const keys = "NTBPJHFCXUVWKERGYZLOMSIDQ"; const used = new Set();
  for (const a of SX.apps) { const k = [...(a.key || a.name.toUpperCase())].find(c => /[A-Z]/.test(c) && !used.has(c)) || [...keys].find(c => !used.has(c)); if (!k) continue; used.add(k); ACTIONS.push(A("A", k, "Open " + a.name, "studio.open", a.id)); }
});
