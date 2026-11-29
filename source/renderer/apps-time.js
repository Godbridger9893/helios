"use strict";
/* Studio apps: time. Focus, Clock (world clock, alarms, timers, stopwatch), Countdowns, Breathe. */

/* ---------- Focus (Be Focused, Session) ---------- */
defApp({ id: "focus", name: "Focus", replaces: "Be Focused, Session, Forest", cat: "time", h: 12, key: "O", keys: "pomodoro timer",
  async mount(el) {
    let D = await db.get("focus", () => ({ work: 25, short: 5, long: 15, every: 4, run: null, count: 0, log: [], label: "" }));
    const save = () => { db.soon("focus", D); H.remind("focus", D.run ? [{ id: "f" + D.run.ends, at: D.run.ends, title: D.run.kind === "work" ? "Focus session done" : "Break's over", body: D.run.kind === "work" ? "Nice work. Take a break." : "Ready for the next session?", app: "focus" }] : []); };
    const KIND = { work: "Focus", short: "Short break", long: "Long break" };
    el.innerHTML = `<div class="sx-split wide"><div class="sx-card sx-fill" style="align-items:center;justify-content:center;gap:18px">
      <div class="sx-tabs" id="fk"><button data-k="work">Focus</button><button data-k="short">Short break</button><button data-k="long">Long break</button></div>
      <div id="fr"></div><input type="text" id="fl" placeholder="What are you working on?" style="width:min(420px,90%);text-align:center">
      <div class="sx-row" style="justify-content:center"><button class="btn primary" id="fgo" style="min-width:140px">Start</button><button class="btn" id="fskip">Skip</button><button class="btn" id="freset">Reset</button></div>
      <small class="muted" id="fcnt"></small></div>
      <div class="sx-col"><div class="sx-card" style="display:grid;gap:10px"><b class="sx-h">Today<small id="ftod"></small></b><canvas class="sx-chart" id="fch"></canvas><small class="muted" id="fwk"></small></div>
      <div class="sx-card" style="display:grid;gap:8px"><b class="sx-h">Lengths</b>${[["work", "Focus"], ["short", "Short break"], ["long", "Long break"], ["every", "Long break every"]].map(([k, n]) => `<div class="row"><label>${n}</label><input type="number" min="1" max="${k === "every" ? 12 : 180}" data-set="${k}" value="${D[k]}"><small class="muted">${k === "every" ? "sessions" : "min"}</small></div>`).join("")}</div>
      <div class="sx-card sx-col" style="flex:1"><b class="sx-h">Log</b><div class="sx-scroll" id="flog"></div></div></div></div>`;
    let kind = D.run ? D.run.kind : "work";
    const left = () => D.run ? (D.run.paused ? D.run.left : Math.max(0, D.run.ends - Date.now())) : D[kind] * 6e4;
    const finish = () => { const r = D.run; if (r.kind === "work") { D.log.unshift({ at: Date.now(), min: Math.round(r.total / 6e4), label: r.label || "" }); D.log = D.log.slice(0, 500); D.count++; } D.run = null; kind = r.kind === "work" ? (D.count % D.every === 0 ? "long" : "short") : "work"; save(); draw(); };
    const draw = () => {
      const l = left(), tot = D.run ? D.run.total : D[kind] * 6e4;
      $$("#fk button", el).forEach(b => b.setAttribute("aria-pressed", b.dataset.k === kind));
      const r = $("#fr", el); if (!r.firstChild) r.innerHTML = ring(0, 270, 14, `<div class="sx-big" id="ft"></div><small class="muted" id="fs"></small>`);
      setRing(r, D.run ? 1 - l / tot : 0); $("#ft", el).textContent = dur(l / 1000); $("#fs", el).textContent = D.run ? (D.run.paused ? "Paused" : KIND[kind]) : KIND[kind];
      $("#fgo", el).textContent = !D.run ? "Start" : D.run.paused ? "Resume" : "Pause";
      $("#fcnt", el).textContent = `${D.count % D.every} of ${D.every} sessions until a long break`;
      const today = dayKey(), tod = D.log.filter(x => dayKey(x.at) === today);
      $("#ftod", el).textContent = `${tod.reduce((a, x) => a + x.min, 0)} min · ${tod.length} sessions`;
      const days = [...Array(7)].map((_, i) => dayKey(Date.now() - (6 - i) * DAY)), mins = days.map(k => D.log.filter(x => dayKey(x.at) === k).reduce((a, x) => a + x.min, 0));
      chart($("#fch", el), mins, { labels: days.map(k => fmtDay(fromKey(k), { weekday: "narrow" })) });
      $("#fwk", el).textContent = `${mins.reduce((a, b) => a + b, 0)} focused minutes this week`;
      $("#flog", el).innerHTML = D.log.slice(0, 40).map(x => `<div class="sx-li"><span><b>${esc(x.label || "Focus")}</b><small>${x.min} min · ${ago(x.at)}</small></span></div>`).join("") || `<div class="sx-empty">Finished sessions show up here.</div>`;
      if (document.activeElement !== $("#fl", el)) $("#fl", el).value = D.run ? D.run.label || "" : D.label || "";
    };
    $("#fk", el).onclick = e => { const b = e.target.closest("[data-k]"); if (b && !D.run) { kind = b.dataset.k; draw(); } else if (b) say("Reset the timer to switch.", "warn"); };
    $("#fgo", el).onclick = () => {
      if (!D.run) D.run = { kind, total: D[kind] * 6e4, ends: Date.now() + D[kind] * 6e4, label: $("#fl", el).value.trim() };
      else if (D.run.paused) { D.run.ends = Date.now() + D.run.left; D.run.paused = false; } else { D.run.left = D.run.ends - Date.now(); D.run.paused = true; }
      save(); draw(); };
    $("#fskip", el).onclick = () => { if (D.run) finish(); else { kind = kind === "work" ? "short" : "work"; draw(); } };
    $("#freset", el).onclick = () => { D.run = null; save(); draw(); };
    $("#fl", el).addEventListener("input", e => { D.label = e.target.value; if (D.run) D.run.label = e.target.value; db.soon("focus", D); });
    $$("[data-set]", el).forEach(i => i.addEventListener("change", () => { D[i.dataset.set] = clamp(+i.value || 1, 1, 180); save(); draw(); }));
    const tick = setInterval(() => { if (D.run && !D.run.paused && Date.now() >= D.run.ends) finish(); else if (D.run) draw(); }, 500);
    draw();
    return { store(k, v) { if (k === "focus") { D = v; if (D.run) kind = D.run.kind; draw(); } }, destroy() { clearInterval(tick); } };
  } });

