/* HELIOS Face Unlock: the hidden camera window. It only runs while the screen is locked (or, with walk-away lock on,
   while you're at the computer), and tells the rest of HELIOS only what it sees: "it's you", "you left", or how the scan is going. */
import * as F from "./face/engine.js";
const H = window.helios, wait = ms => new Promise(r => setTimeout(r, ms));
let mode = new URLSearchParams(location.search).get("mode") || "unlock", cfg = null, cam = null, verifier = null, stop = false, all = [];
H.on("face", m => { if (!m) return; if (m.cmd === "mode") { mode = m.mode; verifier = null; } if (m.cmd === "reload") { cfg = null; verifier = null; } });
const refresh = async () => { cfg = await H.face.templates(); all = cfg.people.flatMap(p => p.templates); verifier = new F.Verifier(all, cfg.settings.mode); };
async function main() {
  try { await F.load(); } catch (e) { H.face.event({ type: "error", message: e.message }); return; }
  await refresh();
  let seenAt = Date.now(), hadSeen = false, coolUntil = 0, lastFace = 0, lastState = "";
  while (!stop) {
    if (!cfg || !verifier) await refresh();
    if (!all.length) { await wait(2000); continue; }
    if (!cam) { try { cam = await F.openCamera(cfg.settings.camera || undefined); } catch (e) { H.face.event({ type: "error", message: "Camera: " + e.message }); await wait(5000); continue; } }
    const t0 = performance.now();
    try {
      const g = cam.grab(640);
      if (mode === "unlock") {
        const a = await F.analyse(g.canvas, { liveness: cfg.settings.mode !== "off", dark: g.luma < 40 });
        if (a.face) lastFace = Date.now();
        const r = verifier.push(a);
        if (r.state !== lastState && r.state !== "match") { lastState = r.state; H.face.event({ type: "state", state: r.state }); }
        if (r.state === "match" && Date.now() > coolUntil) {
          coolUntil = Date.now() + 6000; lastState = "";
          const who = F.whoIs(a.embedding, cfg.people);
          H.face.event({ type: "match", d: r.d, score: r.score, embedding: a.embedding, luma: g.luma, who: who && who.id });
          verifier = new F.Verifier(all, cfg.settings.mode);
        }
        await wait(Date.now() - lastFace < 3000 ? 30 : 450);
      } else {
        const a = await F.analyse(g.canvas, { liveness: false, dark: g.luma < 40 });
        const mine = a.face && F.bestMatch(a.embedding, all) <= 0.56;
        if (mine) { seenAt = Date.now(); hadSeen = true; }
        else if (hadSeen && Date.now() - seenAt > (cfg.settings.walkAwaySecs || 25) * 1000) { hadSeen = false; H.face.event({ type: "away" }); }
        await wait(Math.max(200, 1500 - (performance.now() - t0)));
      }
    } catch (e) { H.face.event({ type: "error", message: e.message }); await wait(1000); }
  }
}
addEventListener("beforeunload", () => { stop = true; if (cam) cam.close(); });
main();
