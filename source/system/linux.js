/* HELIOS on Linux: PulseAudio/PipeWire (pactl), NetworkManager (nmcli), BlueZ (bluetoothctl),
   MPRIS players (playerctl), GNOME settings (gsettings), X11 windows (xdotool, wmctrl). Missing tools turn their control off. */
"use strict";
const fs = require("fs");
const path = require("path");
const C = require("./common");
const { run, findBin, safe, bool } = C;
const has = n => !!findBin(n);
const WAYLAND = (process.env.XDG_SESSION_TYPE || "").toLowerCase() === "wayland";
const pct = s => { const m = String(s).match(/(\d+)%/); return m ? Number(m[1]) : 0; };

const sound = {
  async get() {
    const [v, m] = await Promise.all([run("pactl", ["get-sink-volume", "@DEFAULT_SINK@"]), run("pactl", ["get-sink-mute", "@DEFAULT_SINK@"])]);
    return { volume: pct(v), muted: /yes/.test(m), input: null };
  },
  setVolume: v => run("pactl", ["set-sink-volume", "@DEFAULT_SINK@", Math.max(0, Math.min(100, Math.round(Number(v) || 0))) + "%"]),
  setMuted: m => run("pactl", ["set-sink-mute", "@DEFAULT_SINK@", m ? "1" : "0"]),
  getMic: async () => /yes/.test(await run("pactl", ["get-source-mute", "@DEFAULT_SOURCE@"])),
  setMic: off => run("pactl", ["set-source-mute", "@DEFAULT_SOURCE@", off ? "1" : "0"]),
  async outputs() {
    const [list, cur] = await Promise.all([run("pactl", ["list", "short", "sinks"]), run("pactl", ["get-default-sink"])]);
    return { available: true, list: list.split("\n").map(l => l.split("\t")[1]).filter(Boolean), current: cur };
  },
  setOutput: name => run("pactl", ["set-default-sink", String(name)])
};

const display = {
  async getBrightness() { if (!has("brightnessctl")) return null; const [c, m] = await Promise.all([run("brightnessctl", ["g"]), run("brightnessctl", ["m"])]); return Math.round(100 * Number(c) / Number(m)); },
  setBrightness: v => run("brightnessctl", ["s", Math.max(1, Math.min(100, Math.round(Number(v)))) + "%"]),
  step: d => run("brightnessctl", ["s", d > 0 ? "6%+" : "6%-"]),
  getDark: async () => /dark/.test(await run("gsettings", ["get", "org.gnome.desktop.interface", "color-scheme"])),
  setDark: on => run("gsettings", ["set", "org.gnome.desktop.interface", "color-scheme", on ? "prefer-dark" : "default"]),
  sleep: () => run("xset", ["dpms", "force", "off"])
};

const network = {
  async wifi() {
    const on = /enabled/.test(await run("nmcli", ["radio", "wifi"]));
    const ssid = on ? await safe(async () => { const l = (await run("nmcli", ["-t", "-f", "active,ssid", "dev", "wifi"])).split("\n").find(x => x.startsWith("yes:")); return l ? l.slice(4) : null; }) : null;
    return { on, ssid, device: "wifi" };
  },
  setWifi: on => run("nmcli", ["radio", "wifi", on ? "on" : "off"]),
  async bluetooth() {
    if (!has("bluetoothctl")) return { available: false, on: null, devices: [] };
    const on = /Powered: yes/.test(await run("bluetoothctl", ["show"]));
    let devices = [];
    if (on) devices = await safe(async () => {
      const lines = (await run("bluetoothctl", ["devices", "Paired"])).split("\n").map(l => l.match(/^Device (\S+) (.+)$/)).filter(Boolean);
      return Promise.all(lines.map(async m => ({ id: m[1], name: m[2], connected: /Connected: yes/.test(await safe(() => run("bluetoothctl", ["info", m[1]]), "")) })));
    }, []);
    return { available: true, on, devices };
  },
  setBluetooth: on => run("bluetoothctl", ["power", on ? "on" : "off"]),
  btConnect: (id, on) => run("bluetoothctl", [on ? "connect" : "disconnect", String(id)], 15000)
};

const power = {
  async battery() {
    const base = "/sys/class/power_supply";
    const bat = fs.existsSync(base) ? fs.readdirSync(base).find(d => /^BAT/.test(d)) : null;
    const ac = fs.existsSync(base) ? fs.readdirSync(base).some(d => /^(AC|ADP)/.test(d) && fs.readFileSync(path.join(base, d, "online"), "utf8").trim() === "1") : true;
    if (!bat) return { present: false, source: "AC" };
    const r = f => fs.readFileSync(path.join(base, bat, f), "utf8").trim();
    return { present: true, pct: Number(r("capacity")), state: r("status").toLowerCase(), remaining: null, source: ac ? "AC" : "Battery" };
  },
  sleep: () => run("systemctl", ["suspend"]),
  lock: () => run("loginctl", ["lock-session"]),
  restart: () => run("systemctl", ["reboot"]), shutdown: () => run("systemctl", ["poweroff"]), logout: () => run("loginctl", ["terminate-user", C.os.userInfo().username])
};
const procs = async () => (await run("ps", ["-eo", "pid,pcpu,pmem,comm", "--sort=-pcpu"])).split("\n").slice(1).map(x => x.match(/^\s*(\d+)\s+([\d.]+)\s+([\d.]+)\s+(.+)$/)).filter(Boolean).slice(0, 10).map(m => ({ pid: Number(m[1]), cpu: Number(m[2]), mem: Number(m[3]), name: m[4].trim() }));

