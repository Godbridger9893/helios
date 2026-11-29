"use strict";
const { app, BrowserWindow, Tray, Menu, globalShortcut, ipcMain, screen, nativeImage, powerSaveBlocker, clipboard, shell, Notification, systemPreferences, nativeTheme, dialog } = require("electron");
const os = require("os");
const crypto = require("crypto");
const path = require("path");
const fs = require("fs");
const S = require("./system/index");
const MAC = process.platform === "darwin", WIN = process.platform === "win32", LINUX = !MAC && !WIN;
if (process.env.HELIOS_FAKE_CAM) { app.commandLine.appendSwitch("use-fake-device-for-media-stream"); app.commandLine.appendSwitch("use-fake-ui-for-media-stream"); app.commandLine.appendSwitch("use-file-for-fake-video-capture", process.env.HELIOS_FAKE_CAM); }
const PREVIEW = !!(process.env.HELIOS_SNAPSHOT || process.env.HELIOS_PREVIEW) && !process.env.HELIOS_REAL;
const SNAP_MOD = MAC || WIN ? "Control+Alt" : "Control+Alt+Shift";

/* ---------- settings ---------- */
const DEFAULTS = {
  accent: "#2a679b", theme: "auto", density: 18, island: true, islandHover: true,
  panelHotkey: MAC ? "Alt+Space" : "Control+Alt+Space", snapHotkeys: true, launchAtLogin: false,
  tiles: ["media", "sound", "display", "quick", "snap", "launcher", "stats", "power", "shelf", "clipboard", "notes", "focus", "sounds", "scenes", "network", "finder", "clocks", "apps", "sysinfo", "snippets", "colors", "stopwatch", "texttools", "generator", "calendar", "symbols", "shortcuts", "session"],
  hidden: ["texttools", "generator", "calendar", "symbols", "shortcuts", "session", "snippets", "colors", "stopwatch", "sysinfo"],
  glass: { alpha: 55, blur: 30, tint: 205, radius: 18, glow: true, sheen: true }, preset: "Aerogel", scale: 100, islandStyle: "black", islandMini: "auto",
  notes: "", snippets: ["Thanks, talk soon!", "On my way."], launcher: [], hotkeys: [], scenes: [], schedules: [], clocks: ["Europe/London", "America/New_York", "Asia/Tokyo"], colors: [], eye: { on: false, every: 20 }, shelf: [], onboarded: false
};
const SETTINGS_FILE = () => path.join(app.getPath("userData"), "helios.json");
let settings = { ...DEFAULTS };
const loadSettings = () => { try { settings = { ...DEFAULTS, ...JSON.parse(fs.readFileSync(SETTINGS_FILE(), "utf8")) }; } catch (e) {} const fresh = !fs.existsSync(SETTINGS_FILE()); for (const t of DEFAULTS.tiles) if (!settings.tiles.includes(t)) { settings.tiles.push(t); if (!fresh && DEFAULTS.hidden.includes(t) && !settings.hidden.includes(t)) settings.hidden.push(t); } settings.glass = { ...DEFAULTS.glass, ...(settings.glass || {}) }; };
let saveT = 0;
const saveSettings = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { fs.mkdirSync(path.dirname(SETTINGS_FILE()), { recursive: true }); fs.writeFileSync(SETTINGS_FILE(), JSON.stringify(settings, null, 2)); } catch (e) {} }, 300); };

/* ---------- live state ---------- */
const state = {
  platform: process.platform, preview: PREVIEW, caps: {}, snapMod: SNAP_MOD, perms: { accessibility: false },
  sound: null, outputs: { available: false, list: [], current: null }, micMuted: false,
  brightness: null, dark: null, dockHide: null, hiddenFiles: null, desktopIcons: null,
  wifi: null, bt: { available: false, on: null, devices: [] }, battery: null,
  awake: { on: false, until: 0 }, media: null, stats: { cpu: 0, mem: 0, disk: null, down: 0, up: 0, hist: { cpu: [], mem: [], down: [] } },
  tools: {}, procs: [], sys: {}, lastGen: "", clip: [], timer: { endsAt: 0, minutes: 25 }, eye: { next: 0 }, lastApp: null, toast: null
};
let micRestore = 60, awakeId = -1, awakeTimer = 0;

const PREVIEW_DATA = () => ({
  sound: { volume: 62, muted: false, input: 70 }, outputs: { available: true, list: ["MacBook Pro Speakers", "AirPods Pro", "Studio Display"], current: "MacBook Pro Speakers" },
  brightness: 72, dark: false, dockHide: false, hiddenFiles: false, desktopIcons: true,
  wifi: { on: true, ssid: "Studio 5G", device: "en0" }, bt: { available: true, on: true, devices: [{ id: "a1", name: "AirPods Pro", connected: true }, { id: "a2", name: "Magic Keyboard", connected: true }, { id: "a3", name: "MX Master 3S", connected: false }] },
  battery: { present: true, pct: 84, state: "discharging", remaining: "6:12", source: "Battery" },
  media: { app: "Spotify", state: "playing", title: "Low Tide", artist: "Example Artist", art: null }
});

