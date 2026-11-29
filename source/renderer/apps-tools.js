"use strict";
/* Studio apps: everyday tools and tools for makers.
   Calculator, Converter, Clipboard, Snippets, Generator, Dev toolbox, Colors, Renamer. */

/* ---------- Calculator notepad (Soulver, Calculator) ---------- */
const calcEval = (src, vars) => {
  const F = { sqrt: Math.sqrt, sin: x => Math.sin(x * Math.PI / 180), cos: x => Math.cos(x * Math.PI / 180), tan: x => Math.tan(x * Math.PI / 180), log: Math.log10, ln: Math.log, abs: Math.abs, round: Math.round, floor: Math.floor, ceil: Math.ceil, exp: Math.exp };
  let s = src.replace(/,(?=\d{3}\b)/g, "").replace(/×/g, "*").replace(/÷/g, "/").replace(/\bof\b/g, "*").replace(/(\d)\s*k\b/gi, "$1*1000").replace(/(\d)\s*m\b/g, "$1*1000000");
  s = s.replace(/(\d+(?:\.\d+)?)\s*%\s*(?=\*)/g, "($1/100)").replace(/([\d.)]+)\s*([+-])\s*(\d+(?:\.\d+)?)\s*%/g, "$1$2($1*$3/100)").replace(/(\d+(?:\.\d+)?)\s*%/g, "($1/100)");
  let i = 0; const ws = () => { while (s[i] === " ") i++; };
  const atom = () => { ws(); const c = s[i];
    if (c === "(") { i++; const v = expr(); ws(); if (s[i++] !== ")") throw 0; return v; }
    if (c === "-") { i++; return -atom(); } if (c === "+") { i++; return atom(); }
    let m = /^\d*\.?\d+(e[+-]?\d+)?/i.exec(s.slice(i)); if (m) { i += m[0].length; return parseFloat(m[0]); }
    m = /^[a-z_]\w*/i.exec(s.slice(i)); if (m) { const n = m[0].toLowerCase(); i += m[0].length;
      if (F[n]) { ws(); if (s[i] === "(") { i++; const v = expr(); ws(); if (s[i++] !== ")") throw 0; return F[n](v); } return F[n](atom()); }
      if (n === "pi") return Math.PI; if (n === "e") return Math.E; if (n in vars) return vars[n]; throw 0; }
    throw 0; };
  const pow = () => { let b = atom(); ws(); if (s[i] === "^") { i++; return Math.pow(b, pow()); } if (s[i] === "!") { i++; let r = 1; for (let k = 2; k <= b; k++) r *= k; return r; } return b; };
  const term = () => { let v = pow(); for (;;) { ws(); const c = s[i]; if (c === "*") { i++; v *= pow(); } else if (c === "/") { i++; v /= pow(); } else if (c === "%") { i++; v %= pow(); } else if (c && /[\d(a-z]/i.test(c)) { v *= pow(); } else return v; } };
  const expr = () => { let v = term(); for (;;) { ws(); const c = s[i]; if (c === "+") { i++; v += term(); } else if (c === "-") { i++; v -= term(); } else return v; } };
  const v = expr(); ws(); if (i !== s.length || !isFinite(v)) throw 0; return v;
};
defApp({ id: "calc", name: "Calculator", replaces: "Calculator, Soulver", cat: "work", h: 30, key: "K", keys: "math sums",
  async mount(el) {
    let D = await db.get("calc", () => ({ cur: 0, sheets: ["// A calculator you can write in. Name things and use them later.\nrent = 1450\nfood = 120 * 4\nbills = 210\nmonthly = total\nmonthly * 12\n20% of monthly\n15% off 89.99\nsqrt(2) * 10\nans / 3"] }));
    const save = () => db.soon("calc", D);
    el.innerHTML = `<div class="sx-fill"><div class="sx-row"><div class="sx-tabs" id="cs"></div><button class="btn sm" id="cnew">${SVG("plus", 14)} Sheet</button><span class="grow"></span><small class="sx-kbd-hint">sum · total · ans · 20% of x · x + 15% · sqrt sin log · 2^8 · 5!</small><button class="btn sm" id="ccopy">Copy all</button><button class="btn sm danger" id="cdel">${SVG("trash", 14)}</button></div>
      <div class="calc-lines"><textarea id="ce" spellcheck="false"></textarea><div class="calc-out" id="co"></div></div><div class="sx-row"><b class="sx-h" id="ctot"></b></div></div>`;
    const ta = $("#ce", el), out = $("#co", el);
    const fmt = v => { const r = Math.round(v * 1e10) / 1e10; return Math.abs(r) >= 1e15 || (Math.abs(r) < 1e-6 && r) ? r.toExponential(6) : r.toLocaleString(undefined, { maximumFractionDigits: 10 }); };
    const run = () => {
      const lines = ta.value.split("\n"), vars = {}, res = []; let block = [], last = null;
      for (const raw of lines) {
        let l = raw.replace(/\/\/.*$/, "").replace(/#.*$/, "").trim(); if (!l) { block = []; res.push(null); continue; }
        let name = null; const m = /^([a-z_][\w ]*?)\s*[=:]\s*(.+)$/i.exec(l); if (m && !/^(sum|total|ans)$/i.test(m[1].trim())) { name = m[1].trim().toLowerCase().replace(/\s+/g, "_"); l = m[2]; }
        l = l.replace(/(\d+(?:\.\d+)?)\s*%\s*off\s+(.+)/i, "($2)*(1-$1/100)");
        try { const v = /^(sum|total)$/i.test(l) ? block.reduce((a, b) => a + b, 0) : calcEval(l.replace(/\b(sum|total)\b/gi, String(block.reduce((a, b) => a + b, 0))), { ...vars, ans: last ?? 0 });
          const isTotal = /\b(sum|total)\b/i.test(l); res.push(v); if (!isTotal) block.push(v); else block = []; last = v; if (name) vars[name] = v; vars.total = block.reduce((a, b) => a + b, 0);
        } catch (e) { res.push(/[\d)]$/.test(l) && /[+\-*/^]/.test(l) ? "err" : null); }
      }
      out.innerHTML = res.map(v => v === null ? "<div></div>" : v === "err" ? `<div class="err">?</div>` : `<div data-v="${v}" title="Click to copy">${fmt(v)}</div>`).join("");
      ta.style.height = Math.max(lines.length * 28 + 24, 200) + "px";
      const nums = res.filter(v => typeof v === "number"); $("#ctot", el).textContent = nums.length ? `${nums.length} answers · last ${fmt(nums[nums.length - 1])}` : "";
    };
    const tabs = () => { $("#cs", el).innerHTML = D.sheets.map((s, i) => `<button data-i="${i}" aria-pressed="${i === D.cur}">${esc((s.split("\n").find(l => l.trim() && !l.startsWith("//")) || "Sheet " + (i + 1)).slice(0, 18))}</button>`).join(""); ta.value = D.sheets[D.cur] || ""; run(); };
    ta.addEventListener("input", () => { D.sheets[D.cur] = ta.value; save(); run(); });
    ta.addEventListener("keydown", e => e.stopPropagation());
    out.onclick = e => { const d = e.target.closest("[data-v]"); if (d) copy(d.textContent.replace(/,/g, ""), "Copied " + d.textContent + "."); };
    $("#cs", el).onclick = e => { const b = e.target.closest("[data-i]"); if (b) { D.cur = +b.dataset.i; save(); tabs(); } };
    $("#cnew", el).onclick = () => { D.sheets.push(""); D.cur = D.sheets.length - 1; save(); tabs(); ta.focus(); };
    $("#cdel", el).onclick = e => arm(e.currentTarget, () => { D.sheets.splice(D.cur, 1); if (!D.sheets.length) D.sheets.push(""); D.cur = 0; save(); tabs(); }, "Delete?");
    $("#ccopy", el).onclick = () => { const L = ta.value.split("\n"), R = [...out.children].map(d => d.textContent); copy(L.map((l, i) => R[i] && R[i] !== "?" ? `${l} = ${R[i]}` : l).join("\n"), "Copied the sheet with answers."); };
    tabs(); setTimeout(() => ta.focus(), 50);
    return { destroy() { db.set("calc", D); } };
  } });

