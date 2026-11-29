/* Boot test for the Studio: opens every app, screenshots it, logs renderer errors. Only runs with HELIOS_STUDIO_SNAP. */
"use strict";
const fs = require("fs"), path = require("path"), { app } = require("electron");
module.exports = (panel) => {
  const dir = process.env.HELIOS_STUDIO_SNAP; fs.mkdirSync(dir, { recursive: true });
  const log = [];
  panel.webContents.on("console-message", (_e, level, msg, line, src) => { if (level >= 2) log.push(`L${level}: ${msg} (${path.basename(src || "")}:${line})`); });
  panel.webContents.on("render-process-gone", (_e, d) => log.push(`crashed: ${d.reason}`));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const js = c => panel.webContents.executeJavaScript(c).catch(e => { log.push("js: " + e.message); });
  const shot = async n => { const img = await panel.webContents.capturePage(); fs.writeFileSync(path.join(dir, n + ".png"), img.toPNG()); };
  (async () => {
    await wait(2500); panel.setSize(1180, 760); panel.show(); await wait(500);
    await js(`document.querySelector('[data-p=studio]').click()`); await wait(800); await shot("00-home");
    const ids = await js(`SX.apps.map(a=>a.id)`);
    log.push("apps: " + ids.length + " " + ids.join(","));
    for (const id of ids) { await js(`STUDIO.open(${JSON.stringify(id)})`); await wait(id === "reader" || id === "weather" ? 2500 : 900); await shot(id);
      const err = await js(`(document.querySelector('.sx-body .sx-empty b')||{}).textContent||""`); if (/problem/.test(err)) log.push(id + ": " + err); }
    // a few interactions
    await js(`STUDIO.open("tasks")`); await wait(500); await js(`{const i=document.getElementById('tin');i.value='Send invoice tomorrow 3pm !1 #Work';document.getElementById('tadd').click()}`); await wait(500); await shot("x-tasks-added");
    await js(`STUDIO.open("calc")`); await wait(500); await shot("x-calc");
    await js(`STUDIO.open("notes")`); await wait(300); await js(`document.querySelector('#nm [data-m=split]').click()`); await wait(400); await shot("x-notes-split");
    await js(`document.querySelector('[data-theme]')`); 
    fs.writeFileSync(path.join(dir, "log.txt"), log.join("\n") || "no errors"); app.exit(0);
  })();
};