const PREVIEW_CAPS = { os: MAC ? "mac" : WIN ? "win" : "linux", volume: true, mic: true, outputs: true, brightnessExact: true, brightnessStep: true, dark: true, dock: true, dockName: WIN ? "taskbar" : "Dock", hidden: true, desktop: true, wifi: true, bt: true, battery: true, sleep: true, lock: true, displaySleep: true, trash: true, eject: true, shotArea: true, shotScreen: true, snap: true, media: true, login: true, extras: [] };
const refreshSystem = async () => {
  if (PREVIEW) { if (!state.wifi) Object.assign(state, PREVIEW_DATA()); state.caps = PREVIEW_CAPS; state.perms.accessibility = true; return; }
  if (MAC) state.perms.accessibility = systemPreferences.isTrustedAccessibilityClient(false); else state.perms.accessibility = true;
  const snap = await S.safe(S.snapshot, null);
  if (snap) Object.assign(state, snap);
  state.caps = S.caps();
};
const refreshMedia = async () => { if (!PREVIEW && state.caps.media !== false) state.media = await S.safe(S.media.now); };
const push = (h, v) => { h.push(v); if (h.length > 40) h.shift(); };
const refreshStats = async () => {
  const cpu = S.stats.cpu(), mem = await S.safe(S.stats.mem, 0), disk = S.stats.disk(), net = await S.safe(S.stats.net, { down: 0, up: 0 });
  const prev = PREVIEW ? { down: 1.2e6 + Math.random() * 3e6, up: 2e5 + Math.random() * 5e5 } : net;
  Object.assign(state.stats, { cpu, mem, disk, down: prev.down, up: prev.up });
  const ips = Object.values(os.networkInterfaces()).flat().filter(i => i && i.family === "IPv4" && !i.internal).map(i => i.address);
  state.sys = { host: os.hostname(), os: `${MAC ? "macOS" : WIN ? "Windows" : "Linux"} ${os.release()}`, arch: os.arch(), cpu: (os.cpus()[0] || {}).model || "", cores: os.cpus().length, memGB: Math.round(os.totalmem() / 1073741824), uptime: Math.round(os.uptime()), ip: ips[0] || "offline", app: app.getVersion() };
  push(state.stats.hist.cpu, cpu); push(state.stats.hist.mem, mem); push(state.stats.hist.down, prev.down);
};

/* ---------- windows ---------- */
let panel = null, island = null, tray = null, islandOpen = false, holdOpen = false;
const send = (ch, data) => { for (const w of [panel, island]) if (w && !w.isDestroyed()) w.webContents.send(ch, data); };
const snapshot = () => ({ ...state, settings, awake: { ...state.awake }, now: Date.now() });
const broadcast = () => { const snap = snapshot(); for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.webContents.send("state", snap); };
const toast = (msg, kind = "ok") => { state.toast = { msg, kind, at: Date.now() }; broadcast(); };

const createPanel = () => {
  panel = new BrowserWindow({
    width: 1080, height: 700, show: false, frame: false, resizable: true, minWidth: 820, minHeight: 560,
    transparent: true, backgroundColor: "#00000000", hasShadow: true, alwaysOnTop: true, fullscreenable: false,
    vibrancy: MAC ? "under-window" : undefined, visualEffectState: "active", roundedCorners: true, backgroundMaterial: WIN ? "acrylic" : undefined,
    icon: MAC ? undefined : path.join(__dirname, "assets", "icon.png"),
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, sandbox: true, nodeIntegration: false }
  });
  panel.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  panel.loadFile(path.join(__dirname, "renderer", "panel.html"));
  panel.on("blur", () => { if (!holdOpen && !panel.webContents.isDevToolsOpened() && !process.env.HELIOS_SNAPSHOT && !process.env.HELIOS_STUDIO_SNAP && !process.env.HELIOS_FACE_SNAP) panel.hide(); });
  panel.webContents.on("did-finish-load", () => panel.webContents.setZoomFactor((settings.scale || 100) / 100));
};
const ISLAND = { cw: 210, ch: 34, ew: 560, eh: 214 };
const islandBounds = open => { const d = screen.getPrimaryDisplay().bounds, w = open ? ISLAND.ew : ISLAND.cw, h = open ? ISLAND.eh : ISLAND.ch; return { x: Math.round(d.x + d.width / 2 - w / 2), y: d.y, width: w, height: h }; };
const createIsland = () => {
  island = new BrowserWindow({
    ...islandBounds(false), show: false, frame: false, transparent: true, backgroundColor: "#00000000", hasShadow: false, resizable: false, movable: false,
    focusable: true, skipTaskbar: true, fullscreenable: false, alwaysOnTop: true, type: MAC ? "panel" : undefined, enableLargerThanScreen: true,
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, sandbox: true, nodeIntegration: false }
  });
  island.setAlwaysOnTop(true, "screen-saver");
  island.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  island.loadFile(path.join(__dirname, "renderer", "island.html"));
  island.once("ready-to-show", () => { if (settings.island) island.showInactive(); });
};
const setIsland = open => { if (!island || open === islandOpen) return; islandOpen = open; island.setBounds(islandBounds(open), false); send("island", { open }); };

