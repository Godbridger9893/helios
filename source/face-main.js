"use strict";
/* HELIOS Face Unlock: the part that runs in the background.
   Watches for the screen locking or waking, starts a hidden camera window, shows the scan in the notch island, and when
   the face engine reports a confident, live match it unlocks: on macOS by typing your Keychain-protected password, on Linux
   through the session manager, and on Windows by handing off to Windows Hello. Face prints and the password never leave
   this computer. */
const { app, BrowserWindow, ipcMain, powerMonitor, safeStorage, systemPreferences, shell, Notification } = require("electron");
const { spawn, execFile } = require("child_process");
const fs = require("fs"), path = require("path"), os = require("os");

const MAC = process.platform === "darwin", WIN = process.platform === "win32", LINUX = process.platform === "linux";
const DEFAULTS = { mode: "normal", unlock: true, onWake: true, watchMins: 5, walkAway: false, walkAwaySecs: 25, learn: true, camera: "", glow: true, hud: true };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

module.exports = ctx => {
  const file = () => path.join(app.getPath("userData"), "face.dat");
  let D = null; // { people:[{id,name,on,templates,learned}], settings, pw, stats:{unlocks,history} }
  const enc = s => (safeStorage.isEncryptionAvailable() ? "s1:" + safeStorage.encryptString(s).toString("base64") : "p1:" + Buffer.from(s).toString("base64"));
  const dec = s => { if (!s) return ""; const [k, v] = [s.slice(0, 3), s.slice(3)]; return k === "s1:" ? safeStorage.decryptString(Buffer.from(v, "base64")) : Buffer.from(v, "base64").toString(); };
  const load = () => {
    if (D) return D;
    try { D = JSON.parse(dec(fs.readFileSync(file(), "utf8"))); } catch (e) { D = {}; }
    D.people = D.people || [];
    if (Array.isArray(D.templates) && D.templates.length) D.people.push({ id: "me", name: "Me", on: true, templates: D.templates, learned: D.learned || [] }); // from 2.2
    delete D.templates; delete D.learned;
    D.settings = { ...DEFAULTS, ...(D.settings || {}) }; D.stats = D.stats || {}; D.stats.unlocks = D.stats.unlocks || 0; D.stats.history = D.stats.history || [];
    return D;
  };
  const save = () => { try { fs.writeFileSync(file(), enc(JSON.stringify(D)), { mode: 0o600 }); } catch (e) { console.error("[face] save", e); } };
  const active = () => load().people.filter(p => p.on !== false && p.templates.length >= 5);
  const enrolled = () => active().length > 0;
  const secure = () => safeStorage.isEncryptionAvailable();
  const canUnlock = () => { const d = load(); return enrolled() && (MAC ? !!d.pw : LINUX); };
  const record = h => { const d = load(); d.stats.history.unshift({ at: Date.now(), ...h }); d.stats.history = d.stats.history.slice(0, 60); save(); };

  /* ---------- what this computer can do ---------- */
  const linuxSession = () => new Promise(res => {
    if (process.env.XDG_SESSION_ID) return res(process.env.XDG_SESSION_ID);
    execFile("loginctl", ["list-sessions", "--no-legend"], (e, out) => { if (e) return res(""); const me = os.userInfo().username; const l = String(out).split("\n").map(x => x.trim().split(/\s+/)).find(x => x[2] === me && x[3]); res(l ? l[0] : ""); });
  });
  const which = cmd => new Promise(res => execFile(WIN ? "where" : "which", [cmd], e => res(!e)));
  const status = async () => {
    const d = load(), s = d.settings;
    const out = { platform: process.platform, enrolled: enrolled(), people: d.people.map(p => ({ id: p.id, name: p.name, on: p.on !== false, views: p.templates.length, learned: p.learned.length })),
      settings: s, stats: d.stats, secure: secure(), active: !!worker, watching: !!worker && workerMode === "unlock", locked };
    if (MAC) {
      out.unlockMethod = "password"; out.pwSaved = !!d.pw;
      out.accessibility = systemPreferences.isTrustedAccessibilityClient(false);
      out.camera = systemPreferences.getMediaAccessStatus("camera");
    } else if (LINUX) {
      out.unlockMethod = (await which("loginctl")) ? "session" : "none"; out.session = await linuxSession(); out.howdy = await which("howdy");
      out.distro = (() => { try { const r = fs.readFileSync("/etc/os-release", "utf8"); return (/^ID=(.*)$/m.exec(r) || [])[1] || ""; } catch (e) { return ""; } })().replace(/"/g, "");
    } else { out.unlockMethod = "hello"; out.camera = systemPreferences.getMediaAccessStatus ? systemPreferences.getMediaAccessStatus("camera") : "granted"; }
    out.ready = out.enrolled && s.unlock && (MAC ? out.pwSaved && out.accessibility && out.camera === "granted" : LINUX ? out.unlockMethod === "session" : false);
    return out;
  };

  /* ---------- the hidden camera window ---------- */
  let worker = null, workerMode = "", watchUntil = 0, locked = false, lockAt = 0, unlocking = false, failures = 0, session = null, lastHud = "";
  const hud = d => { if (!load().settings.hud && d.hud !== "off") return; if (d.hud === lastHud && d.hud === "scan" && d.text === hud.text) return; lastHud = d.hud; hud.text = d.text; try { ctx.hud(d); } catch (e) {} };
  const startWorker = (mode, mins) => {
    if (!enrolled()) return;
    watchUntil = Date.now() + mins * 60e3; workerMode = mode;
    if (mode === "unlock") { if (!session) session = { t0: Date.now(), matched: false }; hud({ hud: "scan", text: "Looking for you" }); }
    if (worker && !worker.isDestroyed()) { worker.webContents.send("face", { cmd: "mode", mode, until: watchUntil }); return; }
    worker = new BrowserWindow({ show: false, width: 320, height: 240, skipTaskbar: true, focusable: false, webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, sandbox: true, backgroundThrottling: false } });
    worker.loadFile(path.join(__dirname, "renderer", "face-worker.html"), { query: { mode } });
    worker.on("closed", () => { worker = null; });
  };
  const stopWorker = () => { watchUntil = 0; if (worker && !worker.isDestroyed()) worker.close(); worker = null; };
  setInterval(() => {
    if (worker && watchUntil && Date.now() > watchUntil && workerMode !== "presence") { stopWorker(); if (locked) hud({ hud: "fail", text: "Hover here to try again" }); }
  }, 5000);

  /* ---------- unlocking ---------- */
  const asEsc = s => String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  const osa = script => new Promise(res => { const p = spawn("/usr/bin/osascript", ["-"], { stdio: ["pipe", "ignore", "pipe"] }); let err = ""; p.stderr.on("data", c => (err += c)); p.on("close", code => res({ ok: code === 0, err })); p.on("error", e => res({ ok: false, err: String(e) })); p.stdin.end(script); });
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const note = body => { try { new Notification({ title: "Face Unlock", body }).show(); } catch (e) {} };
  const unlock = async () => {
    if (unlocking) return; unlocking = true;
    try {
      const d = load();
      if (ctx.preview) { await wait(600); onUnlocked(); return; } // test runs: pretend the lock screen opened
      if (MAC) {
        if (!d.pw) return note("Face recognised, but no password is saved. Open Face Unlock to add it.");
        spawn("/usr/bin/caffeinate", ["-u", "-t", "3"]).unref(); await wait(700);
        const r = await osa(`tell application "System Events"\nkeystroke "${asEsc(dec(d.pw))}"\ndelay 0.15\nkey code 36\nend tell`);
        if (!r.ok) { failures++; note(/not allowed|1002|assistive/i.test(r.err) ? "Face recognised, but HELIOS needs Accessibility access to type your password." : "Face recognised, but HELIOS couldn't type on the lock screen."); }
        await wait(4000);
        if (locked) { failures++; if (failures >= 2) { stopWorker(); hud({ hud: "fail", text: "Use your password" }); note("Face Unlock paused after two tries so your password isn't entered again. Unlock with your password."); } }
      } else if (LINUX) {
        const id = await linuxSession();
        await new Promise(res => execFile("loginctl", id ? ["unlock-session", id] : ["unlock-sessions"], () => res()));
        await wait(2500); await pollLinux();
        if (locked) { failures++; if (failures >= 3) { stopWorker(); hud({ hud: "fail", text: "Use your password" }); note("Face recognised, but this desktop's lock screen didn't respond to the unlock request."); } }
      }
    } finally { unlocking = false; }
  };
  const onUnlocked = () => {
    locked = false; failures = 0; const d = load();
    if (session && !session.matched && Date.now() - session.t0 > 1500) record({ ok: false, kind: "unlock" }); // you got in with your password instead
    session = null;
    if (lastHud === "scan") hud({ hud: "off" });
    if (worker && workerMode === "unlock") { if (d.settings.walkAway) startWorker("presence", 1e6); else stopWorker(); }
  };
  const onLocked = how => {
    if (locked && how !== "wake") return;
    locked = true; if (how !== "wake") { lockAt = Date.now(); failures = 0; session = null; }
    const d = load(), want = how === "wake" ? d.settings.onWake : d.settings.unlock;
    if (want && canUnlock() && failures < 2) startWorker("unlock", how === "wake" ? Math.min(2, d.settings.watchMins) : d.settings.watchMins); else if (how !== "wake") stopWorker();
  };

  /* ---------- lock, unlock and wake events ---------- */
  if (MAC || WIN) app.whenReady().then(() => {
    powerMonitor.on("lock-screen", () => onLocked("lock")); powerMonitor.on("unlock-screen", onUnlocked);
    powerMonitor.on("resume", () => { if (locked) onLocked("wake"); });
    if (load().settings.walkAway && enrolled()) startWorker("presence", 1e6);
  });
  const pollLinux = async () => {
    const id = await linuxSession(); if (!id) return;
    await new Promise(res => execFile("loginctl", ["show-session", id, "-p", "LockedHint", "--value"], (e, out) => {
      if (!e) { const now = String(out).trim() === "yes"; if (now && !locked) onLocked("lock"); else if (!now && locked && !ctx.preview) onUnlocked(); }
      res();
    }));
  };
  if (LINUX) app.whenReady().then(() => { if (!ctx.preview) setInterval(pollLinux, 2000); powerMonitor.on("resume", () => { if (locked) onLocked("wake"); }); if (load().settings.walkAway && enrolled()) startWorker("presence", 1e6); });

  /* ---------- messages from the Face Unlock page ---------- */
  const okEmb = list => (list || []).filter(t => Array.isArray(t) && t.length === 128 && t.every(Number.isFinite)).slice(0, 60);
  ipcMain.handle("face.status", () => status());
  ipcMain.handle("face.templates", () => { const d = load(); return { people: active().map(p => ({ id: p.id, name: p.name, templates: [...p.templates, ...p.learned] })), settings: d.settings, locked, until: watchUntil, mode: workerMode }; });
  ipcMain.handle("face.enroll", (_e, list, opts = {}) => {
    const d = load(), ok = okEmb(list); if (ok.length < 5) return { ok: false, error: "Not enough clear views of the face." };
    let p = opts.id && d.people.find(x => x.id === opts.id);
    if (!p) { p = { id: uid(), name: String(opts.name || (d.people.length ? "Person " + (d.people.length + 1) : "Me")).slice(0, 30), on: true, templates: [], learned: [] }; d.people.push(p); }
    if (opts.add) p.templates = [...p.templates, ...ok].slice(-90); else { p.templates = ok; p.learned = []; }
    p.on = true; d.enrolledAt = Date.now(); save();
    if (worker) worker.webContents.send("face", { cmd: "reload" });
    return { ok: true, id: p.id, name: p.name, views: p.templates.length };
  });
  ipcMain.handle("face.person", (_e, id, patch = {}) => {
    const d = load(), p = d.people.find(x => x.id === id); if (!p) return false;
    if (patch.remove) d.people = d.people.filter(x => x !== p); else { if (typeof patch.name === "string" && patch.name.trim()) p.name = patch.name.trim().slice(0, 30); if ("on" in patch) p.on = !!patch.on; }
    save(); if (!enrolled()) stopWorker(); else if (worker) worker.webContents.send("face", { cmd: "reload" }); return true;
  });
  ipcMain.handle("face.forget", () => { const d = load(); d.people = []; delete d.pw; d.stats = { unlocks: 0, history: [] }; save(); stopWorker(); return true; });
  ipcMain.handle("face.log", (_e, h) => { if (h && typeof h.score === "number") record({ ok: !!h.ok, kind: "test", score: Math.round(h.score), luma: Math.round(h.luma || 0), ms: Math.round(h.ms || 0), who: String(h.who || "").slice(0, 30) }); return true; });
  ipcMain.handle("face.settings", (_e, patch) => {
    const d = load(); for (const [k, v] of Object.entries(patch || {})) if (k in DEFAULTS) d.settings[k] = v; save();
    if ("walkAway" in (patch || {})) { if (d.settings.walkAway && enrolled() && !locked) startWorker("presence", 1e6); else if (!locked) stopWorker(); }
    if (worker) worker.webContents.send("face", { cmd: "reload" });
    return d.settings;
  });
  ipcMain.handle("face.password", async (_e, pw) => {
    if (!MAC) return { ok: false, error: "Only needed on a Mac." };
    if (typeof pw !== "string" || !pw) { const d = load(); delete d.pw; save(); return { ok: true, cleared: true }; }
    if (!secure()) return { ok: false, error: "This Mac's Keychain isn't available, so the password can't be stored safely." };
    const ok = await new Promise(res => execFile("/usr/bin/dscl", ["/Search", "-authonly", os.userInfo().username, pw], e => res(!e)));
    if (!ok) return { ok: false, error: "That isn't the password for this Mac account." };
    const d = load(); d.pw = "s1:" + safeStorage.encryptString(pw).toString("base64"); save(); return { ok: true };
  });
  ipcMain.handle("face.permissions", async (_e, what) => {
    if (MAC && what === "camera") return systemPreferences.askForMediaAccess("camera");
    if (MAC && what === "accessibility") { const t = systemPreferences.isTrustedAccessibilityClient(true); if (!t) shell.openExternal("x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility"); return t; }
    if (MAC && what === "automation") { const r = await osa('tell application "System Events" to get name of first process'); return r.ok; }
    if (WIN && what === "hello") { shell.openExternal("ms-settings:signinoptions-launchfaceenrollment"); return true; }
    return false;
  });
  ipcMain.handle("face.lockNow", async () => { ctx.hidePanel(); await wait(300); if (MAC) { const r = await osa('tell application "System Events" to keystroke "q" using {control down, command down}'); if (!r.ok) await ctx.lock(); } else await ctx.lock(); });
  ipcMain.handle("face.retry", () => { if (locked && !worker && canUnlock()) { failures = 0; startWorker("unlock", 1); return true; } return false; });
  ipcMain.handle("face.howdy", async () => {
    if (!LINUX) return false;
    const st = await status(), cmd = st.distro === "arch" || st.distro === "manjaro" ? "yay -S howdy" : /fedora|rhel|centos/.test(st.distro) ? "sudo dnf copr enable principis/howdy -y && sudo dnf install -y howdy" : "sudo add-apt-repository -y ppa:boltgolt/howdy && sudo apt update && sudo apt install -y howdy";
    for (const t of [["x-terminal-emulator", "-e"], ["gnome-terminal", "--"], ["konsole", "-e"], ["xfce4-terminal", "-x"]]) if (await which(t[0])) { spawn(t[0], [...t.slice(1), "bash", "-c", cmd + "; echo; read -p 'Press Enter to close'"], { detached: true, stdio: "ignore" }).unref(); return cmd; }
    return cmd;
  });

  /* ---------- messages from the hidden camera window ---------- */
  const HUDTEXT = { noface: "Looking for you", checking: "Checking", stranger: "Not recognised", spoof: "Needs a live face", blink: "Blink to confirm" };
  ipcMain.on("face.event", (e, ev) => {
    if (!worker || e.sender !== worker.webContents) return;
    const d = load();
    if (ev.type === "state" && workerMode === "unlock" && locked && !unlocking && !(session && session.matched) && HUDTEXT[ev.state]) hud({ hud: "scan", text: HUDTEXT[ev.state], tone: ev.state === "stranger" || ev.state === "spoof" ? "bad" : ev.state === "noface" ? "" : "warm" });
    if (ev.type === "match" && workerMode === "unlock" && locked && Date.now() - lockAt > 2500) {
      const p = d.people.find(x => x.id === ev.who) || active()[0], ms = session ? Date.now() - session.t0 : 0;
      d.stats.unlocks++; d.stats.last = Date.now();
      if (p && d.settings.learn && Array.isArray(ev.embedding) && ev.embedding.length === 128 && ev.d > 0.28) { p.learned.push(ev.embedding); p.learned = p.learned.slice(-40); }
      if (session) session.matched = true;
      record({ ok: true, kind: "unlock", score: Math.round(ev.score), luma: Math.round(ev.luma || 0), ms, who: p ? p.name : "" });
      hud({ hud: "match", text: p && p.name !== "Me" ? `Welcome back, ${p.name}` : "Welcome back", score: Math.round(ev.score) });
      unlock();
    }
    if (ev.type === "away" && workerMode === "presence" && !locked && d.settings.walkAway) { ctx.lock(); if (!MAC && !WIN) setTimeout(pollLinux, 1500); }
    if (ev.type === "error") console.warn("[face] worker:", ev.message);
  });
  app.on("before-quit", stopWorker);
  return { status, startWorker, stopWorker, simulateLock: () => { locked = false; onLocked("lock"); lockAt = Date.now() - 3000; }, isLocked: () => locked };
};
