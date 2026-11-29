/* Shared helpers for every platform adapter. */
"use strict";
const { execFile } = require("child_process");
const fs = require("fs");
const os = require("os");
const WIN = process.platform === "win32";
const BIN_DIRS = WIN ? [] : ["/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", "/bin", "/usr/sbin", "/sbin", "/snap/bin"];
const run = (cmd, args = [], timeout = 8000) => new Promise((resolve, reject) => {
  const env = WIN ? process.env : { ...process.env, PATH: [...BIN_DIRS, process.env.PATH || ""].join(":") };
  execFile(cmd, args, { timeout, env, windowsHide: true, maxBuffer: 4 * 1024 * 1024 }, (err, out, errOut) => {
    if (err) reject(new Error(String(errOut || err.message).trim())); else resolve(String(out).trim());
  });
});
const binCache = {};
const findBin = name => {
  if (name in binCache) return binCache[name];
  for (const d of BIN_DIRS) { const p = d + "/" + name; try { fs.accessSync(p, fs.constants.X_OK); return (binCache[name] = p); } catch (e) {} }
  return (binCache[name] = null);
};
const safe = async (fn, fallback = null) => { try { return await fn(); } catch (e) { return fallback; } };
const bool = s => /^(true|1|yes|on)$/i.test(String(s).trim());
let lastCpu = null;
const cpu = () => {
  const c = os.cpus().reduce((a, x) => { const t = Object.values(x.times).reduce((p, q) => p + q, 0); return { idle: a.idle + x.times.idle, total: a.total + t }; }, { idle: 0, total: 0 });
  let pct = 0; if (lastCpu) { const dt = c.total - lastCpu.total; pct = dt > 0 ? Math.round(100 * (1 - (c.idle - lastCpu.idle) / dt)) : 0; }
  lastCpu = c; return Math.max(0, Math.min(100, pct));
};
const disk = () => { try { const s = fs.statfsSync(WIN ? (process.env.SystemDrive || "C:") + "\\" : "/"); return { pct: Math.round(100 * (1 - s.bavail / s.blocks)), freeGB: Math.round(s.bavail * s.bsize / 1e9) }; } catch (e) { return null; } };
const rate = () => { let last = null; return (ib, ob) => { const now = Date.now(); let r = { down: 0, up: 0 }; if (last) { const dt = (now - last.t) / 1000; if (dt > 0) r = { down: Math.max(0, (ib - last.ib) / dt), up: Math.max(0, (ob - last.ob) / dt) }; } last = { ib, ob, t: now }; return r; }; };
module.exports = { run, findBin, safe, bool, cpu, disk, rate, os };
