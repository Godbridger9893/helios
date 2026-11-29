/* HELIOS system layer: each function reads or sets one real macOS setting.
   Everything runs through execFile (no shell), so values are never interpolated into a shell line. */
"use strict";
const C = require("./common");
const { run, findBin, safe, bool } = C;
const fs = require("fs");
const os = require("os");
const MAC = true;
const osa = script => run("/usr/bin/osascript", ["-e", script]);
const esc = s => String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"');

/* ---------- sound ---------- */
const sound = {
  async get() {
    const r = await osa('set s to get volume settings\nreturn ((output volume of s) as string) & "|" & ((output muted of s) as string) & "|" & ((input volume of s) as string)');
    const [v, m, i] = r.split("|");
    return { volume: Number(v) || 0, muted: bool(m), input: Number(i) || 0 };
  },
  setVolume: v => osa(`set volume output volume ${Math.max(0, Math.min(100, Math.round(Number(v) || 0)))}`),
  setMuted: m => osa(`set volume output muted ${m ? "true" : "false"}`),
  setInput: v => osa(`set volume input volume ${Math.max(0, Math.min(100, Math.round(Number(v) || 0)))}`),
  _micRestore: 60,
  async getMic() { const s = await sound.get(); return s.input === 0; },
  async setMic(off) { if (off) { const s = await safe(sound.get); if (s && s.input) sound._micRestore = s.input; return sound.setInput(0); } return sound.setInput(sound._micRestore || 60); },
  async outputs() {
    const b = findBin("SwitchAudioSource"); if (!b) return { available: false, list: [], current: null };
    const [list, cur] = await Promise.all([run(b, ["-a", "-t", "output"]), run(b, ["-c", "-t", "output"])]);
    return { available: true, list: list.split("\n").map(s => s.trim()).filter(Boolean), current: cur };
  },
  setOutput: name => run(findBin("SwitchAudioSource"), ["-t", "output", "-s", String(name)])
};

/* ---------- display ---------- */
const display = {
  async getBrightness() {
    const b = findBin("brightness"); if (!b) return null;
    const out = await run(b, ["-l"]); const m = out.match(/brightness\s+([\d.]+)/);
    return m ? Math.round(parseFloat(m[1]) * 100) : null;
  },
  setBrightness: async v => { const b = findBin("brightness"); if (!b) throw new Error("brightness tool not installed"); return run(b, [String(Math.max(0, Math.min(100, Number(v))) / 100)]); },
  step: dir => osa(`tell application "System Events" to key code ${dir > 0 ? 144 : 145}`),
  getDark: async () => bool(await osa('tell application "System Events" to tell appearance preferences to return dark mode')),
  setDark: on => osa(`tell application "System Events" to tell appearance preferences to set dark mode to ${on ? "true" : "false"}`),
  sleep: () => run("/usr/bin/pmset", ["displaysleepnow"])
};

/* ---------- network ---------- */
let wifiDev = null;
const network = {
  async device() {
    if (wifiDev) return wifiDev;
    const out = await run("/usr/sbin/networksetup", ["-listallhardwareports"]);
    const m = out.match(/Hardware Port: (?:Wi-Fi|AirPort)\s*\nDevice: (\S+)/);
    return (wifiDev = m ? m[1] : "en0");
  },
  async wifi() {
    const dev = await network.device();
    const p = await run("/usr/sbin/networksetup", ["-getairportpower", dev]);
    const on = /:\s*On/i.test(p);
    let ssid = null;
    if (on) ssid = await safe(async () => { const s = await run("/usr/sbin/ipconfig", ["getsummary", dev]); const m = s.match(/\n\s*SSID : (.+)/); return m && !/redacted/i.test(m[1]) ? m[1].trim() : null; });
    return { on, ssid, device: dev };
  },
  setWifi: async on => run("/usr/sbin/networksetup", ["-setairportpower", await network.device(), on ? "on" : "off"]),
  async bluetooth() {
    const b = findBin("blueutil"); if (!b) return { available: false, on: null, devices: [] };
    const on = (await run(b, ["-p"])) === "1";
    const devices = on ? await safe(async () => JSON.parse(await run(b, ["--paired", "--format", "json"])).map(d => ({ id: d.address, name: d.name || d.address, connected: !!d.connected })), []) : [];
    return { available: true, on, devices };
  },
  setBluetooth: on => run(findBin("blueutil"), ["-p", on ? "1" : "0"]),
  btConnect: (id, on) => run(findBin("blueutil"), [on ? "--connect" : "--disconnect", String(id)], 15000)
};

