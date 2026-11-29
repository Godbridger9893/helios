"use strict";
/* Studio apps: make and capture. Sketch, Voice memos, Screen recorder, Image studio. */

/* ---------- Sketch (Paint, whiteboards) ---------- */
defApp({ id: "sketch", name: "Sketch", replaces: "Paint, whiteboard apps", cat: "make", h: 345, key: "Z", keys: "draw whiteboard paint",
  async mount(el) {
    let S = await db.get("sketch", () => ({ pages: [[]], cur: 0, bg: "grid" }));
    let tool = "pen", color = "#0c1a28", size = 4, redo = [], drawing = null;
    const save = () => db.soon("sketch", S);
    const TOOLS = [["pen", "✎", "Pen"], ["marker", "▬", "Highlighter"], ["line", "╱", "Line"], ["arrow", "➚", "Arrow"], ["rect", "▭", "Box"], ["ellipse", "◯", "Circle"], ["text", "T", "Text"], ["eraser", "⌫", "Eraser"]];
    const COLS = ["#0c1a28", "#e5484d", "#ff8652", "#d9a21b", "#2f9e6b", "#2a679b", "#7a5af8", "#d6457a", "#ffffff"];
    el.innerHTML = `<div class="sx-fill"><div class="sx-row sk-tools">${TOOLS.map(t => `<button data-tool="${t[0]}" title="${t[2]}">${t[1]}</button>`).join("")}<span style="width:8px"></span>${COLS.map(c => `<button class="sx-swatch" data-col="${c}" style="background:${c}"></button>`).join("")}<input type="color" id="skc" title="Any colour">
      <span style="width:8px"></span><div class="seg" id="sks">${[2, 4, 8, 16].map(s => `<button data-s="${s}">${s}</button>`).join("")}</div><span class="grow"></span><button title="Undo" id="sku">↶</button><button title="Redo" id="skr">↷</button><select id="skbg"><option value="grid">Grid</option><option value="dots">Dots</option><option value="blank">Blank</option></select><button class="btn sm" id="skx">Clear</button><button class="btn sm" id="skp">Export PNG</button></div>
      <div class="sk-wrap"><canvas id="skcv"></canvas></div><div class="sx-row"><small class="muted">Page</small><div class="sx-tabs" id="skpg"></div><button class="btn sm" id="skpn">${SVG("plus", 14)} Page</button><span class="grow"></span><small class="sx-kbd-hint">Shift draws straight · ${MACUI ? "⌘" : "Ctrl"}Z undo</small></div></div>`;
    const cv = $("#skcv", el), wrap = cv.parentElement; let ctx, W2, H2;
    const page = () => S.pages[S.cur];
    const strokeDraw = (c, s) => {
      c.save(); c.lineCap = "round"; c.lineJoin = "round"; c.strokeStyle = s.c; c.fillStyle = s.c; c.lineWidth = s.w;
      if (s.t === "marker") { c.globalAlpha = .35; c.lineWidth = s.w * 4; c.lineCap = "butt"; }
      if (s.t === "eraser") { c.globalCompositeOperation = "destination-out"; c.lineWidth = s.w * 5; }
      const p = s.p;
      if (s.t === "pen" || s.t === "marker" || s.t === "eraser") { c.beginPath(); c.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length - 1; i++) { const mx = (p[i][0] + p[i + 1][0]) / 2, my = (p[i][1] + p[i + 1][1]) / 2; c.quadraticCurveTo(p[i][0], p[i][1], mx, my); } const l = p[p.length - 1]; c.lineTo(l[0], l[1]); if (p.length === 1) { c.arc(l[0], l[1], c.lineWidth / 2, 0, 7); c.fill(); } else c.stroke(); }
      else if (s.t === "line" || s.t === "arrow") { const [a, b] = [p[0], p[p.length - 1]]; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); if (s.t === "arrow") { const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), L = 10 + s.w * 2.5; c.beginPath(); c.moveTo(b[0], b[1]); c.lineTo(b[0] - L * Math.cos(ang - .45), b[1] - L * Math.sin(ang - .45)); c.moveTo(b[0], b[1]); c.lineTo(b[0] - L * Math.cos(ang + .45), b[1] - L * Math.sin(ang + .45)); c.stroke(); } }
      else if (s.t === "rect") { const [a, b] = [p[0], p[p.length - 1]]; c.beginPath(); c.roundRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 8); c.stroke(); }
      else if (s.t === "ellipse") { const [a, b] = [p[0], p[p.length - 1]]; c.beginPath(); c.ellipse((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(b[0] - a[0]) / 2, Math.abs(b[1] - a[1]) / 2, 0, 0, 7); c.stroke(); }
      else if (s.t === "text") { c.font = `600 ${10 + s.w * 3}px Instrument Sans, system-ui`; c.textBaseline = "top"; String(s.text).split("\n").forEach((l, i) => c.fillText(l, p[0][0], p[0][1] + i * (14 + s.w * 3.6))); }
      c.restore(); };
    const bg = (c, w, h) => { c.fillStyle = "#fff"; c.fillRect(0, 0, w, h); if (S.bg === "blank") return; c.fillStyle = c.strokeStyle = "rgba(12,26,40,.09)"; for (let x = 0; x < w; x += 28) for (let y = 0; y < h; y += 28) { if (S.bg === "dots") { c.beginPath(); c.arc(x, y, 1.2, 0, 7); c.fill(); } } if (S.bg === "grid") { c.beginPath(); for (let x = .5; x < w; x += 28) { c.moveTo(x, 0); c.lineTo(x, h); } for (let y = .5; y < h; y += 28) { c.moveTo(0, y); c.lineTo(w, y); } c.lineWidth = 1; c.stroke(); } };
    const layer = document.createElement("canvas");
    const render = () => { const r = devicePixelRatio || 1; W2 = wrap.clientWidth; H2 = wrap.clientHeight; if (!W2) return; if (cv.width !== W2 * r) { cv.width = W2 * r; cv.height = H2 * r; } layer.width = cv.width; layer.height = cv.height;
      const lc = layer.getContext("2d"); lc.setTransform(r, 0, 0, r, 0, 0); lc.clearRect(0, 0, W2, H2); for (const s of page()) strokeDraw(lc, s); if (drawing) strokeDraw(lc, drawing);
      ctx = cv.getContext("2d"); ctx.setTransform(r, 0, 0, r, 0, 0); bg(ctx, W2, H2); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(layer, 0, 0); };
    const pos = e => { const b = cv.getBoundingClientRect(); return [Math.round(e.clientX - b.left), Math.round(e.clientY - b.top)]; };
    cv.addEventListener("pointerdown", e => {
      const p = pos(e);
      if (tool === "text") { const t = document.createElement("textarea"); t.style.cssText = `position:absolute;left:${p[0]}px;top:${p[1]}px;min-height:0;width:260px;height:${30 + size * 4}px;font:600 ${10 + size * 3}px Instrument Sans;color:${color};background:rgba(255,255,255,.9);border:1px dashed var(--accent);padding:2px;z-index:3`; wrap.appendChild(t); setTimeout(() => t.focus(), 0);
        const done = () => { if (t.value.trim()) { page().push({ t: "text", c: color, w: size, p: [p], text: t.value }); redo = []; save(); } t.remove(); render(); };
        t.addEventListener("blur", done); t.addEventListener("keydown", ev => { ev.stopPropagation(); if (ev.key === "Escape" || (ev.key === "Enter" && !ev.shiftKey)) { ev.preventDefault(); t.blur(); } }); return; }
      cv.setPointerCapture(e.pointerId); drawing = { t: tool, c: color, w: size, p: [p] }; render(); });
    cv.addEventListener("pointermove", e => { if (!drawing) return; const p = pos(e); if (["pen", "marker", "eraser"].includes(drawing.t)) { if (e.shiftKey && drawing.p.length > 1) drawing.p = [drawing.p[0], p]; else drawing.p.push(p); } else drawing.p = [drawing.p[0], e.shiftKey && drawing.t !== "ellipse" && drawing.t !== "rect" ? (Math.abs(p[0] - drawing.p[0][0]) > Math.abs(p[1] - drawing.p[0][1]) ? [p[0], drawing.p[0][1]] : [drawing.p[0][0], p[1]]) : p]; render(); });
    const end = () => { if (!drawing) return; page().push(drawing); drawing = null; redo = []; save(); render(); };
    cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
    const ui = () => { $$("[data-tool]", el).forEach(b => b.setAttribute("aria-pressed", b.dataset.tool === tool)); $$("[data-col]", el).forEach(b => b.setAttribute("aria-pressed", b.dataset.col === color)); $$("#sks button", el).forEach(b => b.setAttribute("aria-pressed", +b.dataset.s === size)); $("#skbg", el).value = S.bg;
      $("#skpg", el).innerHTML = S.pages.map((_, i) => `<button data-pg="${i}" aria-pressed="${i === S.cur}">${i + 1}</button>`).join(""); cv.style.cursor = tool === "text" ? "text" : "crosshair"; };
    el.addEventListener("click", e => { const t = e.target.closest("[data-tool]"); if (t) { tool = t.dataset.tool; ui(); } const c = e.target.closest("[data-col]"); if (c) { color = c.dataset.col; if (tool === "eraser") tool = "pen"; ui(); } const s = e.target.closest("[data-s]"); if (s) { size = +s.dataset.s; ui(); } const p = e.target.closest("[data-pg]"); if (p) { S.cur = +p.dataset.pg; redo = []; save(); ui(); render(); } });
    $("#skc", el).addEventListener("input", e => { color = e.target.value; ui(); });
    const undo = () => { const s = page().pop(); if (s) { redo.push(s); save(); render(); } }, redoF = () => { const s = redo.pop(); if (s) { page().push(s); save(); render(); } };
    $("#sku", el).onclick = undo; $("#skr", el).onclick = redoF;
    const key = e => { if (!el.isConnected || e.target.matches("input,textarea")) return; const m = MACUI ? e.metaKey : e.ctrlKey; if (m && e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? redoF() : undo(); } };
    addEventListener("keydown", key);
    $("#skbg", el).onchange = e => { S.bg = e.target.value; save(); render(); };
    $("#skx", el).onclick = e => arm(e.currentTarget, () => { S.pages[S.cur] = []; redo = []; save(); render(); }, "Clear page?");
    $("#skpn", el).onclick = () => { S.pages.push([]); S.cur = S.pages.length - 1; save(); ui(); render(); };
    $("#skp", el).onclick = async () => { render(); const b = await new Promise(r => cv.toBlob(r, "image/png")); saveFile(`Sketch ${dayKey()}.png`, await blobB64(b), { base64: true, app: "sketch" }); };
    const ro = new ResizeObserver(render); ro.observe(wrap);
    ui(); render();
    return { destroy() { ro.disconnect(); removeEventListener("keydown", key); db.set("sketch", S); } };
  } });

