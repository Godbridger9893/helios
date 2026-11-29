"use strict";
/* Face Unlock: its own section of HELIOS. Record your face once and it starts working straight away:
   a ring around the camera shows the scan, the match percentage and whether it would unlock. */
ICONS.faceid = '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M9 9v1M15 9v1M12 9v4h-1M9.5 16a4 4 0 0 0 5 0"/>';
const mountFace = async el => {
  let F = null, cam = null, timer = 0, mode = "idle", enroll = null, verifier = null, tryS = null, S = await H.face.status(), people = [], dead = false;
  const OS = S.platform === "darwin" ? "mac" : S.platform === "win32" ? "win" : "linux", R = 150, C = 2 * Math.PI * R;
  el.classList.add("fu");
  el.innerHTML = `<div class="fu-main sx-card" id="fs">
      <div class="fu-ring" id="fring" data-s="idle"><svg viewBox="0 0 320 320" aria-hidden="true"><circle class="trk" cx="160" cy="160" r="${R}"/><circle class="prg" id="fprg" cx="160" cy="160" r="${R}" stroke-dasharray="${C}" stroke-dashoffset="${C}"/></svg>
        <div class="fu-cam"><video id="fv" muted playsinline></video><div class="fu-veil" id="fveil">${SVG("faceid", 84, 1.3)}</div></div>
        <div class="fu-tick" aria-hidden="true"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7"/></svg></div></div>
      <div class="fu-pct" id="fpct" hidden><b id="fpn">0</b><span>% match</span></div>
      <h2 class="fu-title" id="ftitle" aria-live="polite">Face Unlock</h2>
      <p class="fu-sub" id="fsub"></p>
      <div class="sx-row fu-chips"><span class="sx-pill" id="flight" hidden></span><span class="sx-pill" id="flive" hidden></span><span class="sx-pill" id="fspeed" hidden></span></div>
      <div class="sx-row" style="justify-content:center"><button class="btn primary fu-go" id="fgo"></button><button class="btn" id="fstop" hidden>Stop camera</button></div>
    </div>
    <div class="fu-side">
      <div class="sx-card fu-card" id="fstat"></div>
      <div class="sx-card fu-card" id="facc"></div>
      <div class="sx-card fu-card" id="fpeople"></div>
      <div class="sx-card fu-card" id="fset"></div>
    </div>`;
  const v = $("#fv", el), ring = $("#fring", el);
  const setRing = (state, p) => { ring.dataset.s = state; if (p != null) $("#fprg", el).style.strokeDashoffset = C * (1 - Math.max(0, Math.min(1, p))); };
  const head = (t, s) => { $("#ftitle", el).textContent = t; $("#fsub", el).textContent = s || ""; };
  const pct = n => { const b = $("#fpct", el); b.hidden = n == null; if (n != null) $("#fpn", el).textContent = n; };
  const chip = (id, text, cls) => { const c = $(id, el); c.hidden = !text; c.textContent = text || ""; c.className = "sx-pill " + (cls || ""); };
  const me = () => people.find(p => p.on) || people[0];

  const engine = async () => { if (F) return F; head("Starting the face engine…", "A few seconds the first time."); F = await import("./face/engine.js"); await F.load(s => s && !dead && ($("#fsub", el).textContent = s)); return F; };
  const start = async () => {
    if (cam) return true;
    if (OS === "mac") { const ok = await H.face.permission("camera"); if (!ok) { head("Camera access needed", "Allow HELIOS in System Settings › Privacy & Security › Camera, then try again."); setRing("bad", 0); return false; } }
    try { await engine(); cam = await F.openCamera(S.settings.camera || undefined); }
    catch (e) { head("Camera unavailable", /Permission|NotAllowed/i.test(e.name + e.message) ? "Camera access was refused." : e.message); setRing("bad", 0); return false; }
    if (dead) { cam.close(); cam = null; return false; }
    v.srcObject = cam.stream; await v.play().catch(() => {}); $("#fveil", el).hidden = true; $("#fstop", el).hidden = false; return true;
  };
  const stop = keep => {
    clearTimeout(timer); mode = "idle"; enroll = null; verifier = null; tryS = null;
    if (cam) { cam.close(); cam = null; } v.srcObject = null; $("#fveil", el).hidden = false; $("#fstop", el).hidden = true; $("#fs", el).classList.remove("glow");
    chip("#flight"); chip("#flive"); chip("#fspeed");
    if (!keep) { pct(null); setRing(S.enrolled ? "ready" : "idle", S.enrolled ? 1 : 0); idleText(); }
    btn();
  };
  const idleText = () => {
    if (!S.enrolled) return head("Set up Face Unlock", "Record your face once. It takes about 20 seconds, then it starts working straight away.");
    const how = OS === "win" ? "Walk-away lock uses it; Windows Hello opens the lock screen." : S.ready ? "It will look for you whenever this computer locks or wakes." : "Your face is saved. Finish the steps on the right to unlock with it.";
    head(S.ready || OS === "win" ? "Face Unlock is on" : "Almost ready", how);
  };
  const btn = () => { const b = $("#fgo", el); b.textContent = mode === "enroll" ? "Cancel" : mode === "try" ? "Done" : S.enrolled ? "Scan my face" : "Record my face"; b.disabled = mode === "saving"; };
  const light = g => { const l = Math.round(g.luma || 0); chip("#flight", l < 25 ? `Very dark · boosted ×${g.boost}` : l < 70 ? `Dim · boosted ×${g.boost}` : "Good light", l < 70 ? "hot" : "acc"); $("#fs", el).classList.toggle("glow", !!S.settings.glow && l < 70); };
  const next = (fn, ms) => { timer = setTimeout(() => { if (dead || !el.isConnected) return destroy(); fn(); }, ms); };

  /* ---------- recording: five views of the face, plus dim-room versions of them ---------- */
  const BINS = [["center", "Look straight at the camera"], ["left", "Slowly turn your head to one side"], ["right", "Now to the other side"], ["up", "Tilt your chin up a little"], ["down", "And down a little"]], PER = 4;
  const binOf = (a, e) => { if (!e.base) return "center"; const dy = a.yaw - e.base[0], dp = a.pitch - e.base[1];
    return Math.abs(dy) < 7 && Math.abs(dp) < 7 ? "center" : dy <= -8 && dy > -40 ? "left" : dy >= 8 && dy < 40 ? "right" : dp <= -6 && dp > -35 ? "up" : dp >= 6 && dp < 35 ? "down" : null; };
  const runEnroll = async opts => {
    stop(true); pct(null); setRing("scan", 0);
    if (!(await start())) return btn();
    mode = "enroll"; enroll = { bins: Object.fromEntries(BINS.map(b => [b[0], []])), opts, t0: Date.now() }; btn();
    const step = async () => {
      if (mode !== "enroll" || !cam) return;
      const g = cam.grab(640); light(g);
      const a = await F.analyse(g.canvas, { liveness: false, dark: g.luma < 40 }); const e = enroll; if (!e || mode !== "enroll") return;
      const total = BINS.reduce((s, b) => s + Math.min(PER, e.bins[b[0]].length), 0), nextBin = BINS.find(b => e.bins[b[0]].length < PER);
      setRing(a.face ? "scan" : "wait", total / (BINS.length * PER));
      if (!a.face) head("Move into view", "Keep your whole face inside the circle.");
      else if (a.size < 0.14) head("Come a little closer", "");
      else if (a.eye < 0.14) head("Keep your eyes open", "");
      else {
        const b = binOf(a, e);
        if (b === "center" && !e.base) { e.seed = (e.seed || []).concat([[a.yaw, a.pitch]]); if (e.seed.length >= 3) e.base = [e.seed.reduce((s, x) => s + x[0], 0) / 3, e.seed.reduce((s, x) => s + x[1], 0) / 3]; }
        if (b && e.bins[b].length < PER) { const keep = document.createElement("canvas"); keep.width = g.canvas.width; keep.height = g.canvas.height; keep.getContext("2d").drawImage(g.canvas, 0, 0); e.bins[b].push({ emb: a.embedding, frame: b === "center" || e.bins[b].length === 0 ? keep : null }); }
        if (nextBin) head(nextBin[1], `Step ${BINS.indexOf(nextBin) + 1} of ${BINS.length}`);
      }
      const all = BINS.reduce((s, b) => s + e.bins[b[0]].length, 0);
      if (BINS.every(b => e.bins[b[0]].length >= PER) || (Date.now() - e.t0 > 25000 && all >= 10 && e.bins.center.length >= PER)) return finishEnroll();
      if (Date.now() - e.t0 > 90000) { stop(); return head("That took too long", "Try again with your face well lit and inside the circle."); }
      next(step, 50);
    };
    step();
  };
  const finishEnroll = async () => {
    const e = enroll; mode = "saving"; btn(); setRing("scan", 1); head("Learning your face…", "Also working out how you look in a dark room.");
    let embs = BINS.flatMap(b => e.bins[b[0]].map(x => x.emb));
    const mean = embs[0].map((_, i) => embs.reduce((s, x) => s + x[i], 0) / embs.length);
    const good = embs.filter(x => F.distance(x, mean) < 0.5);
    if (good.length < embs.length * 0.7) { stop(); return head("Those views didn't match each other", "Make sure only one person is in front of the camera, then record again."); }
    embs = good;
    const frames = BINS.flatMap(b => e.bins[b[0]].map(x => x.frame).filter(Boolean)).slice(0, 8);
    for (const fr of frames) for (const lv of [0.22, 0.1]) { if (dead) return; const a = await F.analyse(F.dimVariant(fr, lv), { liveness: false, dark: true }); if (a.face && F.distance(a.embedding, mean) < 0.62) embs.push(a.embedding); }
    const r = await H.face.enroll(embs, e.opts); if (dead) return;
    if (!r.ok) { stop(); return head("Couldn't save that", r.error); }
    await refresh(); say(`Saved ${r.views} views of ${r.name === "Me" ? "your face" : r.name + "'s face"}.`);
    runTry(true); // recorded: start recognising straight away
  };

  /* ---------- scanning: exactly what the lock screen does, with the numbers shown ---------- */
  const runTry = async fresh => {
    if (!fresh) { stop(true); }
    pct(null); setRing("wait", 1); head("Looking for you…", "");
    if (!(await start())) return btn();
    const t = await H.face.templates(); const all = t.people.flatMap(p => p.templates);
    if (!all.length) { stop(); return; }
    mode = "try"; verifier = new F.Verifier(all, t.settings.mode); tryS = { t0: performance.now(), logged: false, frames: 0, ms: 0, ok: 0 }; btn();
    const step = async () => {
      if (mode !== "try" || !cam) return;
      const g = cam.grab(640); light(g); const f0 = performance.now();
      const a = await F.analyse(g.canvas, { liveness: t.settings.mode !== "off", dark: g.luma < 40 }); if (mode !== "try") return;
      const r = verifier.push(a); tryS.frames++; tryS.ms += performance.now() - f0;
      chip("#fspeed", `${Math.round(tryS.ms / tryS.frames)} ms per look`);
      chip("#flive", a.face && a.real != null ? `Live face ${Math.round(Math.min(a.real, a.live ?? 1) * 100)}%` : "", a.real != null && Math.min(a.real, a.live ?? 1) >= 0.5 ? "acc" : "hot");
      if (r.state === "noface") { setRing("wait", 1); pct(null); head("Looking for you…", "Sit in front of the camera."); }
      else {
        pct(r.score);
        if (r.state === "match") {
          const who = F.whoIs(a.embedding, t.people); setRing("ok", 1);
          head(who && who.name !== "Me" ? `It's you, ${who.name}` : "It's you", OS === "win" ? "Recognised. Walk-away lock will use this." : S.ready ? "Recognised. This is when the lock screen opens." : "Recognised. Finish the steps on the right and it will unlock for real.");
          if (!tryS.logged) { tryS.logged = true; H.face.log({ ok: true, score: r.score, luma: g.luma, ms: performance.now() - tryS.t0, who: who ? who.name : "" }).then(refresh); }
        }
        else if (r.state === "stranger") { setRing("bad", 1); head("Not recognised", "This face isn't one HELIOS knows."); }
        else if (r.state === "spoof") { setRing("bad", 1); head("That doesn't look like a live person", "Photos and screens are turned away."); }
        else if (r.state === "blink") { setRing("warm", 1); head("Blink once", "Heavy liveness checks for a blink."); }
        else { setRing("warm", 1); head("Checking…", r.facing ? "" : "Turn towards the camera."); }
      }
      if (performance.now() - tryS.t0 > 90000) { stop(); return; } // don't hold the camera forever
      next(step, 30);
    };
    step();
  };

  /* ---------- the cards on the right ---------- */
  const stepRow = (ok, title, sub, b) => `<div class="fu-step ${ok ? "ok" : ""}"><i>${ok ? "✓" : "•"}</i><span><b>${title}</b><small>${sub}</small></span>${b || ""}</div>`;
  const LUMA = l => (l < 25 ? "very dark" : l < 70 ? "dim light" : "good light");
  const refresh = async () => {
    S = await H.face.status(); if (dead) return; people = S.people; const s = S.settings;
    /* status and setup */
    let steps = stepRow(S.enrolled, "Your face", S.enrolled ? `${people.reduce((n, p) => n + p.views, 0)} views saved${people.some(p => p.learned) ? `, ${people.reduce((n, p) => n + p.learned, 0)} learned since` : ""}` : "Not recorded yet");
    if (OS === "mac") steps += stepRow(S.camera === "granted", "Camera access", S.camera === "granted" ? "Allowed" : "Needed to see you", S.camera === "granted" ? "" : `<button class="btn sm" data-perm="camera">Allow</button>`)
      + stepRow(S.accessibility, "Accessibility access", S.accessibility ? "Allowed, so HELIOS can type on the lock screen" : "Lets HELIOS type your password on the lock screen", S.accessibility ? `<button class="btn sm" data-perm="automation">Test typing</button>` : `<button class="btn sm" data-perm="accessibility">Open settings</button>`)
      + stepRow(S.pwSaved, "Your Mac password", S.pwSaved ? "Saved in your Keychain, encrypted" : "macOS only opens for your password, so HELIOS types it once it sees you")
      + `<div class="sx-row nowrap"><input type="password" id="fpw" class="grow" placeholder="${S.pwSaved ? "Replace the saved password" : "Mac login password"}" autocomplete="off"><button class="btn sm primary" id="fpws">Save</button>${S.pwSaved ? `<button class="btn sm" id="fpwx">Remove</button>` : ""}</div>`;
    if (OS === "linux") steps += stepRow(S.unlockMethod === "session", "Unlocks your session", S.unlockMethod === "session" ? "Through the session manager. No password is stored." : "This system has no loginctl, so HELIOS can't unlock it.")
      + stepRow(S.howdy, "Login screen and sudo", S.howdy ? "Howdy is installed for the login screen and sudo." : "Optional: add the Howdy module for the login screen after a restart.", S.howdy ? "" : `<button class="btn sm" id="fhowdy">Install</button>`);
    if (OS === "win") steps += stepRow(false, "Windows Hello", "Windows only lets Windows Hello open its lock screen. Set it up once.", `<button class="btn sm" data-perm="hello">Set up</button>`);
    const canLock = S.enrolled && OS !== "win" && (OS !== "mac" || S.pwSaved);
    $("#fstat", el).innerHTML = `<div class="fu-state ${S.ready ? "on" : ""}"><i></i><b>${!S.enrolled ? "Not set up" : S.ready ? "Ready to unlock" : OS === "win" ? "Face saved" : "Needs a step"}</b>${S.stats.last ? `<small>Last unlock ${ago(S.stats.last)}</small>` : ""}</div>${steps}
      ${OS !== "win" ? `<button class="btn ${canLock ? "primary" : ""}" id="flock" ${canLock ? "" : "disabled"}>Lock now and try it</button>` : ""}`;
    /* accuracy */
    const Hh = S.stats.history || [], ok = Hh.filter(h => h.ok), un = Hh.filter(h => h.kind === "unlock"), avg = ok.length ? Math.round(ok.reduce((n, h) => n + h.score, 0) / ok.length) : null;
    const times = ok.map(h => h.ms).filter(Boolean).sort((a, b) => a - b), med = times.length ? times[times.length >> 1] : null;
    $("#facc", el).innerHTML = `<b class="sx-h">Accuracy</b><div class="fu-nums"><div><b>${avg == null ? "—" : avg + "%"}</b><small>average match</small></div><div><b>${un.length ? `${un.filter(h => h.ok).length}/${un.length}` : S.stats.unlocks || "—"}</b><small>${un.length ? "lock screens opened" : "unlocks"}</small></div><div><b>${med == null ? "—" : (med / 1000).toFixed(1) + " s"}</b><small>typical time</small></div></div>
      ${Hh.length ? `<div class="fu-hist">${Hh.slice(0, 6).map(h => `<div class="${h.ok ? "ok" : "no"}"><i>${h.ok ? "✓" : "✕"}</i><span>${h.ok ? `<b>${h.score}% match</b> ${h.kind === "test" ? "scan" : "unlock"}${h.who && h.who !== "Me" ? " · " + esc(h.who) : ""} · ${LUMA(h.luma)}${h.ms ? " · " + (h.ms / 1000).toFixed(1) + " s" : ""}` : "<b>Password used</b> face wasn't recognised in time"}</span><small>${ago(h.at)}</small></div>`).join("")}</div>` : `<small class="muted">Scans and unlocks will be listed here with their match score.</small>`}`;
    /* people */
    $("#fpeople", el).innerHTML = `<b class="sx-h">Faces<small>${people.length || ""}</small></b>${people.map(p => `<div class="fu-person"><i class="sx-ic" style="--h:${hue(p.id)}">${esc((p.name[0] || "?").toUpperCase())}</i><input type="text" value="${esc(p.name)}" data-pn="${p.id}" aria-label="Name"><small class="muted">${p.views} views</small>${sw("fp-" + p.id, p.on, "Use " + p.name)}<button class="btn sm" data-padd="${p.id}" title="Add a look: glasses, a hat, different light">+ Look</button><button class="btn sm" data-px="${p.id}" title="Delete this face">✕</button></div>`).join("") || `<small class="muted">No faces yet.</small>`}
      <div class="sx-row nowrap"><input type="text" id="fnew" class="grow" placeholder="Add another person, e.g. Sam"><button class="btn sm" id="fnewb">Record</button></div>`;
    /* settings */
    $("#fset", el).innerHTML = `<b class="sx-h">Settings</b>
      ${OS !== "win" ? `<div class="row"><label>Unlock when the screen locks</label>${sw("fs-unlock", s.unlock, "Unlock on lock")}</div><div class="row"><label>Unlock when it wakes</label>${sw("fs-onWake", s.onWake, "Unlock on wake")}</div>
      <div class="row"><label>Keep looking for</label><div class="seg" id="fwatch">${[1, 5, 15, 60].map(m => `<button data-m="${m}" aria-pressed="${s.watchMins === m}">${m < 60 ? m + " min" : "1 h"}</button>`).join("")}</div></div>
      <div class="row"><label>Show the scan in the notch</label>${sw("fs-hud", s.hud, "Notch animation")}</div>` : ""}
      <div class="row"><label>Liveness check</label><div class="seg" id="fmode">${[["off", "Off"], ["normal", "Light"], ["strict", "Heavy"]].map(m => `<button data-v="${m[0]}" aria-pressed="${s.mode === m[0]}">${m[1]}</button>`).join("")}</div></div>
      <div class="row"><label>Lock when I walk away</label>${sw("fs-walkAway", s.walkAway, "Walk-away lock")}</div>
      ${s.walkAway ? `<div class="row"><label>After</label><div class="seg" id="fwas">${[10, 25, 60, 120].map(x => `<button data-s="${x}" aria-pressed="${s.walkAwaySecs === x}">${x < 60 ? x + " s" : x / 60 + " min"}</button>`).join("")}</div></div><small class="muted">The camera light stays on while walk-away lock is watching.</small>` : ""}
      <div class="row"><label>Keep learning new light</label>${sw("fs-learn", s.learn, "Learn")}</div>
      <div class="row"><label>Light my face in the dark</label>${sw("fs-glow", s.glow, "Screen glow")}</div>
      <div class="row"><label>Camera</label><select id="fcam" class="grow"><option value="">Default camera</option></select></div>
      <small class="muted">Everything runs on this computer. Your face is kept as numbers, not pictures, and is never uploaded. Face Unlock is a convenience: it turns away photos, but a good video of you could still fool a camera, so keep a strong password.</small>
      <button class="btn sm danger" id="fforget" ${people.length || S.pwSaved ? "" : "disabled"}>Delete all face data</button>`;
    try { const cams = await navigator.mediaDevices.enumerateDevices(); const sel = $("#fcam", el); if (sel) sel.innerHTML += cams.filter(c => c.kind === "videoinput" && c.deviceId).map(c => `<option value="${esc(c.deviceId)}" ${c.deviceId === s.camera ? "selected" : ""}>${esc(c.label || "Camera")}</option>`).join(""); } catch (e) {}
    if (mode === "idle") { setRing(S.enrolled ? "ready" : "idle", S.enrolled ? 1 : 0); idleText(); btn(); }
  };

  $("#fgo", el).onclick = () => { if (mode === "enroll" || mode === "try") return stop(); S.enrolled ? runTry() : runEnroll({}); };
  $("#fstop", el).onclick = () => stop();
  el.addEventListener("click", async e => {
    const p = e.target.closest("[data-perm]"); if (p) { const r = await H.face.permission(p.dataset.perm); if (p.dataset.perm === "automation") say(r ? "HELIOS can type on this Mac." : "macOS blocked it. Allow HELIOS under Privacy & Security › Automation and Accessibility.", r ? "ok" : "warn"); setTimeout(refresh, 800); return; }
    const t = e.target.closest("[role=switch]"); if (t) {
      if (t.id.startsWith("fs-")) { const k = t.id.slice(3); await H.face.settings({ [k]: !S.settings[k] }); return refresh(); }
      if (t.id.startsWith("fp-")) { const q = people.find(x => "fp-" + x.id === t.id); await H.face.person(q.id, { on: !q.on }); return refresh(); }
    }
    const w = e.target.closest("#fwatch [data-m]"); if (w) { await H.face.settings({ watchMins: +w.dataset.m }); return refresh(); }
    const m = e.target.closest("#fmode [data-v]"); if (m) { await H.face.settings({ mode: m.dataset.v }); return refresh(); }
    const ws = e.target.closest("#fwas [data-s]"); if (ws) { await H.face.settings({ walkAwaySecs: +ws.dataset.s }); return refresh(); }
    const pa = e.target.closest("[data-padd]"); if (pa) { el.scrollIntoView({ block: "start", behavior: "smooth" }); return runEnroll({ id: pa.dataset.padd, add: true }); }
    const px = e.target.closest("[data-px]"); if (px) return arm(px, async () => { await H.face.person(px.dataset.px, { remove: true }); stop(); refresh(); }, "Delete?");
    if (e.target.closest("#fnewb")) { const n = $("#fnew", el).value.trim(); if (!n) return $("#fnew", el).focus(); el.scrollIntoView({ block: "start", behavior: "smooth" }); return runEnroll({ name: n }); }
    if (e.target.closest("#fpws")) { const i = $("#fpw", el), r = await H.face.password(i.value); i.value = ""; say(r.ok ? "Password checked and saved in your Keychain." : r.error, r.ok ? "ok" : "warn"); return refresh(); }
    if (e.target.closest("#fpwx")) { await H.face.password(""); return refresh(); }
    if (e.target.closest("#fhowdy")) { const c = await H.face.howdy(); return say("Opening a terminal to install Howdy: " + c); }
    if (e.target.closest("#flock")) { stop(); return H.face.lockNow(); }
    const f = e.target.closest("#fforget"); if (f) return arm(f, async () => { stop(); await H.face.forget(); say("Face data and saved password deleted."); refresh(); }, "Delete everything?");
  });
  el.addEventListener("change", async e => {
    if (e.target.id === "fcam") { await H.face.settings({ camera: e.target.value }); stop(); refresh(); }
    const n = e.target.closest("[data-pn]"); if (n) { await H.face.person(n.dataset.pn, { name: n.value }); refresh(); }
  });
  el.addEventListener("keydown", e => { if (e.target.matches("input")) e.stopPropagation(); if (e.target.id === "fpw" && e.key === "Enter") $("#fpws", el).click(); if (e.target.id === "fnew" && e.key === "Enter") $("#fnewb", el).click(); });
  const vis = () => { if (document.hidden && cam) stop(); }; document.addEventListener("visibilitychange", vis);
  const watch = setInterval(() => { if (!el.isConnected) destroy(); }, 700);
  function destroy() { if (dead) return; dead = true; clearInterval(watch); document.removeEventListener("visibilitychange", vis); clearTimeout(timer); if (cam) { cam.close(); cam = null; } }
  stop(); await refresh();
  return { destroy };
};
defApp({ id: "faceid", name: "Face Unlock", replaces: "Windows Hello, Howdy, face unlock apps", cat: "system", h: 205, key: "U", keys: "face id unlock login camera biometrics recognition", mount: el => mountFace(el) });
{ let inst = null;
  CUSTOM.face = { render(g) { if (inst) { inst.then(i => i && i.destroy()); } g.className = "studio-page"; const root = document.createElement("div"); root.className = "sx"; g.appendChild(root); inst = mountFace(root).catch(e => { console.error(e); root.innerHTML = `<div class="sx-empty"><b>Face Unlock hit a problem.</b>${esc(e.message)}</div>`; }); }, update() {} }; }