/* ---------- power ---------- */
const power = {
  async battery() {
    const out = await run("/usr/bin/pmset", ["-g", "batt"]);
    const m = out.match(/(\d+)%;\s*([^;]+);\s*([^\s;]+)?/);
    if (!m) return { present: false, source: /AC Power/.test(out) ? "AC" : "Battery" };
    return { present: true, pct: Number(m[1]), state: m[2].trim(), remaining: m[3] && /\d+:\d+/.test(m[3]) ? m[3] : null, source: /AC Power/.test(out) ? "AC" : "Battery" };
  },
  sleep: () => run("/usr/bin/pmset", ["sleepnow"]),
  lock: () => run("/usr/bin/pmset", ["displaysleepnow"]),
  restart: () => osa('tell application "System Events" to restart'),
  shutdown: () => osa('tell application "System Events" to shut down'),
  logout: () => osa('tell application "System Events" to log out')
};
const parsePs = out => out.split("\n").slice(1).map(l => l.match(/^\s*(\d+)\s+([\d.]+)\s+([\d.]+)\s+(.+)$/)).filter(Boolean).slice(0, 10).map(m => ({ pid: Number(m[1]), cpu: Number(m[2]), mem: Number(m[3]), name: m[4].trim() }));
const procs = async () => parsePs(await run("/bin/ps", ["-Aceo", "pid,pcpu,pmem,comm", "-r"]));

/* ---------- finder, dock, files ---------- */
const finder = {
  getHidden: async () => bool(await safe(() => run("/usr/bin/defaults", ["read", "com.apple.finder", "AppleShowAllFiles"]), "false")),
  setHidden: async on => { await run("/usr/bin/defaults", ["write", "com.apple.finder", "AppleShowAllFiles", "-bool", on ? "true" : "false"]); await safe(() => run("/usr/bin/killall", ["Finder"])); },
  getDesktopIcons: async () => bool(await safe(() => run("/usr/bin/defaults", ["read", "com.apple.finder", "CreateDesktop"]), "true")),
  setDesktopIcons: async on => { await run("/usr/bin/defaults", ["write", "com.apple.finder", "CreateDesktop", "-bool", on ? "true" : "false"]); await safe(() => run("/usr/bin/killall", ["Finder"])); },
  getDockHide: async () => bool(await osa('tell application "System Events" to tell dock preferences to return autohide')),
  setDockHide: on => osa(`tell application "System Events" to tell dock preferences to set autohide to ${on ? "true" : "false"}`),
  emptyTrash: () => osa('tell application "Finder" to empty trash'),
  ejectAll: () => osa('tell application "Finder" to eject (every disk whose ejectable is true)'),
  shotArea: () => run("/usr/sbin/screencapture", ["-i", "-c"], 120000),
  shotScreen: () => run("/usr/sbin/screencapture", ["-c"])
};

/* ---------- windows ---------- */
const windows = {
  frontApp: () => osa('tell application "System Events" to return name of first application process whose frontmost is true'),
  activate: name => osa(`tell application "${esc(name)}" to activate`),
  async frame(app) {
    const r = await osa(`tell application "System Events" to tell process "${esc(app)}" to tell window 1 to return ((item 1 of (get position)) as string) & "|" & ((item 2 of (get position)) as string) & "|" & ((item 1 of (get size)) as string) & "|" & ((item 2 of (get size)) as string)`);
    const [x, y, w, h] = r.split("|").map(Number); return { x, y, width: w, height: h };
  },
  place: (app, r) => osa(`tell application "System Events" to tell process "${esc(app)}" to tell window 1
  set position to {${Math.round(r.x)}, ${Math.round(r.y)}}
  set size to {${Math.round(r.width)}, ${Math.round(r.height)}}
  set position to {${Math.round(r.x)}, ${Math.round(r.y)}}
end tell`)
};