/* ---------- Voice memos ---------- */
defApp({ id: "voice", name: "Voice Memos", replaces: "Voice Memos, recorders", cat: "make", h: 355, key: "Y", keys: "record audio microphone",
  async mount(el) {
    let L = await db.get("voice", () => []), rec = null;
    const save = () => db.soon("voice", L);
    el.innerHTML = `<div class="sx-split wide"><div class="sx-card sx-fill" style="align-items:center;justify-content:center;gap:18px"><div class="sx-big" id="vt">00:00</div><div class="meter" id="vm" style="width:min(520px,90%)">${"<i></i>".repeat(48)}</div>
      <div class="sx-row" style="justify-content:center"><button class="btn primary" id="vr" style="min-width:170px">● Record</button><button class="btn" id="vp" disabled>Pause</button></div><select id="vin" style="width:min(320px,90%)"></select><small class="muted">Recordings are saved to your Music folder as you stop them.</small></div>
      <div class="sx-card sx-col"><b class="sx-h">Recordings<small id="vn"></small></b><div class="sx-scroll" id="vl"></div></div></div>`;
    const bars = $$("#vm i", el);
    const list = () => { $("#vn", el).textContent = L.length; $("#vl", el).innerHTML = L.length ? L.map(r => `<div class="sx-card" style="display:grid;gap:6px;background:var(--fill);margin-bottom:8px"><div class="sx-row nowrap"><input type="text" value="${esc(r.name)}" data-rn="${r.id}" class="grow" style="font-weight:650"><small class="muted">${dur(r.secs)}</small></div><audio controls preload="none" src="${fileUrl(r.path)}" style="width:100%;height:34px"></audio><div class="sx-row"><small class="muted">${ago(r.at)}</small><span class="grow"></span><button class="btn sm" data-rv="${r.id}">Show file</button><button class="btn sm" data-rx="${r.id}">Remove</button></div></div>`).join("") : `<div class="sx-empty">Nothing recorded yet.</div>`; };
    const devices = async () => { try { const d = (await navigator.mediaDevices.enumerateDevices()).filter(x => x.kind === "audioinput"); $("#vin", el).innerHTML = d.map(x => `<option value="${x.deviceId}">${esc(x.label || "Microphone")}</option>`).join("") || `<option>Default microphone</option>`; } catch (e) {} };
    const start = async () => {
      let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: $("#vin", el).value ? { exact: $("#vin", el).value } : undefined, echoCancellation: true, noiseSuppression: true } }); }
      catch (e) { return say(MACUI ? "HELIOS needs microphone access. Allow it in System Settings › Privacy & Security › Microphone." : "Couldn't open the microphone.", "warn"); }
      devices();
      const ac = new AudioContext(), an = ac.createAnalyser(); an.fftSize = 256; ac.createMediaStreamSource(stream).connect(an);
      const type = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg"].find(t => MediaRecorder.isTypeSupported(t)) || "";
      const mr = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 128000 } : {}); const chunks = [];
      mr.ondataavailable = e => e.data.size && chunks.push(e.data);
      mr.onstop = async () => { stream.getTracks().forEach(t => t.stop()); ac.close(); const blob = new Blob(chunks, { type: mr.mimeType || "audio/webm" }); const secs = rec.acc / 1000; const name = `Memo ${new Date().toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}`;
        const p = await saveFile(`HELIOS ${name.replace(/[:/]/g, "-")}.webm`, await blobB64(blob), { base64: true, quiet: true, app: "voice" }); rec = null; ui();
        if (p) { L.unshift({ id: uid(), name, path: p, secs, at: Date.now() }); save(); list(); } };
      mr.start(1000); rec = { mr, an, buf: new Uint8Array(an.frequencyBinCount), t0: Date.now(), acc: 0, paused: false }; ui(); meter();
    };
    const meter = () => { if (!rec) { bars.forEach(b => (b.style.height = "3px")); return; } rec.an.getByteTimeDomainData(rec.buf); let pk = 0; for (const v of rec.buf) pk = Math.max(pk, Math.abs(v - 128)); const lvl = rec.paused ? 0 : pk / 128;
      bars.forEach((b, i) => { const c = Math.abs(i - 23.5) / 24; b.style.height = Math.max(3, 46 * lvl * (1 - c * .7) * (.7 + Math.random() * .3)) + "px"; });
      const t = rec.acc + (rec.paused ? 0 : Date.now() - rec.t0); $("#vt", el).textContent = dur(t / 1000); requestAnimationFrame(meter); };
    const ui = () => { $("#vr", el).textContent = rec ? "■ Stop and save" : "● Record"; $("#vr", el).classList.toggle("danger", !!rec); $("#vp", el).disabled = !rec; $("#vp", el).textContent = rec && rec.paused ? "Resume" : "Pause"; if (!rec) $("#vt", el).textContent = "00:00"; };
    $("#vr", el).onclick = () => { if (!rec) return start(); rec.acc += rec.paused ? 0 : Date.now() - rec.t0; rec.mr.stop(); };
    $("#vp", el).onclick = () => { if (!rec) return; if (rec.paused) { rec.mr.resume(); rec.t0 = Date.now(); rec.paused = false; } else { rec.mr.pause(); rec.acc += Date.now() - rec.t0; rec.paused = true; } ui(); };
    $("#vl", el).addEventListener("change", e => { const i = e.target.closest("[data-rn]"); if (i) { L.find(r => r.id === i.dataset.rn).name = i.value; save(); } });
    $("#vl", el).onclick = e => { const v = e.target.closest("[data-rv]"); if (v) H.file.reveal(L.find(r => r.id === v.dataset.rv).path); const x = e.target.closest("[data-rx]"); if (x) arm(x, () => { L = L.filter(r => r.id !== x.dataset.rx); save(); list(); }, "Remove from list?"); };
    devices(); list(); ui();
    return { destroy() { if (rec) { rec.acc += rec.paused ? 0 : Date.now() - rec.t0; rec.mr.stop(); } } };
  } });

