"use strict";
/* HELIOS Studio: the main-process side of the 30 built-in apps.
   Storage (one JSON file per app), reminders and alarms, web requests for weather / currency / feeds,
   speed test, saving files, screen and microphone permission, batch rename and pop-out windows. */
const { app, BrowserWindow, ipcMain, dialog, shell, Notification, session, desktopCapturer, net, screen } = require("electron");
const fs = require("fs"), path = require("path"), os = require("os");

module.exports = ctx => {
  const DIR = () => path.join(app.getPath("userData"), "studio");
  const safeKey = k => String(k).replace(/[^a-z0-9_-]/gi, "").slice(0, 40);
  const cache = new Map();
  const windows = () => BrowserWindow.getAllWindows().filter(w => !w.isDestroyed());
  const read = key => {
    key = safeKey(key); if (cache.has(key)) return cache.get(key);
    let v = null; try { v = JSON.parse(fs.readFileSync(path.join(DIR(), key + ".json"), "utf8")); } catch (e) {}
    cache.set(key, v); return v;
  };
  const timers = new Map();
  const write = (key, value, from) => {
    key = safeKey(key); cache.set(key, value);
    clearTimeout(timers.get(key));
    timers.set(key, setTimeout(() => {
      try { fs.mkdirSync(DIR(), { recursive: true }); const f = path.join(DIR(), key + ".json"); fs.writeFileSync(f + ".tmp", JSON.stringify(value)); fs.renameSync(f + ".tmp", f); } catch (e) {}
    }, 250));
    for (const w of windows()) if (w.webContents.id !== from) w.webContents.send("store", { key, value });
  };
  app.on("before-quit", () => { for (const [key, t] of timers) { clearTimeout(t); try { fs.mkdirSync(DIR(), { recursive: true }); fs.writeFileSync(path.join(DIR(), key + ".json"), JSON.stringify(cache.get(key))); } catch (e) {} } });

  ipcMain.handle("store.get", (_e, key) => read(key));
  ipcMain.handle("store.set", (e, key, value) => { write(key, value, e.sender.id); return true; });

  /* ---------- reminders: tasks, events, alarms, countdowns all hand their due times here ---------- */
  const fired = new Set(read("reminders-fired") || []);
  const due = () => {
    const now = Date.now(), all = read("reminders") || {};
    for (const [src, list] of Object.entries(all)) for (const r of list || []) {
      if (!r || !r.at || r.at > now || now - r.at > 6 * 3600e3) continue;
      const id = src + ":" + r.id + ":" + r.at; if (fired.has(id)) continue;
      fired.add(id); write("reminders-fired", [...fired].slice(-400));
      try { const n = new Notification({ title: r.title || "HELIOS", body: r.body || "", silent: false }); n.on("click", () => ctx.open(r.app || src)); n.show(); } catch (e) {}
      for (const w of windows()) w.webContents.send("reminder", { src, ...r });
    }
  };
  setInterval(due, 5000);
  ipcMain.handle("remind.sync", (_e, src, list) => { const all = read("reminders") || {}; all[safeKey(src)] = (Array.isArray(list) ? list : []).filter(r => r && r.at > Date.now() - 60e3).slice(0, 300).map(r => ({ id: String(r.id), at: Number(r.at), title: String(r.title || "").slice(0, 120), body: String(r.body || "").slice(0, 300), app: r.app })); write("reminders", all); return true; });

  /* ---------- the web: weather, currency rates, feeds, speed test ---------- */
  const get = (url, max = 3e6) => new Promise((res, rej) => {
    if (!/^https?:\/\//i.test(url)) return rej(new Error("Only web addresses work here."));
    const req = net.request({ url, redirect: "follow" }); let size = 0; const chunks = [];
    const to = setTimeout(() => { req.abort(); rej(new Error("The site took too long to answer.")); }, 15000);
    req.on("response", r => {
      if (r.statusCode >= 400) { clearTimeout(to); return rej(new Error(`The site answered ${r.statusCode}.`)); }
      r.on("data", c => { size += c.length; if (size > max) { req.abort(); clearTimeout(to); rej(new Error("That page is too big.")); } else chunks.push(c); });
      r.on("end", () => { clearTimeout(to); res(Buffer.concat(chunks).toString("utf8")); });
    });
    req.on("error", e => { clearTimeout(to); rej(new Error("Couldn't reach the site. Check your connection.")); });
    req.end();
  });
  ipcMain.handle("net.get", async (_e, url) => { try { return { ok: true, text: await get(String(url)) }; } catch (e) { return { ok: false, error: e.message }; } });
  ipcMain.handle("net.speed", async (e, phase) => {
    try {
      if (phase === "ping") { const t = []; for (let i = 0; i < 5; i++) { const s = performance.now(); await get("https://speed.cloudflare.com/__down?bytes=1", 1e4); t.push(performance.now() - s); } t.sort((a, b) => a - b); return { ok: true, ms: Math.round(t[1]), jitter: Math.round(t[3] - t[0]) }; }
      if (phase === "down") {
        let bytes = 0; const s = performance.now();
        for (const n of [1e6, 1e7, 2.5e7, 2.5e7]) { await get(`https://speed.cloudflare.com/__down?bytes=${n}`, n + 1e5); bytes += n; e.sender.send("speed", { phase, mbps: bytes * 8 / ((performance.now() - s) / 1000) / 1e6 }); if (performance.now() - s > 12000) break; }
        return { ok: true, mbps: bytes * 8 / ((performance.now() - s) / 1000) / 1e6 };
      }
      if (phase === "up") {
        let bytes = 0; const s = performance.now();
        for (const n of [5e5, 2e6, 5e6, 5e6]) {
          await new Promise((res, rej) => { const r = net.request({ method: "POST", url: "https://speed.cloudflare.com/__up" }); r.on("response", x => { x.on("data", () => {}); x.on("end", res); }); r.on("error", rej); r.write(Buffer.alloc(n, 97)); r.end(); });
          bytes += n; e.sender.send("speed", { phase, mbps: bytes * 8 / ((performance.now() - s) / 1000) / 1e6 }); if (performance.now() - s > 12000) break;
        }
        return { ok: true, mbps: bytes * 8 / ((performance.now() - s) / 1000) / 1e6 };
      }
    } catch (err) { return { ok: false, error: err.message }; }
  });

  /* ---------- files ---------- */
  const folders = { notes: "documents", voice: "music", recorder: "videos", images: "pictures", sketch: "pictures" };
  ipcMain.handle("file.save", async (e, name, data, opts = {}) => {
    const win = BrowserWindow.fromWebContents(e.sender); ctx.hold(true);
    try {
      const def = path.join(app.getPath(folders[opts.app] || "downloads"), String(name).replace(/[\\/:*?"<>|]/g, "-").slice(0, 120));
      let file = def;
      if (!opts.quiet) { const r = await dialog.showSaveDialog(win, { defaultPath: def }); if (r.canceled || !r.filePath) return { ok: false }; file = r.filePath; }
      else { let i = 1; const ext = path.extname(def), stem = def.slice(0, -ext.length || undefined); while (fs.existsSync(file)) file = `${stem} ${++i}${ext}`; }
      fs.writeFileSync(file, opts.base64 ? Buffer.from(String(data), "base64") : Buffer.isBuffer(data) || data instanceof Uint8Array ? Buffer.from(data) : String(data));
      return { ok: true, path: file };
    } catch (err) { return { ok: false, error: err.message }; } finally { ctx.hold(false); }
  });
  ipcMain.handle("file.reveal", (_e, p) => { if (typeof p === "string" && fs.existsSync(p)) shell.showItemInFolder(p); });
  ipcMain.handle("file.open", (_e, p) => { if (typeof p === "string" && fs.existsSync(p)) shell.openPath(p); });
  ipcMain.handle("file.pick", async (e, opts = {}) => {
    ctx.hold(true);
    try { const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), { properties: ["openFile", "multiSelections"], filters: opts.filters }); return (r.filePaths || []).map(p => ({ path: p, name: path.basename(p), dir: path.dirname(p), size: (() => { try { return fs.statSync(p).size; } catch (x) { return 0; } })() })); }
    finally { ctx.hold(false); }
  });
  ipcMain.handle("file.readText", (_e, p) => { try { const s = fs.statSync(p); if (s.size > 5e6) return { ok: false, error: "That file is over 5 MB." }; return { ok: true, text: fs.readFileSync(p, "utf8") }; } catch (e) { return { ok: false, error: e.message }; } });
  ipcMain.handle("file.readData", (_e, p) => { try { const s = fs.statSync(p); if (s.size > 80e6) return { ok: false, error: "That file is over 80 MB." }; return { ok: true, b64: fs.readFileSync(p).toString("base64") }; } catch (e) { return { ok: false, error: e.message }; } });
  ipcMain.handle("file.rename", (_e, pairs) => {
    const done = [], failed = [];
    for (const [from, toName] of pairs || []) {
      try {
        if (typeof from !== "string" || typeof toName !== "string" || !toName || /[\\/]/.test(toName)) throw new Error("bad name");
        const to = path.join(path.dirname(from), toName); if (to === from) continue;
        if (fs.existsSync(to)) throw new Error("a file with that name already exists");
        fs.renameSync(from, to); done.push([from, to]);
      } catch (e) { failed.push([from, e.message]); }
    }
    return { done, failed };
  });

  /* ---------- microphone, camera and screen for Voice memos and the Screen recorder ---------- */
  const allow = ses => {
    ses.setPermissionRequestHandler((wc, perm, cb) => cb(["media", "display-capture", "clipboard-read", "clipboard-sanitized-write", "notifications"].includes(perm)));
    ses.setPermissionCheckHandler((wc, perm) => ["media", "display-capture", "clipboard-read", "clipboard-sanitized-write", "notifications"].includes(perm));
    ses.setDisplayMediaRequestHandler(async (req, cb) => {
      try {
        const want = read("recorder-source"); const sources = await desktopCapturer.getSources({ types: ["screen", "window"], thumbnailSize: { width: 0, height: 0 } });
        const src = sources.find(s => s.id === want) || sources.find(s => s.id.startsWith("screen")) || sources[0];
        cb(src ? { video: src, audio: process.platform === "win32" && req.audioRequested ? "loopback" : undefined } : {});
      } catch (e) { cb({}); }
    }, { useSystemPicker: false });
  };
  app.whenReady().then(() => allow(session.defaultSession));
  ipcMain.handle("capture.sources", async () => {
    try { const s = await desktopCapturer.getSources({ types: ["screen", "window"], thumbnailSize: { width: 240, height: 150 } }); return s.filter(x => x.name !== "HELIOS").slice(0, 24).map(x => ({ id: x.id, name: x.name, thumb: x.thumbnail.isEmpty() ? "" : x.thumbnail.toDataURL() })); }
    catch (e) { return []; }
  });

  /* ---------- pop-out windows: any app in its own window that stays open ---------- */
  const solo = new Map();
  ctx.popout = appId => {
    appId = safeKey(appId); const ex = solo.get(appId);
    if (ex && !ex.isDestroyed()) { ex.show(); ex.focus(); return; }
    const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
    const w = new BrowserWindow({ width: Math.min(1100, d.width - 80), height: Math.min(760, d.height - 80), minWidth: 560, minHeight: 420, show: false, title: "HELIOS",
      frame: false, transparent: true, backgroundColor: "#00000000", vibrancy: process.platform === "darwin" ? "under-window" : undefined, visualEffectState: "active", backgroundMaterial: process.platform === "win32" ? "acrylic" : undefined,
      icon: process.platform === "darwin" ? undefined : path.join(__dirname, "assets", "icon.png"),
      webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, sandbox: true, nodeIntegration: false } });
    w.loadFile(path.join(__dirname, "renderer", "panel.html"), { query: { solo: appId } });
    w.once("ready-to-show", () => { w.show(); w.webContents.setZoomFactor(ctx.zoom()); });
    w.on("closed", () => solo.delete(appId)); solo.set(appId, w);
    if (process.platform === "darwin" && app.dock) app.dock.show();
    w.on("closed", () => { if (process.platform === "darwin" && app.dock && !solo.size) app.dock.hide(); });
  };
  ipcMain.handle("win.popout", (_e, id) => ctx.popout(id));
  ipcMain.handle("win.close", e => { const w = BrowserWindow.fromWebContents(e.sender); if (w && w !== ctx.panel()) w.close(); else ctx.hidePanel(); });
  ipcMain.handle("win.min", e => { const w = BrowserWindow.fromWebContents(e.sender); if (w) w.minimize(); });
  ipcMain.handle("win.hold", (_e, on) => ctx.hold(!!on));
  return { read, write };
};