/* ---------- Converter: units and currency ---------- */
const UNITS = {
  Length: { m: 1, km: 1000, cm: .01, mm: .001, mi: 1609.344, yd: .9144, ft: .3048, in: .0254, nmi: 1852 },
  Weight: { kg: 1, g: .001, mg: 1e-6, t: 1000, lb: .45359237, oz: .028349523, st: 6.35029318 },
  Volume: { L: 1, mL: .001, "m³": 1000, gal: 3.785411784, qt: .946352946, pt: .473176473, cup: .2365882365, "fl oz": .0295735296, tbsp: .0147867648, tsp: .0049289216, "UK gal": 4.54609 },
  Area: { "m²": 1, "km²": 1e6, "cm²": 1e-4, ha: 1e4, acre: 4046.8564224, "ft²": .09290304, "in²": .00064516, "mi²": 2589988.110336 },
  Speed: { "m/s": 1, "km/h": 1 / 3.6, mph: .44704, knot: .514444, "ft/s": .3048 },
  Time: { s: 1, ms: .001, min: 60, h: 3600, day: 86400, week: 604800, year: 31557600 },
  Data: { B: 1, KB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12, KiB: 1024, MiB: 1048576, GiB: 1073741824, bit: .125 },
  Energy: { J: 1, kJ: 1e3, cal: 4.184, kcal: 4184, Wh: 3600, kWh: 3.6e6, BTU: 1055.06 },
  Pressure: { Pa: 1, kPa: 1e3, bar: 1e5, atm: 101325, psi: 6894.757, mmHg: 133.322 },
  Temperature: { "°C": "c", "°F": "f", K: "k" }
};
const tempConv = (v, a, b) => { const c = a === "°C" ? v : a === "°F" ? (v - 32) * 5 / 9 : v - 273.15; return b === "°C" ? c : b === "°F" ? c * 9 / 5 + 32 : c + 273.15; };
defApp({ id: "convert", name: "Converter", replaces: "Unit and currency converters", cat: "work", h: 95, key: "V", keys: "units currency exchange",
  async mount(el) {
    let S = await db.get("convert", () => ({ cat: "Length", a: "km", b: "mi", v: "10", cur: { from: "USD", to: "EUR", v: "100" } }));
    const save = () => db.soon("convert", S);
    el.innerHTML = `<div class="sx-split"><div class="sx-card sx-col"><div class="sx-scroll" id="vc"></div></div><div class="sx-card sx-fill" id="vb"></div></div>`;
    const draw = () => {
      $("#vc", el).innerHTML = [...Object.keys(UNITS), "Currency"].map(c => `<div class="sx-li" data-c="${c}" aria-current="${c === S.cat}"><span><b>${c}</b></span></div>`).join("");
      const b = $("#vb", el);
      if (S.cat === "Currency") return currency(b);
      const U = Object.keys(UNITS[S.cat]); if (!U.includes(S.a)) S.a = U[0]; if (!U.includes(S.b)) S.b = U[1];
      const opts = sel => U.map(u => `<option ${u === sel ? "selected" : ""}>${u}</option>`).join("");
      b.innerHTML = `<b class="sx-h">${S.cat}</b><div class="sx-grid2"><div style="display:grid;gap:8px"><input type="text" id="va" value="${esc(S.v)}" style="font:700 28px var(--display)!important"><select id="vua">${opts(S.a)}</select></div>
        <div style="display:grid;gap:8px"><input type="text" id="vbv" style="font:700 28px var(--display)!important"><select id="vub">${opts(S.b)}</select></div></div>
        <div class="sx-row"><button class="btn sm" id="vsw">⇄ Swap</button><small class="muted">Type in either box.</small></div><div class="sx-scroll"><table class="tbl" id="vall"></table></div>`;
      const conv = (v, a, bu) => S.cat === "Temperature" ? tempConv(v, a, bu) : v * UNITS[S.cat][a] / UNITS[S.cat][bu];
      const f = v => isFinite(v) ? (Math.abs(v) >= 1e9 || (Math.abs(v) < 1e-4 && v) ? v.toExponential(5) : (+v.toPrecision(10)).toLocaleString(undefined, { maximumFractionDigits: 8 })) : "";
      const num = s => { try { return calcEval(String(s), {}); } catch (e) { return NaN; } };
      const upd = from => { const va = $("#va", b), vb = $("#vbv", b);
        if (from === "b") { const n = num(vb.value); if (isFinite(n)) { va.value = f(conv(n, S.b, S.a)).replace(/,/g, ""); S.v = va.value; } }
        else { S.v = va.value; const n = num(va.value); vb.value = isFinite(n) ? f(conv(n, S.a, S.b)) : ""; }
        const n = num(S.v); $("#vall", b).innerHTML = isFinite(n) ? `<tr><th>${esc(S.v)} ${esc(S.a)} is</th><th></th></tr>` + U.filter(u => u !== S.a).map(u => `<tr data-copy="${f(conv(n, S.a, u))}"><td>${u}</td><td class="num" style="cursor:pointer">${f(conv(n, S.a, u))}</td></tr>`).join("") : "";
        save(); };
      $("#va", b).addEventListener("input", () => upd("a")); $("#vbv", b).addEventListener("input", () => upd("b"));
      $("#vua", b).onchange = e => { S.a = e.target.value; upd("a"); }; $("#vub", b).onchange = e => { S.b = e.target.value; upd("a"); };
      $("#vsw", b).onclick = () => { [S.a, S.b] = [S.b, S.a]; draw(); };
      $("#vall", b).onclick = e => { const r = e.target.closest("[data-copy]"); if (r) copy(r.dataset.copy.replace(/,/g, "")); };
      upd("a");
    };
    const currency = async b => {
      const C = S.cur; b.innerHTML = `<b class="sx-h">Currency<small id="vrd"></small></b><div class="sx-row nowrap"><input type="text" id="cv" value="${esc(C.v)}" style="font:700 28px var(--display)!important;width:160px"><select id="cf"></select><button class="btn sm" id="csw">⇄</button><select id="ct"></select></div><div class="sx-big" id="cr" style="font-size:40px">…</div><div class="sx-scroll"><table class="tbl" id="call"></table></div>`;
      let R = await db.get("rates-" + C.from, null);
      const fetchR = async () => { const r = await H.net.get(`https://api.frankfurter.app/latest?from=${C.from}`); if (!r.ok) { const r2 = await H.net.get(`https://api.frankfurter.dev/v1/latest?base=${C.from}`); if (!r2.ok) throw new Error(r2.error); return JSON.parse(r2.text); } return JSON.parse(r.text); };
      if (!R || Date.now() - R.fetched > 6 * 36e5) { try { R = { ...(await fetchR()), fetched: Date.now() }; db.set("rates-" + C.from, R); } catch (e) { if (!R) { $("#cr", b).textContent = "Offline"; $("#vrd", b).textContent = e.message; return; } } }
      const codes = [C.from, ...Object.keys(R.rates)].sort();
      $("#cf", b).innerHTML = codes.map(c => `<option ${c === C.from ? "selected" : ""}>${c}</option>`).join(""); $("#ct", b).innerHTML = codes.map(c => `<option ${c === C.to ? "selected" : ""}>${c}</option>`).join("");
      $("#vrd", b).textContent = `rates from ${R.date} · European Central Bank`;
      const upd = () => { C.v = $("#cv", b).value; let n; try { n = calcEval(C.v || "0", {}); } catch (e) { n = NaN; } const rate = C.to === C.from ? 1 : R.rates[C.to];
        $("#cr", b).textContent = isFinite(n) && rate ? `${(n * rate).toLocaleString(undefined, { style: "currency", currency: C.to })}` : "—";
        $("#call", b).innerHTML = isFinite(n) ? Object.entries(R.rates).map(([k, r]) => `<tr><td>${k}</td><td class="num">${(n * r).toLocaleString(undefined, { maximumFractionDigits: 2 })}</td></tr>`).join("") : ""; save(); };
      $("#cv", b).addEventListener("input", upd); $("#ct", b).onchange = e => { C.to = e.target.value; upd(); };
      $("#cf", b).onchange = e => { C.from = e.target.value; save(); currency(b); }; $("#csw", b).onclick = () => { [C.from, C.to] = [C.to, C.from]; save(); currency(b); };
      upd();
    };
    $("#vc", el).onclick = e => { const r = e.target.closest("[data-c]"); if (r) { S.cat = r.dataset.c; save(); draw(); } };
    draw();
    return {};
  } });

