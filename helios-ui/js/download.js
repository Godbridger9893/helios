/* Points every download button at the right file and picks the best one for this visitor. */
(() => {
  "use strict";
  const base = String(window.HELIOS_DOWNLOADS || "download/").replace(/\/?$/, "/");
  const links = [...document.querySelectorAll("#dl-all [data-file]")];
  /* Only offer files that were actually published. publish.sh writes HELIOS_FILES; without it nothing is offered. */
  const published = Array.isArray(window.HELIOS_FILES) && !/^download\/?$/.test(base) ? window.HELIOS_FILES : [];
  links.forEach(a => { if (!published.includes(a.dataset.file)) { a.hidden = true; return; } a.href = base + a.dataset.file; a.removeAttribute("download"); });
  const ua = navigator.userAgent, plat = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || "";
  const isMac = /Mac/i.test(plat) && !/iPhone|iPad/i.test(ua), isWin = /Win/i.test(plat), isLinux = /Linux/i.test(plat) && !/Android/i.test(ua);
  const mobile = /iPhone|iPad|Android/i.test(ua) || (isMac && navigator.maxTouchPoints > 1);
  const main = document.getElementById("dl-main");
  const pick = f => links.find(a => a.dataset.file === f && !a.hidden);
  let best = null, label = "Download HELIOS";
  if (mobile) { label = "HELIOS is for Mac, Windows and Linux"; }
  else if (isMac) {
    best = pick("HELIOS-mac-arm64.dmg") || pick("HELIOS-mac-x64.dmg"); label = "Download for Mac";
    try { const gl = document.createElement("canvas").getContext("webgl"); const r = gl && gl.getExtension("WEBGL_debug_renderer_info"); const g = r ? gl.getParameter(r.UNMASKED_RENDERER_WEBGL) : ""; if (/Intel/i.test(g) && pick("HELIOS-mac-x64.dmg")) { best = pick("HELIOS-mac-x64.dmg"); label = "Download for Intel Mac"; } } catch (e) {}
  } else if (isWin) { best = pick("HELIOS-windows-x64-setup.exe"); label = "Download for Windows"; }
  else if (isLinux) { best = pick("HELIOS-linux-x64.AppImage"); label = "Download for Linux"; if (/aarch64|arm/i.test(ua) && pick("HELIOS-linux-arm64.AppImage")) { best = pick("HELIOS-linux-arm64.AppImage"); label = "Download for Linux (ARM)"; } }
  if (!published.length) { label = "Downloads are being published. Check back soon."; best = null; }
  else if (!best && !mobile) { best = links.find(a => !a.hidden); }
  const DL_IC = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>';
  const setBtn = (el, txt) => { if (!el) return; el.innerHTML = DL_IC + "<span></span>"; el.lastElementChild.textContent = txt; };
  setBtn(main, label);
  const hero = document.getElementById("dl-hero"); if (hero) setBtn(hero, mobile || !published.length ? "Get HELIOS" : label);
  if (best) { main.href = best.href; best.classList.add("here"); }
  else { main.href = "#install"; main.setAttribute("aria-disabled", "true"); }
  /* Windows on ARM reports its architecture through client hints */
  if (isWin && navigator.userAgentData && navigator.userAgentData.getHighEntropyValues) {
    navigator.userAgentData.getHighEntropyValues(["architecture"]).then(v => { if (v.architecture === "arm") { const a = pick("HELIOS-windows-arm64-setup.exe"); if (a) { best && best.classList.remove("here"); a.classList.add("here"); main.href = a.href; setBtn(main, "Download for Windows (ARM)"); setBtn(hero, "Download for Windows (ARM)"); } } }).catch(() => {});
  }
  /* Face Unlock illustration: scan, check, recognised + interactive scenario tester */
  const fd = document.getElementById("face-demo");
  if (fd) {
    const T = document.getElementById("fd-t"), N = document.getElementById("fd-n"), L = document.getElementById("fd-l"), S = document.getElementById("fd-s");
    const steps = [["scan", "Looking for you", "–", "Looking for you…", 1700], ["check", "Checking", "", "Checking it's really you…", 1300], ["ok", "Welcome back", "", "It's you", 2600]];
    let i = 0, shown = false, score = 97, loopT = 0;
    const run = () => { const [s, t, n, l, ms] = steps[i]; if (s === "check") score = 94 + Math.floor(Math.random() * 6); fd.dataset.s = s; T.textContent = t; L.textContent = l; N.textContent = s === "scan" ? n : (s === "check" ? score - 9 : score) + "%"; S.textContent = score + "% match"; i = (i + 1) % steps.length; loopT = setTimeout(run, ms); };
    const sim = mode => {
      clearTimeout(loopT);
      fd.dataset.s = "scan"; T.textContent = mode === "dark" ? "Boosting low light…" : "Looking for you"; N.textContent = "–"; L.textContent = mode === "dark" ? "3% room light · lifting shadows…" : "Scanning face geometry…";
      loopT = setTimeout(() => {
        fd.dataset.s = "check"; T.textContent = "Liveness check"; N.textContent = mode === "deny" ? "31%" : mode === "dark" ? "81%" : "89%"; L.textContent = "Checking depth & motion…";
        loopT = setTimeout(() => {
          if (mode === "deny") {
            fd.dataset.s = "deny"; T.textContent = "Not recognised"; N.textContent = "28%"; L.textContent = "Stays locked · hover to retry";
            if (window.siteToast) window.siteToast("Face Unlock: unrecognised face blocked", "warn");
          } else {
            const sc = mode === "dark" ? 89 : 98;
            fd.dataset.s = "ok"; T.textContent = "Welcome back"; N.textContent = sc + "%"; S.textContent = sc + "% match"; L.textContent = mode === "dark" ? "Unlocked in 3% dark room" : "It's you · unlocked";
            if (window.siteToast) window.siteToast(`Face Unlock: ${sc}% match`, "ok");
          }
        }, 700);
      }, 650);
    };
    const ctrls = document.getElementById("fd-controls");
    if (ctrls) ctrls.addEventListener("click", e => { const b = e.target.closest("[data-sim]"); if (b) sim(b.dataset.sim); });
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { fd.dataset.s = "ok"; T.textContent = "Welcome back"; N.textContent = "97%"; L.textContent = "It's you"; }
    else new IntersectionObserver((es, o) => { if (es[0].isIntersecting && !shown) { shown = true; o.disconnect(); run(); } }, { threshold: .3 }).observe(fd);
  }
  /* the film: plays muted on view, with a button for sound */
  const v = document.getElementById("film-v"), box = v && v.closest(".film"), btn = document.getElementById("film-play");
  if (v) {
    v.addEventListener("error", () => { box.classList.add("unavailable"); btn.textContent = "The film plays on the published site"; btn.disabled = true; });
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && v.muted && !matchMedia("(prefers-reduced-motion: reduce)").matches) v.play().catch(() => {}); else if (!e.isIntersecting) v.pause(); }), { threshold: .45 });
    io.observe(v);
    btn.addEventListener("click", () => { v.muted = false; v.currentTime = 0; v.loop = false; v.controls = true; v.play().then(() => box.classList.add("playing")).catch(() => {}); });
    v.addEventListener("ended", () => { box.classList.remove("playing"); v.muted = true; v.loop = true; v.controls = false; v.play().catch(() => {}); });
  }
})();