const finder = {
  getHidden: async () => bool(await run("gsettings", ["get", "org.gtk.Settings.FileChooser", "show-hidden"])),
  setHidden: on => run("gsettings", ["set", "org.gtk.Settings.FileChooser", "show-hidden", on ? "true" : "false"]),
  getDesktopIcons: async () => true, setDesktopIcons: async () => { throw new Error("Desktop icons are managed by your desktop environment."); },
  getDockHide: async () => null, setDockHide: async () => { throw new Error("Not available on Linux."); },
  emptyTrash: () => run("gio", ["trash", "--empty"]),
  ejectAll: async () => {
    const out = await run("lsblk", ["-rpno", "NAME,RM,MOUNTPOINT"]);
    const parts = out.split("\n").map(l => l.split(" ")).filter(p => p[1] === "1" && p[2]);
    for (const p of parts) await safe(() => run("udisksctl", ["unmount", "-b", p[0]]));
    if (!parts.length) throw new Error("No removable disks are mounted.");
  },
  shotArea: () => has("gnome-screenshot") ? run("gnome-screenshot", ["-a", "-c"], 120000) : run("spectacle", ["-r", "-b", "-c"], 120000),
  shotScreen: () => has("gnome-screenshot") ? run("gnome-screenshot", ["-c"]) : run("spectacle", ["-f", "-b", "-c"])
};

const windows = {
  frontApp: () => run("xdotool", ["getactivewindow"]),
  activate: id => run("xdotool", ["windowactivate", String(id)]),
  async frame(id) {
    const o = await run("xdotool", ["getwindowgeometry", "--shell", String(id)]); const g = k => Number((o.match(new RegExp("^" + k + "=(\\d+)", "m")) || [0, 0])[1]);
    return { x: g("X"), y: g("Y"), width: g("WIDTH"), height: g("HEIGHT") };
  },
  async place(id, r) {
    if (has("wmctrl")) await safe(() => run("wmctrl", ["-ir", String(id), "-b", "remove,maximized_vert,maximized_horz"]));
    await run("xdotool", ["windowsize", String(id), String(Math.round(r.width)), String(Math.round(r.height)), "windowmove", String(id), String(Math.round(r.x)), String(Math.round(r.y))]);
  }
};

const media = {
  async now() {
    if (!has("playerctl")) return null;
    const out = await safe(() => run("playerctl", ["metadata", "--format", "{{status}}||{{title}}||{{artist}}||{{mpris:artUrl}}||{{playerName}}"]));
    if (!out) return null; const [state, title, artist, art, app] = out.split("||");
    return { app: app || "Player", state: state.toLowerCase(), title, artist, art: /^(https:|file:)/.test(art || "") ? art : null };
  },
  cmd: (_app, c) => run("playerctl", [{ playpause: "play-pause", next: "next", prev: "previous" }[c]])
};

const netRate = C.rate();
const stats = {
  cpu: C.cpu, disk: C.disk,
  async mem() { const m = fs.readFileSync("/proc/meminfo", "utf8"); const g = k => Number((m.match(new RegExp(k + ":\\s+(\\d+)")) || [0, 0])[1]); return Math.round(100 * (1 - g("MemAvailable") / g("MemTotal"))); },
  async net() { let ib = 0, ob = 0; for (const l of fs.readFileSync("/proc/net/dev", "utf8").split("\n").slice(2)) { const [n, rest] = l.split(":"); if (!rest || /lo$/.test(n.trim())) continue; const f = rest.trim().split(/\s+/).map(Number); ib += f[0]; ob += f[8]; } return netRate(ib, ob); }
};

const caps = () => ({
  os: "linux", volume: has("pactl"), mic: has("pactl"), outputs: has("pactl"), brightnessExact: has("brightnessctl"), brightnessStep: has("brightnessctl"),
  dark: has("gsettings"), dock: false, dockName: "Dock", hidden: has("gsettings"), desktop: false, wifi: has("nmcli"), bt: has("bluetoothctl"), battery: true,
  sleep: has("systemctl"), lock: has("loginctl"), displaySleep: has("xset") && !WAYLAND, trash: has("gio"), eject: has("udisksctl"),
  shotArea: has("gnome-screenshot") || has("spectacle"), shotScreen: has("gnome-screenshot") || has("spectacle"),
  snap: has("xdotool") && !WAYLAND, snapNote: WAYLAND ? "Window snapping needs an X11 session. Wayland does not let apps move other windows." : "", media: has("playerctl"), login: false,
  extras: [["pactl", "Sound and microphone", "pulseaudio-utils"], ["nmcli", "Wi‑Fi", "network-manager"], ["bluetoothctl", "Bluetooth", "bluez"], ["playerctl", "Now playing", "playerctl"],
    ["brightnessctl", "Brightness", "brightnessctl"], ["xdotool", "Window snapping", "xdotool wmctrl"], ["gnome-screenshot", "Screenshots", "gnome-screenshot"]].map(([bin, label, pkg]) => ({ label, cmd: "sudo apt install " + pkg, ok: has(bin) }))
});


const snapshot = async () => {
  const [snd, mic, outs, br, dark, dock, hid, desk, wifi, bt, batt] = await Promise.all([
    safe(sound.get), safe(sound.getMic, false), safe(sound.outputs, { available: false, list: [], current: null }), safe(display.getBrightness), safe(display.getDark),
    safe(finder.getDockHide), safe(finder.getHidden), safe(finder.getDesktopIcons), safe(network.wifi), safe(network.bluetooth, { available: false, on: null, devices: [] }), safe(power.battery)]);
  return { sound: snd, micMuted: !!mic, outputs: outs, brightness: br, dark, dockHide: dock, hiddenFiles: hid, desktopIcons: desk, wifi, bt, battery: batt };
};

module.exports = { procs, snapshot, MAC: false, run, findBin, safe, caps, sound, display, network, power, finder, windows, media, stats };
