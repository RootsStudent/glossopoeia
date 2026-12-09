/* Glossopoeia sound effects: short tones made in the browser (no audio files).
   Settings are kept on this device: on/off, volume, and which groups of sounds play. */
(function (root) {
  "use strict";
  var KEY = "glosso.sound.v1";
  var DEFAULTS = { on: true, vol: 70, lessons: true, app: true, taps: false };
  var GROUP = { correct: "lessons", wrong: "lessons", complete: "lessons", perfect: "lessons", select: "lessons", learned: "app", saved: "app", tap: "taps" };
  var prefs = load(), ctx = null, listeners = [];

  function load() {
    var p = {};
    try { p = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) {}
    Object.keys(DEFAULTS).forEach(function (k) { if (typeof p[k] !== typeof DEFAULTS[k]) p[k] = DEFAULTS[k]; });
    p.vol = Math.max(0, Math.min(100, p.vol));
    return p;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (e) {} listeners.forEach(function (f) { try { f(prefs); } catch (e) {} }); }
  function audio() {
    if (!ctx) { var A = root.AudioContext || root.webkitAudioContext; if (!A) return null; try { ctx = new A(); } catch (e) { return null; } }
    if (ctx.state === "suspended") { try { ctx.resume(); } catch (e) {} }
    return ctx;
  }
  /* one note: frequency (Hz), start offset and length (s), wave shape, loudness 0–1 */
  function note(c, out, f, at, len, type, loud, slideTo) {
    var o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
    o.type = type || "sine"; o.frequency.setValueAtTime(f, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, loud), t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + len + 0.05);
  }
  var SOUNDS = {
    correct: function (c, o) { note(c, o, 659.3, 0, 0.14, "sine", 0.5); note(c, o, 987.8, 0.09, 0.26, "sine", 0.45); },
    wrong: function (c, o) { note(c, o, 233, 0, 0.16, "triangle", 0.45); note(c, o, 185, 0.13, 0.3, "triangle", 0.4, 160); },
    complete: function (c, o) { [523.3, 659.3, 784, 1046.5].forEach(function (f, i) { note(c, o, f, i * 0.09, 0.32, "sine", 0.4); }); },
    perfect: function (c, o) { [523.3, 659.3, 784, 1046.5, 1318.5].forEach(function (f, i) { note(c, o, f, i * 0.08, 0.36, "sine", 0.4); }); note(c, o, 2093, 0.45, 0.5, "sine", 0.15); note(c, o, 2637, 0.52, 0.45, "sine", 0.12); },
    select: function (c, o) { note(c, o, 880, 0, 0.06, "sine", 0.18); },
    learned: function (c, o) { note(c, o, 784, 0, 0.18, "sine", 0.35); note(c, o, 1174.7, 0.11, 0.34, "sine", 0.32); },
    saved: function (c, o) { note(c, o, 1046.5, 0, 0.12, "sine", 0.25); },
    tap: function (c, o) { note(c, o, 1400, 0, 0.035, "square", 0.05); }
  };
  function play(name, force) {
    if (!SOUNDS[name]) return;
    if (!force && (!prefs.on || !prefs[GROUP[name]] || prefs.vol <= 0)) return;
    var c = audio(); if (!c) return;
    var master = c.createGain(); master.gain.value = Math.pow(prefs.vol / 100, 1.6); master.connect(c.destination);
    try { SOUNDS[name](c, master); } catch (e) {}
  }
  // optional click on every button and link
  if (typeof document !== "undefined") document.addEventListener("click", function (ev) {
    if (!prefs.on || !prefs.taps) return;
    var t = ev.target && ev.target.closest && ev.target.closest("button, a, .chip, select, input[type=checkbox]");
    if (t) play("tap");
  }, true);

  root.GlossoSound = {
    play: play,
    get: function () { return JSON.parse(JSON.stringify(prefs)); },
    set: function (p) { Object.keys(p || {}).forEach(function (k) { if (k in DEFAULTS && typeof p[k] === typeof DEFAULTS[k]) prefs[k] = k === "vol" ? Math.max(0, Math.min(100, p[k])) : p[k]; }); save(); },
    onChange: function (f) { listeners.push(f); },
    names: Object.keys(SOUNDS)
  };
})(typeof window !== "undefined" ? window : globalThis);