/* ---------- Clipboard history (Paste, Maccy) ---------- */
defApp({ id: "clipboard", name: "Clipboard", replaces: "Paste, Maccy, CopyClip", cat: "work", h: 260, key: "L", keys: "history copy paste",
  async mount(el) {
    let D = await db.get("clipboard", () => ({ items: [], pins: [] }));
    let q = "", seen = "";
    const merge = s => { const fresh = (s.clip || []).filter(t => !D.items.some(x => x.t === t)); if (!fresh.length) return false; D.items = [...fresh.map(t => ({ t, at: Date.now() })), ...D.items].slice(0, 300); db.soon("clipboard", D); return true; };
    el.innerHTML = `<div class="sx-fill"><div class="sx-row"><input type="search" id="kq" placeholder="Search everything you've copied" class="grow"><select id="kt"><option value="">Transform clipboard…</option>${[["upper", "UPPERCASE"], ["lower", "lowercase"], ["title", "Title Case"], ["trim", "Trim spaces"], ["plain", "Plain text"], ["sort", "Sort lines"], ["dedupe", "Remove duplicate lines"], ["json", "Format JSON"], ["b64e", "Base64 encode"], ["b64d", "Base64 decode"], ["urle", "URL encode"], ["urld", "URL decode"], ["count", "Count words"]].map(o => `<option value="${o[0]}">${o[1]}</option>`).join("")}</select><button class="btn sm danger" id="kc">Clear history</button></div>
      <div class="sx-grid2" style="flex:1;min-height:0"><div class="sx-card sx-col"><b class="sx-h">Pinned<small id="kpn"></small></b><div class="sx-scroll" id="kp"></div></div><div class="sx-card sx-col"><b class="sx-h">History<small id="khn"></small></b><div class="sx-scroll" id="kh"></div></div></div></div>`;
    const kind = t => /^https?:\/\/\S+$/.test(t.trim()) ? "link" : /^#?[0-9a-f]{6}$/i.test(t.trim()) ? "colour" : /^[\s\S]*[{};]\s*$/.test(t) && t.includes("\n") ? "code" : /^\S+@\S+\.\S+$/.test(t.trim()) ? "email" : t.length > 200 ? "long text" : "text";
    const row = (it, pinned) => `<div class="sx-li" data-t="${esc(it.t)}" title="Click to copy"><span><b style="font:500 12.5px var(--mono);white-space:pre-wrap;max-height:3.1em;overflow:hidden">${kind(it.t) === "colour" ? `<i class="sx-dot" style="--c:${it.t.trim().startsWith("#") ? it.t.trim() : "#" + it.t.trim()};display:inline-block;vertical-align:middle;margin-right:5px"></i>` : ""}${esc(it.t.slice(0, 240))}</b><small>${kind(it.t)} · ${it.t.length} chars${it.at ? " · " + ago(it.at) : ""}</small></span><button class="x" data-pin="${pinned ? "un" : "pin"}" title="${pinned ? "Unpin" : "Pin"}">${pinned ? "✕" : "📌"}</button>${pinned ? "" : `<button class="x" data-rm title="Remove">🗑</button>`}</div>`;
    const draw = () => { const s = q.toLowerCase(), f = x => !s || x.t.toLowerCase().includes(s);
      const P = D.pins.filter(f), I = D.items.filter(x => f(x) && !D.pins.some(p => p.t === x.t));
      $("#kp", el).innerHTML = P.map(x => row(x, true)).join("") || `<div class="sx-empty">Pin things you paste often.</div>`;
      $("#kh", el).innerHTML = I.slice(0, 150).map(x => row(x, false)).join("") || `<div class="sx-empty">Copy something and it appears here.</div>`;
      $("#kpn", el).textContent = D.pins.length; $("#khn", el).textContent = D.items.length + " saved"; };
    el.addEventListener("click", e => {
      const r = e.target.closest("[data-t]"); if (!r) return; const t = r.dataset.t;
      if (e.target.closest("[data-pin]")) { if (e.target.closest("[data-pin]").dataset.pin === "pin") D.pins.unshift({ t }); else D.pins = D.pins.filter(p => p.t !== t); db.soon("clipboard", D); return draw(); }
      if (e.target.closest("[data-rm]")) { D.items = D.items.filter(x => x.t !== t); db.soon("clipboard", D); return draw(); }
      H.act("clip.copy", t); });
    $("#kq", el).addEventListener("input", e => { q = e.target.value; draw(); });
    $("#kt", el).onchange = e => { if (e.target.value) H.act("clip.transform", e.target.value); e.target.value = ""; };
    $("#kc", el).onclick = e => arm(e.currentTarget, () => { D.items = []; H.act("clip.clear"); db.set("clipboard", D); draw(); }, "Clear all?");
    if (st) merge(st); draw();
    return { state(s) { const k = (s.clip || []).join("\u0000"); if (k !== seen) { seen = k; if (merge(s)) draw(); } }, store(k, v) { if (k === "clipboard") { D = v; draw(); } } };
  } });

/* ---------- Snippets (TextExpander) ---------- */
defApp({ id: "snippets", name: "Snippets", replaces: "TextExpander, aText", cat: "work", h: 300, key: "S", keys: "templates canned replies",
  async mount(el) {
    let L = await db.get("snippets2", () => ((st && st.settings.snippets) || []).map(t => ({ id: uid(), name: t.slice(0, 30), body: t })).concat([{ id: uid(), name: "Meeting notes", body: "# Meeting {date}\n\nAttendees:\n- \n\nNotes:\n- \n\nNext steps:\n- [ ] " }, { id: uid(), name: "Email sign-off", body: "Thanks,\n{name}\nSent {weekday} {time}" }]));
    let cur = L[0] && L[0].id, q = "";
    const save = () => db.soon("snippets2", L);
    el.innerHTML = `<div class="sx-split"><div class="sx-card sx-col"><div class="sx-row nowrap"><input type="search" id="sq" placeholder="Search snippets" class="grow"><button class="btn sm primary" id="sn">${SVG("plus", 14)}</button></div><div class="sx-scroll" id="sl"></div></div>
      <div class="sx-card sx-fill" id="se"></div></div>`;
    const fill = async t => { let clip = ""; try { clip = (st && st.clip && st.clip[0]) || ""; } catch (e) {} const n = new Date(); const me = (await db.get("snippet-name", "")) || "";
      return t.replace(/\{date\}/g, n.toLocaleDateString()).replace(/\{time\}/g, fmtTime(n)).replace(/\{weekday\}/g, n.toLocaleDateString(undefined, { weekday: "long" })).replace(/\{iso\}/g, dayKey(n)).replace(/\{clipboard\}/g, clip).replace(/\{name\}/g, me || "{name}").replace(/\{uuid\}/g, crypto.randomUUID()); };
    const draw = () => {
      const s = q.toLowerCase(); $("#sl", el).innerHTML = L.filter(x => !s || (x.name + x.body).toLowerCase().includes(s)).map(x => `<div class="sx-li" data-id="${x.id}" aria-current="${x.id === cur}"><span><b>${esc(x.name || "Untitled")}</b><small>${esc(x.body.replace(/\n/g, " ").slice(0, 60))}</small></span><button class="x" data-copy="${x.id}" title="Copy">⧉</button></div>`).join("") || `<div class="sx-empty">No snippets.</div>`;
      const x = L.find(y => y.id === cur); const se = $("#se", el);
      if (!x) { se.innerHTML = `<div class="sx-empty"><b>Save text you type again and again.</b>Placeholders: {date} {time} {weekday} {iso} {clipboard} {name} {uuid}</div>`; return; }
      se.innerHTML = `<div class="sx-row"><input type="text" id="sname" class="grow" value="${esc(x.name)}" placeholder="Name"><button class="btn primary" id="scp">${SVG("copy", 14)} Fill and copy</button><button class="btn sm danger" id="sdel">${SVG("trash", 14)}</button></div>
        <textarea class="editor" id="sbody" placeholder="Snippet text">${esc(x.body)}</textarea><div class="sx-row"><small class="muted">Placeholders: {date} {time} {weekday} {iso} {clipboard} {name} {uuid}</small><span class="grow"></span><small class="muted">Your name for {name}</small><input type="text" id="sme" style="width:150px"></div>`;
      db.get("snippet-name", "").then(v => { const i = $("#sme", el); if (i) i.value = v; });
      $("#sname", se).addEventListener("input", e => { x.name = e.target.value; save(); });
      $("#sbody", se).addEventListener("input", e => { x.body = e.target.value; save(); });
      $("#sname", se).addEventListener("change", draw);
      $("#sme", se).addEventListener("input", e => db.soon("snippet-name", e.target.value));
      $("#scp", se).onclick = async () => copy(await fill(x.body), "Filled in and copied. Paste it anywhere.");
      $("#sdel", se).onclick = e => arm(e.currentTarget, () => { L = L.filter(y => y !== x); cur = L[0] && L[0].id; save(); draw(); }, "Delete?");
    };
    $("#sl", el).onclick = async e => { const c = e.target.closest("[data-copy]"); if (c) { e.stopPropagation(); return copy(await fill(L.find(x => x.id === c.dataset.copy).body), "Copied."); } const r = e.target.closest("[data-id]"); if (r) { cur = r.dataset.id; draw(); } };
    $("#sq", el).addEventListener("input", e => { q = e.target.value; draw(); });
    $("#sn", el).onclick = () => { const x = { id: uid(), name: "New snippet", body: "" }; L.unshift(x); cur = x.id; save(); draw(); $("#sbody", el).focus(); };
    draw();
    return { destroy() { db.set("snippets2", L); } };
  } });

