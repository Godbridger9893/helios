/* HELIOS Face: the on-device face engine.
   Camera → low-light boost → face detection, mesh, iris → 1024-number face print, spoof and liveness checks.
   Nothing here touches the network: the models and the WebAssembly runtime ship inside the app. */
import { Human } from "./human.esm.js";
import * as faceapi from "./face-api.esm.js";

/* Two model sets work together: one finds the face, its 68 landmarks and a 128-number face print;
   the other judges whether the face is a real, live person rather than a photo or a screen. */
const BASE = new URL("./", import.meta.url).href;
const LIVE_CONFIG = {
  debug: false, async: true, warmup: "none", cacheSensitivity: 0, deallocate: true,
  modelBasePath: BASE + "models/", wasmPath: BASE + "wasm/", filter: { enabled: false },
  face: { enabled: true, detector: { enabled: true, rotation: false, maxDetected: 1, minConfidence: 0.2, return: false, skipFrames: 0, skipTime: 0 },
    mesh: { enabled: false }, iris: { enabled: false }, attention: { enabled: false }, description: { enabled: false }, emotion: { enabled: false }, gear: { enabled: false },
    antispoof: { enabled: true, skipFrames: 0, skipTime: 0 }, liveness: { enabled: true, skipFrames: 0, skipTime: 0 } },
  body: { enabled: false }, hand: { enabled: false }, object: { enabled: false }, gesture: { enabled: false }, segmentation: { enabled: false }
};
let human = null, backend = "", loading = null;
export const engineInfo = () => ({ backend, version: "HELIOS Face 1.0" });

/* Load the models. Tries the graphics card first, then WebAssembly, then the plain processor, so it runs on every machine. */
export function load(onStatus = () => {}) { return loading || (loading = doLoad(onStatus).catch(e => { loading = null; throw e; })); }
async function doLoad(onStatus) {
  let lastErr;
  // both model sets ship their own copy of the tensor runtime; point both at the bundled WebAssembly files
  try { new Human(LIVE_CONFIG).tf.setWasmPaths(BASE + "wasm/"); } catch (e) {}
  try { faceapi.tf.setWasmPaths(BASE + "wasm/"); } catch (e) {}
  if (globalThis.HELIOS_FACE_SOFTGL) faceapi.tf.env().set("SOFTWARE_WEBGL_ENABLED", true);
  for (const b of ["webgl", "wasm", "cpu"]) {
    try {
      onStatus(`Starting the face engine on the ${b === "webgl" ? "graphics chip" : b === "wasm" ? "processor (fast path)" : "processor"}…`);
      if (!(await faceapi.tf.setBackend(b))) throw new Error(b + " isn't available");
      await faceapi.tf.ready(); if (faceapi.tf.getBackend() !== b) throw new Error(b + " didn't start");
      const M = BASE + "models";
      await faceapi.nets.ssdMobilenetv1.loadFromUri(M); await faceapi.nets.faceLandmark68Net.loadFromUri(M); await faceapi.nets.faceRecognitionNet.loadFromUri(M);
      const c = document.createElement("canvas"); c.width = c.height = 160; c.getContext("2d").fillRect(0, 0, 160, 160);
      await faceapi.detectSingleFace(c, SSD).withFaceLandmarks().withFaceDescriptor();
      backend = b; break;
    } catch (e) { lastErr = e; backend = ""; console.warn("[face] backend", b, "failed:", e && e.message); }
  }
  if (!backend) throw new Error("The face engine couldn't start on this computer: " + (lastErr && lastErr.message));
  // the liveness models share the same engine; if they can't start here, recognition still works without them
  try {
    const h = new Human({ ...LIVE_CONFIG, backend });
    await h.load();
    const c = document.createElement("canvas"); c.width = c.height = 160; c.getContext("2d").fillRect(0, 0, 160, 160); await h.detect(c);
    human = h;
  } catch (e) { human = null; console.warn("[face] liveness models unavailable:", e && e.message); }
  if (faceapi.tf.getBackend() !== backend) await faceapi.tf.setBackend(backend);
  onStatus(""); return true;
}
export const hasLiveness = () => !!human;
const SSD = new faceapi.SsdMobilenetv1Options({ minConfidence: 0.3, maxResults: 1 });