/* ---------- Clock: world clock, alarms, timers, stopwatch ---------- */
defApp({ id: "clock", name: "Clock", replaces: "Clock, alarms, timers", cat: "time", h: 200, key: "C", keys: "alarm stopwatch world time zones",
  async mount(el) {
    let D = await db.get("clock", () => ({ zones: (st && st.settings.clocks) || ["Europe/London", "America/New_York", "Asia/Tokyo"], alarms: [], timers: [], sw: { start: 0, acc: 0, laps: [] } }));
    let tab = "world";
    const save = () => { db.soon("clock", D); sync(); };
    const nextAlarm = a => { const now = new Date(); for (let i = 0; i < 8; i++) { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, +a.time.slice(0, 2), +a.time.slice(3)); if (d > now && (!a.days.length || a.days.includes(d.getDay()))) return +d; } return 0; };
    const sync = debounced(() => { const out = []; D.alarms.filter(a => a.on).forEach(a => { const at = nextAlarm(a); if (at) out.push({ id: a.id, at, title: "⏰ " + (a.label || "Alarm"), body: fmtTime(at), app: "clock" }); }); D.timers.filter(t => t.ends && !t.paused).forEach(t => out.push({ id: t.id, at: t.ends, title: "⏱ " + (t.label || "Timer") + " done", body: dur(t.total / 1000), app: "clock" })); H.remind("clock", out); }, 300);
    const ZONES = Intl.supportedValuesOf ? Intl.supportedValuesOf("timeZone") : ["UTC", "Europe/London", "Europe/Paris", "America/New_York", "America/Los_Angeles", "Asia/Tokyo", "Asia/Singapore", "Australia/Sydney"];
    el.innerHTML = `<div class="sx-fill"><div class="sx-tabs" id="ct">${[["world", "World clock"], ["alarms", "Alarms"], ["timers", "Timers"], ["sw", "Stopwatch"]].map(t => `<button data-t="${t[0]}">${t[1]}</button>`).join("")}</div><div class="sx-card sx-fill" id="cb"></div></div>`;
    const cb = $("#cb", el);
    const tzTime = (z, o = { hour: "numeric", minute: "2-digit" }) => new Date().toLocaleTimeString(undefined, { ...o, timeZone: z });
    const offset = z => { const n = new Date(), a = new Date(n.toLocaleString("en-US", { timeZone: z })), b = new Date(n.toLocaleString("en-US")); const h = Math.round((a - b) / 36e5 * 2) / 2; return h === 0 ? "Same time" : (h > 0 ? "+" : "") + h + " h"; };
    const analog = (z, s = 120) => { const d = new Date(new Date().toLocaleString("en-US", { timeZone: z })), h = d.getHours() % 12 + d.getMinutes() / 60, m = d.getMinutes() + d.getSeconds() / 60, night = d.getHours() < 6 || d.getHours() >= 19;
      const hand = (a, l, w, c) => `<line x1="50" y1="50" x2="${50 + l * Math.sin(a)}" y2="${50 - l * Math.cos(a)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
      return `<svg width="${s}" height="${s}" viewBox="0 0 100 100"><circle cx="50" cy="50" r="47" fill="${night ? "#0c1a28" : "#fff"}" stroke="var(--line)"/>${[...Array(12)].map((_, i) => `<circle cx="${50 + 39 * Math.sin(i * Math.PI / 6)}" cy="${50 - 39 * Math.cos(i * Math.PI / 6)}" r="${i % 3 ? 1 : 2}" fill="${night ? "#9db2c8" : "#56708a"}"/>`).join("")}${hand(h * Math.PI / 6, 22, 4, night ? "#fff" : "#0c1a28")}${hand(m * Math.PI / 30, 33, 3, night ? "#fff" : "#0c1a28")}${hand(d.getSeconds() * Math.PI / 30, 36, 1.4, "#ff8652")}<circle cx="50" cy="50" r="2.5" fill="#ff8652"/></svg>`; };
    const draw = () => {
      $$("#ct button", el).forEach(b => b.setAttribute("aria-pressed", b.dataset.t === tab));
      if (tab === "world") {
        cb.innerHTML = `<div class="sx-row"><select id="cz" class="grow">${ZONES.map(z => `<option>${z}</option>`).join("")}</select><button class="btn primary" id="cza">Add city</button></div>
          <div class="sx-scroll"><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:12px" id="czl"></div></div>`;
        $("#cz", cb).value = "Europe/Paris";
        $("#cza", cb).onclick = () => { const z = $("#cz", cb).value; if (!D.zones.includes(z)) { D.zones.push(z); save(); draw(); } };
        $("#czl", cb).onclick = e => { const x = e.target.closest("[data-zx]"); if (x) { D.zones = D.zones.filter(z => z !== x.dataset.zx); save(); draw(); } };
        tickWorld();
      } else if (tab === "alarms") {
        cb.innerHTML = `<div class="sx-row"><input type="time" id="at" value="07:30"><input type="text" id="al" placeholder="Label" class="grow"><div class="seg" id="ad">${["S", "M", "T", "W", "T", "F", "S"].map((d, i) => `<button data-d="${i}" aria-pressed="false">${d}</button>`).join("")}</div><button class="btn primary" id="aa">Add alarm</button></div>
          <small class="muted">No days picked means it rings once. Alarms ring as notifications, even when HELIOS is closed.</small><div class="sx-scroll" id="alist"></div>`;
        $("#ad", cb).onclick = e => { const b = e.target.closest("[data-d]"); if (b) b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true"); };
        $("#aa", cb).onclick = () => { D.alarms.push({ id: uid(), time: $("#at", cb).value || "07:30", label: $("#al", cb).value.trim(), days: $$("#ad [aria-pressed=true]", cb).map(b => +b.dataset.d), on: true }); save(); draw(); say("Alarm set."); };
        $("#alist", cb).innerHTML = D.alarms.length ? D.alarms.sort((a, b) => a.time.localeCompare(b.time)).map(a => { const nx = a.on && nextAlarm(a); return `<div class="sx-li"><span><b style="font:700 26px var(--display)">${a.time}</b><small>${esc(a.label || "Alarm")} · ${a.days.length ? a.days.length === 7 ? "Every day" : a.days.map(d => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d]).join(" ") : "Once"}${nx ? " · rings " + ago(2 * Date.now() - nx).replace(" ago", "").replace("just now", "now") + " from now" : ""}</small></span>${sw("al-" + a.id, a.on, "Alarm on")}<button class="x" data-ax="${a.id}">✕</button></div>`; }).join("") : `<div class="sx-empty">No alarms.</div>`;
        $("#alist", cb).onclick = e => { const s = e.target.closest("[role=switch]"); if (s) { const a = D.alarms.find(x => "al-" + x.id === s.id); a.on = !a.on; save(); draw(); } const x = e.target.closest("[data-ax]"); if (x) { D.alarms = D.alarms.filter(a => a.id !== x.dataset.ax); save(); draw(); } };
      } else if (tab === "timers") {
        cb.innerHTML = `<div class="sx-row">${[1, 3, 5, 10, 15, 30, 60].map(m => `<button class="btn sm" data-qm="${m}">${m < 60 ? m + " min" : "1 h"}</button>`).join("")}<span class="grow"></span><input type="number" id="tm" min="0" max="999" value="0" title="minutes" style="width:70px"><small class="muted">min</small><input type="number" id="ts" min="0" max="59" value="30" style="width:70px"><small class="muted">sec</small><input type="text" id="tlb" placeholder="Label" style="width:140px"><button class="btn primary" id="ta">Start</button></div>
          <div class="sx-scroll"><div id="tl" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px"></div></div>`;
        const start = (ms, label) => { if (ms < 1000) return; D.timers.push({ id: uid(), label, total: ms, ends: Date.now() + ms, paused: false, left: 0 }); save(); draw(); };
        $("#ta", cb).onclick = () => start((+$("#tm", cb).value * 60 + +$("#ts", cb).value) * 1000, $("#tlb", cb).value.trim());
        cb.querySelector(".sx-row").addEventListener("click", e => { const b = e.target.closest("[data-qm]"); if (b) start(+b.dataset.qm * 6e4, ""); });
        $("#tl", cb).onclick = e => { const b = e.target.closest("[data-ta]"); if (!b) return; const t = D.timers.find(x => x.id === b.dataset.id);
          if (b.dataset.ta === "x") D.timers = D.timers.filter(x => x !== t); else if (b.dataset.ta === "p") { if (t.paused) { t.ends = Date.now() + t.left; t.paused = false; } else { t.left = t.ends - Date.now(); t.paused = true; } } else if (b.dataset.ta === "r") { t.ends = Date.now() + t.total; t.paused = false; } save(); draw(); };
        tickTimers();
      } else {
        cb.innerHTML = `<div style="display:grid;place-items:center;gap:16px;padding:20px 0"><div class="sx-big" id="swt" style="font-size:84px">00:00.00</div><div class="sx-row"><button class="btn primary" id="sws" style="min-width:120px"></button><button class="btn" id="swl">Lap</button><button class="btn" id="swr">Reset</button></div></div><div class="sx-scroll" id="swlist"></div>`;
        $("#sws", cb).onclick = () => { const s = D.sw; if (s.start) { s.acc += Date.now() - s.start; s.start = 0; } else s.start = Date.now(); save(); drawSw(); };
        $("#swl", cb).onclick = () => { const s = D.sw, now = s.acc + (s.start ? Date.now() - s.start : 0); if (!now) return; s.laps.unshift(now); save(); drawSw(); };
        $("#swr", cb).onclick = () => { D.sw = { start: 0, acc: 0, laps: [] }; save(); drawSw(); };
        drawSw();
      }
    };
    const swFmt = ms => `${pad(Math.floor(ms / 6e4))}:${pad(Math.floor(ms / 1000) % 60)}.${pad(Math.floor(ms / 10) % 100)}`;
    const drawSw = () => { const s = D.sw, now = s.acc + (s.start ? Date.now() - s.start : 0); const t = $("#swt", el); if (!t) return; t.textContent = swFmt(now); $("#sws", el).textContent = s.start ? "Stop" : now ? "Resume" : "Start";
      const L = s.laps.map((x, i) => x - (s.laps[i + 1] || 0)); const mn = Math.min(...L), mx = Math.max(...L);
      $("#swlist", el).innerHTML = L.map((x, i) => `<div class="sx-li"><span><b>Lap ${L.length - i}</b></span><b style="font-family:var(--mono);color:${L.length > 2 && x === mn ? "var(--ok)" : L.length > 2 && x === mx ? "var(--warn)" : "inherit"}">${swFmt(x)}</b></div>`).join(""); };
    const tickWorld = () => { const l = $("#czl", el); if (!l) return; const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
      l.innerHTML = [here, ...D.zones.filter(z => z !== here)].map(z => `<div class="sx-card" style="display:grid;justify-items:center;gap:6px;background:var(--fill)">${analog(z)}<b style="font:700 22px var(--display)">${tzTime(z)}</b><small class="muted">${esc(z.split("/").pop().replace(/_/g, " "))} · ${z === here ? "Here" : offset(z)} · ${new Date().toLocaleDateString(undefined, { weekday: "short", timeZone: z })}</small>${z !== here ? `<button class="btn sm" data-zx="${z}">Remove</button>` : ""}</div>`).join(""); };
    const tickTimers = () => { const l = $("#tl", el); if (!l) return; let changed = false;
      D.timers.forEach(t => { if (!t.paused && t.ends && Date.now() >= t.ends) { t.ends = 0; t.done = true; changed = true; } });
      if (changed) save();
      l.innerHTML = D.timers.length ? D.timers.map(t => { const left = t.done ? 0 : t.paused ? t.left : t.ends - Date.now(); return `<div class="sx-card" style="display:grid;justify-items:center;gap:8px;background:var(--fill)">${ring(1 - left / t.total, 150, 10, `<b style="font:800 26px var(--display);font-variant-numeric:tabular-nums">${t.done ? "Done" : dur(left / 1000)}</b><br><small class="muted">${esc(t.label || dur(t.total / 1000))}</small>`)}<div class="sx-row">${t.done ? `<button class="btn sm" data-ta="r" data-id="${t.id}">Restart</button>` : `<button class="btn sm" data-ta="p" data-id="${t.id}">${t.paused ? "Resume" : "Pause"}</button>`}<button class="btn sm" data-ta="x" data-id="${t.id}">Remove</button></div></div>`; }).join("") : `<div class="sx-empty" style="grid-column:1/-1">Start a timer. Several can run at once.</div>`; };
    $("#ct", el).onclick = e => { const b = e.target.closest("[data-t]"); if (b) { tab = b.dataset.t; draw(); } };
    const iv = setInterval(() => { if (tab === "world" && new Date().getSeconds() % 1 === 0) tickWorld(); if (tab === "timers") tickTimers(); }, 1000);
    const fast = setInterval(() => { if (tab === "sw" && D.sw.start) drawSw(); }, 40);
    draw(); sync();
    return { store(k, v) { if (k === "clock") { D = v; if (tab !== "sw") draw(); } }, destroy() { clearInterval(iv); clearInterval(fast); db.set("clock", D); } };
  } });

/* ---------- Countdowns ---------- */
defApp({ id: "countdown", name: "Countdowns", replaces: "Countdown, birthday apps", cat: "time", h: 330, key: "D", keys: "birthday event days until",
  async mount(el) {
    let L = await db.get("countdowns", () => [{ id: uid(), name: "New Year", date: `${new Date().getFullYear() + 1}-01-01`, yearly: true, c: 1 }]);
    const save = () => { db.soon("countdowns", L); H.remind("countdown", L.map(c => ({ id: c.id, at: +fromKey(next(c)) + 9 * 36e5, title: "🎉 " + c.name, body: "It's today!", app: "countdown" }))); };
    const next = c => { if (!c.yearly) return c.date; const t = dayKey(), [, m, d] = c.date.split("-"); let y = new Date().getFullYear(); let k = `${y}-${m}-${d}`; if (k < t) k = `${y + 1}-${m}-${d}`; return k; };
    const days = c => Math.round((fromKey(next(c)) - fromKey(dayKey())) / DAY);
    el.innerHTML = `<div class="sx-fill"><div class="sx-card sx-row"><input type="text" id="cn" placeholder="What are you counting down to?" class="grow"><input type="date" id="cd"><label class="sx-row" style="gap:6px"><input type="checkbox" id="cy"> Every year</label><button class="btn primary" id="ca">Add</button></div><div class="sx-scroll"><div id="cl" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px"></div></div></div>`;
    const draw = () => { $("#cl", el).innerHTML = L.length ? [...L].sort((a, b) => days(a) - days(b)).map(c => { const n = days(c); return `<div class="sx-card" style="display:grid;gap:4px;background:linear-gradient(150deg,color-mix(in srgb,${TAGCOLORS[c.c % 8]} 30%,var(--tile2)),var(--tile))"><small class="muted">${fmtDay(fromKey(next(c)), { weekday: "long", day: "numeric", month: "long", year: "numeric" })}${c.yearly ? " · yearly" : ""}</small><b style="font:700 17px var(--display)">${esc(c.name)}</b><div class="sx-big" style="font-size:54px">${n < 0 ? "–" : n === 0 ? "Today" : n}</div><small class="muted">${n < 0 ? `${-n} days ago` : n === 0 ? "🎉" : n === 1 ? "day to go" : `days to go · ${Math.floor(n / 7)} weeks`}</small><button class="btn sm" data-x="${c.id}" style="justify-self:end">Remove</button></div>`; }).join("") : `<div class="sx-empty" style="grid-column:1/-1">Add a birthday, trip or deadline.</div>`; };
    const add = () => { const n = $("#cn", el).value.trim(), d = $("#cd", el).value; if (!n || !d) return say("Give it a name and a date.", "warn"); L.push({ id: uid(), name: n, date: d, yearly: $("#cy", el).checked, c: L.length }); $("#cn", el).value = ""; save(); draw(); };
    $("#ca", el).onclick = add; $("#cn", el).addEventListener("keydown", e => e.key === "Enter" && add());
    $("#cl", el).onclick = e => { const x = e.target.closest("[data-x]"); if (x) { L = L.filter(c => c.id !== x.dataset.x); save(); draw(); } };
    draw(); save();
    return { store(k, v) { if (k === "countdowns") { L = v; draw(); } } };
  } });

/* ---------- Breathe (Calm, Headspace breathing) ---------- */
defApp({ id: "breathe", name: "Breathe", replaces: "Calm, breathing apps", cat: "time", h: 175, key: "E", keys: "meditate relax calm",
  async mount(el) {
    const P = { box: ["Box breathing", [["Breathe in", 4], ["Hold", 4], ["Breathe out", 4], ["Hold", 4]]], relax: ["4‑7‑8 relax", [["Breathe in", 4], ["Hold", 7], ["Breathe out", 8]]], calm: ["Coherent", [["Breathe in", 5.5], ["Breathe out", 5.5]]], energy: ["Wake up", [["Breathe in", 2], ["Breathe out", 2]]] };
    let pat = "box", mins = 3, run = null, ac = null;
    el.innerHTML = `<div class="sx-card sx-fill"><div class="sx-row"><div class="sx-tabs" id="bp">${Object.entries(P).map(([k, v]) => `<button data-p="${k}">${v[0]}</button>`).join("")}</div><span class="grow"></span><div class="seg" id="bm">${[1, 3, 5, 10].map(m => `<button data-m="${m}">${m} min</button>`).join("")}</div><label class="sx-row" style="gap:6px"><input type="checkbox" id="bs" checked> Soft tones</label></div>
      <div class="breathe"><div class="orb" id="bo"></div><div class="lbl" id="bl">Ready</div></div><div class="sx-row" style="justify-content:center"><button class="btn primary" id="bg" style="min-width:160px">Begin</button><small class="muted" id="bt"></small></div></div>`;
    const tone = f => { if (!$("#bs", el).checked) return; try { ac = ac || new AudioContext(); const o = ac.createOscillator(), g = ac.createGain(); o.type = "sine"; o.frequency.value = f; g.gain.setValueAtTime(0, ac.currentTime); g.gain.linearRampToValueAtTime(.08, ac.currentTime + .15); g.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + 1.6); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + 1.7); } catch (e) {} };
    const ui = () => { $$("#bp button", el).forEach(b => b.setAttribute("aria-pressed", b.dataset.p === pat)); $$("#bm button", el).forEach(b => b.setAttribute("aria-pressed", +b.dataset.m === mins)); $("#bg", el).textContent = run ? "Stop" : "Begin"; };
    const stop = (done) => { if (run) clearTimeout(run.t); run = null; $("#bo", el).style.transitionDuration = "1.5s"; $("#bo", el).style.transform = "scale(.55)"; $("#bl", el).textContent = done ? "Well done" : "Ready"; $("#bt", el).textContent = ""; ui(); if (done) tone(392); };
    const step = i => { if (!run) return; const steps = P[pat][1], [label, secs] = steps[i % steps.length], o = $("#bo", el);
      if (Date.now() >= run.end && i % steps.length === 0) return stop(true);
      o.style.transitionDuration = secs + "s"; if (label === "Breathe in") { o.style.transform = "scale(1)"; tone(330); } else if (label === "Breathe out") { o.style.transform = "scale(.55)"; tone(262); }
      let n = Math.ceil(secs); const lb = $("#bl", el); lb.textContent = `${label} · ${n}`; const cnt = setInterval(() => { n--; if (n > 0 && run) lb.textContent = `${label} · ${n}`; else clearInterval(cnt); }, 1000);
      $("#bt", el).textContent = `${dur(Math.max(0, run.end - Date.now()) / 1000)} left`;
      run.t = setTimeout(() => step(i + 1), secs * 1000); };
    $("#bp", el).onclick = e => { const b = e.target.closest("[data-p]"); if (b) { pat = b.dataset.p; if (run) { stop(); } ui(); } };
    $("#bm", el).onclick = e => { const b = e.target.closest("[data-m]"); if (b) { mins = +b.dataset.m; ui(); } };
    $("#bg", el).onclick = () => { if (run) return stop(); run = { end: Date.now() + mins * 6e4 }; ui(); step(0); };
    ui();
    return { destroy() { stop(); if (ac) ac.close(); } };
  } });