/* ---------- Generator: passwords, passphrases, PINs, IDs, dice ---------- */
const WORDS = "able acid aged also area army away baby back ball band bank base bath bear beat bell belt bike bird blue boat body bone book boot born boss both bowl bulk burn bush busy cake call calm camp card care cart case cash cast cell chat chip city clay club coal coat code cold cook cool cope copy core corn cost crew crop dark data dawn deal dear deep deer desk dial diet dirt dish dock door dose down draw drop drum dust duty earn east easy edge else even ever face fact fair fall farm fast fear feed feel file fill film find fine fire firm fish flag flat flow folk food foot ford form fort four free frog fuel full fund gain game gate gear gift girl glad goal gold golf good grab gray grew grid grow gulf hair half hall hand hard harm hawk head heat help herb hero high hill hint hire hold hole home hood hook hope horn host hour huge idea inch iron item jazz join jump jury keen keep kind king kite knee knot lady lake lamp land lane last lawn lead leaf lean left lens life lift lime line link lion list live load loan lock loft long loop lord loud love luck lung made mail main make mall many mark mass mate meal meat menu mild milk mind mine mint mist mode mood moon moss most move much muse nail name navy near neat neck need nest news next nice node noon norm nose note oaks open oval over pace pack page pain pair palm park part past path peak pear pick pier pine pink pipe plan play plot plus poem pole pond pool port post pull pure push quiz race rack rail rain ramp rank rare rate read real reed rest rice rich ride ring rise risk road rock role roof room root rope rose ruby rule rush safe sage sail salt same sand save seal seat seed seek self sell send ship shoe shop shot show side sign silk sing site size skin slow snow soap sock soft soil song soup spin spot star stay step stop suit sun swan tail talk tall tank tape task team tent term test text tide tile time tiny tone tool town tree trip true tube tune turn twin type unit vast verb view vine vote wage wait wake walk wall want warm wash wave weak wear week well west wide wild wind wine wing wire wise wolf wood wool word work yard year yoga zero zone".split(" ");
const rnd = n => { const a = new Uint32Array(1), lim = Math.floor(4294967296 / n) * n; do crypto.getRandomValues(a); while (a[0] >= lim); return a[0] % n; };
defApp({ id: "generator", name: "Generator", replaces: "Password generators, dice apps", cat: "work", h: 120, key: "G", keys: "password passphrase pin uuid random",
  async mount(el) {
    let S = await db.get("gen", () => ({ kind: "password", len: 20, upper: true, num: true, sym: true, amb: true, words: 5, sep: "-", cap: true, digits: 6, lo: 1, hi: 100, hist: [] }));
    const save = () => db.soon("gen", S);
    el.innerHTML = `<div class="sx-split wide"><div class="sx-card sx-fill"><div class="sx-tabs" id="gk">${[["password", "Password"], ["phrase", "Passphrase"], ["pin", "PIN"], ["uuid", "UUID"], ["number", "Number"], ["dice", "Coin & dice"]].map(k => `<button data-k="${k[0]}">${k[1]}</button>`).join("")}</div>
      <div class="gen" id="gv" style="font-size:22px;padding:22px;text-align:center;min-height:80px;display:grid;place-items:center"></div><div class="sx-bar2"><i id="gstr"></i></div><small class="muted" id="gsi"></small>
      <div class="sx-row" style="justify-content:center"><button class="btn primary" id="gc">${SVG("copy", 14)} Copy</button><button class="btn" id="gr">↻ New</button></div><div id="go" style="display:grid;gap:10px"></div></div>
      <div class="sx-card sx-col"><b class="sx-h">Recent<small>stays on this computer</small></b><div class="sx-scroll" id="gh"></div><button class="btn sm" id="ghc">Clear</button></div></div>`;
    let val = "";
    const gen = () => {
      if (S.kind === "password") { let A = "abcdefghijkmnopqrstuvwxyz" + (S.amb ? "" : "lo"); const U = "ABCDEFGHJKLMNPQRSTUVWXYZ" + (S.amb ? "" : "IO"), N = "23456789" + (S.amb ? "" : "01"), Y = "!@#$%^&*-_=+?";
        const sets = [A]; if (S.upper) sets.push(U); if (S.num) sets.push(N); if (S.sym) sets.push(Y); const all = sets.join("");
        let p; do { p = [...Array(S.len)].map(() => all[rnd(all.length)]).join(""); } while (!sets.every(s => [...p].some(c => s.includes(c)))); return p; }
      if (S.kind === "phrase") { const w = [...Array(S.words)].map(() => { const x = WORDS[rnd(WORDS.length)]; return S.cap ? x[0].toUpperCase() + x.slice(1) : x; }); if (S.num) w.splice(rnd(w.length + 1), 0, String(rnd(90) + 10)); return w.join(S.sep); }
      if (S.kind === "pin") return [...Array(S.digits)].map(() => rnd(10)).join("");
      if (S.kind === "uuid") return crypto.randomUUID();
      if (S.kind === "number") { const lo = Math.min(S.lo, S.hi), hi = Math.max(S.lo, S.hi); return String(lo + rnd(hi - lo + 1)); }
      return `Coin: ${rnd(2) ? "Heads" : "Tails"}   ·   Dice: ${[...Array(2)].map(() => "⚀⚁⚂⚃⚄⚅"[rnd(6)]).join(" ")}`;
    };
    const bits = () => S.kind === "password" ? S.len * Math.log2(25 + (S.upper ? 24 : 0) + (S.num ? 8 : 0) + (S.sym ? 13 : 0)) : S.kind === "phrase" ? S.words * Math.log2(WORDS.length) + (S.num ? 6.5 : 0) : S.kind === "pin" ? S.digits * Math.log2(10) : S.kind === "uuid" ? 122 : 0;
    const opts = () => {
      const o = $("#go", el); const ck = (k, l) => `<label class="sx-row" style="gap:6px"><input type="checkbox" data-o="${k}" ${S[k] ? "checked" : ""}> ${l}</label>`;
      o.innerHTML = S.kind === "password" ? `<div class="row"><label>Length</label><input type="range" data-n="len" min="8" max="64" value="${S.len}"><output>${S.len}</output></div><div class="sx-row">${ck("upper", "A–Z")}${ck("num", "0–9")}${ck("sym", "!@#")}${ck("amb", "Avoid look-alikes (l 1 O 0)")}</div>`
        : S.kind === "phrase" ? `<div class="row"><label>Words</label><input type="range" data-n="words" min="3" max="10" value="${S.words}"><output>${S.words}</output></div><div class="sx-row">${ck("cap", "Capitalise")}${ck("num", "Add a number")}<label class="sx-row" style="gap:6px">Separator <select data-s="sep">${["-", ".", "_", " ", ""].map(s => `<option value="${s}" ${s === S.sep ? "selected" : ""}>${s === " " ? "space" : s || "none"}</option>`).join("")}</select></label></div>`
        : S.kind === "pin" ? `<div class="row"><label>Digits</label><input type="range" data-n="digits" min="4" max="12" value="${S.digits}"><output>${S.digits}</output></div>`
        : S.kind === "number" ? `<div class="sx-row">From <input type="number" data-v="lo" value="${S.lo}"> to <input type="number" data-v="hi" value="${S.hi}"></div>` : "";
      $$("input[type=range]", o).forEach(r => { live(r); r.style.setProperty("--pct", ((r.value - r.min) / (r.max - r.min)) * 100 + "%"); r.addEventListener("input", () => { S[r.dataset.n] = +r.value; r.nextElementSibling.textContent = r.value; save(); roll(); }); });
      $$("[data-o]", o).forEach(c => c.addEventListener("change", () => { S[c.dataset.o] = c.checked; save(); roll(); }));
      $$("[data-s]", o).forEach(c => c.addEventListener("change", () => { S[c.dataset.s] = c.value; save(); roll(); }));
      $$("[data-v]", o).forEach(c => c.addEventListener("change", () => { S[c.dataset.v] = Math.round(+c.value || 0); save(); roll(); }));
    };
    const roll = () => { val = gen(); $("#gv", el).textContent = val; const b = bits(); $("#gstr", el).style.width = clamp(b / 128, .03, 1) * 100 + "%";
      $("#gstr", el).style.background = b < 50 ? "var(--warn)" : b < 80 ? "#d9a21b" : ""; $("#gsi", el).textContent = b ? `${Math.round(b)} bits of randomness · ${b < 50 ? "weak" : b < 80 ? "fair" : b < 110 ? "strong" : "very strong"}${b >= 60 ? ` · would take ${b > 100 ? "longer than the universe has existed" : "centuries"} to guess` : ""}` : ""; };
    const hist = () => { $("#gh", el).innerHTML = S.hist.map(h => `<div class="sx-li" data-h="${esc(h.v)}"><span><b style="font-family:var(--mono)">${esc(h.v)}</b><small>${h.k} · ${ago(h.at)}</small></span></div>`).join("") || `<div class="sx-empty">Copied values show up here.</div>`; };
    const ui = () => { $$("#gk button", el).forEach(b => b.setAttribute("aria-pressed", b.dataset.k === S.kind)); opts(); roll(); };
    $("#gk", el).onclick = e => { const b = e.target.closest("[data-k]"); if (b) { S.kind = b.dataset.k; save(); ui(); } };
    $("#gr", el).onclick = roll; $("#gv", el).onclick = roll;
    $("#gc", el).onclick = () => { copy(val, "Copied."); if (S.kind !== "dice") { S.hist = [{ v: val, k: S.kind, at: Date.now() }, ...S.hist.filter(h => h.v !== val)].slice(0, 25); save(); hist(); } };
    $("#gh", el).onclick = e => { const r = e.target.closest("[data-h]"); if (r) copy(r.dataset.h); };
    $("#ghc", el).onclick = () => { S.hist = []; save(); hist(); };
    ui(); hist();
    return {};
  } });