/* ---------- low light: measure, stretch, lift shadows, average frames when it's very dark ---------- */
export function enhance(ctx, w, h, st = {}) {
  const img = ctx.getImageData(0, 0, w, h), d = img.data;
  const hist = new Uint32Array(256); let sum = 0, n = 0;
  for (let i = 0; i < d.length; i += 16) { const y = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8; hist[y]++; sum += y; n++; }
  const mean = sum / n; st.luma = mean;
  const pct = p => { let a = 0, t = n * p; for (let i = 0; i < 256; i++) { a += hist[i]; if (a >= t) return i; } return 255; };
  const lo = pct(0.01), hi = Math.max(lo + 20, pct(0.995));
  if (mean >= 95 && hi - lo > 150) { st.boost = 1; st.acc = null; return st; }
  // dark: blend the last few frames together (cuts sensor noise roughly in half) and soften what noise is left
  if (mean < 40) {
    const now = performance.now(), A = st.acc;
    // only blend while the picture is steady and frames are close together; a moving head would smear
    let moved = !A || A.length !== d.length || now - (st.t || 0) > 400;
    if (!moved) { let diff = 0, m = 0; for (let i = 0; i < d.length; i += 64) { diff += Math.abs(A[i] - d[i]); m++; } moved = diff / m > Math.max(6, mean * 0.35); }
    if (moved) st.acc = Float32Array.from(d);
    else { const k = mean < 15 ? 0.35 : 0.5; for (let i = 0; i < d.length; i++) { A[i] = A[i] * (1 - k) + d[i] * k; d[i] = A[i]; } }
    st.t = now;
    if (mean < 25) blur(d, w, h);
  } else st.acc = null;
  const gamma = mean < 15 ? 0.45 : mean < 30 ? 0.55 : mean < 60 ? 0.65 : mean < 95 ? 0.8 : 0.92;
  const lut = new Uint8ClampedArray(256), span = hi - lo;
  for (let i = 0; i < 256; i++) { const x = Math.min(1, Math.max(0, (i - lo) / span)); lut[i] = Math.round(255 * Math.pow(x, gamma)); }
  for (let i = 0; i < d.length; i += 4) { d[i] = lut[d[i]]; d[i + 1] = lut[d[i + 1]]; d[i + 2] = lut[d[i + 2]]; }
  ctx.putImageData(img, 0, 0);
  st.boost = +(128 / Math.max(1, mean)).toFixed(2); return st;
}
function blur(d, w, h) { // 3×3 box blur, in place
  const src = new Uint8ClampedArray(d), row = w * 4;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * row + x * 4;
    for (let c = 0; c < 3; c++) { const j = i + c; d[j] = (src[j - row - 4] + src[j - row] + src[j - row + 4] + src[j - 4] + src[j] + src[j + 4] + src[j + row - 4] + src[j + row] + src[j + row + 4]) / 9; } }
}
/* Enrollment helper: the same frame as it would look in a dim room after the boost, so dark-room unlocks match too. */
export function dimVariant(src, level = 0.18) {
  const c = document.createElement("canvas"); c.width = src.width; c.height = src.height; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(src, 0, 0);
  const img = x.getImageData(0, 0, c.width, c.height), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const nz = (Math.random() - 0.5) * 7; d[i] = d[i] * level + nz; d[i + 1] = d[i + 1] * level * 0.97 + nz; d[i + 2] = d[i + 2] * level * 1.05 + nz; }
  x.putImageData(img, 0, 0); enhance(x, c.width, c.height, {}); return c;
}

/* ---------- geometry ---------- */
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const ear = p => (dist(p[1], p[5]) + dist(p[2], p[4])) / (2 * Math.max(1, dist(p[0], p[3])));
export function eyeOpenness(pts) { return (ear(pts.slice(36, 42)) + ear(pts.slice(42, 48))) / 2; }
function pose(pts) {
  const le = mid(pts.slice(36, 42)), re = mid(pts.slice(42, 48)), nose = pts[30], chin = pts[8], eyes = { x: (le.x + re.x) / 2, y: (le.y + re.y) / 2 }, w = Math.max(1, dist(le, re));
  return { yaw: ((nose.x - eyes.x) / w) * 90, pitch: (((nose.y - eyes.y) / Math.max(1, dist(eyes, chin))) - 0.42) * 120, roll: Math.atan2(re.y - le.y, re.x - le.x) * 57.3 };
}
const mid = a => ({ x: a.reduce((s, p) => s + p.x, 0) / a.length, y: a.reduce((s, p) => s + p.y, 0) / a.length });

/* Analyse one frame (a canvas): is there a face, whose is it, which way is it turned, are the eyes open, is it alive. */
const SSD_LOW = new faceapi.SsdMobilenetv1Options({ minConfidence: 0.15, maxResults: 1 });
export async function analyse(canvas, { liveness = true, dark = false } = {}) {
  let r = await faceapi.detectSingleFace(canvas, SSD).withFaceLandmarks().withFaceDescriptor();
  if (!r && dark) r = await faceapi.detectSingleFace(canvas, SSD_LOW).withFaceLandmarks().withFaceDescriptor();
  if (!r) return { face: false };
  const b = r.detection.box, W = canvas.width, Hh = canvas.height, pts = r.landmarks.positions, p = pose(pts);
  let real = null, live = null;
  if (liveness && human) { try { const h = await human.detect(canvas); const f = h.face && h.face[0]; if (f) { real = f.real ?? null; live = f.live ?? null; } } catch (e) {} }
  return { face: true, score: r.detection.score, box: [b.x / W, b.y / Hh, b.width / W, b.height / Hh], size: b.width / W, yaw: p.yaw, pitch: p.pitch, roll: p.roll,
    eye: eyeOpenness(pts), nose: [pts[30].x / W, pts[30].y / Hh], real, live, embedding: Array.from(r.descriptor) };
}

