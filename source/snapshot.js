/* Boot test: only runs when HELIOS_SNAPSHOT is set. Captures each window and logs renderer errors. */
"use strict";
const fs = require("fs"), path = require("path"), { app } = require("electron");
module.exports = (panel, island, setIsland, act) => {
  const dir = process.env.HELIOS_SNAPSHOT; fs.mkdirSync(dir, { recursive: true });
  const log = [];
  for (const [n, w] of [["panel", panel], ["island", island]]) {
    w.webContents.on("console-message", (_e, level, msg, line, src) => { if (level >= 2) log.push(`${n} L${level}: ${msg} (${path.basename(src || "")}:${line})`); });
    w.webContents.on("render-process-gone", (_e, d) => log.push(`${n} crashed: ${d.reason}`));
  }
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const shot = async (w, name) => { const img = await w.webContents.capturePage(); fs.writeFileSync(path.join(dir, name + ".png"), img.toPNG()); };
  const js = (w, code) => w.webContents.executeJavaScript(code).catch(e => log.push("js: " + e.message));
  (async () => {
    await wait(3000);
    panel.show(); await wait(800); await shot(panel, "1-home");
    await js(panel, `document.querySelector('.scroll').scrollTop=600`); await wait(300); await shot(panel, "2-home-scrolled");
    await js(panel, `document.querySelector('[data-p=windows]').click()`); await wait(400); await shot(panel, "3-windows");
    await js(panel, `document.querySelector('[data-p=files]').click()`); await act("shelf.add", [["/etc/hosts", "/usr/share/dict/words", "/home/claude/app/package.json"]]); await wait(500); await shot(panel, "4-files");
    await js(panel, `document.querySelector('[data-p=customise]').click()`); await wait(400); await shot(panel, "5-customise");
    await js(panel, `{document.querySelector('[data-p=home]').click(); const q=document.getElementById('q'); q.focus(); q.value='snap'; q.dispatchEvent(new Event('input'))}`); await wait(400); await shot(panel, "6-palette");
    await js(panel, `{const q=document.getElementById('q'); q.value=''; q.dispatchEvent(new Event('input')); q.blur(); window.dispatchEvent(new KeyboardEvent('keydown',{key:'s'})); window.dispatchEvent(new KeyboardEvent('keydown',{key:'m'}))}`); await wait(500);
    const muted = await js(panel, `document.getElementById('mute') && document.getElementById('mute').getAttribute('aria-checked')`); log.push("chord S M → mute switch: " + muted);
    await act("settings.set", ["theme", "dark"]); await act("settings.set", ["accent", "#ff8652"]); await wait(500); await shot(panel, "7-dark");
    await act("settings.set", ["theme", "light"]); await act("settings.set", ["accent", "#2a679b"]);
    for (const pg of ["tools", "system", "look", "automate"]) { await js(panel, `document.querySelector('[data-p=${pg}]').click()`); await wait(700); await shot(panel, "t-" + pg); }
    await act("settings.set", ["accent", "#b06cff"]); await act("settings.set", ["theme", "dark"]); await act("settings.set", ["glass", { alpha: 45, blur: 40, tint: 275, radius: 18, glow: true, sheen: true }]); await js(panel, `document.querySelector('[data-p=home]').click()`); await wait(700); await shot(panel, "t-neon");
    await act("settings.set", ["accent", "#2a679b"]); await act("settings.set", ["theme", "light"]); await act("settings.set", ["glass", { alpha: 55, blur: 30, tint: 205, radius: 18, glow: true, sheen: true }]);
    await act("scene.save", ["Studio", [{ id: "mute.set", args: [true], label: "Mute" }, { id: "dark.set", args: [true], label: "Dark" }]]); await act("gen", ["password", 20]); await act("clip.transform", ["count"]);
    island.showInactive(); await wait(500); await shot(island, "8-island-closed");
    setIsland(true); await wait(900); await shot(island, "9-island-open");
    await act("timer.start", [25]); await wait(1200); setIsland(false); await wait(600); await shot(island, "10-island-timer");
    fs.writeFileSync(path.join(dir, "log.txt"), log.join("\n") || "no errors");
    app.exit(0);
  })();
};