/* ---------- Dev toolbox (DevUtils, CyberChef) ---------- */
defApp({ id: "devtools", name: "Dev Toolbox", replaces: "DevUtils, CyberChef", cat: "dev", h: 160, key: "X", keys: "json base64 hash jwt regex timestamp diff",
  async mount(el) {
    let tab = (await db.get("dev-tab", "json"));
    const T = [["json", "JSON"], ["b64", "Base64"], ["url", "URL"], ["hash", "Hash"], ["jwt", "JWT"], ["regex", "Regex"], ["time", "Timestamp"], ["case", "Case"], ["diff", "Diff"], ["lorem", "Lorem ipsum"], ["count", "Counter"]];
    el.innerHTML = `<div class="sx-fill"><div class="sx-tabs" id="dt">${T.map(t => `<button data-t="${t[0]}">${t[1]}</button>`).join("")}</div><div class="sx-card sx-fill" id="db"></div></div>`;
    const io = (help, fn, btns = [["Run", "run"]]) => { const b = $("#db", el); b.innerHTML = `<small class="muted">${help}</small><div class="sx-grid2" style="flex:1;min-height:0"><textarea class="code" id="di" placeholder="Input" spellcheck="false"></textarea><textarea class="code" id="do" placeholder="Output" spellcheck="false" readonly></textarea></div><div class="sx-row">${btns.map(x => `<button class="btn sm ${x[1] === btns[0][1] ? "primary" : ""}" data-b="${x[1]}">${x[0]}</button>`).join("")}<span class="grow"></span><small class="muted" id="dm"></small><button class="btn sm" id="dc">${SVG("copy", 14)} Copy output</button><button class="btn sm" id="dp">Paste input</button></div>`;
      const run = async k => { const i = $("#di", b).value; try { const r = await fn(i, k); $("#do", b).value = r; $("#dm", b).textContent = ""; $("#dm", b).style.color = ""; } catch (e) { $("#do", b).value = ""; $("#dm", b).textContent = e.message || "That didn't work."; $("#dm", b).style.color = "var(--warn)"; } };
      b.querySelector(".sx-row:last-child").addEventListener("click", e => { const x = e.target.closest("[data-b]"); if (x) run(x.dataset.b); });
      $("#di", b).addEventListener("input", debounced(() => run(btns[0][1]), 250)); $("#dc", b).onclick = () => copy($("#do", b).value); $("#dp", b).onclick = () => { $("#di", b).value = (st && st.clip[0]) || ""; run(btns[0][1]); };
      $("#di", b).addEventListener("keydown", e => e.stopPropagation()); };
    const b64 = { e: s => btoa(String.fromCharCode(...new TextEncoder().encode(s))), d: s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/").replace(/\s/g, "") + "===".slice((s.replace(/\s/g, "").length + 3) % 4)), c => c.charCodeAt(0))) };
    const draw = () => {
      $$("#dt button", el).forEach(b => b.setAttribute("aria-pressed", b.dataset.t === tab)); const b = $("#db", el);
      if (tab === "json") io("Paste JSON to check, format or minify it. Errors show the line and column.", (s, k) => { try { const v = JSON.parse(s); return k === "min" ? JSON.stringify(v) : k === "sort" ? JSON.stringify(v, (key, x) => x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort()) : x, 2) : JSON.stringify(v, null, 2); } catch (e) { const m = /position (\d+)/.exec(e.message); if (m) { const p = +m[1], L = s.slice(0, p).split("\n"); throw new Error(`Not valid JSON: line ${L.length}, column ${L[L.length - 1].length + 1}`); } throw new Error("Not valid JSON: " + e.message.replace(/^JSON\.parse: /, "")); } }, [["Format", "fmt"], ["Minify", "min"], ["Sort keys", "sort"]]);
      else if (tab === "b64") io("Text in, Base64 out, or decode the other way. Handles emoji and URL-safe Base64.", (s, k) => k === "d" ? b64.d(s) : b64.e(s), [["Encode", "e"], ["Decode", "d"]]);
      else if (tab === "url") io("Encode text for use in a URL, decode it back, or break a URL into parts.", (s, k) => { if (k === "d") return decodeURIComponent(s.replace(/\+/g, " ")); if (k === "parse") { const u = new URL(s.trim()); return [`protocol  ${u.protocol}`, `host      ${u.host}`, `path      ${u.pathname}`, `hash      ${u.hash}`, "", ...[...u.searchParams].map(([a, v]) => `${a} = ${v}`)].join("\n"); } return encodeURIComponent(s); }, [["Encode", "e"], ["Decode", "d"], ["Parse URL", "parse"]]);
      else if (tab === "hash") io("Hashes of the input text, worked out on this computer.", async s => { const out = []; for (const a of ["SHA-1", "SHA-256", "SHA-384", "SHA-512"]) { const h = await crypto.subtle.digest(a, new TextEncoder().encode(s)); out.push(`${a.padEnd(8)} ${[...new Uint8Array(h)].map(x => x.toString(16).padStart(2, "0")).join("")}`); } return out.join("\n\n"); }, [["Hash", "h"]]);
      else if (tab === "jwt") io("Paste a JSON Web Token to read its header and payload. The signature isn't checked.", s => { const p = s.trim().split("."); if (p.length < 2) throw new Error("A JWT has three parts separated by dots."); const h = JSON.parse(b64.d(p[0])), pl = JSON.parse(b64.d(p[1])); const t = k => pl[k] ? `  (${new Date(pl[k] * 1000).toLocaleString()}${k === "exp" ? (pl.exp * 1000 < Date.now() ? ", expired" : ", still valid") : ""})` : ""; return `HEADER\n${JSON.stringify(h, null, 2)}\n\nPAYLOAD\n${JSON.stringify(pl, null, 2)}\n${["iat", "nbf", "exp"].filter(k => pl[k]).map(k => k + t(k)).join("\n")}`; }, [["Decode", "d"]]);
      else if (tab === "regex") { b.innerHTML = `<div class="sx-row nowrap"><input type="text" id="rp" class="grow" placeholder="Pattern, e.g. (\\w+)@(\\w+)\\.com" style="font-family:var(--mono)!important"><input type="text" id="rf" value="g" style="width:60px;font-family:var(--mono)!important" title="Flags"></div><textarea class="code" id="rt" placeholder="Test text" spellcheck="false">Write to hello@example.com or sales@helios.com</textarea><small class="muted" id="rm"></small><div class="sx-md rx sx-card" id="rh" style="flex:1;font:500 13px/1.6 var(--mono);white-space:pre-wrap"></div><textarea class="code" id="rg" readonly style="min-height:90px;flex:none"></textarea>`;
        const run = () => { const p = $("#rp", b).value, f = $("#rf", b).value, t = $("#rt", b).value; if (!p) { $("#rh", b).textContent = t; $("#rm", b).textContent = "Type a pattern."; $("#rg", b).value = ""; return; }
          let re; try { re = new RegExp(p, f.includes("g") ? f : f + "g"); } catch (e) { $("#rm", b).textContent = e.message; $("#rm", b).style.color = "var(--warn)"; return; } $("#rm", b).style.color = "";
          const M = [...t.matchAll(re)].filter(m => m[0] !== "" || true).slice(0, 500); let h = "", last = 0; for (const m of M) { if (m[0] === "") continue; h += esc(t.slice(last, m.index)) + `<mark>${esc(m[0])}</mark>`; last = m.index + m[0].length; } h += esc(t.slice(last));
          $("#rh", b).innerHTML = h; $("#rm", b).textContent = `${M.length} match${M.length === 1 ? "" : "es"}`; $("#rg", b).value = M.map((m, i) => `#${i + 1} "${m[0]}" at ${m.index}${m.length > 1 ? "\n   " + m.slice(1).map((g, j) => `$${j + 1} = ${g}`).join("\n   ") : ""}${m.groups ? "\n   " + Object.entries(m.groups).map(([k, v]) => `${k} = ${v}`).join("\n   ") : ""}`).join("\n"); };
        ["#rp", "#rf", "#rt"].forEach(q => { $(q, b).addEventListener("input", run); $(q, b).addEventListener("keydown", e => e.stopPropagation()); }); run(); }
      else if (tab === "time") { b.innerHTML = `<div class="sx-row"><input type="text" id="ti" class="grow" placeholder="Unix seconds or milliseconds, ISO date, or any date text"><button class="btn sm" id="tnow">Now</button></div><div class="sx-big" id="tlive" style="font-size:30px"></div><table class="tbl" id="tout"></table>`;
        const run = () => { const v = $("#ti", b).value.trim(); let d = !v ? new Date() : /^-?\d+(\.\d+)?$/.test(v) ? new Date(+v < 1e11 ? +v * 1000 : +v) : new Date(v); const o = $("#tout", b);
          if (isNaN(d)) { o.innerHTML = `<tr><td>Couldn't read that date.</td></tr>`; return; }
          o.innerHTML = [["Unix seconds", Math.floor(d / 1000)], ["Unix milliseconds", +d], ["ISO 8601 (UTC)", d.toISOString()], ["Local", d.toLocaleString(undefined, { dateStyle: "full", timeStyle: "long" })], ["RFC 2822", d.toUTCString()], ["Relative", ago(+d).replace("just now", Math.abs(d - Date.now()) < 6e4 ? "now" : ago(+d))], ["Day of year", Math.ceil((d - new Date(d.getFullYear(), 0, 1)) / DAY) + 1], ["Week number", (() => { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7)); return Math.ceil(((t - new Date(Date.UTC(t.getUTCFullYear(), 0, 1))) / DAY + 1) / 7); })()]].map(([k, x]) => `<tr data-copy="${esc(String(x))}" style="cursor:pointer"><td>${k}</td><td class="num">${esc(String(x))}</td></tr>`).join(""); };
        $("#ti", b).addEventListener("input", run); $("#tnow", b).onclick = () => { $("#ti", b).value = Math.floor(Date.now() / 1000); run(); }; $("#tout", b).onclick = e => { const r = e.target.closest("[data-copy]"); if (r) copy(r.dataset.copy); }; run();
        const iv = setInterval(() => { const x = $("#tlive", el); if (!x) return clearInterval(iv); x.textContent = `Now: ${Math.floor(Date.now() / 1000)}`; }, 1000); }
      else if (tab === "case") io("Change the case of words and identifiers.", (s, k) => { const w = s.replace(/([a-z0-9])([A-Z])/g, "$1 $2").split(/[\s_\-.]+/).filter(Boolean).map(x => x.toLowerCase());
        return { camel: w.map((x, i) => i ? x[0].toUpperCase() + x.slice(1) : x).join(""), pascal: w.map(x => x[0].toUpperCase() + x.slice(1)).join(""), snake: w.join("_"), kebab: w.join("-"), constant: w.join("_").toUpperCase(), title: s.toLowerCase().replace(/\b\p{L}/gu, c => c.toUpperCase()), sentence: s.toLowerCase().replace(/(^\s*|[.!?]\s+)(\p{L})/gu, (m, a, c) => a + c.toUpperCase()), upper: s.toUpperCase(), lower: s.toLowerCase() }[k]; },
        [["camelCase", "camel"], ["PascalCase", "pascal"], ["snake_case", "snake"], ["kebab-case", "kebab"], ["CONSTANT", "constant"], ["Title Case", "title"], ["Sentence case", "sentence"], ["UPPER", "upper"], ["lower", "lower"]]);
      else if (tab === "diff") { b.innerHTML = `<div class="sx-grid2" style="height:40%"><textarea class="code" id="da" placeholder="Original" spellcheck="false"></textarea><textarea class="code" id="dbb" placeholder="Changed" spellcheck="false"></textarea></div><small class="muted" id="dsum"></small><div class="sx-card sx-scroll" id="dout" style="font:500 12.5px/1.55 var(--mono);white-space:pre-wrap;user-select:text"></div>`;
        const run = () => { const A = $("#da", b).value.split("\n"), B2 = $("#dbb", b).value.split("\n"); if (A.length * B2.length > 4e6) { $("#dout", b).textContent = "Those are too long to compare here."; return; }
          const n = A.length, m = B2.length, L = [...Array(n + 1)].map(() => new Uint32Array(m + 1)); for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B2[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
          let i = 0, j = 0, out = "", add = 0, del = 0; while (i < n || j < m) { if (i < n && j < m && A[i] === B2[j]) { out += `<div>  ${esc(A[i])}</div>`; i++; j++; } else if (j < m && (i >= n || L[i][j + 1] >= L[i + 1][j])) { out += `<div style="background:color-mix(in srgb,var(--ok) 18%,transparent)">+ ${esc(B2[j])}</div>`; j++; add++; } else { out += `<div style="background:color-mix(in srgb,#e5484d 16%,transparent)">− ${esc(A[i])}</div>`; i++; del++; } }
          $("#dout", b).innerHTML = out; $("#dsum", b).textContent = `${add} added · ${del} removed`; };
        ["#da", "#dbb"].forEach(q => { $(q, b).addEventListener("input", debounced(run, 200)); $(q, b).addEventListener("keydown", e => e.stopPropagation()); }); run(); }
      else if (tab === "lorem") { const W = "lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum".split(" ");
        const sent = () => { const n = 8 + rnd(10); const s = [...Array(n)].map(() => W[rnd(W.length)]).join(" "); return s[0].toUpperCase() + s.slice(1) + "."; };
        b.innerHTML = `<div class="sx-row"><input type="number" id="ln" value="3" min="1" max="50"><select id="lk"><option value="p">paragraphs</option><option value="s">sentences</option><option value="w">words</option></select><button class="btn primary sm" id="lg">Generate</button><button class="btn sm" id="lc">${SVG("copy", 14)} Copy</button></div><textarea class="code" id="lo" readonly style="flex:1"></textarea>`;
        const run = () => { const n = clamp(+$("#ln", b).value || 1, 1, 50), k = $("#lk", b).value; $("#lo", b).value = k === "w" ? [...Array(n)].map(() => W[rnd(W.length)]).join(" ") : k === "s" ? [...Array(n)].map(sent).join(" ") : [...Array(n)].map(() => [...Array(4 + rnd(3))].map(sent).join(" ")).join("\n\n"); };
        $("#lg", b).onclick = run; $("#lc", b).onclick = () => copy($("#lo", b).value); run(); }
      else if (tab === "count") { b.innerHTML = `<textarea class="code" id="ct" placeholder="Paste or type text" style="flex:1"></textarea><div class="sx-grid3" id="cs"></div>`;
        const run = () => { const t = $("#ct", b).value, w = t.trim() ? t.trim().split(/\s+/).length : 0; $("#cs", b).innerHTML = [["Characters", t.length], ["Without spaces", t.replace(/\s/g, "").length], ["Words", w], ["Sentences", (t.match(/[.!?]+(\s|$)/g) || []).length], ["Lines", t ? t.split("\n").length : 0], ["Reading time", Math.ceil(w / 230) + " min"], ["Speaking time", Math.ceil(w / 140) + " min"], ["UTF-8 bytes", new TextEncoder().encode(t).length], ["Unique words", new Set(t.toLowerCase().match(/\p{L}+/gu) || []).size]].map(([k, v]) => `<div class="stat"><span>${k}</span><b>${v}</b></div>`).join(""); };
        $("#ct", b).addEventListener("input", run); $("#ct", b).addEventListener("keydown", e => e.stopPropagation()); run(); }
    };
    $("#dt", el).onclick = e => { const b = e.target.closest("[data-t]"); if (b) { tab = b.dataset.t; db.set("dev-tab", tab); draw(); } };
    draw();
    return {};
  } });