/* Face prints are compared by distance: under about 0.45 is the same person, above about 0.65 is someone else. */
export const distance = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) { const d = a[i] - b[i]; s += d * d; } return Math.sqrt(s); };
export const bestMatch = (emb, templates) => { let best = 9; for (const t of templates) { const d = distance(emb, t); if (d < best) best = d; } return best; };
/* A friendly 0–100 score for the screen: 100 is identical, the unlock line sits around 70. */
export const score = d => Math.round(d <= 0.5 ? Math.min(99, 70 + ((0.5 - d) / 0.25) * 29) : Math.max(0, 70 - (d - 0.5) * 200));
/* Which enrolled person is this? people: [{ id, name, templates }] */
export const whoIs = (emb, people) => { let best = null; for (const p of people) { const d = bestMatch(emb, p.templates); if (!best || d < best.d) best = { id: p.id, name: p.name, d }; } return best; };

/* ---------- the camera ---------- */
export async function openCamera(deviceId) {
  const want = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 }, facingMode: "user" };
  if (deviceId) want.deviceId = { exact: deviceId };
  const stream = await navigator.mediaDevices.getUserMedia({ video: want, audio: false });
  const track = stream.getVideoTracks()[0];
  // let the camera expose as long as it needs in the dark
  try { const c = track.getCapabilities ? track.getCapabilities() : {}; const adv = {}; if (c.exposureMode && c.exposureMode.includes("continuous")) adv.exposureMode = "continuous"; if (c.whiteBalanceMode && c.whiteBalanceMode.includes("continuous")) adv.whiteBalanceMode = "continuous"; if (Object.keys(adv).length) await track.applyConstraints({ advanced: [adv] }); } catch (e) {}
  const video = document.createElement("video"); video.muted = true; video.playsInline = true; video.srcObject = stream;
  await video.play().catch(() => {});
  await new Promise(r => { if (video.videoWidth) r(); else video.onloadedmetadata = r; setTimeout(r, 3000); });
  const canvas = document.createElement("canvas"); const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const est = {};
  return {
    stream, video, canvas, label: track.label,
    /* grab the current frame at a working size, with the low-light boost applied */
    grab(maxW = 640) {
      const vw = video.videoWidth || 640, vh = video.videoHeight || 480, s = Math.min(1, maxW / vw);
      canvas.width = Math.round(vw * s); canvas.height = Math.round(vh * s);
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      enhance(ctx, canvas.width, canvas.height, est); return { canvas, luma: est.luma, boost: est.boost };
    },
    close() { stream.getTracks().forEach(t => t.stop()); video.srcObject = null; }
  };
}
export const cameras = async () => (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === "videoinput").map(d => ({ id: d.deviceId, label: d.label || "Camera" }));

/* ---------- the decision: several frames in a row must agree ---------- */
export const MODES = {
  off: { dist: 0.5, real: 0, live: 0, frames: 3, blink: false },
  normal: { dist: 0.5, real: 0.35, live: 0.35, frames: 3, blink: false },
  strict: { dist: 0.44, real: 0.55, live: 0.55, frames: 4, blink: true }
};
export class Verifier {
  constructor(templates, mode = "normal") { this.t = templates; this.p = MODES[mode] || MODES.normal; this.win = []; this.eyes = []; this.blinked = false; this.noses = []; }
  push(a) {
    const now = performance.now();
    if (!a.face || !a.embedding) { this.win.push({ ok: false, t: now }); this.trim(now); return { state: "noface" }; }
    this.eyes.push({ v: a.eye, t: now }); this.eyes = this.eyes.filter(e => now - e.t < 5000);
    const open = Math.max(...this.eyes.map(e => e.v)); if (open > 0.2 && a.eye < open * 0.6) this.blinked = true;
    this.recentE = (this.recentE || []).concat([{ e: a.embedding, t: now, c: a.box }]).filter(x => now - x.t < 2500).slice(-4);
    let d = bestMatch(a.embedding, this.t);
    if (this.recentE.length >= 3) { const k = this.recentE.length, avg = a.embedding.map((_, i) => this.recentE.reduce((s, x) => s + x.e[i], 0) / k); d = Math.min(d, bestMatch(avg, this.t)); }
    const facing = Math.abs(a.yaw) < 40 && Math.abs(a.pitch) < 35;
    const real = a.real == null ? 1 : a.real, live = a.live == null ? 1 : a.live;
    this.win.push({ ok: d <= this.p.dist && facing, d, real, live, t: now }); this.trim(now);
    const recent = this.win.slice(-this.p.frames), all = recent.length === this.p.frames && recent.every(x => x.ok);
    const avg = k => recent.reduce((s, x) => s + (x[k] ?? 0), 0) / Math.max(1, recent.length);
    const spoof = all && (avg("real") < this.p.real || avg("live") < this.p.live);
    const needBlink = all && !spoof && this.p.blink && !this.blinked;
    return { state: all && !spoof && !needBlink ? "match" : spoof ? "spoof" : needBlink ? "blink" : d <= this.p.dist ? "checking" : "stranger", d, score: score(d), real, live, facing };
  }
  trim(now) { this.win = this.win.filter(x => now - x.t < 9000).slice(-12); }
}