/* ---------- media ---------- */
const MEDIA_APPS = ["Spotify", "Music"];
const media = {
  async now() {
    for (const appName of MEDIA_APPS) {
      const r = await safe(() => osa(`if application "${appName}" is running then
  tell application "${appName}"
    try
      set st to (player state as string)
      set t to name of current track
      set a to artist of current track
      ${appName === "Spotify" ? "set art to artwork url of current track" : 'set art to ""'}
      return st & "||" & t & "||" & a & "||" & art
    on error
      return st & "||||||"
    end try
  end tell
end if
return ""`));
      if (r) { const [state, title, artist, art] = r.split("||"); if (title || state === "playing") return { app: appName, state, title, artist, art: art && /^https:/.test(art) ? art : null }; }
    }
    return null;
  },
  cmd: (appName, c) => { if (!MEDIA_APPS.includes(appName)) throw new Error("Unknown player"); const map = { playpause: "playpause", next: "next track", prev: "previous track" }; return osa(`tell application "${appName}" to ${map[c]}`); }
};

/* ---------- stats ---------- */
const netRate = C.rate();
const stats = {
  cpu: C.cpu, disk: C.disk,
  async mem() {
    const out = await run("/usr/bin/vm_stat"); const ps = Number((out.match(/page size of (\d+)/) || [0, 16384])[1]);
    const g = k => Number((out.match(new RegExp(k + ":\\s+(\\d+)")) || [0, 0])[1]) * ps;
    return Math.round(100 * (g("Pages active") + g("Pages wired down") + g("Pages occupied by compressor")) / os.totalmem());
  },
  async net() {
    const out = await run("/usr/sbin/netstat", ["-ibn"]); let ib = 0, ob = 0; const seen = new Set();
    for (const line of out.split("\n").slice(1)) { const p = line.trim().split(/\s+/); if (p.length < 10 || !/^<Link#/.test(p[2]) || seen.has(p[0]) || /^lo/.test(p[0])) continue; seen.add(p[0]); const off = p.length >= 11 ? 0 : -1; ib += Number(p[6 + off]) || 0; ob += Number(p[9 + off]) || 0; }
    return netRate(ib, ob);
  }
};

const caps = () => ({
  os: "mac", volume: true, mic: true, outputs: !!findBin("SwitchAudioSource"), brightnessExact: !!findBin("brightness"), brightnessStep: true,
  dark: true, dock: true, dockName: "Dock", hidden: true, desktop: true, wifi: true, bt: !!findBin("blueutil"), battery: true, sleep: true, lock: true,
  displaySleep: true, trash: true, eject: true, shotArea: true, shotScreen: true, snap: true, snapNeedsPermission: true, media: true, login: true,
  extras: [["brightness", "Exact brightness slider", "brew install brightness"], ["blueutil", "Bluetooth control", "brew install blueutil"], ["SwitchAudioSource", "Switch audio outputs", "brew install switchaudio-osx"]].map(([bin, label, cmd]) => ({ label, cmd, ok: !!findBin(bin) }))
});


const snapshot = async () => {
  const [snd, mic, outs, br, dark, dock, hid, desk, wifi, bt, batt] = await Promise.all([
    safe(sound.get), safe(sound.getMic, false), safe(sound.outputs, { available: false, list: [], current: null }), safe(display.getBrightness), safe(display.getDark),
    safe(finder.getDockHide), safe(finder.getHidden), safe(finder.getDesktopIcons), safe(network.wifi), safe(network.bluetooth, { available: false, on: null, devices: [] }), safe(power.battery)]);
  return { sound: snd, micMuted: !!mic, outputs: outs, brightness: br, dark, dockHide: dock, hiddenFiles: hid, desktopIcons: desk, wifi, bt, battery: batt };
};

module.exports = { procs, snapshot, MAC, run, osa, findBin, safe, caps, sound, display, network, power, finder, windows, media, stats };
