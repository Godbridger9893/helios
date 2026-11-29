/* Picks the adapter for this computer. Every adapter exposes the same functions and a caps object. */
"use strict";
const p = process.platform;
module.exports = require(p === "darwin" ? "./mac" : p === "win32" ? "./win" : "./linux");