const showPanel = async (focusSearch = false) => {
  if (!panel) return;
  if (!PREVIEW && state.caps.snap !== false) { const f = await S.safe(S.windows.frontApp, null); if (f && f !== "HELIOS" && f !== "Electron") state.lastApp = f; }
  const cur = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea, b = panel.getBounds();
  panel.setPosition(Math.round(cur.x + (cur.width - b.width) / 2), Math.round(cur.y + (cur.height - b.height) / 2.4));
  panel.show(); panel.focus(); app.focus({ steal: true });
  refreshSystem().then(refreshMedia).then(broadcast);
  send("panel", { shown: true, focusSearch });
};
const hidePanel = () => { if (panel && panel.isVisible()) { panel.hide(); if (MAC) app.hide(); } };
const togglePanel = () => (panel && panel.isVisible() ? hidePanel() : showPanel(true));

/* ---------- tray ---------- */
const trayIcon = () => { if (!MAC) return nativeImage.createFromPath(path.join(__dirname, "assets", "tray.png")).resize({ width: 22, height: 22 }); const img = nativeImage.createFromPath(path.join(__dirname, "assets", "trayTemplate.png")); img.setTemplateImage(true); return img; };
const createTray = () => {
  tray = new Tray(trayIcon()); tray.setToolTip("HELIOS");
  tray.on("click", togglePanel);
  if (LINUX) tray.setContextMenu(Menu.buildFromTemplate([{ label: "Open HELIOS", click: () => showPanel(true) }, { label: "Customise…", click: () => { showPanel(); send("route", "customise"); } }, { type: "separator" }, { label: "Quit HELIOS", role: "quit" }]));
  tray.on("right-click", () => tray.popUpContextMenu(Menu.buildFromTemplate([
    { label: "Open HELIOS", accelerator: settings.panelHotkey, click: () => showPanel(true) },
    { label: "Customise…", click: () => { showPanel(); send("route", "customise"); } },
    { label: settings.island ? "Hide notch island" : "Show notch island", click: () => act("settings.set", ["island", !settings.island]) },
    { type: "separator" }, { label: "Quit HELIOS", role: "quit" }])));
};

/* ---------- hotkeys ---------- */
const SNAP_KEYS = Object.fromEntries(Object.entries({ Left: "left", Right: "right", Up: "top", Down: "bottom", Return: "max", C: "center", D: "third1", F: "third2", G: "third3", N: "nextDisplay" }).map(([k, z]) => [SNAP_MOD + "+" + k, z]));
const registerHotkeys = () => {
  globalShortcut.unregisterAll();
  let ok = true;
  try { ok = globalShortcut.register(settings.panelHotkey, togglePanel); } catch (e) { ok = false; }
  if (settings.snapHotkeys) for (const [k, z] of Object.entries(SNAP_KEYS)) { try { globalShortcut.register(k, () => snap(z, false)); } catch (e) {} }
  for (const h of settings.hotkeys || []) { try { globalShortcut.register(h.accel, () => (h.id === "snap" ? snap(h.args[0], false) : act(h.id, h.args || []))); } catch (e) {} }
  return ok;
};

/* ---------- window snapping ---------- */
const zoneRect = (z, wa) => {
  const { x, y, width: w, height: h } = wa, g = 0;
  const R = { left: [0, 0, .5, 1], right: [.5, 0, .5, 1], top: [0, 0, 1, .5], bottom: [0, .5, 1, .5], max: [0, 0, 1, 1], third1: [0, 0, 1 / 3, 1], third2: [1 / 3, 0, 1 / 3, 1], third3: [2 / 3, 0, 1 / 3, 1], twoThirdsL: [0, 0, 2 / 3, 1], twoThirdsR: [1 / 3, 0, 2 / 3, 1], q1: [0, 0, .5, .5], q2: [.5, 0, .5, .5], q3: [0, .5, .5, .5], q4: [.5, .5, .5, .5] }[z];
  if (z === "center") return { x: x + w * .15, y: y + h * .08, width: w * .7, height: h * .84 };
  return { x: x + R[0] * w + g, y: y + R[1] * h + g, width: R[2] * w - g * 2, height: R[3] * h - g * 2 };
};
const snap = async (z, fromPanel) => {
  if (PREVIEW) return toast(`Preview: would snap the front window to ${z}.`);
  if (state.caps.snap === false) return toast(state.caps.snapNote || "Window snapping is not available on this system.", "warn");
  if (MAC && !systemPreferences.isTrustedAccessibilityClient(false)) { toast("Snapping needs Accessibility access. Open Customise › Permissions.", "warn"); return; }
  let target = fromPanel ? state.lastApp : await S.safe(S.windows.frontApp);
  if (!target) return toast("No window to snap. Click the window first.", "warn");
  if (fromPanel) { hidePanel(); await S.safe(() => S.windows.activate(target)); await new Promise(r => setTimeout(r, 180)); }
  let fr = await S.safe(() => S.windows.frame(target));
  if (fr && fr.physical) fr = screen.screenToDipRect(null, fr);
  const disp = fr && fr.width ? screen.getDisplayMatching(fr) : screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  let wa = disp.workArea, zone = z;
  if (z === "nextDisplay") { const all = screen.getAllDisplays(); const i = all.findIndex(d => d.id === disp.id); wa = all[(i + 1) % all.length].workArea; zone = "max"; }
  let r = zoneRect(zone, wa);
  if (WIN) r = screen.dipToScreenRect(null, r);
  try { await S.windows.place(target, r); } catch (e) { toast(`Could not move that window: ${e.message.slice(0, 80)}`, "warn"); }
};