/* ---------- Screen recorder (QuickTime, Loom) ---------- */
defApp({ id: "recorder", name: "Screen Recorder", replaces: "QuickTime recording, Loom", cat: "make", h: 0, key: "Q", keys: "record screen capture video",
  async mount(el) {
    let L = await db.get("recordings", () => []), src = await db.get("recorder-source", null), rec = null, mic = await db.get("recorder-mic", true), cd = await db.get("recorder-countdown", 3);
    const save = () => db.soon("recordings", L);
    el.innerHTML = `<div class="sx-split wide"><div class="sx-card sx-fill"><div class="sx-row"><b class="sx-h">What to record</b><span class="grow"></span><button class="btn sm" id="rrf">Refresh</button></div><div class="sx-scroll"><div class="src-grid" id="rsrc"><div class="sx-empty">Looking for screens and windows…</div></div></div>
      <div class="sx-row"><label class="sx-row" style="gap:6px"><input type="checkbox" id="rmic" ${mic ? "checked" : ""}> Include my microphone</label><label class="sx-row" style="gap:6px">Countdown <select id="rcd">${[0, 3, 5].map(n => `<option value="${n}" ${n === cd ? "selected" : ""}>${n ? n + " s" : "none"}</option>`).join("")}</select></label><span class="grow"></span><span id="rstat" class="sx-row"></span><button class="btn primary" id="rgo" style="min-width:170px">● Start recording</button></div>
      <small class="muted">HELIOS hides while it records. Open it again (${hk((st && st.settings.panelHotkey) || "Alt+Space")}) to stop. Videos are saved to your Movies folder.${MACUI ? " macOS asks for Screen Recording permission the first time." : ""}</small></div>
      <div class="sx-card sx-col"><b class="sx-h">Recordings</b><div class="sx-scroll" id="rl"></div></div></div>`;
    const sources = async () => { const S2 = await H.capture.sources(); if (!S2.length) { $("#rsrc", el).innerHTML = `<div class="sx-empty"><b>No screens found.</b>${MACUI ? "Allow HELIOS in System Settings › Privacy & Security › Screen Recording, then restart HELIOS." : "Screen capture isn't available on this desktop."}</div>`; return; }
      if (!src || !S2.some(s => s.id === src)) src = S2[0].id;
      $("#rsrc", el).innerHTML = S2.map(s => `<button class="src" data-src="${esc(s.id)}" aria-pressed="${s.id === src}">${s.thumb ? `<img src="${s.thumb}" alt="">` : `<img alt="">`}<span>${s.id.startsWith("screen") ? "🖥 " : ""}${esc(s.name)}</span></button>`).join(""); };
    const list = () => { $("#rl", el).innerHTML = L.length ? L.map(r => `<div class="sx-card" style="display:grid;gap:6px;background:var(--fill);margin-bottom:8px"><video src="${fileUrl(r.path)}" preload="metadata" controls style="width:100%;border-radius:8px;background:#000;max-height:160px"></video><div class="sx-row"><b style="font-size:12.5px">${esc(r.name)}</b><span class="grow"></span><small class="muted">${dur(r.secs)} · ${bytes(r.size)}</small></div><div class="sx-row"><button class="btn sm" data-ro="${r.id}">Open</button><button class="btn sm" data-rv="${r.id}">Show file</button><span class="grow"></span><button class="btn sm" data-rx="${r.id}">Remove</button></div></div>`).join("") : `<div class="sx-empty">Recordings appear here.</div>`; };
    const ui = () => { $("#rgo", el).textContent = rec ? "■ Stop and save" : "● Start recording"; $("#rgo", el).classList.toggle("danger", !!rec); $("#rstat", el).innerHTML = rec ? `<i class="rec-dot"></i><b id="rtime" style="font-family:var(--mono)">${dur((Date.now() - rec.t0) / 1000)}</b>` : ""; };
    const start = async () => {
      await H.capture.choose(src); let screen, voice;
      try { screen = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: !MACUI }); }
      catch (e) { return say(MACUI ? "HELIOS needs Screen Recording permission: System Settings › Privacy & Security › Screen Recording. Then restart HELIOS." : "Couldn't start the screen capture.", "warn"); }
      const tracks = [...screen.getVideoTracks()]; let ac = null;
      const auds = [...screen.getAudioTracks()];
      if (mic) { try { voice = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true } }); auds.push(...voice.getAudioTracks()); } catch (e) { say("Recording without the microphone (no access).", "warn"); } }
      if (auds.length > 1) { ac = new AudioContext(); const dst = ac.createMediaStreamDestination(); auds.forEach(t => ac.createMediaStreamSource(new MediaStream([t])).connect(dst)); tracks.push(...dst.stream.getAudioTracks()); } else tracks.push(...auds);
      const stream = new MediaStream(tracks), type = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find(t => MediaRecorder.isTypeSupported(t));
      if (cd) { for (let i = cd; i > 0; i--) { $("#rgo", el).textContent = `Starting in ${i}…`; await new Promise(r => setTimeout(r, 1000)); } }
      const mr = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 8e6 }), chunks = [];
      mr.ondataavailable = e => e.data.size && chunks.push(e.data);
      mr.onstop = async () => { [screen, voice].forEach(s => s && s.getTracks().forEach(t => t.stop())); if (ac) ac.close(); const blob = new Blob(chunks, { type: "video/webm" }), secs = (Date.now() - rec.t0) / 1000; rec = null; ui(); say("Saving the recording…");
        const name = `Screen recording ${new Date().toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}`;
        const p = await saveFile(`HELIOS ${name.replace(/[:/]/g, "-")}.webm`, new Uint8Array(await blob.arrayBuffer()), { quiet: true, app: "recorder" });
        if (p) { L.unshift({ id: uid(), name, path: p, secs, size: blob.size, at: Date.now() }); save(); list(); } };
      screen.getVideoTracks()[0].addEventListener("ended", () => rec && rec.mr.state !== "inactive" && rec.mr.stop());
      mr.start(1000); rec = { mr, t0: Date.now() }; ui(); if (!H.solo) H.act("panel.hide"); else H.win.min();
    };
    $("#rsrc", el).onclick = e => { const b = e.target.closest("[data-src]"); if (b) { src = b.dataset.src; $$("[data-src]", el).forEach(x => x.setAttribute("aria-pressed", x === b)); } };
    $("#rrf", el).onclick = sources;
    $("#rmic", el).onchange = e => { mic = e.target.checked; db.set("recorder-mic", mic); }; $("#rcd", el).onchange = e => { cd = +e.target.value; db.set("recorder-countdown", cd); };
    $("#rgo", el).onclick = () => rec ? rec.mr.stop() : start();
    $("#rl", el).onclick = e => { const g = a => L.find(r => r.id === e.target.closest(`[data-${a}]`).dataset[a]); if (e.target.closest("[data-ro]")) H.file.open(g("ro").path); if (e.target.closest("[data-rv]")) H.file.reveal(g("rv").path); const x = e.target.closest("[data-rx]"); if (x) arm(x, () => { L = L.filter(r => r.id !== x.dataset.rx); save(); list(); }, "Remove?"); };
    const iv = setInterval(() => { const t = $("#rtime", el); if (t && rec) t.textContent = dur((Date.now() - rec.t0) / 1000); }, 500);
    sources(); list(); ui();
    return { destroy() { clearInterval(iv); if (rec) rec.mr.stop(); }, keepAlive: () => !!rec };
  } });