/* ---------- Colors (ColorSlurp, Pastel) ---------- */
const hex2rgb = h => { h = h.replace("#", ""); if (h.length === 3) h = [...h].map(c => c + c).join(""); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const rgb2hex = (r, g, b) => "#" + [r, g, b].map(x => clamp(Math.round(x), 0, 255).toString(16).padStart(2, "0")).join("");
const rgb2hsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0; if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s * 100, l * 100]; };
const hsl2rgb = (h, s, l) => { s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return [f(0) * 255, f(8) * 255, f(4) * 255]; };
const lum = hx => { const c = hex2rgb(hx).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
defApp({ id: "colors", name: "Colors", replaces: "ColorSlurp, Pastel, Digital Color Meter", cat: "dev", h: 320, key: "R", keys: "eyedropper palette contrast hex",
  async mount(el) {
    let S = await db.get("colors2", () => ({ cur: "#2a679b", saved: ((st && st.settings.colors) || []).slice(0, 30), vs: "#ffffff" }));
    const save = () => db.soon("colors2", S);
    el.innerHTML = `<div class="sx-split wide"><div class="sx-card" style="overflow:auto;display:grid;gap:12px;align-content:start"><div class="big-swatch" id="cbs"></div>
      <div class="sx-row"><button class="btn primary" id="cpick">◎ Pick from screen</button><input type="color" id="cin"><input type="text" id="chex" style="width:120px;font-family:var(--mono)!important"><button class="btn sm" id="csave">${SVG("star", 14)} Save</button><button class="btn sm" id="crand">Random</button></div>
      <table class="tbl" id="cfmt"></table><b class="sx-h">Shades</b><div class="shades" id="csh"></div><b class="sx-h">Harmonies</b><div id="charm" style="display:grid;gap:8px"></div></div>
      <div class="sx-col"><div class="sx-card" style="display:grid;gap:8px"><b class="sx-h">Contrast check</b><div class="sx-row"><small class="muted">Text on</small><input type="color" id="cvs"><span class="grow"></span></div><div id="cct"></div></div>
      <div class="sx-card sx-col" style="flex:1"><b class="sx-h">Saved<small id="csn"></small></b><div class="sx-scroll"><div class="swrow" id="csv"></div></div><div class="sx-row"><button class="btn sm" id="cexp">Copy as CSS</button><button class="btn sm danger" id="cclr">Clear</button></div></div></div></div>`;
    const draw = () => {
      const h = S.cur, [r, g, b] = hex2rgb(h), [H2, s, l] = rgb2hsl(r, g, b), dark = lum(h) < .4;
      $("#cbs", el).style.background = h; $("#cbs", el).style.color = dark ? "#fff" : "#0c1a28"; $("#cbs", el).textContent = h.toUpperCase();
      $("#cin", el).value = h; if (document.activeElement !== $("#chex", el)) $("#chex", el).value = h.toUpperCase();
      $("#cfmt", el).innerHTML = [["HEX", h.toUpperCase()], ["RGB", `rgb(${r}, ${g}, ${b})`], ["HSL", `hsl(${Math.round(H2)}, ${Math.round(s)}%, ${Math.round(l)}%)`], ["Swift", `Color(red: ${(r / 255).toFixed(3)}, green: ${(g / 255).toFixed(3)}, blue: ${(b / 255).toFixed(3)})`], ["Android", `0xFF${h.slice(1).toUpperCase()}`], ["Tailwind", `[${h}]`]].map(([k, v]) => `<tr data-copy="${esc(v)}" style="cursor:pointer"><td>${k}</td><td class="num">${esc(v)}</td></tr>`).join("");
      $("#csh", el).innerHTML = [95, 85, 72, 60, 50, 40, 30, 20, 12].map(L2 => { const x = rgb2hex(...hsl2rgb(H2, s, L2)); return `<button style="background:${x}" data-c="${x}" title="${x}"></button>`; }).join("");
      const harm = [["Complementary", [0, 180]], ["Analogous", [-30, 0, 30]], ["Triadic", [0, 120, 240]], ["Split", [0, 150, 210]], ["Square", [0, 90, 180, 270]]];
      $("#charm", el).innerHTML = harm.map(([n, A]) => `<div class="sx-row nowrap"><small class="muted" style="width:110px">${n}</small>${A.map(a => { const x = rgb2hex(...hsl2rgb((H2 + a + 360) % 360, s, l)); return `<button class="sx-swatch" style="background:${x};width:40px;height:30px" data-c="${x}" title="${x}"></button>`; }).join("")}</div>`).join("");
      $("#cvs", el).value = S.vs; const cr = contrast(h, S.vs), cr2 = contrast(h, dark ? "#ffffff" : "#000000");
      $("#cct", el).innerHTML = `<div style="background:${S.vs};color:${h};border-radius:12px;padding:14px;font:700 20px var(--display);border:1px solid var(--line)">The quick brown fox <small style="font:500 13px var(--body)">jumps over</small></div><div class="sx-row"><b style="font:800 26px var(--display)">${cr.toFixed(2)}:1</b>${[["AA text", 4.5], ["AA large", 3], ["AAA", 7]].map(([n, v]) => `<span class="sx-pill ${cr >= v ? "acc" : ""}">${cr >= v ? "✓" : "✕"} ${n}</span>`).join("")}</div><small class="muted">On ${dark ? "white" : "black"} it's ${cr2.toFixed(1)}:1.</small>`;
      $("#csv", el).innerHTML = S.saved.map(x => `<button style="background:${x}" data-c="${x}" title="${x}"></button>`).join("") || `<small class="muted">Save colours to build a palette.</small>`; $("#csn", el).textContent = S.saved.length;
    };
    const set = h => { if (/^#?[0-9a-f]{3}([0-9a-f]{3})?$/i.test(h)) { S.cur = rgb2hex(...hex2rgb(h)); save(); draw(); } };
    $("#cpick", el).onclick = async () => { if (!window.EyeDropper) return say("Picking from the screen isn't supported here.", "warn"); H.win.hold(true); try { const r = await new EyeDropper().open(); set(r.sRGBHex); copy(r.sRGBHex, `Picked ${r.sRGBHex.toUpperCase()} and copied it.`); } catch (e) {} finally { H.win.hold(false); } };
    $("#cin", el).addEventListener("input", e => set(e.target.value)); $("#chex", el).addEventListener("input", e => set(e.target.value.trim()));
    $("#csave", el).onclick = () => { if (!S.saved.includes(S.cur)) { S.saved.unshift(S.cur); S.saved = S.saved.slice(0, 60); save(); draw(); } };
    $("#crand", el).onclick = () => set(rgb2hex(...hsl2rgb(rnd(360), 55 + rnd(35), 40 + rnd(25))));
    $("#cvs", el).addEventListener("input", e => { S.vs = e.target.value; save(); draw(); });
    el.addEventListener("click", e => { const c = e.target.closest("[data-c]"); if (c) { if (e.altKey && c.closest("#csv")) { S.saved = S.saved.filter(x => x !== c.dataset.c); save(); return draw(); } set(c.dataset.c); copy(c.dataset.c.toUpperCase()); } const r = e.target.closest("[data-copy]"); if (r) copy(r.dataset.copy); });
    $("#cexp", el).onclick = () => copy(`:root {\n${S.saved.map((c, i) => `  --color-${i + 1}: ${c};`).join("\n")}\n}`, "Palette copied as CSS variables.");
    $("#cclr", el).onclick = e => arm(e.currentTarget, () => { S.saved = []; save(); draw(); }, "Clear all?");
    draw();
    return {};
  } });

/* ---------- Renamer (Name Mangler, PowerRename) ---------- */
defApp({ id: "renamer", name: "Renamer", replaces: "Name Mangler, PowerRename", cat: "system", h: 100, key: "M", keys: "batch rename files",
  async mount(el) {
    let files = [], undo = null;
    const R = { find: "", repl: "", regex: false, prefix: "", suffix: "", num: false, start: 1, padN: 2, numAt: "end", sep: " ", caseMode: "", ext: "" };
    el.innerHTML = `<div class="sx-split"><div class="sx-card sx-col" style="overflow:auto"><button class="btn primary" id="rpick">Choose files…</button><div class="drop" id="rdrop">or drop files here</div>
      <b class="sx-h">Find and replace</b><input type="text" data-r="find" placeholder="Find"><input type="text" data-r="repl" placeholder="Replace with"><label class="sx-row" style="gap:6px"><input type="checkbox" data-c="regex"> Regular expression</label>
      <b class="sx-h">Add text</b><input type="text" data-r="prefix" placeholder="Before the name"><input type="text" data-r="suffix" placeholder="After the name">
      <b class="sx-h">Numbering</b><label class="sx-row" style="gap:6px"><input type="checkbox" data-c="num"> Number the files</label><div class="sx-row"><small class="muted">Start</small><input type="number" data-n="start" value="1"><small class="muted">Digits</small><input type="number" data-n="padN" value="2" min="1" max="6"></div><div class="sx-row"><select data-r="numAt"><option value="end">After the name</option><option value="start">Before the name</option><option value="replace">Instead of the name</option></select><input type="text" data-r="sep" value=" " style="width:50px" title="Separator"></div>
      <b class="sx-h">Case</b><select data-r="caseMode"><option value="">Leave as is</option><option value="lower">lowercase</option><option value="upper">UPPERCASE</option><option value="title">Title Case</option><option value="kebab">kebab-case</option><option value="snake">snake_case</option></select>
      <b class="sx-h">Extension</b><input type="text" data-r="ext" placeholder="Leave empty to keep"></div>
      <div class="sx-card sx-fill"><div class="sx-row"><b class="sx-h" id="rn">No files yet</b><span class="grow"></span><button class="btn sm" id="rundo" disabled>Undo last rename</button><button class="btn sm" id="rclr">Clear list</button><button class="btn primary" id="rgo" disabled>Rename</button></div><div class="sx-scroll"><table class="tbl" id="rt"></table></div></div></div>`;
    const newName = (f, i) => {
      const dot = f.name.lastIndexOf("."), ext = dot > 0 ? f.name.slice(dot) : "", stem = dot > 0 ? f.name.slice(0, dot) : f.name; let s = stem;
      if (R.find) { try { s = R.regex ? s.replace(new RegExp(R.find, "g"), R.repl) : s.split(R.find).join(R.repl); } catch (e) { return null; } }
      const w = () => s.replace(/([a-z])([A-Z])/g, "$1 $2").split(/[\s_\-]+/).filter(Boolean);
      if (R.caseMode === "lower") s = s.toLowerCase(); else if (R.caseMode === "upper") s = s.toUpperCase(); else if (R.caseMode === "title") s = s.toLowerCase().replace(/\b\p{L}/gu, c => c.toUpperCase()); else if (R.caseMode === "kebab") s = w().join("-").toLowerCase(); else if (R.caseMode === "snake") s = w().join("_").toLowerCase();
      if (R.num) { const n = String(R.start + i).padStart(R.padN, "0"); s = R.numAt === "start" ? n + R.sep + s : R.numAt === "replace" ? n : s + R.sep + n; }
      s = R.prefix + s + R.suffix; const e = R.ext ? (R.ext.startsWith(".") ? R.ext : "." + R.ext) : ext;
      return (s + e).replace(/[\\/:*?"<>|]/g, "-");
    };
    const draw = () => {
      const names = files.map(newName), dup = n => names.filter(x => x && x.toLowerCase() === n.toLowerCase()).length > 1;
      $("#rn", el).textContent = files.length ? `${files.length} files · ${names.filter((n, i) => n && n !== files[i].name).length} will change` : "No files yet";
      $("#rt", el).innerHTML = files.length ? `<tr><th>Now</th><th>After</th></tr>` + files.map((f, i) => { const n = names[i], bad = !n || dup(n); return `<tr class="${bad ? "bad" : n !== f.name ? "changed" : ""}"><td title="${esc(f.dir)}">${esc(f.name)}</td><td>${bad ? (n ? esc(n) + " (duplicate)" : "invalid pattern") : esc(n)}</td></tr>`; }).join("") : `<tr><td class="sx-empty">Choose files to see the new names before anything changes.</td></tr>`;
      $("#rgo", el).disabled = !files.length || names.some((n, i) => !n || dup(n)) || names.every((n, i) => n === files[i].name); $("#rundo", el).disabled = !undo;
    };
    const add = list => { for (const f of list) if (!files.some(x => x.path === f.path)) files.push(f); files.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })); draw(); };
    $("#rpick", el).onclick = async () => add(await H.file.pick());
    const d = $("#rdrop", el); d.addEventListener("dragover", e => { e.preventDefault(); d.classList.add("over"); }); d.addEventListener("dragleave", () => d.classList.remove("over"));
    d.addEventListener("drop", e => { e.preventDefault(); d.classList.remove("over"); add([...e.dataTransfer.files].map(f => { const p = H.pathFor(f); return p && { path: p, name: p.split(/[\\/]/).pop(), dir: p.slice(0, p.length - p.split(/[\\/]/).pop().length - 1) }; }).filter(Boolean)); });
    $$("[data-r]", el).forEach(i => i.addEventListener("input", () => { R[i.dataset.r] = i.value; draw(); }));
    $$("[data-c]", el).forEach(i => i.addEventListener("change", () => { R[i.dataset.c] = i.checked; draw(); }));
    $$("[data-n]", el).forEach(i => i.addEventListener("input", () => { R[i.dataset.n] = +i.value || 0; draw(); }));
    $("#rclr", el).onclick = () => { files = []; draw(); };
    $("#rgo", el).onclick = async () => { const pairs = files.map((f, i) => [f.path, newName(f, i)]).filter((p, i) => p[1] !== files[i].name);
      // two passes so swaps (a→b, b→a) work
      const tmp = pairs.map(([p, n], i) => [p, `.helios-tmp-${i}-${n}`]); const r1 = await H.file.rename(tmp);
      const sep = p => p.includes("\\") ? "\\" : "/", back = r1.done.map(([from, to]) => [to, pairs.find(x => x[0] === from)[1]]); const r2 = await H.file.rename(back);
      undo = r2.done.map(([from, to], i) => [to, r1.done.find(x => x[1] === from)[0].split(/[\\/]/).pop()]);
      files = files.map(f => { const d2 = r2.done.find(x => r1.done.find(y => y[0] === f.path && y[1] === x[0])); if (!d2) return f; const p = d2[1]; return { ...f, path: p, name: p.split(/[\\/]/).pop() }; });
      say(r1.failed.length + r2.failed.length ? `Renamed ${r2.done.length}. ${r1.failed.length + r2.failed.length} couldn't be renamed: ${(r1.failed[0] || r2.failed[0])[1]}` : `Renamed ${r2.done.length} files.`, r1.failed.length + r2.failed.length ? "warn" : "ok"); draw(); };
    $("#rundo", el).onclick = async () => { if (!undo) return; const r = await H.file.rename(undo); files = files.map(f => { const x = r.done.find(y => y[0] === f.path); return x ? { ...f, path: x[1], name: x[1].split(/[\\/]/).pop() } : f; }); undo = null; say(`Put back ${r.done.length} names.`); draw(); };
    draw();
    return {};
  } });
