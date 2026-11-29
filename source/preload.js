"use strict";
const { contextBridge, ipcRenderer, webUtils } = require("electron");
const EVENTS = ["state", "island", "panel", "route", "eyebreak", "store", "reminder", "speed", "face"];
const inv = (ch, ...a) => ipcRenderer.invoke(ch, ...a);
contextBridge.exposeInMainWorld("helios", {
  act: (id, ...args) => ipcRenderer.invoke("act", id, args),
  state: () => ipcRenderer.invoke("state"),
  on: (ev, cb) => { if (EVENTS.includes(ev)) ipcRenderer.on(ev, (_e, d) => cb(d)); },
  pathFor: file => { try { return webUtils.getPathForFile(file); } catch (e) { return ""; } },
  dragShelf: files => ipcRenderer.send("shelf-drag", files),
  platform: process.platform,
  solo: (new URLSearchParams(location.search)).get("solo") || "",
  store: { get: k => inv("store.get", k), set: (k, v) => inv("store.set", k, v) },
  remind: (src, list) => inv("remind.sync", src, list),
  net: { get: url => inv("net.get", url), speed: phase => inv("net.speed", phase) },
  file: { save: (name, data, opts) => inv("file.save", name, data, opts), reveal: p => inv("file.reveal", p), open: p => inv("file.open", p), pick: o => inv("file.pick", o), readText: p => inv("file.readText", p), readData: p => inv("file.readData", p), rename: pairs => inv("file.rename", pairs) },
  capture: { sources: () => inv("capture.sources"), choose: id => inv("store.set", "recorder-source", id) },
  face: { status: () => inv("face.status"), templates: () => inv("face.templates"), enroll: (list, opts) => inv("face.enroll", list, opts), person: (id, patch) => inv("face.person", id, patch), forget: () => inv("face.forget"), log: h => inv("face.log", h), settings: p => inv("face.settings", p), password: pw => inv("face.password", pw), permission: w => inv("face.permissions", w), lockNow: () => inv("face.lockNow"), retry: () => inv("face.retry"), howdy: () => inv("face.howdy"), event: ev => ipcRenderer.send("face.event", ev) },
  win: { popout: id => inv("win.popout", id), close: () => inv("win.close"), min: () => inv("win.min"), hold: on => inv("win.hold", on) }
});