/* ---------- Image studio (Preview, Squoosh) ---------- */
defApp({ id: "images", name: "Image Studio", replaces: "Preview edits, Squoosh, resizers", cat: "make", h: 270, key: "I", keys: "resize convert compress photo crop",
  async mount(el) {
    let img = null, name = "", origSize = 0, rot = 0, flipH = false, flipV = false, outBlob = null;
    const S = { w: 0, h: 0, lock: true, fmt: "image/jpeg", q: 82, gray: false, bright: 100, contrast: 100, sat: 100 };
    el.innerHTML = `<div class="sx-split wide"><div class="sx-card sx-fill"><div class="img-stage" id="ist"><div class="sx-empty"><b>Drop an image here</b>or <button class="btn sm" id="iopen">choose one</button><br><small>PNG, JPEG, WebP, GIF, BMP, SVG</small></div></div><div class="sx-row"><small class="muted" id="iinfo"></small><span class="grow"></span><small class="muted" id="iout"></small></div></div>
      <div class="sx-card sx-col" style="overflow:auto"><b class="sx-h">Size</b><div class="sx-row"><input type="number" id="iw" placeholder="Width"> × <input type="number" id="ih" placeholder="Height"><label class="sx-row" style="gap:4px"><input type="checkbox" id="il" checked>Keep ratio</label></div>
        <div class="seg" id="ipre">${[[25, "25%"], [50, "50%"], [75, "75%"], [100, "100%"], ["1920", "1920 px"], ["1080", "1080 px"], ["512", "512 px"]].map(p => `<button data-p="${p[0]}">${p[1]}</button>`).join("")}</div>
        <b class="sx-h">Turn</b><div class="seg"><button id="irl">⟲ Left</button><button id="irr">⟳ Right</button><button id="ifh">⇋ Flip</button><button id="ifv">⇵ Flip</button></div>
        <b class="sx-h">Adjust</b>${[["bright", "Brightness"], ["contrast", "Contrast"], ["sat", "Saturation"]].map(([k, n]) => `<div class="row"><label>${n}</label><input type="range" min="0" max="200" value="100" data-adj="${k}"></div>`).join("")}<label class="sx-row" style="gap:6px"><input type="checkbox" id="igr"> Black and white</label>
        <b class="sx-h">Save as</b><div class="seg" id="ifmt">${[["image/jpeg", "JPEG"], ["image/png", "PNG"], ["image/webp", "WebP"]].map(f => `<button data-f="${f[0]}">${f[1]}</button>`).join("")}</div><div class="row" id="iqr"><label>Quality</label><input type="range" id="iq" min="30" max="100" value="82"><output id="iqo">82</output></div>
        <div class="sx-row"><button class="btn primary" id="isave" disabled>Save image</button><button class="btn" id="icopy" disabled>Copy</button><button class="btn sm" id="ireset" disabled>Reset</button></div></div></div>`;
    const stage = $("#ist", el);
    const load = (src, n, size) => { const i = new Image(); i.onload = () => { img = i; name = n; origSize = size; rot = 0; flipH = flipV = false; S.w = i.naturalWidth; S.h = i.naturalHeight; if (/png/i.test(n)) S.fmt = "image/png"; ui(); render(); }; i.onerror = () => say("Couldn't open that image.", "warn"); i.src = src; };
    const openFile = f => { if (!f || !/^image\//.test(f.type)) return say("That isn't an image.", "warn"); const r = new FileReader(); r.onload = () => load(r.result, f.name, f.size); r.readAsDataURL(f); };
    stage.addEventListener("dragover", e => { e.preventDefault(); stage.style.outline = "2px dashed var(--accent)"; }); stage.addEventListener("dragleave", () => (stage.style.outline = ""));
    stage.addEventListener("drop", e => { e.preventDefault(); stage.style.outline = ""; openFile(e.dataTransfer.files[0]); });
    const pickBtn = () => { const b = $("#iopen", el); if (b) b.onclick = async () => { const f = await H.file.pick({ filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg", "webp", "gif", "bmp", "svg"] }] }); if (!f[0]) return; const r = await H.file.readData(f[0].path); if (!r.ok) return say(r.error, "warn"); const ext = f[0].name.split(".").pop().toLowerCase(); load(`data:image/${ext === "jpg" ? "jpeg" : ext === "svg" ? "svg+xml" : ext};base64,${r.b64}`, f[0].name, f[0].size); }; }; pickBtn();
    const ratio = () => { const sw = rot % 180 ? img.naturalHeight : img.naturalWidth, sh = rot % 180 ? img.naturalWidth : img.naturalHeight; return sw / sh; };
    const render = debounced(async () => {
      if (!img) return; const c = document.createElement("canvas"), sw = rot % 180 ? S.h : S.w, sh = rot % 180 ? S.w : S.h; c.width = S.w; c.height = S.h; const x = c.getContext("2d");
      if (S.fmt === "image/jpeg") { x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); }
      x.filter = `brightness(${S.bright}%) contrast(${S.contrast}%) saturate(${S.sat}%)${S.gray ? " grayscale(1)" : ""}`; x.imageSmoothingQuality = "high";
      x.translate(c.width / 2, c.height / 2); x.rotate(rot * Math.PI / 180); x.scale(flipH ? -1 : 1, flipV ? -1 : 1); x.drawImage(img, -sw / 2, -sh / 2, sw, sh);
      outBlob = await new Promise(r => c.toBlob(r, S.fmt, S.q / 100)); if (!outBlob) return;
      const u = URL.createObjectURL(outBlob); stage.innerHTML = `<img src="${u}" alt="">`; stage.querySelector("img").onload = () => URL.revokeObjectURL(u);
      $("#iout", el).textContent = `→ ${S.w} × ${S.h} · ${bytes(outBlob.size)}${origSize ? ` (${outBlob.size < origSize ? "−" + Math.round((1 - outBlob.size / origSize) * 100) + "%" : "+" + Math.round((outBlob.size / origSize - 1) * 100) + "%"})` : ""}`; }, 120);
    const ui = () => { const on = !!img; ["#isave", "#icopy", "#ireset"].forEach(q => ($(q, el).disabled = !on)); if (!on) return;
      $("#iinfo", el).textContent = `${name} · ${img.naturalWidth} × ${img.naturalHeight}${origSize ? " · " + bytes(origSize) : ""}`; $("#iw", el).value = S.w; $("#ih", el).value = S.h;
      $$("#ifmt button", el).forEach(b => b.setAttribute("aria-pressed", b.dataset.f === S.fmt)); $("#iqr", el).style.display = S.fmt === "image/png" ? "none" : ""; };
    $("#iw", el).addEventListener("input", e => { S.w = clamp(+e.target.value || 1, 1, 16000); if ($("#il", el).checked) { S.h = Math.round(S.w / ratio()); $("#ih", el).value = S.h; } render(); });
    $("#ih", el).addEventListener("input", e => { S.h = clamp(+e.target.value || 1, 1, 16000); if ($("#il", el).checked) { S.w = Math.round(S.h * ratio()); $("#iw", el).value = S.w; } render(); });
    $("#ipre", el).onclick = e => { const b = e.target.closest("[data-p]"); if (!b || !img) return; const p = b.dataset.p, bw = rot % 180 ? img.naturalHeight : img.naturalWidth, bh = rot % 180 ? img.naturalWidth : img.naturalHeight;
      if (+p <= 100) { S.w = Math.round(bw * p / 100); S.h = Math.round(bh * p / 100); } else { const m = +p; if (bw >= bh) { S.w = m; S.h = Math.round(m / ratio()); } else { S.h = m; S.w = Math.round(m * ratio()); } } ui(); render(); };
    const turn = d => { if (!img) return; rot = (rot + d + 360) % 360; [S.w, S.h] = [S.h, S.w]; ui(); render(); };
    $("#irl", el).onclick = () => turn(-90); $("#irr", el).onclick = () => turn(90); $("#ifh", el).onclick = () => { flipH = !flipH; render(); }; $("#ifv", el).onclick = () => { flipV = !flipV; render(); };
    $$("[data-adj]", el).forEach(r => { live(r); r.style.setProperty("--pct", "50%"); r.addEventListener("input", () => { S[r.dataset.adj] = +r.value; render(); }); });
    $("#igr", el).onchange = e => { S.gray = e.target.checked; render(); };
    $("#ifmt", el).onclick = e => { const b = e.target.closest("[data-f]"); if (b) { S.fmt = b.dataset.f; ui(); render(); } };
    const q = $("#iq", el); live(q); q.style.setProperty("--pct", "74%"); q.addEventListener("input", () => { S.q = +q.value; $("#iqo", el).textContent = q.value; render(); });
    $("#isave", el).onclick = async () => { if (!outBlob) return; const ext = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[S.fmt]; saveFile(name.replace(/\.[^.]+$/, "") + ` (${S.w}x${S.h}).${ext}`, await blobB64(outBlob), { base64: true, app: "images" }); };
    $("#icopy", el).onclick = async () => { try { const png = S.fmt === "image/png" ? outBlob : await new Promise(r => { const i = stage.querySelector("img"), c = document.createElement("canvas"); c.width = S.w; c.height = S.h; c.getContext("2d").drawImage(i, 0, 0, S.w, S.h); c.toBlob(r, "image/png"); }); await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]); say("Image copied."); } catch (e) { say("Couldn't copy the image.", "warn"); } };
    $("#ireset", el).onclick = () => { if (!img) return; rot = 0; flipH = flipV = false; S.w = img.naturalWidth; S.h = img.naturalHeight; S.bright = S.contrast = S.sat = 100; S.gray = false; $$("[data-adj]", el).forEach(r => { r.value = 100; r.style.setProperty("--pct", "50%"); }); $("#igr", el).checked = false; ui(); render(); };
    const paste = e => { if (!el.isConnected) return; const f = [...(e.clipboardData || {}).files || []].find(x => /^image\//.test(x.type)); if (f) openFile(f); };
    addEventListener("paste", paste);
    return { destroy() { removeEventListener("paste", paste); } };
  } });