/* ---------- timers ---------- */
let eyeT = 0, timerT = 0;
const notify = (title, body) => { try { new Notification({ title, body, silent: false }).show(); } catch (e) {} };
const scheduleEye = () => {
  clearTimeout(eyeT); state.eye.next = 0;
  if (!settings.eye.on) return;
  const ms = settings.eye.every * 60000; state.eye.next = Date.now() + ms;
  eyeT = setTimeout(() => { notify("Rest your eyes", "Look at something 20 feet away for 20 seconds."); send("eyebreak", { seconds: 20 }); if (island && settings.island) setIsland(true); setTimeout(() => setIsland(false), 21000); scheduleEye(); }, ms);
};
const setAwake = minutes => {
  clearTimeout(awakeTimer);
  if (awakeId >= 0 && powerSaveBlocker.isStarted(awakeId)) powerSaveBlocker.stop(awakeId);
  awakeId = -1; state.awake = { on: false, until: 0 };
  if (minutes === 0) return;
  awakeId = powerSaveBlocker.start("prevent-display-sleep");
  state.awake = { on: true, until: minutes > 0 ? Date.now() + minutes * 60000 : 0 };
  if (minutes > 0) awakeTimer = setTimeout(() => { setAwake(0); broadcast(); }, minutes * 60000);
};
const startTimer = minutes => {
  clearTimeout(timerT);
  if (!minutes) { state.timer = { endsAt: 0, minutes: state.timer.minutes }; return; }
  state.timer = { endsAt: Date.now() + minutes * 60000, minutes };
  timerT = setTimeout(() => { notify("Focus session done", `${minutes} minutes complete. Take a break.`); state.timer.endsAt = 0; broadcast(); }, minutes * 60000);
};

/* ---------- scenes ---------- */
const SCENES = {
  "Deep work": [["awake.set", [120]], ["mute.set", [true]], ["timer.start", [50]], ["eye.set", [true]]],
  "Present": [["awake.set", [-1]], ["desktop.set", [false]], ["dock.set", [true]], ["mute.set", [true]]],
  "Wind down": [["dark.set", [true]], ["volume.set", [30]], ["timer.start", [0]], ["eye.set", [false]]],
  "Night": [["dark.set", [true]], ["volume.set", [25]], ["brightness.set", [35]]],
  "Daylight": [["dark.set", [false]], ["brightness.set", [85]], ["mute.set", [false]]],
  "Reset": [["awake.set", [0]], ["timer.start", [0]], ["desktop.set", [true]], ["dock.set", [false]], ["mute.set", [false]]]
};

/* ---------- actions ---------- */
const sim = (patch, msg) => { if (PREVIEW) { patch(); toast("Preview: " + msg); return true; } return false; };
const ACT = {
  "volume.set": async v => { if (sim(() => (state.sound.volume = v), `volume ${v}%`)) return; await S.sound.setVolume(v); },
  "mute.set": async on => { if (sim(() => (state.sound.muted = on), on ? "muted" : "unmuted")) return; await S.sound.setMuted(on); },
  "mute.toggle": () => ACT["mute.set"](!(state.sound && state.sound.muted)),
  "mic.toggle": async () => { const on = !state.micMuted; if (sim(() => (state.micMuted = on), on ? "mic muted" : "mic on")) return; await S.sound.setMic(on); state.micMuted = on; },
  "output.set": async n => { if (sim(() => (state.outputs.current = n), "output " + n)) return; await S.sound.setOutput(n); },
  "brightness.set": async v => { if (sim(() => (state.brightness = v), `brightness ${v}%`)) return; if (state.caps.brightnessExact) await S.display.setBrightness(v); },
  "brightness.step": async d => { if (sim(() => (state.brightness = Math.max(0, Math.min(100, state.brightness + d * 6))), "brightness step")) return; if (state.caps.brightnessExact && state.brightness != null) await S.display.setBrightness(Math.max(0, Math.min(100, state.brightness + d * 6))); else await S.display.step(d); },
  "dark.set": async on => { if (sim(() => (state.dark = on), on ? "dark mode" : "light mode")) return; await S.display.setDark(on); },
  "dark.toggle": () => ACT["dark.set"](!state.dark),
  "display.sleep": async () => { if (sim(() => {}, "displays asleep")) return; await S.display.sleep(); },
  "wifi.toggle": async () => { const on = !(state.wifi && state.wifi.on); if (sim(() => (state.wifi.on = on), on ? "Wi‑Fi on" : "Wi‑Fi off")) return; await S.network.setWifi(on); },
  "bt.toggle": async () => { const on = !state.bt.on; if (sim(() => (state.bt.on = on), on ? "Bluetooth on" : "Bluetooth off")) return; if (!state.bt.available) throw new Error(MAC ? "Install blueutil to control Bluetooth (Customise › Extras)." : "No Bluetooth control found on this computer."); await S.network.setBluetooth(on); },
  "bt.connect": async (id, on) => { if (sim(() => { const d = state.bt.devices.find(x => x.id === id); if (d) d.connected = on; }, on ? "connected" : "disconnected")) return; await S.network.btConnect(id, on); },
  "awake.set": m => { setAwake(Number(m)); toast(m === 0 ? "Sleep allowed again." : m < 0 ? "Staying awake until you turn it off." : `Staying awake for ${m >= 60 ? m / 60 + " h" : m + " min"}.`); },
  "sleep.now": async () => { if (sim(() => {}, "sleeping")) return; await S.power.sleep(); },
  "lock.now": async () => { if (sim(() => {}, "locked")) return; hidePanel(); await S.power.lock(); },
  "dock.set": async on => { if (sim(() => (state.dockHide = on), on ? "Dock hides" : "Dock shows")) return; if (state.caps.dock === false) return; await S.finder.setDockHide(on); },
  "dock.toggle": () => ACT["dock.set"](!state.dockHide),
  "hidden.toggle": async () => { const on = !state.hiddenFiles; if (sim(() => (state.hiddenFiles = on), on ? "hidden files shown" : "hidden files hidden")) return; await S.finder.setHidden(on); },
  "desktop.set": async on => { if (sim(() => (state.desktopIcons = on), on ? "desktop icons shown" : "desktop icons hidden")) return; if (state.caps.desktop === false) return; await S.finder.setDesktopIcons(on); },
  "desktop.toggle": () => ACT["desktop.set"](!state.desktopIcons),
  "trash.empty": async () => { if (sim(() => {}, "trash emptied")) return; await S.finder.emptyTrash(); toast("Trash emptied."); },
  "eject.all": async () => { if (sim(() => {}, "disks ejected")) return; await S.finder.ejectAll(); toast("Ejected every removable disk."); },
  "shot.area": async () => { if (sim(() => {}, "screenshot")) return; hidePanel(); await new Promise(r => setTimeout(r, 250)); await S.finder.shotArea(); toast("Screenshot copied to the clipboard."); },
  "shot.screen": async () => { if (sim(() => {}, "screenshot")) return; hidePanel(); await new Promise(r => setTimeout(r, 250)); await S.finder.shotScreen(); toast("Screen copied to the clipboard."); },
  "snap": z => snap(z, true),
  "media.cmd": async c => { if (!state.media && !WIN) return; if (sim(() => { if (c === "playpause") state.media.state = state.media.state === "playing" ? "paused" : "playing"; }, c)) return; await S.media.cmd(state.media.app, c); setTimeout(() => refreshMedia().then(broadcast), 350); },
  "shelf.add": paths => { const add = (paths || []).filter(p => typeof p === "string" && p && !settings.shelf.includes(p)); settings.shelf = [...add, ...settings.shelf].slice(0, 40); saveSettings(); if (add.length) toast(`${add.length} on the shelf.`); },
  "shelf.remove": p => { settings.shelf = settings.shelf.filter(x => x !== p); saveSettings(); },
  "shelf.clear": () => { settings.shelf = []; saveSettings(); },
  "shelf.open": p => shell.openPath(p),
  "shelf.reveal": p => shell.showItemInFolder(p),
  "clip.copy": t => { clipboard.writeText(String(t)); lastClip = String(t); toast("Copied."); },
  "clip.clear": () => { state.clip = []; },
  "timer.start": m => { startTimer(Number(m)); if (m) toast(`Focus timer: ${m} minutes.`); },
  "eye.set": on => { settings.eye.on = !!on; saveSettings(); scheduleEye(); },
  "eye.every": n => { settings.eye.every = Math.max(5, Math.min(90, Number(n) || 20)); saveSettings(); scheduleEye(); },
  "scene": async name => { const custom = (settings.scenes || []).find(x => x.name === name); const steps = SCENES[name] || (custom && custom.steps.map(x => [x.id, x.args || []])); if (!steps) return; for (const [id, args] of steps) if (ACT[id] && id !== "scene") await S.safe(() => ACT[id](...args)); toast(`Scene ${name} applied.`); },

  "volume.up": () => ACT["volume.set"](Math.min(100, ((state.sound && state.sound.volume) || 0) + 10)),
  "volume.down": () => ACT["volume.set"](Math.max(0, ((state.sound && state.sound.volume) || 0) - 10)),
  "output.next": () => { const o = state.outputs; if (!o.available || !o.list.length) throw new Error("No other audio outputs to switch to."); return ACT["output.set"](o.list[(o.list.indexOf(o.current) + 1) % o.list.length]); },
  "eye.toggle": () => ACT["eye.set"](!settings.eye.on),
  "panel.hold": on => { holdOpen = !!on; },
  "launcher.pick": async () => {
    holdOpen = true;
    try { const r = await dialog.showOpenDialog(panel, { properties: ["openFile", "openDirectory", "multiSelections"], defaultPath: MAC ? "/Applications" : undefined });
      for (const f of r.filePaths || []) if (!settings.launcher.some(x => x.target === f)) settings.launcher.push({ name: path.basename(f).replace(/\.(app|exe|lnk|desktop)$/i, ""), target: f });
      settings.launcher = settings.launcher.slice(0, 24); saveSettings(); } finally { holdOpen = false; if (panel) panel.focus(); }
  },
  "launcher.url": u => { u = String(u).trim(); if (!/^https?:\/\//i.test(u)) u = "https://" + u; let host; try { host = new URL(u).hostname.replace(/^www\./, ""); } catch (e) { throw new Error("That doesn't look like a web address."); } settings.launcher.push({ name: host, target: u }); settings.launcher = settings.launcher.slice(0, 24); saveSettings(); },
  "launcher.open": i => { const it = settings.launcher[Number(i)]; if (!it) return; hidePanel(); return /^https?:\/\//i.test(it.target) ? shell.openExternal(it.target) : shell.openPath(it.target); },
  "launcher.remove": i => { settings.launcher.splice(Number(i), 1); saveSettings(); },
  "procs.refresh": async () => { state.procs = PREVIEW ? [["Safari", 18.2, 6.1], ["Figma", 12.4, 9.8], ["Spotify", 4.1, 2.2], ["Mail", 1.3, 1.9], ["Notes", .4, .8]].map((p, i) => ({ pid: 400 + i, name: p[0], cpu: p[1], mem: p[2] })) : await S.safe(S.procs, []); },
  "procs.quit": pid => { pid = Number(pid); if (!state.procs.some(p => p.pid === pid) || pid === process.pid) return; if (sim(() => (state.procs = state.procs.filter(p => p.pid !== pid)), "app quit")) return; try { process.kill(pid); } catch (e) { throw new Error("HELIOS isn't allowed to quit that app."); } toast("Asked the app to quit."); return new Promise(r => setTimeout(r, 600)).then(ACT["procs.refresh"]); },
  "session": async kind => { if (!["restart", "shutdown", "logout"].includes(kind)) return; if (sim(() => {}, kind)) return; hidePanel(); await S.power[kind](); },
  "pane.open": name => {
    const M = { sound: ["com.apple.preference.sound", "sound", "sound"], display: ["com.apple.preference.displays", "display", "display"], network: ["com.apple.preference.network", "network", "wifi"], bluetooth: ["com.apple.preferences.Bluetooth", "bluetooth", "bluetooth"],
      battery: ["com.apple.preference.battery", "batterysaver", "power"], keyboard: ["com.apple.preference.keyboard", "keyboard", "keyboard"], privacy: ["com.apple.preference.security", "privacy", "privacy"],
      wallpaper: ["com.apple.Wallpaper-Settings.extension", "personalization-background", "background"], notifications: ["com.apple.preference.notifications", "notifications", "notifications"] }[name];
    if (!M) return; if (sim(() => {}, name + " settings")) return; hidePanel();
    if (MAC) return shell.openExternal("x-apple.systempreferences:" + M[0]); if (WIN) return shell.openExternal("ms-settings:" + M[1]);
    return S.run("gnome-control-center", [M[2]], 3000).catch(() => { throw new Error("Couldn't open system settings on this desktop."); });
  },
  "clip.transform": kind => {
    const t = clipboard.readText(); if (!t) throw new Error("The clipboard has no text.");
    const F = { upper: x => x.toUpperCase(), lower: x => x.toLowerCase(), title: x => x.toLowerCase().replace(/\b\p{L}/gu, c => c.toUpperCase()), trim: x => x.split("\n").map(l => l.trim().replace(/\s+/g, " ")).join("\n").trim(),
      json: x => JSON.stringify(JSON.parse(x), null, 2), b64e: x => Buffer.from(x, "utf8").toString("base64"), b64d: x => Buffer.from(x, "base64").toString("utf8"), urle: encodeURIComponent, urld: decodeURIComponent,
      sort: x => x.split("\n").sort((a, b) => a.localeCompare(b)).join("\n"), dedupe: x => [...new Set(x.split("\n"))].join("\n"), plain: x => x };
    if (kind === "count") return toast(`${t.trim() ? t.trim().split(/\s+/).length : 0} words, ${t.length} characters, ${t.split("\n").length} lines.`);
    if (!F[kind]) return; let out; try { out = F[kind](t); } catch (e) { throw new Error(kind === "json" ? "The clipboard isn't valid JSON." : "Couldn't convert that text."); }
    clipboard.writeText(out); lastClip = out; state.clip = [out, ...state.clip.filter(x => x !== out)].slice(0, 30); toast("Clipboard updated.");
  },
  "gen": (kind, len) => {
    let v = "";
    if (kind === "password") { const n = Math.max(8, Math.min(64, Number(len) || 20)), A = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%^&*-_=+"; while (v.length < n) { const b = crypto.randomBytes(1)[0]; if (b < 252 - (252 % A.length)) v += A[b % A.length]; } }
    else if (kind === "uuid") v = crypto.randomUUID();
    else if (kind === "hex") v = "#" + crypto.randomBytes(3).toString("hex");
    else if (kind === "number") v = String(crypto.randomInt(1, 101));
    else return;
    state.lastGen = v; clipboard.writeText(v); lastClip = v; toast("Generated and copied.");
  },
  "hotkey.set": (label, id, args, accel) => { if (!ACT[id] || typeof accel !== "string" || !/\+/.test(accel)) return; settings.hotkeys = (settings.hotkeys || []).filter(h => h.label !== label && h.accel !== accel); settings.hotkeys.push({ label: String(label).slice(0, 60), id, args: Array.isArray(args) ? args : [], accel }); saveSettings(); registerHotkeys(); toast(`${label} now runs with ${accel}.`); },
  "hotkey.remove": label => { settings.hotkeys = (settings.hotkeys || []).filter(h => h.label !== label); saveSettings(); registerHotkeys(); },
  "scene.save": (name, steps) => { name = String(name || "").trim().slice(0, 30); const ok = (steps || []).filter(x => x && ACT[x.id] && x.id !== "scene").slice(0, 12).map(x => ({ id: x.id, args: Array.isArray(x.args) ? x.args : [], label: String(x.label || x.id).slice(0, 60) })); if (!name || !ok.length || SCENES[name]) throw new Error("Give the scene a new name and at least one step."); settings.scenes = [...(settings.scenes || []).filter(x => x.name !== name), { name, steps: ok }].slice(0, 20); saveSettings(); toast(`Scene ${name} saved.`); },
  "scene.delete": name => { settings.scenes = (settings.scenes || []).filter(x => x.name !== name); settings.schedules = (settings.schedules || []).filter(x => x.scene !== name); saveSettings(); },
  "schedule.add": (time, scene) => { if (!/^\d\d:\d\d$/.test(time) || !(SCENES[scene] || (settings.scenes || []).some(x => x.name === scene))) return; settings.schedules = [...(settings.schedules || []), { time, scene }].slice(0, 12); saveSettings(); toast(`${scene} will run every day at ${time}.`); },
  "schedule.remove": i => { settings.schedules.splice(Number(i), 1); saveSettings(); },
  "settings.set": (k, v) => {
    if (!(k in DEFAULTS)) return; settings[k] = v; saveSettings();
    if (k === "island" && island) { v ? island.showInactive() : island.hide(); }
    if (k === "panelHotkey" || k === "snapHotkeys") { if (!registerHotkeys()) { toast(`${settings.panelHotkey} is taken by another app. Pick another shortcut.`, "warn"); } else if (k === "panelHotkey") toast(`HELIOS now opens with ${v}.`); }
    if (k === "launchAtLogin" && (MAC || WIN)) app.setLoginItemSettings({ openAtLogin: !!v });
    if (k === "theme") nativeTheme.themeSource = v === "auto" ? "system" : v;
    if (k === "scale" && panel) panel.webContents.setZoomFactor(Math.max(80, Math.min(140, Number(v) || 100)) / 100);
  },
  "settings.reset": () => { settings = { ...DEFAULTS, shelf: settings.shelf, onboarded: true }; saveSettings(); registerHotkeys(); },
  "perms.request": () => { if (MAC && !PREVIEW) { systemPreferences.isTrustedAccessibilityClient(true); shell.openExternal("x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility"); } },
  "open.url": u => { if (/^(https:|x-apple\.systempreferences:|ms-settings:)/.test(u)) shell.openExternal(u); },
  "panel.hide": () => hidePanel(),
  "panel.show": () => { setIsland(false); showPanel(false); },
  "island.open": open => { if (faceHudOn) return; if (settings.islandHover || !open) setIsland(!!open); },
  "app.quit": () => app.quit()
};
const act = async (id, args = []) => {
  const fn = ACT[id]; if (!fn) return { ok: false, error: "Unknown action" };
  try { await fn(...args); } catch (e) { toast(e.message.replace(/^Command failed: .*\n?/, "").slice(0, 140) || "That didn't work.", "warn"); }
  if (!/^(clip\.|island\.|panel\.|settings\.|launcher\.|procs\.|gen$|hotkey\.|scene\.|schedule\.|pane\.|shelf\.|timer\.|eye\.|studio\.)/.test(id)) { await S.safe(refreshSystem); }
  broadcast(); return { ok: true };
};

/* ---------- clipboard history ---------- */
let lastClip = "";
const pollClip = () => { const t = clipboard.readText(); if (t && t !== lastClip && t.length < 20000) { lastClip = t; state.clip = [t, ...state.clip.filter(x => x !== t)].slice(0, 30); broadcast(); } };

/* ---------- ipc ---------- */
ipcMain.handle("act", (_e, id, args) => act(String(id), Array.isArray(args) ? args : []));
ipcMain.handle("state", () => snapshot());
ipcMain.on("shelf-drag", (e, files) => {
  const list = (files || []).filter(f => settings.shelf.includes(f) && fs.existsSync(f)); if (!list.length) return;
  e.sender.startDrag({ files: list, file: list[0], icon: nativeImage.createFromPath(path.join(__dirname, "assets", "drag.png")) });
});

/* ---------- studio: the 30 built-in apps ---------- */
const studioCtx = {
  hold: on => { holdOpen = on; }, panel: () => panel, hidePanel: () => hidePanel(), zoom: () => (settings.scale || 100) / 100,
  open: appId => { showPanel(false); setTimeout(() => send("route", "app:" + appId), 150); }
};
require("./studio-main")(studioCtx);
/* ---------- face unlock ---------- */
/* the scan shown in the notch island while Face Unlock looks for you */
let faceHudOn = false, faceHudT = 0;
const faceHud = d => {
  if (!island || island.isDestroyed()) return;
  clearTimeout(faceHudT);
  if (d.hud === "off") {
    if (!faceHudOn) return; faceHudOn = false; island.webContents.send("face", d);
    setTimeout(() => { if (faceHudOn || island.isDestroyed()) return; island.setBounds(islandBounds(islandOpen), false); try { island.setAlwaysOnTop(true, "screen-saver"); } catch (e) {} if (!settings.island) island.hide(); }, 500);
    return;
  }
  if (!faceHudOn) {
    faceHudOn = true; if (islandOpen) setIsland(false);
    island.setBounds(islandBounds(true), false);
    if (MAC) { try { island.setAlwaysOnTop(true, "screen-saver", 2147482600); } catch (e) {} } // above the lock screen
    island.showInactive();
  }
  island.webContents.send("face", d);
  if (d.hud === "match" || d.hud === "fail") faceHudT = setTimeout(() => faceHud({ hud: "off" }), d.hud === "match" ? 3400 : 6000);
};
const face = require("./face-main")({ hidePanel: () => hidePanel(), lock: () => (PREVIEW ? Promise.resolve() : S.power.lock()), hud: faceHud, preview: PREVIEW });
ACT["studio.open"] = appId => { showPanel(false); setTimeout(() => send("route", "app:" + appId), 150); };
ACT["studio.popout"] = appId => { hidePanel(); studioCtx.popout(appId); };

/* ---------- boot ---------- */
if (!app.requestSingleInstanceLock()) app.quit();
app.on("second-instance", () => showPanel(true));
app.whenReady().then(async () => {
  loadSettings();
  if (MAC && app.dock) app.dock.hide();
  nativeTheme.themeSource = settings.theme === "auto" ? "system" : settings.theme;
  createPanel(); createIsland(); createTray(); registerHotkeys(); scheduleEye();
  await S.safe(refreshSystem); await S.safe(refreshMedia); await S.safe(refreshStats); lastClip = clipboard.readText();
  setInterval(async () => { await S.safe(refreshStats); if ((panel && panel.isVisible()) || islandOpen || BrowserWindow.getAllWindows().length > 2) broadcast(); }, 2000);
  setInterval(async () => { const vis = (panel && panel.isVisible()) || islandOpen; if (state.caps.slowMedia && !vis) return; await S.safe(refreshMedia); if (settings.island || vis) broadcast(); }, 2500);
  setInterval(async () => { if (panel && panel.isVisible()) { await S.safe(refreshSystem); broadcast(); } }, 5000);
  setInterval(pollClip, 900);
  let firedKey = "";
  setInterval(() => { const n = new Date(), hm = String(n.getHours()).padStart(2, "0") + ":" + String(n.getMinutes()).padStart(2, "0"), key = n.toDateString() + hm; if (key === firedKey) return; const due = (settings.schedules || []).filter(x => x.time === hm); if (!due.length) return; firedKey = key; due.forEach(x => act("scene", [x.scene])); }, 15000);
  if (!settings.onboarded || process.env.HELIOS_SNAPSHOT || process.env.HELIOS_STUDIO_SNAP || process.env.HELIOS_FACE_SNAP) { settings.onboarded = true; saveSettings(); panel.once("ready-to-show", () => showPanel(false)); }
  if (process.env.HELIOS_SNAPSHOT) require("./snapshot")(panel, island, setIsland, act);
  if (process.env.HELIOS_STUDIO_SNAP) require("./studio-snap")(panel);
  if (process.env.HELIOS_FACE_SNAP) require("./face-snap")(panel, face);
});
app.on("will-quit", () => globalShortcut.unregisterAll());
app.on("window-all-closed", e => e.preventDefault());
