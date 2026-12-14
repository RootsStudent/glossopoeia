"use strict";
(function () {
  var W = window.SoundEngine;
  var VERSION = "3.0";
  var WS_KEY = "conlang.ws.v1";
  /* Learn (lessons) and Translate are switched off for now: their code and data are kept, nothing links to them.
     Turn one back on here to bring back its route, its sidebar entry and its links. */
  var FEATURES = { learn: true, translate: false };   // lessons are back as a secondary area (no XP or stars)
  var POS_LABEL = { N: "noun", Vt: "verb (tr.)", Vi: "verb (intr.)", A: "adj.", PRON: "pron.", CONJ: "conj.", DET: "det.", NUM: "num.", POST: "postp.", ADP: "adp.", ADV: "adv.", INTJ: "interj.", PART: "particle" };
  var POS_FULL = { N: "Noun", Vt: "Transitive verb", Vi: "Intransitive verb", A: "Adjective", PRON: "Pronoun", CONJ: "Conjunction", DET: "Determiner", NUM: "Numeral", POST: "Postposition", ADP: "Adposition", ADV: "Adverb", INTJ: "Interjection", PART: "Particle" };
  var DEFAULT_POS = Object.keys(POS_FULL).map(function (k) { return [k, POS_FULL[k]]; });
  function posList(L) { return L && Array.isArray(L.pos) && L.pos.length ? L.pos : DEFAULT_POS; }
  function posName(L, c) { var p = posList(L).filter(function (x) { return x[0] === c; })[0]; return p ? p[1] : POS_FULL[c] || c; }
  function posShort(L, c) { if (!L || !Array.isArray(L.pos) || !L.pos.length) return POS_LABEL[c] || c; var n = posName(L, c); return n.length > 12 ? c : n.toLowerCase(); }
  function fillPos(sel, L, cur) { clear(sel); posList(L).forEach(function (p) { sel.appendChild(opt(p[0], p[1], p[0] === cur)); }); if (cur && !posList(L).some(function (p) { return p[0] === cur; })) sel.appendChild(opt(cur, cur, true)); }
  /* word properties (noun class, gender, declension…) per language */
  function fieldsFor(L, pos) { return (L && L.fields || []).filter(function (f) { return !f.pos.length || f.pos.indexOf(pos) >= 0; }); }
  function parseFields(text) {
    var out = [], err = null;
    String(text || "").split("\n").forEach(function (raw) {
      var l = raw.trim(); if (!l || err) return;
      var m = l.match(/^([^:(]+?)\s*(?:\(([^)]*)\))?\s*:\s*(.*)$/);
      if (!m) { err = "Write each property as  Name: choice, choice  (or  Name:  for free text)"; return; }
      out.push({ name: m[1].trim(), pos: (m[2] || "").split(/[\s,]+/).filter(Boolean), choices: m[3].split(",").map(function (x) { return x.trim(); }).filter(Boolean) });
    });
    return err ? { err: err } : { fields: out };
  }
  function fmtFields(fs) { return (fs || []).map(function (f) { return f.name + (f.pos.length ? " (" + f.pos.join(" ") + ")" : "") + ": " + f.choices.join(", "); }).join("\n"); }
  function parsePos(text) {
    var out = [], err = null;
    String(text || "").split("\n").forEach(function (raw) {
      var l = raw.trim(); if (!l || err) return;
      var m = l.match(/^([^=]+?)\s*=\s*(.+)$/); if (!m) { err = "Write each part of speech as  code = Name, e.g.  N = Noun"; return; }
      out.push([m[1].trim().slice(0, 24), m[2].trim().slice(0, 40)]);
    });
    return err ? { err: err } : { pos: out };
  }
  var POS_GROUPS = [["all", "All", null], ["N", "Nouns", ["N"]], ["V", "Verbs", ["Vt", "Vi"]], ["A", "Adjectives", ["A"]], ["O", "Other", ["PRON", "CONJ", "DET", "NUM", "POST", "ADP", "PART"]]];
  var HOW = [["all", "Any formation"], ["base", "Core root"], ["root", "New root"], ["comp", "Compound"], ["zero", "Same form"], ["redup", "Reduplicated"], ["phrase", "Phrase"], ["loan", "Borrowed"], ["inh", "Inherited from parent"]];
  var HOW_LABEL = { base: "core root", root: "root", comp: "compound", zero: "same form, other category", redup: "reduplicated", phrase: "phrase", loan: "borrowed", inh: "inherited from parent language" };
  var PAGE = 80;

  var WS = { v: 2, active: "", families: [], langs: [] }, RT = {}, GLOB = new Map(), FROMIDX = new Map();
  var st = { prop: "", q: "", field: "any", scope: "this", pos: "all", how: "all", sort: "rel", shown: PAGE };
  var REVC = 0, draft = null, dEngine = null, searchScroll = 0, currentView = "";

  /* ---------- helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function h(tag, a) {
    var e = document.createElement(tag);
    if (a) Object.keys(a).forEach(function (k) {
      var v = a[k];
      if (v == null || v === false) return;
      if (k === "class") e.className = v;
      else if (k === "text") e.textContent = v;
      else if (k === "style") e.style.cssText = v;
      else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), v);
      else if (v === true) e.setAttribute(k, ""); else e.setAttribute(k, v);
    });
    for (var i = 2; i < arguments.length; i++) add(e, arguments[i]);
    return e;
  }
  function add(e, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) c.forEach(function (x) { add(e, x); });
    else e.appendChild(typeof c === "object" ? c : document.createTextNode(String(c)));
  }
  function clear(e) { while (e.firstChild) e.removeChild(e.firstChild); return e; }
  function fold(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/['’`]/g, ""); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function sfx(name) { /* sound effects are off in the workspace; lessons (when enabled) play their own */ if (FEATURES.learn && name === "learned" && window.GlossoSound) window.GlossoSound.play(name); }
  function toast(msg) {
    var t = $("toast"); t.textContent = msg; t.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(function () { t.hidden = true; }, Math.min(6000, 2200 + msg.length * 40));
  }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function num(v, d) { var n = parseFloat(v); return isNaN(n) ? d : n; }
  function opt(v, t, sel) { return h("option", { value: v, text: t, selected: sel ? true : null }); }
  function link(href, text, cls) { return h("a", { href: href, class: cls || null, text: text }); }
  function enc(s) { return encodeURIComponent(s); }
  function yr(n) { return (Math.round(n * 10) / 10).toLocaleString(); }

  /* ---------- workspace ---------- */
  function slug(n) { return String(n || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "lang"; }
  function newLangId(name) { var b = slug(name), id = b, i = 1; while (WS.langs.some(function (l) { return l.id === id; })) id = b + "-" + (++i); return id; }
  function newFamId(name) { var b = "f-" + slug(name), id = b, i = 1; while (WS.families.some(function (f) { return f.id === id; })) id = b + "-" + (++i); return id; }
  function getLang(id) { return WS.langs.filter(function (l) { return l.id === id; })[0] || null; }
  function getFam(id) { return WS.families.filter(function (f) { return f.id === id; })[0] || null; }
  function lab(L) { var l = L.lbl || {}; return { a: l.a || "Proto-" + L.name, b: l.b || L.name }; }
  function activeL() { return getLang(WS.active) || WS.langs[0] || null; }
  /* ---------- storage: IndexedDB (large), localStorage as a fallback ---------- */
  var store = (function () {
    var DB = "conlang-workbench", OS = "kv", KEY = "workspace", dbp = null;
    function open() {
      if (dbp) return dbp;
      dbp = new Promise(function (res, rej) {
        if (!window.indexedDB) { rej(new Error("IndexedDB unavailable")); return; }
        var r; try { r = indexedDB.open(DB, 1); } catch (e) { rej(e); return; }
        r.onupgradeneeded = function () { r.result.createObjectStore(OS); };
        r.onsuccess = function () { res(r.result); };
        r.onerror = function () { rej(r.error); };
        r.onblocked = function () { rej(new Error("blocked")); };
      });
      return dbp;
    }
    function run(mode, fn) {
      return open().then(function (db) {
        return new Promise(function (res, rej) {
          var t = db.transaction(OS, mode), q = fn(t.objectStore(OS));
          t.oncomplete = function () { res(q ? q.result : undefined); };
          t.onerror = t.onabort = function () { rej(t.error || new Error("write failed")); };
        });
      });
    }
    var CLOUD = window.GlossoCloud;
    if (CLOUD) return {
      get: function () { return CLOUD.load(); },
      set: function (v) { return CLOUD.save(v); },
      clear: function () { return CLOUD.clear(); }
    };
    return {
      get: function () { return run("readonly", function (s) { return s.get(KEY); }).catch(function () { return lsGet(WS_KEY); }); },
      set: function (v) { return run("readwrite", function (s) { s.put(v, KEY); return null; }).then(function () { return "idb"; }, function () { if (lsSet(WS_KEY, v)) return "ls"; throw new Error("full"); }); },
      clear: function () { try { localStorage.removeItem(WS_KEY); } catch (e) {} return run("readwrite", function (s) { s.delete(KEY); return null; }).catch(function () {}); }
    };
  })();
  var saving = false, saveAgain = false, cleanedOld = false;
  /* what is stored: everything except languages published by the site this app is hosted on */
  function serialize() {
    return { v: 2, active: WS.active, families: WS.families.filter(function (f) { return !f.pub; }), langs: WS.langs.filter(function (L) { return !L.pub; }), links: (WS.links || []).slice(), layout: WS.layout || {}, learn: WS.learn || newLearn() };
  }
  function newLearn() { return { xp: 0, streak: 0, last: "", done: {} }; }
  function canEdit(L) {
    if (L && L.pub) { toast(window.GlossoCloud && window.GlossoCloud.guest ? "This conlang is published for viewing. Make your own copy from its Explore page to change it." : window.GlossoCloud ? "You can view this project but not change it. Ask the owner to make you an editor." : "This language is published on this site, so it can't be changed. Use “Make my own copy” on its page to edit a copy."); return false; }
    return !!L;
  }
  /* ---------- undo and redo: the workspace before each change, kept in memory for this session ---------- */
  var HIST = { back: [], fwd: [], last: null, t: 0, busy: false };
  function histNote(cur) {
    if (HIST.busy) { HIST.last = cur; return; }
    if (HIST.last == null) { HIST.last = cur; return; }
    if (cur === HIST.last) return;
    var now = Date.now();
    // edits within a second of each other (typing, a run of clicks) undo together
    if (!(HIST.back.length && now - HIST.t < 1000)) { HIST.back.push(HIST.last); if (HIST.back.length > 30) HIST.back.shift(); }
    HIST.t = now; HIST.last = cur; HIST.fwd = []; histButtons();
  }
  function histButtons() {
    var u = $("g-undo"), r = $("g-redo"); if (!u) return;
    u.disabled = !HIST.back.length; r.disabled = !HIST.fwd.length;
    renderStatus();
  }
  function histGo(dir) {
    var from = dir < 0 ? HIST.back : HIST.fwd, to = dir < 0 ? HIST.fwd : HIST.back;
    if (window.GlossoCloud && window.GlossoCloud.readOnly) return;
    if (!from.length) { toast(dir < 0 ? "Nothing to undo" : "Nothing to redo"); return; }
    var target = from.pop(); to.push(HIST.last); HIST.t = 0;
    var w; try { w = JSON.parse(target); } catch (e) { return; }
    var keepActive = WS.active;
    upgrade(w).then(function (w2) {
      if (w2.langs.some(function (L) { return L.id === keepActive; })) w2.active = keepActive;
      WS = w2; attachSite(); draft = null; dEngine = null; BENCH.result = null; LXI.rev = -1;
      rebuildAll(); HIST.busy = true; saveWS(); HIST.busy = false; HIST.last = target;
      renderHeader(); renderSearchChips(); renderSearch(true); route(); histButtons();
      toast(dir < 0 ? "Undone" : "Redone");
    });
  }
  /* ---------- activity: what each save changed, in words the Home dashboard can show ---------- */
  var ACT = { prev: null };
  function actDiff(A, B) {
    var out = [], jl = function (x) { return JSON.stringify(x == null ? null : x); };
    function byId(list, key) { var m = new Map(); (list || []).forEach(function (x) { if (x && x[key] != null) m.set(String(x[key]), x); }); return m; }
    function push(kind, L, n, sample, target, area) { if (n > 0) out.push({ kind: kind, lang: L.id, langName: L.name, n: n, sample: sample.filter(Boolean).slice(0, 3), target: target || "", area: area || target || "" }); }
    function sets(a, b, key) {   // added, removed and changed items of two lists with ids
      var ma = byId(a, key), mb = byId(b, key), add = [], del = [], chg = [];
      mb.forEach(function (x, k) { var y = ma.get(k); if (!y) add.push(x); else if (jl(x) !== jl(y)) chg.push(x); });
      ma.forEach(function (x, k) { if (!mb.has(k)) del.push(x); });
      return { add: add, del: del, chg: chg };
    }
    var LA = byId(A.langs, "id");
    (B.langs || []).forEach(function (L) {
      var a = LA.get(String(L.id)), q = "?lang=" + enc(L.id);
      if (!a) { push("lang.add", L, 1, [L.name], "#/overview" + q, "#/langs"); return; }
      var rt = RT[L.id], hw = function (w) { var e = rt && rt.byId.get(L.id + ".m" + w.uid); return (e && e.was) || w.proto; };
      if (jl(a.words) !== jl(L.words)) {
        var w = sets(a.words, L.words, "uid");
        push(w.add.length > 20 ? "import.add" : "entry.add", L, w.add.length, w.add.map(hw), w.add[0] ? "#/e/" + L.id + ".m" + w.add[0].uid : "", "#/dict" + q);
        push("entry.edit", L, w.chg.length, w.chg.map(hw), w.chg[0] ? "#/e/" + L.id + ".m" + w.chg[0].uid : "", "#/dict" + q);
        push("entry.del", L, w.del.length, w.del.map(function (x) { return x.proto; }), "#/dict" + q);
      }
      var ia = (a.cfg && a.cfg.items) || [], ib = (L.cfg && L.cfg.items) || [];
      if (jl(ia) !== jl(ib)) {
        var ra = ia.filter(function (x) { return x.t === "r"; }), rb = ib.filter(function (x) { return x.t === "r"; });
        var ta = ra.map(function (x) { return x.text; }), tb = rb.map(function (x) { return x.text; });
        var left = ta.slice(), added = [];
        tb.forEach(function (t) { var k = left.indexOf(t); if (k >= 0) left.splice(k, 1); else added.push(t); });
        var first = -1; for (var i = 0; i < rb.length; i++) if (jl(rb[i]) !== jl(ra[i])) { first = i; break; }
        var tgt = "#/sc" + q + (first >= 0 ? "&rule=" + (first + 1) : "");
        if (added.length && left.length) push("rule.edit", L, Math.max(added.length, left.length), added, tgt, "#/sc" + q);
        else if (added.length) push("rule.add", L, added.length, added, tgt, "#/sc" + q);
        else if (left.length) push("rule.del", L, left.length, left, "#/sc" + q);
        else if (jl(ra) !== jl(rb)) { var nch = rb.filter(function (x, k) { return jl(x) !== jl(ra[k]); }).length; push("rule.edit", L, nch || 1, rb.filter(function (x, k) { return jl(x) !== jl(ra[k]); }).map(function (x) { return x.text; }), tgt, "#/sc" + q); }
        if (jl(ia.filter(function (x) { return x.t === "s"; })) !== jl(ib.filter(function (x) { return x.t === "s"; }))) push("stage.edit", L, 1, [], "#/sc" + q);
      }
      var gr = sets(a.grammar, L.grammar, "id"), tl = function (x) { return x.title; };
      push("grammar.add", L, gr.add.length, gr.add.map(tl), gr.add[0] ? "#/grammar" + q + "&s=" + enc(gr.add[0].id) : "", "#/grammar" + q);
      push("grammar.edit", L, gr.chg.length, gr.chg.map(tl), gr.chg[0] ? "#/grammar" + q + "&s=" + enc(gr.chg[0].id) : "", "#/grammar" + q);
      push("grammar.del", L, gr.del.length, gr.del.map(tl), "#/grammar" + q);
      var pd = sets(a.paradigms, L.paradigms, "id"), pn = function (x) { return x.name; };
      push("paradigm.add", L, pd.add.length, pd.add.map(pn), "#/grammar" + q + "&sec=forms");
      push("paradigm.edit", L, pd.chg.length, pd.chg.map(pn), "#/grammar" + q + "&sec=forms");
      push("paradigm.del", L, pd.del.length, pd.del.map(pn), "#/grammar" + q + "&sec=forms");
      var ls = sets(a.lessons, L.lessons, "id");
      push("lesson.add", L, ls.add.length, ls.add.map(tl), "#/learn" + q);
      push("lesson.edit", L, ls.chg.length, ls.chg.map(tl), "#/learn" + q);
      var ca = a.cfg || {}, cb = L.cfg || {};
      if (["classes", "stress", "syll", "input", "roman", "ipa", "features"].some(function (k) { return jl(ca[k]) !== jl(cb[k]); })) push("phon.edit", L, 1, [], "#/phon" + q);
      if (["name", "note", "kind", "native", "script", "fam", "lbl", "start", "parent"].some(function (k) { return jl(a[k]) !== jl(L[k]); })) push("lang.edit", L, 1, [L.name], "#/overview" + q);
    });
    var LB = byId(B.langs, "id");
    LA.forEach(function (a, k) { if (!LB.has(k)) push("lang.del", a, 1, [a.name], "#/langs"); });
    if (jl(A.families) !== jl(B.families) || jl(A.links) !== jl(B.links)) out.push({ kind: "family.edit", lang: "", langName: "", n: 1, sample: [], target: "#/langs", area: "#/langs" });
    var da = (A.learn && A.learn.done) || {}, db = (B.learn && B.learn.done) || {};
    Object.keys(db).forEach(function (k) {
      if (da[k] && (da[k].n || 0) >= (db[k].n || 0)) return;
      var lid = k.split(":")[0], lsn = k.slice(lid.length + 1), L = getLang(lid) || getLang("site-" + lid);
      if (!L) return;
      var t = (L.lessons || []).filter(function (x) { return x.id === lsn; })[0];
      push("lesson.done", L, 1, [t ? t.title : ""], "#/learn?lang=" + enc(L.id));
    });
    return out;
  }
  function noteActivity(snap) {
    var GC = window.GlossoCloud;
    if (!GC || !GC.addActivity || GC.readOnly) { ACT.prev = snap; return; }
    if (ACT.prev && ACT.prev !== snap) {
      try { var items = actDiff(JSON.parse(ACT.prev), JSON.parse(snap)); if (items.length) GC.addActivity(items); } catch (e) { /* activity is a convenience; never block a save */ }
    }
    ACT.prev = snap;
  }

  function saveWS() {
    if (saving) { saveAgain = true; return true; }
    saving = true;
    if (TUT) TUT.soon();
    var snap = JSON.stringify(serialize()); histNote(snap); noteActivity(snap); renderStatus();
    store.set(snap).then(function (where) {
      if (where === "idb" && !cleanedOld) { cleanedOld = true; try { localStorage.removeItem(WS_KEY); } catch (e) {} }
    }, function () { toast("Could not save: this device's storage is full or blocked. Export a backup from More."); })
      .then(function () { saving = false; if (saveAgain) { saveAgain = false; saveWS(); } });
    return true;
  }
  function basicCfg() {
    return { classes: "V = a e i o u A E I O U\nC = b c d f g h j k l m n p q r s t v w x y z", stress: "penult", input: "", roman: "", ipa: "", features: "", items: [] };
  }
  function readStored() {
    return store.get().then(function (raw) {
      if (!raw && !window.GlossoCloud) raw = lsGet(WS_KEY);
      var w = null; if (raw) { try { w = JSON.parse(raw); } catch (e) {} }
      if (w && Array.isArray(w.langs)) return { ws: w, dirty: w.v !== 2 || !!lsGet(WS_KEY) };
      return { ws: null };
    });
  }
  /* make imported or old data safe and current */
  function sanitizeCfg(c) {
    var b = basicCfg(); c = c && typeof c === "object" ? c : {};
    ["classes", "input", "roman", "ipa", "features"].forEach(function (k) { if (typeof c[k] !== "string") c[k] = b[k] || ""; });
    if (["penult", "final", "initial", "antepenult"].indexOf(c.stress) < 0) c.stress = "penult";
    c.syll = typeof c.syll === "string" ? c.syll.replace(/\s+/g, "").slice(0, 40) : "";
    c.items = (Array.isArray(c.items) ? c.items : []).filter(function (it) { return it && ((it.t === "r" && typeof it.text === "string") || (it.t === "s" && typeof it.name === "string")); })
      .map(function (it) { return it.t === "r" ? { t: "r", text: it.text, note: String(it.note || ""), on: it.on !== false } : { t: "s", name: it.name, years: String(it.years || "") }; });
    return c;
  }
  function sanitizeLang(L) {
    if (!L || typeof L !== "object" || typeof L.name !== "string" || !L.name.trim()) return null;
    L.id = slug(L.id || L.name); L.name = L.name.trim().slice(0, 80);
    L.fam = typeof L.fam === "string" ? L.fam : ""; L.start = num(L.start, 0); L.note = String(L.note || "");
    L.lbl = L.lbl && typeof L.lbl === "object" ? { a: String(L.lbl.a || ""), b: String(L.lbl.b || "") } : { a: "", b: "" };
    L.cfg = sanitizeCfg(L.cfg);
    L.parent = L.parent && typeof L.parent.id === "string" ? { id: slug(L.parent.id), year: num(L.parent.year, 0), rule: Math.max(0, parseInt(L.parent.rule, 10) || 0) } : null;
    L.autotags = typeof L.autotags === "string" ? L.autotags.slice(0, 6000) : "";
    if (L.scTest != null) L.scTest = String(L.scTest).slice(0, 4000);
    L.kind = typeof L.kind === "string" ? L.kind.trim().slice(0, 60) : "";
    L.native = typeof L.native === "string" ? L.native.trim().slice(0, 60) : "";   // the language's own name for itself (endonym)
    L.script = typeof L.script === "string" ? L.script.trim().slice(0, 60) : "";   // free classification: proto-language, a priori, creole, …   // the sound-change test bench's words
    L.paradigms = (Array.isArray(L.paradigms) ? L.paradigms : null);
    if (L.paradigms) L.paradigms = L.paradigms.filter(function (p) { return p && typeof p.name === "string" && Array.isArray(p.cols) && Array.isArray(p.rows); }).map(function (p) {
      return { id: String(p.id || slug(p.name)), name: p.name, pos: Array.isArray(p.pos) ? p.pos.map(String) : [], where: Array.isArray(p.where) ? p.where.filter(Array.isArray).map(function (x) { return [String(x[0]), String(x[1]), String(x[2])]; }) : [], rules: Array.isArray(p.rules) ? p.rules.map(String) : [], after: Array.isArray(p.after) ? p.after.map(String) : [],
        changes: Array.isArray(p.changes) ? p.changes.filter(function (c) { return c && isFinite(c.y); }).map(function (c) { return { y: +c.y, row: String(c.row || "*"), col: String(c.col || "*"), t: String(c.t || "-") }; }) : [],
        tags: typeof p.tags === "string" ? p.tags.slice(0, 500) : "",
        tagcells: Array.isArray(p.tagcells) ? p.tagcells.filter(function (c) { return c && typeof c.when === "string"; }).slice(0, 200).map(function (c) { return { when: c.when.slice(0, 500), row: String(c.row || "*"), col: String(c.col || "*"), t: String(c.t || "-") }; }) : [],
        from: p.from != null && isFinite(p.from) ? +p.from : null, until: p.until != null && isFinite(p.until) ? +p.until : null, cond: String(p.cond || ""), origin: typeof p.origin === "string" ? p.origin : L.id,
        cols: p.cols.map(String), rows: p.rows.filter(function (r) { return r && Array.isArray(r.cells); }).map(function (r) { return { label: String(r.label || ""), cells: r.cells.map(String) }; }) };
    });
    if (L.tr && typeof L.tr === "object") {
      var tr0 = L.tr;
      L.tr = { rules: (Array.isArray(tr0.rules) ? tr0.rules : []).filter(function (r) { return r && typeof r.a === "string" && typeof r.b === "string" && (r.o === "before" || r.o === "after") && /^(np|cl|pp)$/.test(r.s); }).slice(0, 500).map(function (r) { var o = { a: r.a, b: r.b, o: r.o, s: r.s }; if (r.ex) o.ex = String(r.ex).slice(0, 160); return o; }),
        prodrop: !!tr0.prodrop, joins: typeof tr0.joins === "string" ? tr0.joins.slice(0, 4000) : "",
        lex: {}, drop: {}, cells: {}, ex: (Array.isArray(tr0.ex) ? tr0.ex : []).slice(0, 30).filter(function (x) { return x && typeof x.en === "string"; }).map(function (x) { return { en: x.en.slice(0, 300), out: String(x.out || "").slice(0, 300), ok: !!x.ok }; }) };
      if (tr0.lex && typeof tr0.lex === "object") Object.keys(tr0.lex).slice(0, 2000).forEach(function (k) { L.tr.lex[String(k)] = String(tr0.lex[k]); });
      if (tr0.drop && typeof tr0.drop === "object") Object.keys(tr0.drop).slice(0, 500).forEach(function (k) { if (tr0.drop[k]) L.tr.drop[String(k)] = 1; });
      if (tr0.cells && typeof tr0.cells === "object") Object.keys(tr0.cells).slice(0, 1000).forEach(function (k) { var c = tr0.cells[k]; if (c && typeof c === "object") L.tr.cells[String(k)] = c.base ? { base: 1, d: String(c.d || "") } : { p: String(c.p || ""), r: String(c.r || ""), c: String(c.c || ""), d: String(c.d || "") }; });
    } else delete L.tr;
    L.pos = Array.isArray(L.pos) ? L.pos.filter(function (x) { return Array.isArray(x) && x[0]; }).map(function (x) { return [String(x[0]), String(x[1] || x[0])]; }) : [];
    L.fields = Array.isArray(L.fields) ? L.fields.filter(function (f) { return f && typeof f.name === "string" && f.name; }).map(function (f) { return { name: f.name, pos: Array.isArray(f.pos) ? f.pos.map(String) : [], choices: Array.isArray(f.choices) ? f.choices.map(String) : [] }; }) : [];
    L.grammar = (Array.isArray(L.grammar) ? L.grammar : []).filter(function (s) { return s && typeof s.title === "string"; }).map(function (s) { return { id: String(s.id || uid()), title: s.title, body: String(s.body || "") }; });
    L.lessons = (Array.isArray(L.lessons) ? L.lessons : []).filter(function (s) { return s && typeof s.title === "string"; }).map(function (s) {
      return { id: String(s.id || uid()), title: s.title, intro: String(s.intro || ""), items: (Array.isArray(s.items) ? s.items : []).map(function (it) {
        if (it && it.k === "w" && it.u) return { k: "w", u: String(it.u) };
        if (it && it.k === "p" && (it.proto || it.text) && it.tr) return it.proto ? { k: "p", proto: String(it.proto), tr: String(it.tr) } : { k: "p", text: String(it.text), tr: String(it.tr) };
        return null;
      }).filter(Boolean) };
    });
    L.words = (Array.isArray(L.words) ? L.words : []).filter(function (w) { return w && typeof w.proto === "string" && w.proto.trim() && typeof w.gloss === "string"; }).map(function (w) {
      var o = { uid: String(w.uid || uid()).replace(/[^\w-]/g, ""), proto: w.proto, pos: typeof w.pos === "string" && w.pos ? w.pos.slice(0, 24) : "N", gloss: w.gloss, note: String(w.note || ""), how: HOW_LABEL[w.how] ? w.how : "root",
        parts: Array.isArray(w.parts) ? w.parts.filter(function (p) { return Array.isArray(p) && p.length >= 2; }).map(function (p) { return [String(p[0]), String(p[1])]; }) : [] };
      if (w.f && typeof w.f === "object") { var ff = {}; Object.keys(w.f).forEach(function (k) { if (w.f[k] != null && w.f[k] !== "") ff[String(k)] = String(w.f[k]); }); if (Object.keys(ff).length) o.f = ff; }
      if (w.forms && typeof w.forms === "object" && !Array.isArray(w.forms)) { var fo = {}, nf = 0; Object.keys(w.forms).slice(0, 300).forEach(function (k) { var v = String(w.forms[k] || "").trim(); if (v) { fo[String(k).slice(0, 200)] = v.slice(0, 120); nf++; } }); if (nf) o.forms = fo; }
      if (Array.isArray(w.irr)) { var ir = w.irr.filter(function (x) { return x && isFinite(x.y) && typeof x.rule === "string" && x.rule.trim(); }).slice(0, 20).map(function (x) { var o3 = { y: +x.y, rule: x.rule.trim().slice(0, 300) }; if (x.n) o3.n = String(x.n).slice(0, 300); return o3; }); if (ir.length) o.irr = ir; }
      if (Array.isArray(w.hist)) { var hh = w.hist.filter(function (x) { return x && isFinite(x.y) && ["add", "shift", "lose", "obsolete", "revive"].indexOf(x.k) >= 0; }).map(function (x) { var o2 = { y: +x.y, k: x.k }; if (x.g) o2.g = String(x.g); if (x.pos) o2.pos = String(x.pos); if (x.n) o2.n = String(x.n); return o2; }); if (hh.length) o.hist = hh; }
      if (Array.isArray(w.tags)) { var tg = [], seenT = {}; w.tags.forEach(function (t) { var c = TG.clean(t), k = c.toLowerCase(); if (c && !seenT[k] && tg.length < 40) { seenT[k] = 1; tg.push(c); } }); if (tg.length) o.tags = tg; }
      if (w.raw) o.raw = true; if (w.entry) o.entry = num(w.entry, 0); if (w.inh) o.inh = true; if (w.t) o.t = num(w.t, 0);
      if (w.from && typeof w.from === "object" && typeof w.from.id === "string") o.from = { lang: String(w.from.lang || ""), id: w.from.id, year: num(w.from.year, 0), rule: w.from.rule != null ? parseInt(w.from.rule, 10) : undefined, form: String(w.from.form || ""), was: String(w.from.was || ""), ipa: String(w.from.ipa || "") };
      if (!o.uid) o.uid = uid();
      return o;
    });
    return L;
  }
  function upgrade(w) {
    w.families = (Array.isArray(w.families) ? w.families : []).filter(function (f) { return f && typeof f.name === "string"; }).map(function (f) { return { id: String(f.id || newFamIdIn(w, f.name)), name: f.name, note: String(f.note || "") }; });
    w.langs = (Array.isArray(w.langs) ? w.langs : []).map(sanitizeLang).filter(Boolean);
    var seen = {}; w.langs = w.langs.filter(function (L) { if (seen[L.id]) return false; seen[L.id] = 1; return true; });
    return Promise.resolve().then(function () {
      w.langs.forEach(function (L) { if (!L.paradigms) L.paradigms = []; });
      if (!w.learn || typeof w.learn !== "object") w.learn = newLearn();
      if (!w.learn.done || typeof w.learn.done !== "object") w.learn.done = {};
      // relationships drawn on the family graph, beyond descent: contact, dialect continuum, convergence, anything the user names
      w.links = (Array.isArray(w.links) ? w.links : []).filter(function (r) { return r && typeof r.a === "string" && typeof r.b === "string" && r.a !== r.b; }).slice(0, 500).map(function (r) {
        return { id: String(r.id || ("r" + Math.random().toString(36).slice(2, 9))).slice(0, 40), a: r.a, b: r.b, type: String(r.type || "related").trim().slice(0, 40) || "related", note: String(r.note || "").slice(0, 500), dir: !!r.dir };
      });
      var lay = {}; if (w.layout && typeof w.layout === "object") Object.keys(w.layout).slice(0, 400).forEach(function (k) { var q = w.layout[k]; if (q && isFinite(q.x) && isFinite(q.y)) lay[k] = { x: Math.round(+q.x), y: Math.round(+q.y) }; });
      w.layout = lay;
      w.v = 2; if (!w.langs.some(function (L) { return L.id === w.active; })) w.active = w.langs.length ? w.langs[0].id : "";
      return w;
    });
  }
  /* languages published by the site (published.json next to index.html) are shown read-only */
  var SITE = null;
  function loadSite() {
    if (location.protocol === "file:" || window.GlossoCloud) return Promise.resolve(null);
    return fetch("published.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (o) {
      if (!o || o.app !== "conlang-workbench" || !o.ws || !Array.isArray(o.ws.langs) || !o.ws.langs.length) return null;
      return upgrade(clone(o.ws)).then(function (w) {
        var map = {}, fmap = {};
        w.families.forEach(function (f) { fmap[f.id] = "site-" + f.id; f.id = fmap[f.id]; f.pub = true; });
        w.langs.forEach(function (L) { map[L.id] = "site-" + L.id; });
        w.langs.forEach(function (L) {
          L.id = map[L.id]; L.pub = true; L.fam = fmap[L.fam] || "";
          if (L.parent) L.parent.id = map[L.parent.id] || L.parent.id;
          (L.paradigms || []).forEach(function (p) { if (map[p.origin]) p.origin = map[p.origin]; });
          L.words.forEach(function (x) { if (x.from) { var k = x.from.id.split(".")[0]; if (map[k]) { x.from.id = map[k] + x.from.id.slice(k.length); x.from.lang = map[k]; } } });
        });
        return { site: o.site && typeof o.site === "object" ? { title: String(o.site.title || ""), intro: String(o.site.intro || "") } : { title: "", intro: "" }, ws: w };
      });
    }).catch(function () { return null; });
  }
  function attachSite() {
    if (!SITE) return;
    SITE.ws.families.forEach(function (f) { if (!getFam(f.id)) WS.families.push(f); });
    SITE.ws.langs.slice().reverse().forEach(function (L) { if (!getLang(L.id)) WS.langs.unshift(L); });
    if (!getLang(WS.active)) WS.active = WS.langs.length ? WS.langs[0].id : "";
  }
  function ownLangs() { return WS.langs.filter(function (L) { return !L.pub; }); }
  function copyLang(L) {
    var C = clone(L), old = L.id; delete C.pub; C.id = newLangId(L.name); C.name = L.name + " (my copy)";
    var fam = getFam(L.fam);
    if (fam && fam.pub) { var mine = WS.families.filter(function (f) { return !f.pub && f.name === fam.name; })[0]; if (!mine) { mine = { id: newFamId(fam.name), name: fam.name, note: fam.note || "" }; WS.families.push(mine); } C.fam = mine.id; }
    (C.paradigms || []).forEach(function (p) { if (p.origin === old) p.origin = C.id; });
    if (C.parent && getLang(C.parent.id) && getLang(C.parent.id).pub) C.parent = null;
    WS.langs.push(C); WS.active = C.id; saveWS(); draft = null; rebuildAll(); renderSearch(true);
    toast("Copied. You can now change " + C.name + "."); location.hash = "#/lang/" + C.id;
  }
  function newFamIdIn(w, name) { var b = "f-" + slug(name), id = b, i = 1; while ((w.families || []).some(function (f) { return f.id === id; })) id = b + "-" + (++i); return id; }

  /* ---------- building entries ---------- */
  var SENSE_KINDS = [["add", "Gains a meaning"], ["shift", "Meaning changes to"], ["lose", "Loses a meaning"], ["obsolete", "Falls out of use"], ["revive", "Comes back into use"]];
  function sensesAt(e, Y) {
    var list = [{ g: e.gloss, pos: e.pos, y: null }], obs = null;
    (e.hist || []).slice().sort(function (a2, b2) { return a2.y - b2.y; }).forEach(function (ev) {
      if (Y != null && ev.y > Y) return;
      if (ev.k === "add") list.push({ g: ev.g, pos: ev.pos || e.pos, y: ev.y, n: ev.n });
      else if (ev.k === "shift") list = [{ g: ev.g, pos: ev.pos || e.pos, y: ev.y, n: ev.n }];
      else if (ev.k === "lose") list = list.filter(function (s) { return fold(s.g) !== fold(ev.g); });
      else if (ev.k === "obsolete") obs = ev.y;
      else if (ev.k === "revive") obs = null;
    });
    if (!list.length && obs == null) obs = Y == null ? (e.hist || []).reduce(function (m, ev) { return Math.max(m, ev.y); }, 0) : Y;
    return { list: list, obsolete: obs };
  }
  function histText(ev, L) {
    var k = { add: "also came to mean", shift: "changed its meaning to", lose: "stopped meaning", obsolete: "fell out of use", revive: "came back into use" }[ev.k] || ev.k;
    return "In year " + yr(ev.y) + " it " + k + (ev.g && ev.k !== "obsolete" && ev.k !== "revive" ? " ‘" + ev.g + "’" : "") + (ev.pos && (ev.k === "add" || ev.k === "shift") ? " (" + posName(L, ev.pos).toLowerCase() + ")" : "") + "." + (ev.n ? " " + ev.n : "");
  }
  function prep(e) {
    e.now = sensesAt(e, null); e.glossNow = e.now.list.map(function (s) { return s.g; }).join("; ") || e.gloss;
    e._w = fold(e.was); e._p = fold(e.proto); e._g = fold(e.glossNow); e._i = fold(e.ipa.replace(/[\[\]ˈ]/g, ""));
    e._all = [e._w, e._p, e._i, e._g, fold(e.parts.map(function (x) { return x[0]; }).join(" ")), fold(Object.keys(e.f || {}).map(function (k) { return e.f[k]; }).join(" ")), fold(e.gloss + " " + (e.hist || []).map(function (x) { return x.g || ""; }).join(" "))].join(" | ");
  }
  function mkEntry(L, w) { return { lang: L.id, local: "m" + w.uid, id: L.id + ".m" + w.uid, was: "", ipa: "", proto: w.proto, raw: !!w.raw, entry: w.entry || 0, pos: w.pos, gloss: w.gloss, how: w.how, parts: w.parts || [], note: w.note || "", mine: true, inh: !!w.inh, from: w.from || null, _t: w.t || 0, f: w.f || {}, hist: w.hist || [], irr: w.irr || [], forms: w.forms || null, tags: w.tags || [] }; }
  function wordExtra(e) {
    if (!e.irr || !e.irr.length || !RT[e.lang]) return null;
    var rt = RT[e.lang];
    if (!e._irrC || e._irrRev !== rt.rev) { e._irrC = rt.eng.compileWordRules(e.irr.map(function (r) { return { y: r.y - rt.L.start, rule: r.rule }; }), { proto: e.proto, after: e.entry > 0 ? e.entry : null, raw: e.raw }); e._irrRev = rt.rev; }
    return e._irrC.filter(function (x) { return !x.error; });
  }
  /* ---------- tags ---------- */
  var TG = window.GlossoTags;
  function tagCtx(e, L) { return { tags: e.tagSet || new Set(), f: e.f || {}, pos: e.pos, posName: posName(L || langOf(e), e.pos), was: e.was, proto: e.proto }; }
  /* the word's own tags, plus any automatic ones (worked out from its own tags, properties, part of speech and spelling) */
  function setTags(e, L, auto) {
    var own = new Set((e.tags || []).map(TG.norm)); e.tagSet = own; e.autoTags = [];
    if (auto && auto.length) {
      var ctx = tagCtx(e, L);
      auto.forEach(function (r) { var k = TG.norm(r.tag); if (k && !own.has(k) && TG.test(r.ast, ctx)) { e.autoTags.push(r.tag); } });
      if (e.autoTags.length) { e.tagSet = new Set(own); e.autoTags.forEach(function (t) { e.tagSet.add(TG.norm(t)); }); }
    }
  }
  function tagTest(cond, e) { return !cond || TG.test(cond, tagCtx(e)); }
  /* rule lines in a table can start with a condition: "[masculine & !hard] a > e / _ #" */
  function rulesFor(list, e) {
    var out = [];
    (list || []).forEach(function (line) { var c = TG.splitCond(line); if (!c.cond || (e && tagTest(c.cond, e))) out.push(c.rule); });
    return out;
  }
  function allTags(L) {
    var m = new Map(), rt = RT[L.id];
    (rt ? rt.entries : []).forEach(function (e) {
      (e.tags || []).forEach(function (t) { var k = TG.norm(t), x = m.get(k) || { name: t, n: 0, auto: 0 }; x.n++; m.set(k, x); });
      (e.autoTags || []).forEach(function (t) { var k = TG.norm(t), x = m.get(k) || { name: t, n: 0, auto: 0 }; x.n++; x.auto++; m.set(k, x); });
    });
    return Array.from(m.values()).sort(function (a, b) { return b.n - a.n || a.name.localeCompare(b.name); });
  }
  function dopts(e, extra) { var o = { raw: e.raw }; if (e.entry > 0) o.after = e.entry; var x = wordExtra(e); if (x && x.length) o.extra = x; if (extra) Object.keys(extra).forEach(function (k) { o[k] = extra[k]; }); return o; }
  function rebuildLang(L) {
    var eng = W.makeEngine(L.cfg), list = [];
    L.words.forEach(function (w) { list.push(mkEntry(L, w)); });
    REVC++;
    var rt = { rev: REVC, L: L, eng: eng, entries: list, byId: new Map(), byProto: new Map(), users: new Map() };
    RT[L.id] = rt;   // per-word irregular changes compile against this engine
    var auto = TG.parseAuto(L.autotags).rules;
    list.forEach(function (e) {
      var d = eng.derive(e.proto, dopts(e)); e.was = d.was; e.ipa = d.ipa; prep(e);
      setTags(e, L, auto);
      rt.byId.set(e.id, e);
      if (!rt.byProto.has(e.proto)) rt.byProto.set(e.proto, []);
      rt.byProto.get(e.proto).push(e);
    });
    list.forEach(function (e) {
      if (e.how === "zero") return;
      var seen = {};
      e.parts.forEach(function (p) {
        if (seen[p[1]]) return; seen[p[1]] = 1;
        if (!rt.users.has(p[1])) rt.users.set(p[1], []);
        rt.users.get(p[1]).push(e);
      });
    });
    RT[L.id] = rt;
  }
  function relink() {
    GLOB = new Map(); FROMIDX = new Map();
    WS.langs.forEach(function (L) {
      RT[L.id].entries.forEach(function (e) {
        GLOB.set(e.id, e);
        if (e.from && e.from.id) { if (!FROMIDX.has(e.from.id)) FROMIDX.set(e.from.id, []); FROMIDX.get(e.from.id).push(e); }
      });
    });
  }
  function rebuildAll() {
    RT = {}; WS.langs.forEach(rebuildLang); relink(); renderHeader(); renderSearchChips(); DATA_REV++;
  }
  var DATA_REV = 0, SEARCH_REV = -1;   // the dictionary list redraws when words have changed since it was drawn
  function rebuildOne(L) { rebuildLang(L); relink(); renderHeader(); DATA_REV++; }
  function total() { var n = 0; WS.langs.forEach(function (L) { n += RT[L.id].entries.length; }); return n; }
  /* every language gets its own colour and letter, used for its tile everywhere */
  var TILE = ["#5546e8", "#e0498f", "#2b8ee0", "#16975e", "#e9a400", "#d9572f", "#0f9aa8", "#9b3fd1", "#c23a3a", "#5f7f16"];
  function langTile(L, cls) {
    var name = L ? L.name : "?", k = 2166136261; String(L ? L.id : "").split("").forEach(function (c) { k = Math.imul(k ^ c.charCodeAt(0), 16777619) >>> 0; });
    var letter = (Array.from(name.trim())[0] || "?").toUpperCase();
    return h("span", { class: "ltile" + (cls ? " " + cls : ""), style: "background:" + TILE[k % TILE.length], "aria-hidden": "true", text: letter });
  }
  /* ---------- quests and XP: a little game on top of the real work ---------- */
  var QXP = 25;
  function questList(L) {
    var rt = RT[L.id], own = rt ? rt.entries.filter(function (e) { return e.lang === L.id; }) : [], st = learnState(), q = st.quests || {};
    var rules = (L.cfg && L.cfg.items || []).filter(function (it) { return it.t === "r"; }).length;
    var doneLessons = Object.keys(st.done || {}).some(function (k) { return k.indexOf(L.id + ":") === 0 || k.indexOf(L.id + "/") === 0 || k.indexOf(L.id) === 0; });
    return [
      { id: "w1", t: "Add your first word", done: own.length >= 1, n: Math.min(own.length, 1), of: 1, href: "#/add" },
      { id: "w10", t: "Grow the dictionary to 10 words", done: own.length >= 10, n: Math.min(own.length, 10), of: 10, href: "#/add" },
      { id: "sc", t: "Write a sound change", done: rules > 0, href: "#/sc" },
      { id: "tag", t: "Tag a word", done: own.some(function (e) { return (e.tags || []).length; }), href: "#/dict" },
      { id: "gram", t: "Describe the grammar", done: (L.grammar || []).length > 0, href: "#/grammar" },
      { id: "par", t: "Make a forms table", done: (L.paradigms || []).length > 0, href: "#/grammar?sec=forms" },
      { id: "tr", t: "Translate a sentence", done: !!q["tr:" + L.id], href: "#/translate" },
      { id: "les", t: "Finish a lesson", done: doneLessons || !!q["les:" + L.id], href: "#/learn" },
      { id: "w100", t: "Reach 100 words", done: own.length >= 100, n: Math.min(own.length, 100), of: 100, href: "#/add" }
    ];
  }
  function level(xp) { return { lv: Math.floor(xp / 100) + 1, pct: xp % 100 }; }
  function gameOn() { var st = learnState(); return st.game === true; }   // XP is opt-in
  /* XP for the work itself: each new word, sound change, grammar section, forms table, lesson and tagged word.
     Counted against the best so far, so deleting and re-adding doesn't farm XP. */
  var XPFOR = [["words", 5, "word", "words"], ["rules", 5, "sound change", "sound changes"], ["gram", 10, "grammar section", "grammar sections"], ["tables", 15, "forms table", "forms tables"], ["lessons", 10, "lesson", "lessons"], ["tagged", 1, "tagged word", "tagged words"]];
  function workCounts(L) {
    var rt = RT[L.id], own = rt ? rt.entries.filter(function (e) { return e.lang === L.id; }) : [];
    return { words: own.length, rules: (L.cfg && L.cfg.items || []).filter(function (it) { return it.t === "r"; }).length, gram: (L.grammar || []).length,
      tables: (L.paradigms || []).filter(function (p) { return !p.origin || p.origin === L.id; }).length, lessons: (L.lessons || []).length, tagged: own.filter(function (e) { return (e.tags || []).length; }).length };
  }
  function checkWork() {
    var L = activeL(); if (!L || L.pub || (window.GlossoCloud && window.GlossoCloud.readOnly)) return;
    var st = learnState(); st.best = st.best || {};
    var c = workCounts(L), b = st.best[L.id], gain = 0, what = [];
    if (!b) { st.best[L.id] = c; saveWS(); return; }   // the first look at a language just records where it stands
    XPFOR.forEach(function (x) { var d = c[x[0]] - (b[x[0]] || 0); if (d > 0) { gain += d * x[1]; what.push(d + " " + (d === 1 ? x[2] : x[3])); b[x[0]] = c[x[0]]; } });
    if (!gain) return;
    var before = level(st.xp || 0).lv; st.xp = (st.xp || 0) + gain; saveWS();
    if (!gameOn()) return;
    var after = level(st.xp).lv;
    // XP stays in the background: only a new level gets a quiet note
    if (after > before) toast("Level " + after);
  }
  function questsSeen(L) { var st = learnState(); st.quests = st.quests || {}; return st.quests; }
  /* quests were retired: XP now comes only from the work itself */
  function checkQuests() { /* XP is no longer counted; stored values are kept */ }
  function noteQuest(key) {
    var L = activeL(); if (!L || L.pub) return;
    var st = learnState(); st.quests = st.quests || {};
    if (!st.quests[key + ":" + L.id]) { st.quests[key + ":" + L.id] = 1; saveWS(); checkQuests(); renderGame(); }
  }
  function celebrate() {
    try { if (window.GlossoSound) window.GlossoSound.play("learned"); } catch (x) {}
    return;   // no confetti: the studio stays quiet
    var cols = ["#ffd54d", "#5546e8", "#e0498f", "#2b8ee0", "#16975e", "#d9572f"];
    for (var i = 0; i < 40; i++) {
      var c = h("i", { class: "confetti", style: "left:" + (Math.random() * 100) + "vw;background:" + cols[i % cols.length] + ";animation-delay:" + (Math.random() * .4) + "s;animation-duration:" + (1.2 + Math.random() * .9) + "s" });
      document.body.appendChild(c); (function (el) { setTimeout(function () { el.remove(); }, 2600); })(c);
    }
  }
  /* the XP chip in the top bar and the progress card in the sidebar */
  function renderGame() { return; /* no XP or levels in the workspace */ }
  function renderGameOld() {
    var L = activeL(), st = learnState(), lv = level(st.xp || 0), ro = !L || L.pub || (window.GlossoCloud && window.GlossoCloud.readOnly) || !gameOn();
    $("xpChip").hidden = !!ro; $("xpLv").textContent = "Lv " + lv.lv; $("xpTxt").textContent = (st.xp || 0).toLocaleString() + " XP";
    var foot = clear($("side-foot"));
    if (ro || !L) return;
    foot.appendChild(h("a", { class: "side-xp", href: "#/learn" },
      h("span", { class: "row" }, h("span", { class: "xpchip" }, h("span", { class: "lv", text: "Lv " + lv.lv })), h("small", { text: (st.xp || 0) + " XP" })),
      h("span", { class: "bar2" }, h("i", { style: "width:" + lv.pct + "%" })),
      h("span", { class: "q", text: (100 - lv.pct) + " XP to level " + (lv.lv + 1) })));
  }
  /* the quest board at the top of Words, until every quest is done or it is folded away */
  function questBoard(L) {
    if (!L || L.pub || (window.GlossoCloud && window.GlossoCloud.readOnly) || !gameOn()) return null;
    var qs = questList(L), done = qs.filter(function (q) { return q.done; }).length, st = learnState();
    st.quests = st.quests || {};
    if (done === qs.length || st.quests["hide:" + L.id]) return null;
    var next = qs.filter(function (q) { return !q.done; })[0];
    if (!QB_OPEN[L.id]) {
      // folded: one line with the progress and the next idea; quests are suggestions, not chores
      return h("button", { class: "qslim", type: "button", "aria-expanded": "false", onclick: function () { QB_OPEN[L.id] = true; renderSearch(false); } },
        h("span", { class: "qring", style: "--p:" + Math.round(done / qs.length * 100) }, h("span", { text: done + "/" + qs.length })),
        h("span", { class: "qtxt" }, h("b", { text: "Quests" }), h("small", { text: "Next idea: " + next.t + " · +" + QXP + " XP" })),
        h("span", { class: "qopen", "aria-hidden": "true", text: "›" }));
    }
    var ul = h("ul"), all = !!QB_ALL[L.id], shownQ = all ? qs : qs.filter(function (q) { return !q.done; }).slice(0, 3);
    shownQ.forEach(function (q) {
      ul.appendChild(h("li", { class: q.done ? "done" : "" }, h("a", { href: q.href },
        h("span", { class: "qk", text: q.done ? "✓" : "" }), h("span", { text: q.t }),
        q.of && !q.done ? h("span", { class: "qn", text: q.n + "/" + q.of }) : null,
        h("span", { class: "qxp", text: q.done ? "" : "+" + QXP + " XP" }))));
    });
    return h("section", { class: "quests", "aria-label": "Quests" },
      h("div", { class: "q-top" }, langTile(L), h("div", null, h("b", { text: "Quests for " + L.name }), h("small", { text: done + " of " + qs.length + " done · +" + QXP + " XP each" })),
        h("button", { class: "q-x", type: "button", text: "Fold", onclick: function () { QB_OPEN[L.id] = false; renderSearch(false); } })),
      h("div", { class: "q-bar" }, h("i", { style: "width:" + Math.round(done / qs.length * 100) + "%" })), ul,
      h("div", { class: "q-foot" },
        TUT && !TUT.finished() && !TUT.active() ? h("a", { class: "q-more", href: "#/tutorial", text: "Guided set-up" }) : null,
        h("button", { class: "q-more", type: "button", text: all ? "Show only what's next" : "Show all " + qs.length + " quests", onclick: function () { QB_ALL[L.id] = !all; renderSearch(false); } }),
        h("button", { class: "q-more", type: "button", text: "Hide quests for " + L.name, onclick: function () { st.quests["hide:" + L.id] = 1; saveWS(); renderSearch(false); toast("Quests hidden. Turn them back on in Settings and data."); } })));
  }
  var QB_ALL = {}, QB_OPEN = {};
  function renderHeader() {
    var sel = clear($("langSel")), groups = {}, order = [];
    var pill = $("langPill"), L0 = activeL();
    var t0 = langTile(L0); $("lp-tile").textContent = t0.textContent; $("lp-tile").setAttribute("style", t0.getAttribute("style") || "");
    var GC0 = window.GlossoCloud, pname = (GC0 && GC0.name) || "Project";
    $("lp-name").textContent = L0 ? L0.name : "No language yet";
    $("cr-proj").textContent = pname; $("side-proj").textContent = pname;
    $("side-langname").textContent = L0 ? L0.name : "No language yet";
    var P0 = L0 && L0.parent && getLang(L0.parent.id), F0 = L0 && getFam(L0.fam);
    $("side-langmeta").textContent = L0 ? [F0 ? F0.name : null, P0 ? "from " + P0.name : null].filter(Boolean).join(" · ") || lab(L0).a + (lab(L0).a !== lab(L0).b ? " → " + lab(L0).b : "") : "";
    pill.onclick = openLangSheet; $("side-langbtn").onclick = openLangSheet;
    var sh = $("side-share");
    if (sh && GC0 && GC0.projectId && !GC0.guest) { sh.hidden = false; sh.href = "/p/" + GC0.projectId + "/settings"; }
    var sv = $("side-view");
    if (sv && GC0 && GC0.projectId && !GC0.readOnly) { sv.hidden = false; sv.href = location.pathname + "?p=" + GC0.projectId + "&view=1"; }
    if (!WS.langs.length) { sel.appendChild(opt("", "No languages yet", true)); sel.disabled = true; $("sub").textContent = "No languages yet"; document.title = pname + " · Glossopoeia"; return; }
    sel.disabled = false;
    WS.langs.forEach(function (L) { var k = getFam(L.fam) ? L.fam : ""; if (!groups[k]) { groups[k] = []; order.push(k); } groups[k].push(L); });
    order.forEach(function (k) {
      var fam = getFam(k), g = h("optgroup", { label: fam ? fam.name + (fam.pub ? " (on this site)" : "") : "No family" });
      groups[k].forEach(function (L) { g.appendChild(opt(L.id, L.name, L.id === WS.active)); });
      sel.appendChild(g);
    });
    sel.value = WS.active;
    var rt = RT[WS.active], n = rt ? rt.entries.length : 0;
    $("sub").textContent = n.toLocaleString() + (n === 1 ? " entry" : " entries");
    document.title = activeL().name + " · Glossopoeia";
  }
  /* the language switcher: every language as a tile, plus managing them */
  /* the language switcher: the project's languages as a family tree (daughters under their parent).
     Choosing one keeps you in the same tool. On a computer it opens beside the button as a menu. */
  function langForest() {
    var out = [], seen = {};
    function walk(L, depth) {
      if (seen[L.id]) return; seen[L.id] = 1; out.push({ L: L, depth: depth });
      WS.langs.filter(function (c) { return c.parent && c.parent.id === L.id; }).sort(function (a2, b2) { return a2.parent.rule - b2.parent.rule; }).forEach(function (c) { walk(c, depth + 1); });
    }
    var fams = WS.families.map(function (f) { return f.id; }).concat([""]);
    fams.forEach(function (k) {
      var inFam = WS.langs.filter(function (L) { return (getFam(L.fam) ? L.fam : "") === k; });
      var roots = inFam.filter(function (L) { var P = L.parent && getLang(L.parent.id); return !P; });
      var start = out.length;
      roots.forEach(function (L) { walk(L, 0); });
      inFam.forEach(function (L) { walk(L, 0); });   // anything whose parent sits in another family
      if (out.length > start) out.splice(start, 0, { fam: k });
    });
    return out;
  }
  function openLangSheet(ev) {
    var old = $("langsheet"); if (old) { old.remove(); return; }
    var anchor = ev && ev.currentTarget && ev.currentTarget.getBoundingClientRect ? ev.currentTarget : null;
    var shade = h("button", { class: "sh-shade", type: "button", "aria-label": "Close" });
    var panel = h("div", { class: "sh-panel", role: "dialog", "aria-modal": "true", "aria-label": "Languages" }, h("div", { class: "sh-grab" }), h("div", { class: "sh-title", text: "Switch language" }));
    var wrap = h("div", { class: "sheet", id: "langsheet" }, shade, panel), prev = document.activeElement;
    function close() { wrap.remove(); document.removeEventListener("keydown", onKey); if (prev && prev.focus) prev.focus(); }
    function onKey(e) {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        var bs = [].slice.call(panel.querySelectorAll("button.sh-lang")), i = bs.indexOf(document.activeElement);
        e.preventDefault(); var j = i < 0 ? 0 : (i + (e.key === "ArrowDown" ? 1 : -1) + bs.length) % bs.length; if (bs[j]) bs[j].focus();
      }
    }
    shade.onclick = close; document.addEventListener("keydown", onKey); window.addEventListener("hashchange", function () { if (wrap.parentNode) close(); }, { once: true });
    if (!WS.langs.length) panel.appendChild(h("p", { class: "hint", text: "No languages yet." }));
    var list = h("div", { class: "sh-list" }), multiFam = WS.families.length > 0;
    langForest().forEach(function (x) {
      if (x.fam != null) { if (multiFam) list.appendChild(h("div", { class: "sh-fam", text: getFam(x.fam) ? getFam(x.fam).name : "No family" })); return; }
      var L = x.L, rt = RT[L.id], n = rt ? rt.entries.length : 0, P = L.parent && getLang(L.parent.id);
      list.appendChild(h("button", { class: "sh-lang", type: "button", style: "--depth:" + x.depth, "aria-current": L.id === WS.active ? "true" : null, onclick: function () { close(); setActive(L.id); } },
        x.depth ? h("span", { class: "sh-branch", "aria-hidden": "true", text: "└" }) : null,
        h("span", { class: "sh-txt" }, h("b", { text: L.name }), h("small", { text: n.toLocaleString() + (n === 1 ? " entry" : " entries") + (P ? " · after rule " + L.parent.rule + " of " + P.name : "") + (L.pub ? " · view only" : "") }))));
    });
    panel.appendChild(list);
    var ro = window.GlossoCloud && window.GlossoCloud.readOnly;
    panel.appendChild(h("div", { class: "sh-acts" },
      ro ? null : h("a", { class: "btn small", href: "#/newlang", onclick: close, text: "New language" }),
      h("a", { class: "btn small", href: "#/langs", onclick: close, text: "Languages and family" })));
    document.body.appendChild(wrap);
    if (anchor && window.matchMedia && matchMedia("(min-width: 1000px)").matches) {
      var r = anchor.getBoundingClientRect();
      wrap.classList.add("pop"); panel.style.left = Math.round(r.left) + "px"; panel.style.top = Math.round(r.bottom + 4) + "px";
    }
    var cur = panel.querySelector('[aria-current="true"]') || panel.querySelector("button.sh-lang"); if (cur) cur.focus();
  }
  function primary(rt, proto) {
    var a = rt.byProto.get(proto); if (!a) return null;
    return a.filter(function (e) { return e.how !== "zero"; })[0] || a[0];
  }
  function descendants(rt, proto) {
    var seen = new Set([proto]), q = [proto], ids = new Set(), out = [];
    while (q.length) {
      var p = q.shift();
      (rt.users.get(p) || []).forEach(function (e) {
        if (ids.has(e.id)) return; ids.add(e.id); out.push(e);
        if (!seen.has(e.proto)) { seen.add(e.proto); q.push(e.proto); }
      });
    }
    return out;
  }
  function langOf(e) { return getLang(e.lang); }
  function absYear(e, rel) { return langOf(e).start + rel; }

  /* ---------- search ---------- */
  function fieldLabels() {
    if (st.scope === "all" || !activeL()) return { b: "Latest form", a: "Earliest form" };
    var l = lab(activeL()); return { b: l.b, a: l.a };
  }
  function pool() {
    if (st.scope === "all") { var out = []; WS.langs.forEach(function (L) { out = out.concat(RT[L.id].entries); }); return out; }
    return RT[WS.active] ? RT[WS.active].entries : [];
  }
  function score(e, q, field) {
    var w = e._w, p = e._p, g = e._g, i = e._i;
    if (field === "en") { if (g === q) return 0; if (g.split(/[ ,;()\/]+/).indexOf(q) >= 0) return 1; if (g.indexOf(q) === 0) return 2; return g.indexOf(q) >= 0 ? 3 : 99; }
    if (field === "now") { if (w === q) return 0; if (w.indexOf(q) === 0) return 2; return w.indexOf(q) >= 0 ? 3 : 99; }
    if (field === "early") { if (p === q) return 0; if (p.indexOf(q) === 0) return 2; return p.indexOf(q) >= 0 ? 3 : 99; }
    if (w === q || p === q || g === q || i === q) return 0;
    if (g.split(/[ ,;()\/]+/).indexOf(q) >= 0) return 1;
    if (w.indexOf(q) === 0 || p.indexOf(q) === 0 || g.indexOf(q) === 0) return 2;
    return e._all.indexOf(q) >= 0 ? 3 : 99;
  }
  function posOk(e) {
    if (st.pos === "all") return true;
    return POS_GROUPS.filter(function (x) { return x[0] === st.pos; })[0][2].indexOf(e.pos) >= 0;
  }
  var FHITS = null;
  function formHits(q, field) {
    FHITS = new Map(); var pending = false;
    if (q.length < 2 || field === "en") return pending;
    var langs = st.scope === "all" ? WS.langs : [activeL()];
    langs.forEach(function (L) {
      if (!L || !(L.paradigms || []).length) return;
      var ix = formIndex(L); if (!ix) { pending = true; return; }
      ix.items.forEach(function (it) {
        var s = 99, key = field === "early" ? it.early : it.f;
        if (key === q) s = 1.5; else if (key.indexOf(q) === 0) s = 2.5; else if (q.length >= 4 && key.indexOf(q) > 0) s = 3.5;
        if (s < 99) { var old = FHITS.get(it.e.id); if (!old || s < old.s) FHITS.set(it.e.id, { s: s, was: it.was, label: it.label }); }
      });
    });
    return pending;
  }
  function formHit(e, q, field) { var x = FHITS && FHITS.get(e.id); if (!x) return false; e._s = x.s; e._hit = x; return true; }
  function tagFilterHit(tag, e) {
    var f = e.f || {};
    if (Object.keys(f).some(function (k) { return TG.norm(String(f[k])) === TG.norm(tag) || (/^(yes|true)$/i.test(String(f[k])) && TG.norm(k) === TG.norm(tag)); })) return true;
    return false;
  }
  function results() {
    var raw = st.q.trim(), field = st.field;
    if (raw[0] === "*") { field = "early"; raw = raw.slice(1); }
    var q = fold(raw.replace(/^\[|\]$/g, "")), out = [], pending = q ? formHits(q, field) : false;
    pool().forEach(function (e) {
      if (!posOk(e)) return;
      if (st.prop) { var pp = st.prop.split("\u0001"); if ((e.f || {})[pp[0]] !== pp[1]) return; }
      // a tag filter matches free tags and also tag-category values (Gender: masculine), as conditions do elsewhere
      if (st.tag && !(e.tagSet && e.tagSet.has(TG.norm(st.tag))) && !tagFilterHit(st.tag, e)) return;
      if (st.how === "inh") { if (!e.inh) return; } else if (st.how !== "all" && e.how !== st.how) return;
      e._hit = null;
      if (q) { e._s = score(e, q, field); if (e._s > 3) { if (!formHit(e, q, field)) return; } } else e._s = 0;
      out.push(e);
    });
    var by = st.sort; if (by === "rel" && !q) by = "now";
    var key = { now: "_w", proto: "_p", gloss: "_g" }[by];
    out.sort(function (a, b) {
      if (by === "new") return b._t - a._t || (a._w < b._w ? -1 : 1);
      if (by === "rel") return a._s - b._s || (a._g < b._g ? -1 : a._g > b._g ? 1 : 0);
      return a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0;
    });
    return { list: out, q: q, pending: pending };
  }
  function hl(el, text, q) {
    var f = fold(text), i = q ? f.indexOf(q) : -1;
    if (i < 0 || f.length !== text.length) { el.textContent = text; return el; }
    el.appendChild(document.createTextNode(text.slice(0, i)));
    el.appendChild(h("mark", { text: text.slice(i, i + q.length) }));
    el.appendChild(document.createTextNode(text.slice(i + q.length)));
    return el;
  }
  function protoShow(e) { return (e.how === "loan" ? "→" : "*") + e.proto; }
  function row(e, q, showLang) {
    var was = h("span", { class: "was" }), g = h("div", { class: "gloss" }), pr = h("span", { class: "proto" });
    hl(was, e.was, q); hl(g, e.glossNow || e.gloss, q); hl(pr, protoShow(e), q);
    return h("a", { class: "entry", href: "#/e/" + e.id },
      h("div", { class: "l1" }, was, h("span", { class: "ipa", text: e.ipa }), h("span", { class: "pos", text: posShort(langOf(e), e.pos) }),
        e.how === "loan" ? h("span", { class: "mine", text: "loan" }) : null,
        e.inh ? h("span", { class: "tag", text: "inherited" }) : null,
        e.now && e.now.obsolete != null ? h("span", { class: "tag", text: "obsolete" }) : null,
        Object.keys(e.f || {}).slice(0, 2).map(function (k) { var v = String(e.f[k]); return h("span", { class: "prop", text: /^(yes|true)$/i.test(v) ? k : v }); }),
        showLang ? h("span", { class: "tag", text: langOf(e).name }) : null),
      g, e._hit && q ? h("div", { class: "formhit" }, "↳ ", hl(h("b"), e._hit.was, q), " · " + e._hit.label) : null,
      h("div", { class: "l3" }, pr, h("span", { text: HOW_LABEL[e.how] || e.how })));
  }
  /* the dictionary as a table: one line per entry, sortable by clicking a column */
  function tableView() { var v = learnState().dview; return v ? v === "table" : !(window.matchMedia && matchMedia("(max-width: 999px)").matches); }
  /* ---------- the lexicon grid: choose, order and size columns; select entries and edit them together ---------- */
  var SEL = new Set();
  function gridPrefs() { try { return JSON.parse(localStorage.getItem("gp.grid") || "{}") || {}; } catch (e) { return {}; } }
  function setGridPrefs(p) { try { localStorage.setItem("gp.grid", JSON.stringify(p)); } catch (e) {} }
  function gridCols(L, showLang) {
    var lb = L ? lab(L) : { a: "Earliest", b: "Latest" };
    var cols = [
      { k: "word", t: "Headword", sort: "now", w: 170, fixed: true },
      { k: "lang", t: "Language", w: 120, only: showLang },
      { k: "ipa", t: "IPA", w: 150 },
      { k: "pos", t: "Part of speech", w: 110 },
      { k: "gloss", t: "Meaning", sort: "gloss", w: 230 },
      { k: "ety", t: lb.a + " form", sort: "proto", w: 150 },
      { k: "parts", t: "Built from", w: 170, off: true },
      { k: "how", t: "Formation", w: 110 },
      { k: "tags", t: "Tags", w: 190 },
      { k: "entered", t: "Entered", w: 80, off: true },
      { k: "note", t: "Note", w: 220, off: true },
    ];
    (L && !showLang ? L.fields || [] : []).forEach(function (f) { cols.push({ k: "f:" + f.name, t: f.name, w: 120, off: true, field: f.name }); });
    return cols.filter(function (c) { return c.only !== false; });
  }
  function visibleCols(L, showLang) {
    var all = gridCols(L, showLang), p = gridPrefs(), byK = {}, out = [];
    all.forEach(function (c) { byK[c.k] = c; });
    (p.order || []).forEach(function (k) { if (byK[k]) { out.push(byK[k]); delete byK[k]; } });
    all.forEach(function (c) { if (byK[c.k]) out.push(c); });
    var hide = p.hide || {};
    return { all: out, shown: out.filter(function (c) { return c.fixed || (c.k in hide ? !hide[c.k] : !c.off); }), w: p.w || {} };
  }
  function cellFor(c, e, q, L) {
    if (c.k === "word") { var was = h("a", { class: "was", href: "#/e/" + e.id }); hl(was, e.was, q); return h("td", { class: "c-word" }, was, e._hit && q ? h("div", { class: "formhit" }, "↳ ", hl(h("b"), e._hit.was, q), " · " + e._hit.label) : null); }
    if (c.k === "lang") return h("td", { class: "c-meta", text: L.name });
    if (c.k === "ipa") return h("td", { class: "c-ipa ipa", text: e.ipa });
    if (c.k === "pos") return h("td", { class: "c-pos", text: posName(L, e.pos).toLowerCase() });
    if (c.k === "gloss") { var g = h("span"); hl(g, e.glossNow || e.gloss, q); return h("td", { class: "c-gloss" }, g); }
    if (c.k === "ety") { var pr = h("span", { class: "proto" }); hl(pr, protoShow(e), q); return h("td", { class: "c-ety" }, pr); }
    if (c.k === "parts") return h("td", { class: "c-parts" }, e.parts.map(function (p, i) { return [i ? " + " : null, h("span", { class: "proto", text: "*" + p[1] })]; }));
    if (c.k === "how") return h("td", { class: "c-meta", text: HOW_LABEL[e.how] || e.how });
    if (c.k === "tags") {
      var tags = Object.keys(e.f || {}).map(function (k) { var v = String(e.f[k]); return /^(yes|true)$/i.test(v) ? k : v; }).concat(e.tags || []);
      if (e.how === "loan") tags.unshift("loan"); if (e.now && e.now.obsolete != null) tags.push("obsolete");
      return h("td", { class: "c-tags" }, tags.slice(0, 5).map(function (x) { return h("span", { class: "tg", text: x }); }));
    }
    if (c.k === "entered") return h("td", { class: "c-num", text: e.entry > 0 ? yr(L.start + e.entry) : "" });
    if (c.k === "note") return h("td", { class: "c-note", text: e.note || "" });
    if (c.field) return h("td", { class: "c-meta", text: (e.f || {})[c.field] != null ? String(e.f[c.field]) : "" });
    return h("td");
  }
  function dictTable(list, q, showLang) {
    var L0 = activeL(), vc = visibleCols(L0, showLang), cols = vc.shown, p = gridPrefs();
    var selectable = !(window.GlossoCloud && window.GlossoCloud.readOnly) && list.some(function (e) { return e.mine && !langOf(e).pub; });
    var t = h("table", { class: "dtable grid" + (selectable ? " selectable" : "") }), cg = h("colgroup");
    if (selectable) cg.appendChild(h("col", { style: "width:34px" }));
    cols.forEach(function (c) { cg.appendChild(h("col", { "data-k": c.k, style: "width:" + (vc.w[c.k] || c.w) + "px" })); });
    t.appendChild(cg);
    var allBox = selectable ? h("input", { type: "checkbox", "aria-label": "Select every entry shown", title: "Select every entry shown" }) : null;
    if (allBox) { var nOn = list.filter(function (e) { return SEL.has(e.id); }).length; allBox.checked = nOn > 0 && nOn === list.length; allBox.indeterminate = nOn > 0 && nOn < list.length;
      allBox.onchange = function () { list.forEach(function (e) { if (e.mine && !langOf(e).pub) { if (allBox.checked) SEL.add(e.id); else SEL.delete(e.id); } }); renderSearch(false); }; }
    var hr = h("tr", null, selectable ? h("th", { class: "c-sel" }, allBox) : null);
    var dragK = null;
    cols.forEach(function (c) {
      var on = c.sort && st.sort === c.sort;
      var th = h("th", { scope: "col", "data-k": c.k, class: (c.sort ? "sortable" : "") + (on ? " on" : ""), "aria-sort": on ? "ascending" : null, draggable: "true", title: "Drag to reorder · drag the edge to resize" },
        c.sort ? h("button", { type: "button", text: c.t + (on ? " ↑" : ""), onclick: function () { st.sort = on ? "rel" : c.sort; $("sort").value = st.sort; renderSearch(true); } }) : h("span", { class: "thl", text: c.t }),
        h("span", { class: "rz", "aria-hidden": "true", onmousedown: function (ev) {
          ev.preventDefault(); ev.stopPropagation();
          var col = cg.querySelector('col[data-k="' + c.k + '"]'), x0 = ev.clientX, w0 = col.getBoundingClientRect().width || c.w;
          document.body.classList.add("resizing");
          function mv(e2) { col.style.width = Math.max(56, Math.round(w0 + e2.clientX - x0)) + "px"; }
          function up() { document.removeEventListener("mousemove", mv); document.removeEventListener("mouseup", up); document.body.classList.remove("resizing");
            var pp = gridPrefs(); pp.w = pp.w || {}; pp.w[c.k] = parseInt(col.style.width, 10); setGridPrefs(pp); }
          document.addEventListener("mousemove", mv); document.addEventListener("mouseup", up);
        } }));
      th.ondragstart = function (ev) { dragK = c.k; ev.dataTransfer.effectAllowed = "move"; try { ev.dataTransfer.setData("text/plain", c.k); } catch (x) {} };
      th.ondragover = function (ev) { if (dragK && dragK !== c.k) { ev.preventDefault(); th.classList.add("dropto"); } };
      th.ondragleave = function () { th.classList.remove("dropto"); };
      th.ondrop = function (ev) {
        ev.preventDefault(); th.classList.remove("dropto"); if (!dragK || dragK === c.k) return;
        var order = vc.all.map(function (x) { return x.k; }), from = order.indexOf(dragK); order.splice(from, 1); order.splice(order.indexOf(c.k), 0, dragK);
        var pp = gridPrefs(); pp.order = order; setGridPrefs(pp); dragK = null; renderSearch(false);
      };
      hr.appendChild(th);
    });
    t.appendChild(h("thead", null, hr));
    var tb = h("tbody");
    list.forEach(function (e) {
      var L = langOf(e), canSel = selectable && e.mine && !L.pub;
      var tr = h("tr", { "data-href": "#/e/" + e.id, class: SEL.has(e.id) ? "picked" : null });
      if (selectable) {
        var cb = h("input", { type: "checkbox", "aria-label": "Select " + e.was, disabled: canSel ? null : "disabled" }); cb.checked = SEL.has(e.id);
        cb.onclick = function (ev) { ev.stopPropagation(); };
        cb.onchange = function () { if (cb.checked) SEL.add(e.id); else SEL.delete(e.id); tr.classList.toggle("picked", cb.checked); renderBulk(); var ab = t.querySelector("thead input"); if (ab) { var n1 = list.filter(function (x) { return SEL.has(x.id); }).length; ab.checked = n1 === list.length; ab.indeterminate = n1 > 0 && n1 < list.length; } };
        tr.appendChild(h("td", { class: "c-sel" }, cb));
      }
      cols.forEach(function (c) { tr.appendChild(cellFor(c, e, q, L)); });
      tr.onclick = function (ev) { if (ev.target.closest("a") || ev.target.closest("input")) return; location.hash = tr.getAttribute("data-href"); };
      tb.appendChild(tr);
    });
    t.appendChild(tb);
    return h("div", { class: "dtwrap" }, t);
  }
  /* the Columns menu: which columns show, in what order */
  function columnsMenu(btn) {
    var old = $("colmenu"); if (old) { old.remove(); return; }
    var L0 = activeL(), vc = visibleCols(L0, st.scope === "all"), p = gridPrefs(), hide = p.hide || {};
    var menu = h("div", { class: "popmenu", id: "colmenu", role: "dialog", "aria-label": "Columns" }, h("div", { class: "pm-t", text: "Columns" }));
    vc.all.forEach(function (c) {
      var on = c.fixed || (c.k in hide ? !hide[c.k] : !c.off);
      var cb = h("input", { type: "checkbox", disabled: c.fixed ? "disabled" : null }); cb.checked = on;
      cb.onchange = function () { var pp = gridPrefs(); pp.hide = pp.hide || {}; pp.hide[c.k] = !cb.checked; setGridPrefs(pp); renderSearch(false); };
      menu.appendChild(h("label", { class: "pm-row" }, cb, h("span", { text: c.t }), c.field ? h("small", { text: "field" }) : null));
    });
    menu.appendChild(h("div", { class: "pm-foot" }, h("button", { class: "btn small", type: "button", text: "Reset columns", onclick: function () { setGridPrefs({}); menu.remove(); renderSearch(false); } }),
      h("span", { class: "hint", text: "Drag headings to reorder, edges to resize." })));
    document.body.appendChild(menu);
    var r = btn.getBoundingClientRect(); menu.style.top = Math.round(r.bottom + 4) + "px"; menu.style.left = Math.round(Math.min(r.left, window.innerWidth - 280)) + "px";
    setTimeout(function () {
      function off(ev) { if (!menu.contains(ev.target) && ev.target !== btn) { menu.remove(); document.removeEventListener("mousedown", off); } }
      document.addEventListener("mousedown", off);
    }, 0);
  }
  /* what can be done to several entries at once */
  function selectedEntries() { var out = []; SEL.forEach(function (id) { var e = GLOB.get(id); if (e && e.mine && !langOf(e).pub) out.push(e); else SEL.delete(id); }); return out; }
  function recordOf(e) { var L = langOf(e), u = e.local.slice(1); return L.words.filter(function (w) { return String(w.uid) === u; })[0] || null; }
  function bulkApply(fn, msg) {
    var es = selectedEntries(), langs = {};
    es.forEach(function (e) { var r = recordOf(e); if (r) { fn(r, e); langs[e.lang] = langOf(e); } });
    if (!saveWS()) return; Object.keys(langs).forEach(function (k) { rebuildOne(langs[k]); });
    toast(msg.replace("{n}", es.length.toLocaleString())); renderSearch(false);
  }
  function renderBulk() {
    var box = $("bulkbar"); if (!box) return;
    var es = selectedEntries(); clear(box); box.hidden = !es.length;
    document.body.classList.toggle("has-sel", es.length > 0);
    if (!es.length) return;
    var L = langOf(es[0]), oneLang = es.every(function (e) { return e.lang === L.id; });
    box.appendChild(h("span", { class: "bk-n" }, h("b", { text: es.length.toLocaleString() }), es.length === 1 ? " entry selected" : " entries selected"));
    if (oneLang) {
      var ps = h("select", { class: "inp sm", "aria-label": "Set part of speech" }); ps.appendChild(opt("", "Part of speech…")); posList(L).forEach(function (p) { ps.appendChild(opt(p[0], p[1])); });
      ps.onchange = function () { var v = ps.value; if (v) bulkApply(function (r) { r.pos = v; }, "Part of speech set on {n} entries"); };
      box.appendChild(ps);
      var fs = (L.fields || []).filter(function (f) { return f.choices.length; });
      if (fs.length) {
        var fsel = h("select", { class: "inp sm", "aria-label": "Set a tag category" }); fsel.appendChild(opt("", "Set category…"));
        fs.forEach(function (f) { var g = h("optgroup", { label: f.name }); f.choices.forEach(function (c) { g.appendChild(opt(f.name + "\u0001" + c, c)); }); g.appendChild(opt(f.name + "\u0001", "(clear " + f.name + ")")); fsel.appendChild(g); });
        fsel.onchange = function () { var v = fsel.value; if (!v) return; var k = v.split("\u0001")[0], val = v.split("\u0001")[1]; bulkApply(function (r) { r.f = r.f || {}; if (val) r.f[k] = val; else delete r.f[k]; if (!Object.keys(r.f).length) delete r.f; }, k + " set on {n} entries"); };
        box.appendChild(fsel);
      }
    }
    var tg = h("input", { class: "inp sm", placeholder: "Tag", "aria-label": "Tag to add or remove", autocomplete: "off" });
    box.appendChild(tg);
    box.appendChild(h("button", { class: "btn small", type: "button", text: "Add tag", onclick: function () { var t0 = TG.clean(tg.value); if (!t0) { tg.focus(); return; } bulkApply(function (r) { r.tags = r.tags || []; if (!r.tags.some(function (x) { return TG.norm(x) === TG.norm(t0); })) r.tags.push(t0); }, "Tagged {n} entries " + t0); } }));
    box.appendChild(h("button", { class: "btn small", type: "button", text: "Remove tag", onclick: function () { var t0 = TG.clean(tg.value); if (!t0) { tg.focus(); return; } bulkApply(function (r) { if (r.tags) { r.tags = r.tags.filter(function (x) { return TG.norm(x) !== TG.norm(t0); }); if (!r.tags.length) delete r.tags; } }, "Removed " + t0 + " from {n} entries"); } }));
    box.appendChild(h("span", { class: "grow" }));
    box.appendChild(h("button", { class: "btn small", type: "button", text: "Export CSV", onclick: function () {
      var rows = [["Headword", "IPA", "Earliest form", "Part of speech", "Meaning", "Formation", "Language", "Tags", "Note"]];
      es.forEach(function (e) { var L2 = langOf(e); rows.push([e.was, e.ipa, e.proto, posName(L2, e.pos), e.glossNow, HOW_LABEL[e.how] || e.how, L2.name, (e.tags || []).join("; "), e.note]); });
      saveFile("﻿" + rows.map(function (r) { return r.map(csvCell).join(","); }).join("\r\n"), "selected-entries-" + stamp() + ".csv", "text/csv");
    } }));
    var del = h("button", { class: "btn small danger", type: "button", text: "Delete" });
    del.onclick = function () {
      if (del.getAttribute("data-c") !== "1") { del.setAttribute("data-c", "1"); del.textContent = "Delete " + es.length + "? Click again"; return; }
      var gone = {}; es.forEach(function (e) { (gone[e.lang] = gone[e.lang] || {})[e.local.slice(1)] = 1; });
      Object.keys(gone).forEach(function (k) { var L2 = getLang(k); L2.words = L2.words.filter(function (w) { return !gone[k][String(w.uid)]; }); });
      var n = es.length; SEL.clear(); if (!saveWS()) return; Object.keys(gone).forEach(function (k) { rebuildOne(getLang(k)); });
      toast("Deleted " + n + (n === 1 ? " entry" : " entries") + " · Ctrl Z to undo"); renderSearch(false);
    };
    box.appendChild(del);
    box.appendChild(h("button", { class: "btn small", type: "button", text: "Clear selection", onclick: function () { SEL.clear(); renderSearch(false); } }));
  }
  /* add a word without leaving the dictionary: form, meaning, part of speech */
  function quickAdd() {
    var L = activeL(); if (!L || L.pub || (window.GlossoCloud && window.GlossoCloud.readOnly)) return null;
    var fw = h("input", { class: "inp mono", placeholder: lab(L).a + " form", "aria-label": "Form", autocomplete: "off", autocapitalize: "off", spellcheck: "false" });
    var gl = h("input", { class: "inp", placeholder: "Meaning", "aria-label": "Meaning", autocomplete: "off" });
    var ps = h("select", { class: "inp", "aria-label": "Part of speech" }); posList(L).forEach(function (p) { ps.appendChild(opt(p[0], p[1])); });
    var out = h("span", { class: "qa-out" });
    fw.oninput = function () {
      var v = fw.value.trim(); clear(out); if (!v) return;
      var d = RT[L.id].eng.derive(v), pr = problems(v, L, RT[L.id].eng);
      out.appendChild(h("span", { class: "was", text: d.was })); out.appendChild(h("span", { class: "ipa", text: " " + d.ipa }));
      if (pr.length) out.appendChild(h("span", { class: "warn", text: " " + pr[0] }));
    };
    function add() {
      var proto = fw.value.trim(), gloss = gl.value.trim();
      if (!proto) { fw.focus(); return; } if (!gloss) { toast("Add a meaning"); gl.focus(); return; }
      var pr = problems(proto, L, RT[L.id].eng).filter(function (m) { return m.indexOf("sound classes") < 0; });
      if (pr.length) { toast(pr[0]); return; }
      var rec = { uid: uid(), t: Date.now(), proto: proto, pos: ps.value, gloss: gloss, note: "", how: "root", parts: [] };
      L.words.push(rec); if (!saveWS()) return; rebuildOne(L); sfx("saved"); toast("Added " + RT[L.id].eng.derive(proto).was + " ‘" + gloss + "’");
      fw.value = ""; gl.value = ""; clear(out); renderSearch(true); setTimeout(function () { var x = document.querySelector(".qadd input"); if (x) x.focus(); }, 0);
    }
    [fw, gl].forEach(function (x) { x.addEventListener("keydown", function (ev) { if (ev.key === "Enter") { ev.preventDefault(); if (x === fw && !gl.value.trim()) gl.focus(); else add(); } }); });
    // always there: the quickest way to add an entry is to type it where the entries are
    return h("div", { class: "qadd", role: "group", "aria-label": "Quick entry" },
      h("div", { class: "qa-row" }, h("span", { class: "qa-lab", text: "New" }), fw, gl, ps, h("button", { class: "btn", type: "button", text: "Add", onclick: add }), link("#/add", "Full form…", "qa-full")), out);
  }
  var QA_OPEN = false;
  function renderSearch(reset) {
    SEARCH_REV = DATA_REV;
    exampleBanner();
    var L0 = activeL(), tools = clear($("lex-tools"));
    $("lex-lang").textContent = st.scope === "all" ? "all languages" : L0 ? L0.name : "";
    if (L0 && !L0.pub && !(window.GlossoCloud && window.GlossoCloud.readOnly)) {
      tools.appendChild(h("a", { class: "btn primary small", href: "#/add", text: "New entry", title: "New entry (n)" }));
      if (WS.langs.length > 1) tools.appendChild(h("a", { class: "btn small", href: "#/borrow?to=" + L0.id, text: "Borrow" }));
    }
    if (reset) st.shown = PAGE;
    var r = results(), box = clear($("list")), sl = st.scope === "all";
    var qa = clear($("quickadd")), qf = quickAdd(); if (qf) qa.appendChild(qf);
    var vt = clear($("dviewbtns")), tv = tableView();
    [["table", "Table"], ["cards", "Cards"]].forEach(function (b) { vt.appendChild(h("button", { type: "button", "aria-pressed": (b[0] === "table") === tv ? "true" : "false", text: b[1], onclick: function () { learnState().dview = b[0]; saveWS(); renderSearch(false); } })); });
    if (tv) vt.appendChild(h("button", { type: "button", class: "colbtn", text: "Columns", "aria-haspopup": "dialog", onclick: function (ev) { columnsMenu(ev.currentTarget); } }));
    if (tv && r.list.length) box.appendChild(dictTable(r.list.slice(0, st.shown), r.q, sl));
    else r.list.slice(0, st.shown).forEach(function (e) { box.appendChild(row(e, r.q, sl)); });
    renderBulk();
    $("count").textContent = r.list.length.toLocaleString() + (r.list.length === 1 ? " entry" : " entries") + (r.pending ? " · searching forms…" : "");
    var nf = (st.tag ? 1 : 0) + (st.scope === "all" ? 1 : 0) + (st.field && st.field !== "any" ? 1 : 0) + (st.how && st.how !== "all" ? 1 : 0) + (st.prop ? 1 : 0) + (st.sort && st.sort !== "rel" && st.sort !== "now" ? 1 : 0);
    $("fcount").textContent = nf ? nf + " on" : "";
    if (!r.list.length) box.appendChild(h("div", { class: "empty", text: pool().length ? "Nothing matches. Try the meaning, or part of a form." : "This language has no words yet. Tap + to add the first one." }));
    $("more").hidden = r.list.length <= st.shown;
    $("more").textContent = "Show more (" + (r.list.length - st.shown).toLocaleString() + " left)";
    markSelected();
  }
  function mark(box, k) { [].forEach.call(box.children, function (c) { c.setAttribute("aria-pressed", c.getAttribute("data-k") === k ? "true" : "false"); }); }
  function chip(box, k, text, cur, fn) { box.appendChild(h("button", { class: "chip", type: "button", "data-k": k, "aria-pressed": k === cur ? "true" : "false", text: text, onclick: function () { fn(k); mark(box, k); } })); }
  function renderSearchChips() {
    var fl = fieldLabels(), box = clear($("fieldChips"));
    [["any", "Anything"], ["en", "English"], ["now", fl.b], ["early", fl.a]].forEach(function (f) { chip(box, f[0], f[1], st.field, function (k) { st.field = k; renderSearch(true); }); });
    var ps = clear($("prop")), L0 = activeL(), props = st.scope === "all" || !L0 ? [] : (L0.fields || []).filter(function (f) { return f.choices.length; });
    // one tag filter: category values (Gender: masculine) and free tags together
    ps.hidden = true; if (!props.length) st.prop = "";
    var tf = clear($("tagf")), tl = st.scope === "all" || !L0 ? [] : allTags(L0);
    tf.appendChild(opt("", "Any tag"));
    props.forEach(function (f) { var g = h("optgroup", { label: f.name }); f.choices.forEach(function (c) { g.appendChild(opt("p:" + f.name + "\u0001" + c, c)); }); tf.appendChild(g); });
    if (tl.length) { var gt = h("optgroup", { label: props.length ? "Other tags" : "Tags" }); tl.forEach(function (t) { gt.appendChild(opt(t.name, t.name + " (" + t.n + ")")); }); tf.appendChild(gt); }
    if (st.tag && !tl.some(function (t) { return TG.norm(t.name) === TG.norm(st.tag); })) tf.appendChild(opt(st.tag, st.tag));
    tf.hidden = !tl.length && !props.length && !st.tag; tf.value = st.prop ? "p:" + st.prop : st.tag || "";
    $("o-now").textContent = fl.b + " A–Z"; $("o-proto").textContent = fl.a + " A–Z";
    var sb = clear($("scopeChips"));
    chip(sb, "this", "This language", st.scope, function (k) { st.scope = k; renderSearchChips(); renderSearch(true); });
    chip(sb, "all", "All languages", st.scope, function (k) { st.scope = k; renderSearchChips(); renderSearch(true); });
  }
  function initSearch() {
    var pb = $("posChips");
    POS_GROUPS.forEach(function (g) { chip(pb, g[0], g[1], st.pos, function (k) { st.pos = k; renderSearch(true); }); });
    HOW.forEach(function (x) { $("how").appendChild(h("option", { value: x[0], text: x[1] })); });
    $("tagf").addEventListener("change", function () { var v = $("tagf").value; if (v.indexOf("p:") === 0) { st.prop = v.slice(2); st.tag = ""; } else { st.tag = v; st.prop = ""; } renderSearch(true); });
    var t; $("q").addEventListener("input", function (e) { st.q = e.target.value; if (st.q && st.sort === "now") { st.sort = "rel"; $("sort").value = "rel"; } clearTimeout(t); t = setTimeout(function () { renderSearch(true); }, 100); });
    $("how").onchange = function (e) { st.how = e.target.value; renderSearch(true); };
    $("prop").onchange = function (e) { st.prop = e.target.value; renderSearch(true); };
    $("sort").onchange = function (e) { st.sort = e.target.value; renderSearch(true); };
    $("more").onclick = function () { st.shown += PAGE * 2; renderSearch(false); };
    $("langSel").onchange = function (e) { setActive(e.target.value); };
  }
  function setActive(id) {
    if (!getLang(id)) return;
    var changed = WS.active !== id;
    WS.active = id; saveWS(); draft = null; dEngine = null; BENCH.result = null; renderHeader(); renderSearchChips(); renderSearch(true);
    var r = (location.hash || "#/").slice(2).split(/[/?]/)[0];
    // an entry belongs to one language: after switching, show the new language's lexicon instead
    if (changed && /^(e|ety|forms|edit|root)$/.test(r)) { location.hash = "#/dict"; return; }
    if (r === "lang") { location.hash = "#/overview"; return; }
    route();
  }

  /* ---------- shared display pieces ---------- */
  function partChip(rt, p) {
    var t = primary(rt, p[1]);
    var inner = [h("b", { text: "*" + p[1] }), p[0] ? " ‘" + p[0] + "’" : ""];
    return t ? h("a", { class: "pchip", href: "#/e/" + t.id }, inner) : h("span", { class: "pchip" }, inner);
  }
  function list(rt, entries, limit, moreHref, moreText) {
    var box = h("div");
    entries.slice(0, limit).forEach(function (e) { box.appendChild(row(e, "", false)); });
    if (entries.length > limit) box.appendChild(h("p", null, link(moreHref, moreText || ("See all " + entries.length))));
    return box;
  }
  /* early forms keep stress as a capital vowel (fOcu); show it as an underlined lowercase vowel instead */
  function stressed(text) {
    var out = h("span"), buf = "";
    Array.from(String(text || "")).forEach(function (c) {
      if (c !== c.toLowerCase() && /\p{L}/u.test(c)) { if (buf) { out.appendChild(document.createTextNode(buf)); buf = ""; } out.appendChild(h("span", { class: "st", title: "stressed", text: c.toLowerCase() })); }
      else buf += c;
    });
    if (buf) out.appendChild(document.createTextNode(buf));
    return out;
  }
  function histStrip(d, finalText, L) {
    var lb = lab(L), box = h("div", { class: "history" });
    d.stages.forEach(function (s, i) {
      if (s.name === "Final") return;
      if (i) box.appendChild(h("span", { class: "harrow", text: "→" }));
      var nm = s.name === "Proto" ? lb.a : s.name;
      box.appendChild(h("div", { class: "hstep" }, h("small", { text: nm + (s.years ? " · " + s.years : "") }), stressed(s.form)));
    });
    box.appendChild(h("span", { class: "harrow", text: "→" }));
    box.appendChild(h("div", { class: "hstep final" }, h("small", { text: lb.b }), h("span", { text: finalText })));
    return box;
  }
  /* every rule that changed a form, in order. With a language, each rule number opens that rule in the sound-change editor */
  function stepList(d, L) {
    if (!d.steps.length) return h("p", { class: "hint", text: "No sound change touches this word." });
    var linkable = L && L.id === WS.active;
    var t = h("table", { class: "steptable" }), tb = h("tbody");
    t.appendChild(h("thead", null, h("tr", null, h("th", { scope: "col", text: "Rule" }), h("th", { scope: "col", text: "Change" }), h("th", { scope: "col", text: "Before" }), h("th", { scope: "col", text: "After" }))));
    d.steps.forEach(function (s) {
      tb.appendChild(h("tr", { class: s.word ? "irr" : null },
        h("td", { class: "c-n" }, s.word ? h("span", { class: "irrtag", text: "this word" }) : linkable ? h("a", { href: "#/sc?rule=" + s.n, title: "Open rule " + s.n + " in Sound changes", text: "#" + s.n }) : "#" + s.n),
        h("td", null, h("code", { text: s.text })),
        h("td", { class: "c-f" }, stressed(s.before)), h("td", { class: "c-f" }, stressed(s.after))));
    });
    t.appendChild(tb);
    return h("div", { class: "tablewrap" }, t);
  }
  /* Back: go to the previous screen inside the app; if there is none (deep link), go to the parent screen */
  var navDepth = 0;
  function parentOf() {
    var p = (location.hash || "#/").slice(2).split(/[/?]/)[0];
    return { lang: "#/langs", newlang: "#/langs", editlang: "#/langs", forms: null, ety: null, borrow: "#/langs", guide: "#/more" }[p] || "#/";
  }
  function goBack() {
    if (navDepth > 0) { window.history.back(); return; }
    var e = (location.hash.match(/^#\/(?:forms|ety)\/([^/?]+)/) || [])[1];
    location.hash = e ? "#/e/" + e : parentOf();
  }

  /* ---------- entry detail ---------- */
  function relatedFrom(e) {
    var out = [], seen = {};
    function walk(x, depth) { (FROMIDX.get(x.id) || []).forEach(function (c) { if (seen[c.id]) return; seen[c.id] = 1; out.push(c); if (depth < 6) walk(c, depth + 1); }); }
    walk(e, 0); return out;
  }
  /* the word and every word it came from: the source of a borrowing, the parent of an inherited word, and so on */
  function originChain(e) {
    var segs = [{ e: e, L: langOf(e) }], cur = e, guard = 0;
    while (cur.from && cur.from.id && GLOB.get(cur.from.id) && guard++ < 12) {
      var src = GLOB.get(cur.from.id);
      segs[0].since = cur.from.year; segs[0].how = cur.how === "loan" ? "borrowed" : "inherited";
      segs.unshift({ e: src, L: langOf(src) }); cur = src;
    }
    segs.forEach(function (sg, k) {
      sg.lo = k === 0 ? sg.L.start + Math.max(0, sg.e.entry || 0) : segs[k].since;
      sg.hi = k < segs.length - 1 ? segs[k + 1].since : sg.L.start + RT[sg.L.id].eng.span;
    });
    return segs;
  }
  function timeMachine(e, L, eng) {
    var segs = originChain(e), lo = segs[0].lo, hi = segs[segs.length - 1].hi;
    if (!(hi > lo)) return null;
    var out = h("div"), val = h("div", { class: "preview" });
    var rg = h("input", { type: "range", min: lo, max: hi, step: 1, value: hi, "aria-label": "Year" });
    function draw() {
      var y = parseFloat(rg.value), sg = segs[segs.length - 1];
      for (var k = 0; k < segs.length; k++) if (y >= segs[k].lo && y < segs[k].hi) { sg = segs[k]; break; }
      var x = sg.e, XL = sg.L, latest = y >= hi;
      var d = RT[XL.id].eng.derive(x.proto, dopts(x, { until: y - XL.start })), sn = sensesAt(x, latest ? null : y);
      clear(val).appendChild(h("div", { class: "l1" }, h("span", { class: "was", text: d.was }), h("span", { class: "ipa", text: d.ipa })));
      val.appendChild(h("div", { class: "gloss", text: sn.obsolete != null ? "(no longer used)" : sn.list.map(function (s2) { return s2.g; }).join("; ") }));
      // which stage of the language that year falls in
      var rel = y - XL.start, stg = null, lbx = lab(XL);
      RT[XL.id].eng.items.forEach(function (it) { if (it.t === "s" && it.start != null && rel >= it.start && rel <= it.end && !stg) stg = it.name; });
      var where = latest ? lbx.b : stg ? stg : rel <= 0 ? lbx.a : lbx.b;
      val.appendChild(h("div", { class: "l3" }, h("span", { text: "Year " + yr(y) + " · " + where + (XL.name !== where ? " (" + XL.name + ")" : "") }), h("span", { class: "proto", text: "*" + d.form })));
      if (sg !== segs[segs.length - 1]) { var nx = segs[segs.indexOf(sg) + 1]; val.appendChild(h("div", { class: "hint", text: "Later " + nx.how + " into " + nx.L.name + " in year " + yr(nx.since) + "." })); }
    }
    rg.oninput = draw; draw();
    out.appendChild(h("div", { class: "hint", text: "Drag to see how the word looked in any year from " + yr(lo) + " to " + yr(hi) + "." }));
    if (segs.length > 1) {
      var path = h("div", { class: "tmpath" });
      segs.forEach(function (sg, k) {
        if (k) path.appendChild(h("span", { class: "harrow", text: "→ " + segs[k].how + " " + yr(segs[k].since) + " →" }));
        path.appendChild(h("span", { class: "tmlang", text: sg.L.name }));
      });
      out.appendChild(path);
    }
    out.appendChild(rg); out.appendChild(val); return out;
  }
  /* ---------- links between the grammar and the lexicon ---------- */
  var LXI = { rev: -1, map: {} };
  function lexIndex(L) {
    if (LXI.rev !== DATA_REV) LXI = { rev: DATA_REV, map: {} };
    if (!LXI.map[L.id]) {
      var m = new Map(), rt = RT[L.id];
      function put(k, e) { k = fold(k); if (k && !m.has(k)) m.set(k, e); }
      // headwords first (a word's main sense before its zero-derived uses), then earliest forms
      (rt ? rt.entries : []).forEach(function (e) { if (e.how !== "zero") put(e.was, e); });
      (rt ? rt.entries : []).forEach(function (e) { put(e.was, e); });
      (rt ? rt.entries : []).forEach(function (e) { put(e.proto, e); });
      LXI.map[L.id] = m;
    }
    return LXI.map[L.id];
  }
  function lexFind(L, word) { if (!L || !RT[L.id] || !word) return null; return lexIndex(L).get(fold(String(word).replace(/^\*/, "").trim())) || null; }
  var MD_LANG = null;   // the language whose lexicon [[links]] and glossed examples refer to while rendering
  function wordLink(L, word, shown) {
    var e = lexFind(L, word);
    if (e) return h("a", { class: "lexlink", href: "#/e/" + e.id, title: e.was + " ‘" + e.glossNow + "’ · " + posName(L, e.pos).toLowerCase(), text: shown || word });
    return h("span", { class: "lexlink missing", title: "Not in the lexicon of " + (L ? L.name : "this language"), text: shown || word });
  }
  /* the grammar sections that mention an entry: [[links]] to it, or glossed examples that use it */
  function grammarRefs(e) {
    var L = langOf(e), keys = {}, out = [];
    [e.was, e.proto].forEach(function (k) { if (k) keys[fold(k)] = 1; });
    (L.grammar || []).forEach(function (sec, i) {
      var body = String(sec.body || ""), how = [];
      var re = /\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g, m;
      while ((m = re.exec(body))) if (keys[fold(m[1].replace(/^\*/, ""))]) { how.push("linked"); break; }
      var gre = /```\s*gloss\s*\n([\s\S]*?)```/g, g, ex = 0;
      while ((g = gre.exec(body))) {
        var lines = g[1].split("\n").filter(function (x) { return x.trim(); }), mline = lines.filter(function (l) { return /^\s*(morph|seg|text)\s*:/i.test(l); }).map(function (l) { return l.replace(/^\s*\w+\s*:/, ""); }).join(" ");
        if (!mline) mline = lines[0] || "";
        var toks = mline.split(/\s+/).filter(Boolean);
        if (toks.some(function (t) { var w = t.replace(/[.,;:!?“”"']/g, ""); return keys[fold(w.replace(/[-=]/g, ""))] || w.split(/[-=]/).some(function (sg) { return sg.length > 1 && keys[fold(sg)]; }); })) ex++;
      }
      if (ex) how.push(ex === 1 ? "in an example" : "in " + ex + " examples");
      if (how.length) out.push({ sec: sec, n: i + 1, how: how.join(", ") });
    });
    return out;
  }

  /* ---------- the entry record: everything known about one word, in one place ---------- */
  function recSec(title, body, extra) { return h("section", { class: "rec-sec" }, h("div", { class: "rec-sh" }, h("h3", { text: title }), extra || null), body); }
  function dlRow(dl, k, v) { if (v == null || v === "" || (Array.isArray(v) && !v.length)) return; dl.appendChild(h("dt", { text: k })); dl.appendChild(h("dd", null, v)); }
  function renderDetail(id) {
    var v = clear($("v-detail")), e = GLOB.get(id);
    v.appendChild(h("div", { class: "rec-nav" }, h("button", { class: "back", type: "button", text: "← Back", onclick: goBack }), h("a", { class: "rec-close", href: "#/dict", title: "Close (Esc)", "aria-label": "Close the entry", text: "✕" })));
    if (!e) { v.appendChild(h("div", { class: "empty", text: "That entry no longer exists." })); return; }
    var L = langOf(e), rt = RT[L.id], eng = rt.eng, d = eng.derive(e.proto, dopts(e)), lb = lab(L), editable = e.mine && !L.pub;
    // heading: the headword as the language writes it today, its pronunciation, class and meaning
    v.appendChild(h("header", { class: "rec-head" },
      h("div", { class: "rec-hw" }, h("span", { class: "was", text: e.was }), h("span", { class: "ipa", text: e.ipa })),
      h("div", { class: "rec-gram" }, h("span", { class: "pos", text: posName(L, e.pos).toLowerCase() }), h("span", { text: HOW_LABEL[e.how] || e.how }), h("span", { text: L.name }),
        e.now.obsolete != null ? h("span", { class: "obs", text: "obsolete since " + yr(e.now.obsolete) }) : null),
      h("p", { class: "rec-def", text: e.glossNow })));
    // what can be done with this word, without leaving it
    var tl = h("div", { class: "rec-tools", role: "toolbar", "aria-label": "Entry actions" });
    if (editable) tl.appendChild(h("a", { class: "btn primary small", href: "#/edit/" + e.id, text: "Edit" }));
    tl.appendChild(h("a", { class: "btn small", href: "#/ety/" + e.id, text: "Full history" }));
    if (paradigmsFor(e).length) tl.appendChild(h("a", { class: "btn small", href: "#/forms/" + e.id, text: "All forms" }));
    if (L.id === WS.active) tl.appendChild(h("a", { class: "btn small", href: "#/sc?word=" + enc(e.id), text: "Test in sound changes" }));
    if (!L.pub) tl.appendChild(h("a", { class: "btn small", href: "#/add?from=" + e.id, text: "Derive" }));
    if (ownLangs().length > 1 || (ownLangs().length && L.pub)) tl.appendChild(h("a", { class: "btn small", href: "#/borrow?from=" + e.id, text: "Lend" }));
    v.appendChild(tl);

    // lexical data
    var dl = h("dl", { class: "rec-dl" });
    dlRow(dl, "Headword", h("span", { class: "was sm", text: e.was }));
    dlRow(dl, "Pronunciation", h("span", { class: "ipa", text: e.ipa }));
    dlRow(dl, lb.a + " form", h("a", { class: "proto", href: "#/root/" + L.id + "/" + enc(e.proto), title: "Every word containing this form", text: protoShow(e) }));
    dlRow(dl, "Part of speech", posName(L, e.pos));
    dlRow(dl, "Formation", HOW_LABEL[e.how] || e.how);
    if (e.entry > 0) dlRow(dl, "Entered", "year " + yr(L.start + e.entry));
    var fk = Object.keys(e.f || {}), catk = fk.filter(function (k) { return (L.fields || []).some(function (f) { return f.name === k && f.choices.length; }); });
    fk.filter(function (k) { return catk.indexOf(k) < 0; }).forEach(function (k) { dlRow(dl, k, String(e.f[k])); });
    var tagEls = catk.map(function (k) { return h("a", { class: "chip tag cat", href: "#/dict?tag=" + encodeURIComponent(/^(yes|true)$/i.test(String(e.f[k])) ? k : e.f[k]), title: "Words with " + k + " " + e.f[k] }, /^(yes|true)$/i.test(String(e.f[k])) ? k : [h("small", { text: k }), " " + e.f[k]]); })
      .concat((e.tags || []).map(function (t) { return h("a", { class: "chip tag", href: "#/dict?tag=" + encodeURIComponent(t), title: "Words tagged " + t }, t); }))
      .concat((e.autoTags || []).map(function (t) { return h("a", { class: "chip tag auto", href: "#/dict?tag=" + encodeURIComponent(t), title: "Tagged automatically by a rule in Grammar → Tags" }, t + " (auto)"); }));
    if (tagEls.length) dlRow(dl, "Tags", h("span", { class: "chips tagchips" }, tagEls));
    if (e.note) dlRow(dl, "Note", e.note);
    v.appendChild(recSec("Lexical data", dl));

    // etymology: where the word comes from
    var et = h("div");
    var segs = originChain(e);
    if (segs.length > 1) {
      var ch = h("ol", { class: "lineage ety" });
      segs.forEach(function (sg, k) {
        ch.appendChild(h("li", { class: sg.e === e ? "here" : null }, sg.e === e ? h("b", { text: sg.L.name + " " }) : link("#/e/" + sg.e.id, sg.L.name + " "),
          h("span", { class: "was sm", text: sg.e.was }), " ‘" + sg.e.glossNow + "’",
          k < segs.length - 1 ? h("span", { class: "meta", text: " — " + segs[k + 1].how + " into " + segs[k + 1].L.name + " in year " + yr(segs[k + 1].since) }) : null));
      });
      et.appendChild(ch);
    }
    if (e.parts.length) {
      var pc = h("div", { class: "partchips" });
      e.parts.forEach(function (p, i) { if (i) pc.appendChild(h("span", { class: "plus", text: "+" })); pc.appendChild(partChip(rt, p)); });
      et.appendChild(h("div", { class: "rec-row" }, h("span", { class: "rec-k", text: e.how === "zero" ? "Same form as" : "Built from" }), pc));
    }
    if (!et.firstChild) et.appendChild(h("p", { class: "hint", text: e.how === "loan" ? "Borrowed; its source is not in this project." : "A root of " + L.name + ": no earlier source is recorded." }));
    v.appendChild(recSec("Etymology", et));

    // historical development inside this language: stage forms, then every rule that applied
    var hd = h("div");
    hd.appendChild(histStrip(d, e.was, L));
    hd.appendChild(stepList(d, L));
    var tm = timeMachine(e, L, eng);
    if (tm) hd.appendChild(h("details", { class: "box" }, h("summary", { text: "Time machine: the word in any year" }), tm));
    v.appendChild(recSec("Historical development", hd, h("span", { class: "rec-sx", text: d.steps.length + (d.steps.length === 1 ? " change" : " changes") })));

    // inflection: the paradigm this word takes, from the grammar
    var pars = paradigmsFor(e).filter(function (p) { return tableLive(p, null); });
    if (pars.length) {
      var inf = h("div"), first = paradigmChart(e, pars[0], null, "plain");
      inf.appendChild(h("p", { class: "rec-row" }, h("span", { class: "rec-k", text: pars[0].name })));
      inf.appendChild(first.el);
      if (pars.length > 1) inf.appendChild(h("p", { class: "hint" }, "Also: " + pars.slice(1).map(function (p) { return p.name; }).join(", ") + ". "));
      v.appendChild(recSec("Inflection", inf, h("span", null, link("#/forms/" + e.id, "All forms"), h("span", { class: "dot", text: " · " }), link("#/grammar?sec=forms", "Tables in Grammar"))));
    }

    // grammar sections that mention the word
    var refs = grammarRefs(e);
    if (refs.length) {
      var ul = h("ul", { class: "reflist" });
      refs.forEach(function (r) { ul.appendChild(h("li", null, h("a", { href: "#/grammar", text: r.n + ". " + r.sec.title, onclick: function () { GR.jump = r.sec.id; } }), h("span", { class: "meta", text: " — " + r.how }))); });
      v.appendChild(recSec("Grammar references", ul));
    }

    // related entries: same form, derived words, words sharing a part, and the word in other languages
    var rel = h("div"), any = false;
    var same = (rt.byProto.get(e.proto) || []).filter(function (x) { return x !== e; });
    if (same.length) { any = true; rel.appendChild(h("h4", { text: "Same form (" + same.length + ")" })); rel.appendChild(list(rt, same, 8, "#/root/" + L.id + "/" + enc(e.proto))); }
    var users = rt.users.get(e.proto) || [];
    if (users.length) { any = true; rel.appendChild(h("h4", { text: "Derived words and compounds (" + users.length + ")" })); rel.appendChild(list(rt, users, 10, "#/root/" + L.id + "/" + enc(e.proto), "All " + users.length + " and their descendants")); }
    var seen = {};
    e.parts.forEach(function (p) {
      if (seen[p[1]] || e.how === "zero") return; seen[p[1]] = 1;
      var others = (rt.users.get(p[1]) || []).filter(function (x) { return x !== e; });
      if (others.length) { any = true; rel.appendChild(h("h4", { text: "Also built from *" + p[1] + (p[0] ? " ‘" + p[0] + "’" : "") + " (" + others.length + ")" })); rel.appendChild(list(rt, others, 5, "#/root/" + L.id + "/" + enc(p[1]))); }
    });
    var kids = relatedFrom(e);
    if (kids.length) { any = true; var kb = h("div"); kids.slice(0, 12).forEach(function (k) { kb.appendChild(row(k, "", true)); }); rel.appendChild(h("h4", { text: "Descendants and borrowings in other languages (" + kids.length + ")" })); rel.appendChild(kb); }
    if (any) v.appendChild(recSec("Related entries", rel));

    if ((e.hist || []).length) {
      var mh = h("ol", { class: "senses" });
      mh.appendChild(h("li", null, h("span", { class: "when", text: "Originally" }), h("b", { text: e.gloss }), h("span", { class: "meta", text: " " + posName(L, e.pos).toLowerCase() })));
      e.hist.slice().sort(function (x, y) { return x.y - y.y; }).forEach(function (ev) { mh.appendChild(h("li", null, h("span", { class: "when", text: "Year " + yr(ev.y) }), h("span", { text: histText(ev, L).replace(/^In year [^ ]+ it /, "") }))); });
      v.appendChild(recSec("Meaning over time", mh));
    }
    if (editable) {
      var del = h("button", { class: "btn danger small", type: "button", text: "Delete this entry" });
      del.onclick = function () {
        if (del.getAttribute("data-c") !== "1") { del.setAttribute("data-c", "1"); del.textContent = "Click again to delete"; return; }
        L.words = L.words.filter(function (m) { return L.id + ".m" + m.uid !== e.id; }); saveWS(); rebuildOne(L); toast("Deleted"); location.hash = "#/dict";
      };
      v.appendChild(h("div", { class: "rec-foot" }, del));
    }
  }
  function renderRoot(langId, proto) {
    var v = clear($("v-detail")), rt = RT[langId];
    v.appendChild(h("button", { class: "back", type: "button", text: "← Back", onclick: goBack }));
    if (!rt) { v.appendChild(h("div", { class: "empty", text: "Unknown language." })); return; }
    v.appendChild(h("h2", { text: "Words containing *" + proto }));
    var p = primary(rt, proto);
    if (p) v.appendChild(h("p", { class: "hint" }, "This root is ", link("#/e/" + p.id, p.was + " ‘" + p.gloss + "’"), " in " + rt.L.name + "."));
    var direct = rt.users.get(proto) || [], all = descendants(rt, proto);
    var box = h("div"), cb = h("input", { type: "checkbox", id: "r-desc" });
    var lb = h("label", { class: "hint", for: "r-desc" }, cb, " Include words built from those words too (" + all.length + ")");
    function draw() { clear(box); var l = cb.checked ? all : direct; if (!l.length) box.appendChild(h("div", { class: "empty", text: "No other word is built from this form." })); l.forEach(function (e) { box.appendChild(row(e, "", false)); }); }
    cb.onchange = draw; v.appendChild(h("p", { class: "hint", text: direct.length + " direct" })); v.appendChild(lb); v.appendChild(box); draw();
  }

  /* ---------- add / edit a word ---------- */
  var A = { edit: null, method: "root", chips: [], fixed: null, L: null };
  var HINTS = { root: "Invent a root. Its modern form is worked out from the language's sound changes.", comp: "Join existing words. Their forms are joined in order, with the head word last.", zero: "Reuse another word's exact form for a new meaning, such as a noun that is also a verb." };
  function initAdd() {
    [].forEach.call($("a-method").children, function (b) { b.onclick = function () { A.method = b.getAttribute("data-m"); syncMethod(); }; });
    ["a-gloss", "a-proto", "a-note"].forEach(function (i) { $(i).addEventListener("input", preview); });
    $("a-pos").onchange = function () { drawFields(); preview(); };
    $("a-suggest").onclick = function () { $("a-proto").value = suggestRoot(); preview(); };
    $("a-pick").addEventListener("input", pickList);
    $("a-rawadd").onclick = function () { var r = $("a-raw").value.trim().toLowerCase(); if (!r) return; addChip({ gloss: "", proto: r }); $("a-raw").value = ""; };
    $("a-save").onclick = saveWord; $("a-cancel").onclick = goBack; $("a-back").onclick = goBack;
  }
  function drawHist() {
    var box = clear($("a-hist")), L = A.L; if (!L) return;
    var list2 = h("div");
    A.hist.slice().sort(function (x, y) { return x.y - y.y; }).forEach(function (ev) {
      list2.appendChild(h("div", { class: "rule" }, h("div", { class: "rline" }, h("span", { class: "num", text: yr(ev.y) }), h("span", { class: "grow", text: histText(ev, L).replace(/^In year [^ ]+ it /, "") }),
        h("div", { class: "rbtn" }, h("button", { type: "button", "aria-label": "Remove", text: "✕", onclick: function () { A.hist = A.hist.filter(function (x) { return x !== ev; }); drawHist(); } })))));
    });
    var yi = h("input", { class: "inp", type: "number", inputmode: "numeric", placeholder: "Year", "aria-label": "Year" });
    var ks = h("select", { class: "inp", "aria-label": "Kind of change" }); SENSE_KINDS.forEach(function (k) { ks.appendChild(opt(k[0], k[1])); });
    var gi = h("input", { class: "inp", placeholder: "Meaning, e.g. very (intensifier)", autocomplete: "off", "aria-label": "Meaning" });
    var ps = h("select", { class: "inp", "aria-label": "Part of speech for this meaning" }); ps.appendChild(opt("", "Same part of speech")); posList(L).forEach(function (p) { ps.appendChild(opt(p[0], p[1])); });
    var ni = h("input", { class: "inp", placeholder: "Note (optional)", autocomplete: "off", "aria-label": "Note" });
    function sync() { var needG = ks.value === "add" || ks.value === "shift" || ks.value === "lose"; gi.hidden = !needG; ps.hidden = !(ks.value === "add" || ks.value === "shift"); }
    ks.onchange = sync; sync();
    var count = A.hist.length;
    box.appendChild(h("details", { class: "box", open: count ? true : null }, h("summary", { text: "Meaning over time" + (count ? " (" + count + ")" : "") }),
      h("p", { class: "hint", text: "Words drift: ‘death’ can become an intensifier, a word can narrow, widen, shift or die out. Add changes with the year they happened." }),
      list2, h("div", { class: "row2" }, yi, ks), gi, ps, ni,
      h("button", { class: "btn", type: "button", text: "Add change", onclick: function () {
        var y = parseFloat(yi.value); if (!isFinite(y)) { toast("Give the year of the change"); yi.focus(); return; }
        var ev = { y: y, k: ks.value };
        if (!gi.hidden) { if (!gi.value.trim()) { toast("Write the meaning"); gi.focus(); return; } ev.g = gi.value.trim(); }
        if (!ps.hidden && ps.value) ev.pos = ps.value;
        if (ni.value.trim()) ev.n = ni.value.trim();
        A.hist.push(ev); drawHist();
      } })));
  }
  /* irregular changes: rules that apply to this word only, at a year */
  function drawIrr() {
    var box = clear($("a-irr")), L = A.L; if (!L) return;
    var list2 = h("div"), eng = RT[L.id].eng;
    A.irr.slice().sort(function (x, y) { return x.y - y.y; }).forEach(function (ev) {
      var c = eng.compileWordRules([{ y: 0, rule: ev.rule }])[0];
      list2.appendChild(h("div", { class: "rule" + (c && c.error ? " bad" : "") }, h("div", { class: "rline" }, h("span", { class: "num", text: yr(ev.y) }), h("code", { class: "grow", text: ev.rule }),
        h("div", { class: "rbtn" }, h("button", { type: "button", "aria-label": "Remove", text: "✕", onclick: function () { A.irr = A.irr.filter(function (x) { return x !== ev; }); drawIrr(); preview(); } }))),
        c && c.error ? h("div", { class: "err", text: c.error }) : ev.n ? h("div", { class: "hint", text: ev.n }) : null));
    });
    var yi = h("input", { class: "inp", type: "number", inputmode: "numeric", placeholder: "Year", "aria-label": "Year of the irregular change" });
    var ri = h("input", { class: "inp mono", placeholder: "Rule, e.g. e > i / _ #", autocomplete: "off", autocapitalize: "off", spellcheck: "false", "aria-label": "Rule" });
    var ni = h("input", { class: "inp", placeholder: "Why (optional), e.g. by analogy with tre", autocomplete: "off", "aria-label": "Note" });
    var count = A.irr.length;
    box.appendChild(h("details", { class: "box", open: count ? true : null }, h("summary", { text: "Irregular changes" + (count ? " (" + count + ")" : "") }),
      h("p", { class: "hint", text: "Real words don't always follow the rules: common words wear down, analogy reshapes them. Add a change that only this word (and its forms) goes through, at the year it happened." }),
      list2, h("div", { class: "row2" }, yi, ri), ni,
      h("button", { class: "btn", type: "button", text: "Add irregular change", onclick: function () {
        var y = parseFloat(yi.value); if (!isFinite(y)) { toast("Give the year of the change"); yi.focus(); return; }
        if (!ri.value.trim()) { toast("Write the change as a rule"); ri.focus(); return; }
        var c = eng.compileWordRules([{ y: 0, rule: ri.value.trim() }])[0];
        if (c && c.error) { toast(c.error); ri.focus(); return; }
        var ev = { y: y, rule: ri.value.trim() }; if (ni.value.trim()) ev.n = ni.value.trim();
        A.irr.push(ev); drawIrr(); preview();
      } })));
  }
  /* tags on the edit form: chips, a box to add more, and the language's tags to tap */
  function drawTags() {
    var box = clear($("a-tags")), L = A.L; if (!L) return;
    A.tags = A.tags || []; A.f = A.f || {};
    var have = h("div", { class: "chips tagchips" }), known = allTags(L);
    function redraw() { drawTags(); }
    A.tags.forEach(function (t, k) {
      have.appendChild(h("button", { class: "chip tag on", type: "button", "aria-label": "Remove tag " + t, title: "Remove", onclick: function () { A.tags.splice(k, 1); redraw(); } }, t + " ×"));
    });
    var inp = h("input", { class: "inp", list: "a-taglist", autocomplete: "off", autocapitalize: "off", placeholder: "Add a tag: animate, formal, hard…", "aria-label": "Add a tag" });
    var dl = h("datalist", { id: "a-taglist" });
    known.forEach(function (t) { dl.appendChild(h("option", { value: t.name })); });
    function add(v) {
      String(v || "").split(/[,;]/).forEach(function (x) { var c = TG.clean(x); if (c && !A.tags.some(function (y) { return y.toLowerCase() === c.toLowerCase(); })) A.tags.push(c); });
      redraw(); var n = $("a-tags").querySelector("input"); if (n) n.focus();
    }
    inp.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === ",") { ev.preventDefault(); var v0 = inp.value; inp.value = ""; add(v0); } });
    inp.addEventListener("change", function () { var v0 = inp.value; if (v0.trim()) { inp.value = ""; setTimeout(function () { add(v0); }, 0); } });
    var sugg = h("div", { class: "chips tagpick" });
    known.filter(function (t) { return !A.tags.some(function (y) { return y.toLowerCase() === t.name.toLowerCase(); }); }).slice(0, 14).forEach(function (t) {
      sugg.appendChild(h("button", { class: "chip", type: "button", text: "+ " + t.name, onclick: function () { add(t.name); } }));
    });
    box.appendChild(h("label", { class: "lab", text: "Tags" }));
    // tag categories (gender, noun class, declension…): one value from each
    var cats = fieldsFor(L, $("a-pos").value).filter(function (f) { return f.choices.length; });
    cats.forEach(function (f) {
      var row = h("div", { class: "tagcat" }, h("span", { class: "tc-name", text: f.name }));
      var vals = f.choices.slice(); if (A.f[f.name] && vals.indexOf(A.f[f.name]) < 0) vals.push(A.f[f.name]);
      vals.forEach(function (c) {
        var on = A.f[f.name] === c;
        row.appendChild(h("button", { class: "chip" + (on ? " on" : ""), type: "button", "aria-pressed": on ? "true" : "false", text: c,
          onclick: function () { if (on) delete A.f[f.name]; else A.f[f.name] = c; redraw(); } }));
      });
      box.appendChild(row);
    });
    box.appendChild(h("p", { class: "hint", text: (cats.length ? "Pick one value in each category. " : "") + "Add any other tags below. Forms tables, sound-change conditions and grammar rules can all use tags." + (L.pub ? "" : " Categories are set under Languages → this language → Parts of speech and tags.") }));
    if (A.tags.length) box.appendChild(have);
    box.appendChild(h("div", { class: "inline" }, inp, h("button", { class: "btn", type: "button", text: "Add", onclick: function () { add(inp.value); } })));
    box.appendChild(dl);
    if (sugg.children.length) box.appendChild(sugg);
  }
  function drawFields() {
    var box = clear($("a-fields")), L = A.L; if (!L) return;
    var fs = fieldsFor(L, $("a-pos").value).filter(function (f) { return !f.choices.length; });
    drawTags();
    if (!fs.length) return;
    var grid = h("div", { class: "row2" });
    fs.forEach(function (f) {
      var id = "af-" + slug(f.name), ctl;
      if (f.choices.length) { ctl = h("select", { class: "inp", id: id }); ctl.appendChild(opt("", "—")); f.choices.forEach(function (c) { ctl.appendChild(opt(c, c, A.f[f.name] === c)); }); if (A.f[f.name] && f.choices.indexOf(A.f[f.name]) < 0) ctl.appendChild(opt(A.f[f.name], A.f[f.name], true)); }
      else ctl = h("input", { class: "inp", id: id, autocomplete: "off", value: A.f[f.name] || "" });
      ctl.addEventListener("change", function () { if (ctl.value) A.f[f.name] = ctl.value; else delete A.f[f.name]; });
      ctl.addEventListener("input", function () { if (ctl.value) A.f[f.name] = ctl.value; else delete A.f[f.name]; });
      grid.appendChild(h("div", null, h("label", { class: "lab", for: id, text: f.name }), ctl));
    });
    box.appendChild(grid);
  }
  function syncMethod() {
    var fx = !!A.fixed;
    [].forEach.call($("a-method").children, function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-m") === A.method ? "true" : "false"); });
    $("a-method").hidden = fx;
    $("a-p-root").hidden = !(fx || A.method === "root"); $("a-p-comp").hidden = fx || A.method === "root";
    $("a-hint").textContent = fx ? (A.fixed.how === "loan" ? "This word was borrowed. You can change its meaning, notes or form." : A.fixed.inh ? "This word was inherited from the parent language. You can change its meaning, notes or form." : "Edit this word's form directly.") : HINTS[A.method];
    if (A.method === "zero" && A.chips.length > 1) A.chips = A.chips.slice(0, 1);
    drawChips(); preview();
  }
  function openAdd(editId, fromId) {
    var e0 = editId ? GLOB.get(editId) : null, f0 = fromId ? GLOB.get(fromId) : null, tgt = e0 || f0;
    if (tgt && tgt.lang !== WS.active) { WS.active = tgt.lang; saveWS(); renderHeader(); renderSearchChips(); }
    var L = activeL(), lb = lab(L), rt = RT[L.id];
    A = { edit: editId || null, method: "root", chips: [], fixed: null, L: L };
    var rec = e0 ? L.words.filter(function (w) { return "m" + w.uid === e0.local; })[0] : null;
    $("a-pick").value = ""; clear($("a-picklist")); $("a-raw").value = "";
    $("add-title").textContent = rec ? "Edit word" : "Add a word";
    $("add-lang").textContent = "In " + L.name;
    $("a-protolab").textContent = "Word" + (L.parent || (L.cfg.items || []).some(function (it) { return it.t === "r"; }) ? " (" + lb.a + " form, before the sound changes)" : "");
    $("a-gloss").value = rec ? rec.gloss : ""; fillPos($("a-pos"), L, rec ? rec.pos : posList(L)[0][0]); $("a-note").value = rec ? rec.note || "" : "";
    A.f = rec && rec.f ? clone(rec.f) : {}; drawFields();
    A.tags = rec && rec.tags ? rec.tags.slice() : []; drawTags();
    A.hist = rec && rec.hist ? clone(rec.hist) : []; drawHist();
    A.irr = rec && rec.irr ? clone(rec.irr) : []; drawIrr();
    if (rec && (rec.how === "loan" || rec.inh || rec.how === "redup" || rec.how === "phrase")) A.fixed = rec;
    $("a-proto").value = rec && (A.fixed || rec.how === "root" || rec.how === "base") ? rec.proto : "";
    if (rec && !A.fixed) { A.method = rec.how === "comp" ? "comp" : rec.how === "zero" ? "zero" : "root"; A.chips = (rec.parts || []).map(function (p) { var pe = primary(rt, p[1]); return { gloss: p[0], proto: p[1], raw: pe ? pe.raw : false, entry: pe ? pe.entry : 0 }; }); }
    if (!rec && f0) { A.method = "comp"; A.chips = [{ gloss: f0.gloss, proto: f0.proto, raw: f0.raw, entry: f0.entry }]; }
    if (!rec && !f0 && ADD_PREFILL) { $("a-gloss").value = ADD_PREFILL.gloss; if (ADD_PREFILL.pos && posList(L).some(function (p) { return p[0] === ADD_PREFILL.pos; })) $("a-pos").value = ADD_PREFILL.pos; }
    ADD_PREFILL = null;
    $("a-save").textContent = rec ? "Save changes" : "Save word";
    syncMethod();
  }
  function pickList() {
    var q = fold($("a-pick").value.trim()), box = clear($("a-picklist")), rt = RT[A.L.id];
    if (!q) return;
    var res = rt.entries.filter(function (e) { return e._g.indexOf(q) >= 0 || e._w.indexOf(q) >= 0 || e._p.indexOf(q) >= 0; })
      .sort(function (a, b) { return (a._g.indexOf(q) === 0 ? 0 : 1) - (b._g.indexOf(q) === 0 ? 0 : 1) || a._g.length - b._g.length; }).slice(0, 8);
    res.forEach(function (e) {
      box.appendChild(h("button", { class: "pick", type: "button", onclick: function () { addChip({ gloss: e.gloss, proto: e.proto, raw: e.raw, entry: e.entry }); $("a-pick").value = ""; clear(box); } }, h("b", { text: e.gloss }), h("i", { text: "*" + e.proto }), h("span", { text: e.was })));
    });
  }
  function addChip(c) { if (A.method === "zero") A.chips = [c]; else A.chips.push(c); drawChips(); preview(); }
  function drawChips() {
    var box = clear($("a-chips"));
    A.chips.forEach(function (c, i) {
      var x = h("button", { class: "x", type: "button", "aria-label": "Remove", text: "×", onclick: function () { A.chips.splice(i, 1); drawChips(); preview(); } });
      var mv = h("button", { class: "x", type: "button", "aria-label": "Move earlier", text: "‹", onclick: function () { if (i > 0) { var t = A.chips[i]; A.chips[i] = A.chips[i - 1]; A.chips[i - 1] = t; drawChips(); preview(); } } });
      box.appendChild(h("span", { class: "pchip" }, mv, h("b", { text: "*" + c.proto }), c.gloss ? " ‘" + c.gloss + "’" : "", x));
    });
  }
  function currentProto() {
    if (A.fixed) return $("a-proto").value.trim();
    if (A.method === "root") return $("a-proto").value.trim().toLowerCase().replace(/\s+/g, "");
    if (A.method === "zero") return A.chips[0] ? A.chips[0].proto : "";
    return A.chips.map(function (c) { return c.proto.toLowerCase().replace(/\s+/g, ""); }).join("");
  }
  function currentOpts() {
    var o = A.fixed ? { raw: A.fixed.raw, after: A.fixed.entry > 0 ? A.fixed.entry : null }
      : A.method === "zero" && A.chips[0] ? { raw: !!A.chips[0].raw, after: A.chips[0].entry > 0 ? A.chips[0].entry : null } : {};
    if (A.irr && A.irr.length && A.L) { var x = RT[A.L.id].eng.compileWordRules(A.irr.map(function (r) { return { y: r.y - A.L.start, rule: r.rule }; })).filter(function (c) { return !c.error; }); if (x.length) o.extra = x; }
    return o;
  }
  function problems(proto, L, eng) {
    var out = [];
    if (!proto) return ["Enter a form."];
    if (/[\s\d]/.test(proto) && A.method !== "zero" && !A.fixed) out.push("Use letters only, with no spaces.");
    var bad = Array.from(proto.replace(/\s/g, "")).filter(function (c) { return !eng.knows(c); });
    if (bad.length) out.push("These symbols are not in this language's sound classes: " + Array.from(new Set(bad)).join(" ") + ". Rules cannot see them as vowels or consonants.");
    else if (L.cfg.syll && A.method === "root" && !A.fixed && window.GlossoPhono) {
      var d0 = eng.derive(proto, { uptoRule: 0 });
      if (!GlossoPhono.sylCheck(L.cfg, d0.form)) out.push("Doesn't fit the syllable structure " + L.cfg.syll + ".");
    }
    return out;
  }
  function preview() {
    var box = clear($("a-preview")), L = A.L; if (!L) return;
    var rt = RT[L.id], eng = rt.eng, proto = currentProto(), gloss = $("a-gloss").value.trim();
    var ipl = clear($("a-ipa"));
    if (!proto) { ipl.appendChild(h("span", { class: "hint", text: "IPA appears here as you type the word." })); box.appendChild(h("p", { class: "hint", text: "The modern form appears here as you type." })); return; }
    var pr = problems(proto, L, eng), o = currentOpts(), d = eng.derive(proto, o);
    var d0 = eng.derive(proto, Object.assign({}, o, { uptoRule: 0 }));
    ipl.appendChild(h("span", { class: "k", text: "IPA" })); ipl.appendChild(h("span", { class: "ipa", text: "/" + String(d0.ipa || "").replace(/^[\/\[]|[\/\]]$/g, "") + "/" }));
    if (d.was !== d0.was) ipl.appendChild(h("span", { class: "hint", text: " → " + d.was + " " + d.ipa }));
    box.appendChild(h("div", { class: "l1" }, h("span", { class: "was", text: d.was }), h("span", { class: "ipa", text: d.ipa })));
    box.appendChild(h("div", { class: "l3" }, h("span", { class: "proto", text: "*" + proto }), h("span", { text: gloss })));
    box.appendChild(histStrip(d, d.was, L));
    pr.forEach(function (m) { box.appendChild(h("p", { class: "warn", text: m })); });
    var self = A.edit;
    var homo = rt.entries.filter(function (e) { return e.id !== self && e.was === d.was && e.proto !== proto; });
    var dup = rt.entries.filter(function (e) { return e.id !== self && e.proto === proto && A.method !== "zero" && !A.fixed; });
    if (homo.length) box.appendChild(h("p", { class: "warn", text: "Sounds the same as: " + homo.slice(0, 3).map(function (e) { return e.was + " ‘" + e.gloss + "’"; }).join(", ") }));
    if (dup.length) box.appendChild(h("p", { class: "warn", text: "Same form as: " + dup.slice(0, 3).map(function (e) { return "*" + e.proto + " ‘" + e.gloss + "’"; }).join(", ") }));
    if (!pr.length && !homo.length && !dup.length) box.appendChild(h("p", { class: "okmsg", text: "No clash with an existing word." }));
  }
  function suggestRoot() {
    var L = A.L || activeL(), rt = RT[L.id], cl = rt.eng.classes;
    if (L.cfg.syll && window.GlossoPhono && GlossoPhono.sylRegex(L.cfg)) {
      for (var t0 = 0; t0 < 400; t0++) {
        var w0 = GlossoPhono.root(L.cfg), sp0 = rt.eng.derive(w0, { uptoRule: 0 }).was;
        if (!w0 || rt.byProto.has(sp0)) continue;
        var dd = rt.eng.derive(sp0); if (rt.entries.some(function (e) { return e.was === dd.was; })) continue;
        return sp0;
      }
    }
    var Vs = Array.from(new Set((cl.V || ["a", "e", "i", "o", "u"]).map(function (x) { return x.toLowerCase(); }))).filter(function (x) { return /^\p{Ll}+$/u.test(x); });
    var Cs = (cl.C || "p t k m n s l w j".split(" ")).filter(function (x) { return /^\p{Ll}+$/u.test(x); });
    if (!Vs.length) Vs = ["a", "i", "u"]; if (!Cs.length) Cs = ["p", "t", "k", "m", "n", "s"];
    function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
    for (var tries = 0; tries < 800; tries++) {
      var w = "", n = Math.random() < 0.25 ? 3 : 2;
      for (var i = 0; i < n; i++) w += pick(Cs) + pick(Vs);
      if (rt.byProto.has(w)) continue;
      var d = rt.eng.derive(w); if (rt.entries.some(function (e) { return e.was === d.was; })) continue;
      return w;
    }
    return "";
  }
  function saveWord() {
    if (!canEdit(A.L)) return;
    var L = A.L, rt = RT[L.id], gloss = $("a-gloss").value.trim(), proto = currentProto();
    if (!gloss) { toast("Add a meaning first"); $("a-gloss").focus(); return; }
    var pr = problems(proto, L, rt.eng).filter(function (m) { return m.indexOf("sound classes") < 0; });
    if (pr.length) { toast(pr[0]); return; }
    if (!A.fixed && A.method !== "root" && !A.chips.length) { toast("Choose at least one word to build from"); return; }
    var old = A.edit ? L.words.filter(function (w) { return L.id + ".m" + w.uid === A.edit; })[0] : null;
    var rec;
    if (A.fixed) { rec = clone(A.fixed); rec.proto = proto; rec.pos = $("a-pos").value; rec.gloss = gloss; rec.note = $("a-note").value.trim(); }
    else {
      rec = { uid: old ? old.uid : uid(), t: old && old.t ? old.t : Date.now(), proto: proto, pos: $("a-pos").value, gloss: gloss, note: $("a-note").value.trim(), how: A.method === "root" ? (old && old.how === "base" ? "base" : "root") : A.method === "zero" ? "zero" : "comp", parts: A.method === "root" ? [] : A.chips.map(function (c) { return [c.gloss, c.proto]; }) };
      if (A.method === "zero" && A.chips[0]) { rec.raw = !!A.chips[0].raw; rec.entry = A.chips[0].entry || 0; }
    }
    if (A.hist && A.hist.length) rec.hist = A.hist; else delete rec.hist;
    if (A.irr && A.irr.length) rec.irr = A.irr; else delete rec.irr;
    if (A.tags && A.tags.length) rec.tags = A.tags.slice(0, 40); else delete rec.tags;
    var keep = {}; fieldsFor(L, rec.pos).forEach(function (f) { if (A.f[f.name]) keep[f.name] = A.f[f.name]; });
    if (Object.keys(keep).length) rec.f = keep; else delete rec.f;
    if (old) L.words = L.words.map(function (m) { return m.uid === old.uid ? rec : m; }); else L.words.push(rec);
    if (!saveWS()) return;
    rebuildOne(L); sfx("saved"); toast(old ? "Saved" : "Word added"); location.hash = "#/e/" + L.id + ".m" + rec.uid;
  }

  /* ---------- sound changes ---------- */
  function dirty() {
    if (!draft) return false;
    var a = clone(draft), b = clone(activeL().cfg); if (!a.features) delete a.features; if (!b.features) delete b.features;
    return JSON.stringify(a) !== JSON.stringify(b);
  }
  /* rule options are stored as a Lexurgy-style prefix: "propagate ltr cleanup: rule" */
  function ruleMods(text) { try { return W.splitMods(text); } catch (e) { return { mods: {}, body: text }; } }
  function withMods(mods, body) {
    var k = []; if (mods.propagate) k.push("propagate"); if (mods.ltr) k.push("ltr"); if (mods.rtl) k.push("rtl"); if (mods.cleanup) k.push("cleanup");
    return (k.length ? k.join(" ") + ": " : "") + body.trim();
  }
  function modsSummary(m) {
    var out = []; if (m.ltr) out.push("left to right"); if (m.rtl) out.push("right to left"); if (m.propagate) out.push("repeats"); if (m.cleanup) out.push("keeps applying");
    return out.join(" · ");
  }
  function drawFeatureTable(box) {
    clear(box);
    var F = dEngine.features, syms = Object.keys(F.sym).filter(function (x) { return x === x.toLowerCase() || !F.sym[x.toLowerCase()]; }).sort();
    if (!syms.length) { box.appendChild(h("p", { class: "hint", text: "No sounds have features yet. Map your symbols to IPA (Internal symbols → IPA), or declare them above." })); return; }
    var groups = Object.keys(F.groups).filter(function (g) { return g !== "stress" && syms.some(function (x) { return F.sym[x][g]; }); });
    var t = h("table", { class: "ftable" }), hr = h("tr", null, h("th", { text: "Sound" }));
    groups.forEach(function (g) { hr.appendChild(h("th", { text: g })); });
    t.appendChild(h("thead", null, hr));
    var tb = h("tbody");
    syms.forEach(function (x) { var tr = h("tr", null, h("td", { class: "mono", text: x })); groups.forEach(function (g) { tr.appendChild(h("td", { text: F.sym[x][g] || "" })); }); tb.appendChild(tr); });
    t.appendChild(tb);
    box.appendChild(h("p", { class: "hint", text: "Use any of these values in brackets, e.g. [voiced fricative], [high front], [stressed]. Also: [labial] [coronal] [dorsal] [obstruent] [sonorant] [continuant] [liquid] [glide] [syllabic], and ! for not: [!voiced]." }));
    box.appendChild(h("div", { class: "tablewrap" }, t));
  }
  function markDirty() {
    var d = dirty(); $("sc-status").textContent = d ? "Draft: not applied to the lexicon yet. The test bench shows the effect." : "No unapplied changes";
    $("sc-bar").className = "applybar" + (d ? " dirty" : "");
  }
  function openSC(query) {
    var L = activeL(); query = query || {};
    var stb = $("sc-subtabs"); if (stb && !stb.firstChild) stb.appendChild(soundTabs("sc"));
    if (!draft) draft = clone(L.cfg);
    $("sc-lang").textContent = L.name + (L.parent ? " · continues " + (getLang(L.parent.id) ? getLang(L.parent.id).name : "its parent") + " after rule " + L.parent.rule : "");
    if (typeof draft.features !== "string") draft.features = "";
    $("sc-classes").value = draft.classes; $("sc-stress").value = draft.stress; $("sc-syll").value = draft.syll || ""; $("sc-input").value = draft.input; $("sc-roman").value = draft.roman; $("sc-ipa").value = draft.ipa; $("sc-features").value = draft.features;
    $("sc-ro").hidden = !L.pub; $("sc-apply").hidden = !!L.pub; $("sc-dosplit").disabled = !!L.pub;
    if (BENCH.lang !== L.id) { BENCH = { lang: L.id, tab: "words", rule: null, result: null, timer: null, open: {} }; }
    // from an entry: put the word at the top of the test bench
    if (query.word && GLOB.get(query.word) && langOf(GLOB.get(query.word)) === L) {
      var we = GLOB.get(query.word), list0 = benchWords(L).filter(function (x) { return x !== we.proto; });
      list0.unshift(we.proto); setBenchWords(L, list0); BENCH.tab = "words"; BENCH.open = {}; BENCH.open[we.proto] = true;
    }
    if (query.rule) { BENCH.rule = parseInt(query.rule, 10) || null; if (BENCH.rule) BENCH.tab = "rule"; }
    refreshDraft();
    if (query.rule) setTimeout(function () { var r = document.querySelector('.rule[data-n="' + BENCH.rule + '"]'); if (r) r.scrollIntoView({ block: "center" }); }, 40);
    if (query.sec === "settings") setTimeout(function () { var d2 = $("sc-settings"); if (d2) { d2.open = true; d2.scrollIntoView({ block: "start" }); } }, 40);
    if (query.word || query.rule || query.sec) { try { history.replaceState(history.state, "", location.pathname + location.search + "#/sc"); } catch (x) {} }
  }
  function refreshDraft() {
    dEngine = W.makeEngine(draft); BENCH.result = null; renderRules(); renderBench(); scheduleAnalysis(); markDirty();
    var fe = (dEngine.featureErrors || []).concat(dEngine.spellErrors || []), box = $("sc-seterr");
    if (box) { box.hidden = !fe.length; box.textContent = fe.join(" · "); }
    if ($("sc-ftout") && !$("sc-ftout").hidden) drawFeatureTable($("sc-ftout"));
  }
  var RULE_EL = {};
  function renderRules() {
    var L = activeL(), box = clear($("sc-rules")), errs = {}, n = 0, start = 1; RULE_EL = {};
    dEngine.errors.forEach(function (e) { errs[e.idx] = e.msg; });
    var kids = WS.langs.filter(function (c) { return c.parent && c.parent.id === L.id; });
    function branches(k) {
      return kids.filter(function (c) { return c.parent.rule === k; }).map(function (c) { return h("div", { class: "branch" }, "⑂ ", link("#/lang/" + c.id, c.name), " splits off after this point"); });
    }
    if (draft.items.length) box.appendChild(h("div", { class: "rhead", "aria-hidden": "true" }, h("span", { text: "#" }), h("span", { text: "Change" }), h("span"), h("span", { text: "Environment" }), h("span", { class: "rc-h", text: "Entries" }), h("span", { text: "On" }), h("span")));
    branches(0).forEach(function (b) { box.appendChild(b); });
    var pos = clear($("sc-pos"));
    draft.items.forEach(function (it, idx) {
      pos.appendChild(h("option", { value: idx, text: "Before " + (it.t === "s" ? "stage break “" + it.name + "”" : "“" + it.text.slice(0, 28) + (it.text.length > 28 ? "…" : "") + "”") }));
      var btns = h("div", { class: "rbtn" },
        it.t === "r" && it.on && !activeL().pub ? h("button", { class: "sp", type: "button", "aria-label": "Split a language off after this rule", text: "⑂", onclick: function () { splitFrom(L, it); } }) : null,
        h("button", { type: "button", "aria-label": "Move up", text: "▲", onclick: function () { move(idx, -1); } }),
        h("button", { type: "button", "aria-label": "Move down", text: "▼", onclick: function () { move(idx, 1); } }),
        h("button", { type: "button", "aria-label": "Delete", text: "✕", onclick: function () { draft.items.splice(idx, 1); refreshDraft(); } }));
      if (it.t === "s") {
        var end = n;
        box.appendChild(h("div", { class: "stage" },
          h("input", { class: "sn", value: it.name, "aria-label": "Stage name", onchange: function (e) { it.name = e.target.value; refreshDraft(); } }),
          h("input", { class: "sy", value: it.years || "", placeholder: "years", "aria-label": "Years", onchange: function (e) { it.years = e.target.value; refreshDraft(); } }),
          h("span", { class: "rng", text: end >= start ? "rules " + start + "–" + end : "no rules" }), btns));
        start = end + 1; return;
      }
      if (it.on) n++;
      var rm = ruleMods(it.text);
      // the change and its environment in two fields; joined back as "change / environment"
      var sp0 = splitEnv(rm.body);
      var rt = h("input", { class: "rt", value: sp0[0], spellcheck: "false", autocapitalize: "off", "aria-label": "Rule " + n + ": change" });
      var re0 = h("input", { class: "rt re", value: sp0[1], placeholder: "everywhere", spellcheck: "false", autocapitalize: "off", "aria-label": "Rule " + n + ": environment" });
      var commit = function () { var ch = rt.value.trim(), en = re0.value.trim(); it.text = withMods(ruleMods(it.text).mods, en ? ch + " / " + en : ch); refreshDraft(); };
      rt.onchange = commit; re0.onchange = commit;
      var setMod = function (patch) { var cur = ruleMods(it.text), m = cur.mods; Object.keys(patch).forEach(function (k) { m[k] = patch[k]; }); if (patch.ltr) m.rtl = false; if (patch.rtl) m.ltr = false; it.text = withMods(m, cur.body); refreshDraft(); };
      var how = h("select", { class: "inp small", "aria-label": "How rule " + n + " applies", onchange: function (e) { setMod({ ltr: e.target.value === "ltr", rtl: e.target.value === "rtl" }); } },
        opt("", "All matches at once", !rm.mods.ltr && !rm.mods.rtl), opt("ltr", "One at a time, left to right", !!rm.mods.ltr), opt("rtl", "One at a time, right to left", !!rm.mods.rtl));
      var rep1 = h("label", { class: "chk" }, h("input", { type: "checkbox", checked: rm.mods.propagate ? true : null, onchange: function (e) { setMod({ propagate: e.target.checked }); } }), " Repeat until nothing changes");
      var cln = h("label", { class: "chk" }, h("input", { type: "checkbox", checked: rm.mods.cleanup ? true : null, onchange: function (e) { setMod({ cleanup: e.target.checked }); } }), " Keep applying after later rules");
      var sum = modsSummary(rm.mods);
      var ropts = h("details", { class: "ropts" + (sum ? " on" : "") }, h("summary", { text: sum ? "Options: " + sum : "Options" }), h("div", { class: "ropts-body" }, how, rep1, cln));
      var rn = h("input", { class: "rn", value: it.note || "", placeholder: "note", "aria-label": "Note", onchange: function (e) { it.note = e.target.value; markDirty(); } });
      var tg = h("input", { type: "checkbox", checked: it.on ? true : null, "aria-label": "Enabled", onchange: function (e) { it.on = e.target.checked; refreshDraft(); } });
      var myN = n, numEl = it.on ? h("button", { class: "num", type: "button", title: "Show the entries rule " + n + " changes", text: n, onclick: function () { selectRule(myN); } }) : h("span", { class: "num", text: "–" });
      var cnt = h("button", { class: "rcount", type: "button", title: "Entries this rule changes", onclick: function () { selectRule(myN); } });
      if (it.on) RULE_EL[myN] = cnt;
      box.appendChild(h("div", { class: "rule" + (it.on ? "" : " off") + (errs[idx] ? " bad" : "") + (it.on && BENCH.rule === myN ? " sel" : ""), "data-n": it.on ? myN : null },
        h("div", { class: "rline" }, numEl, rt, h("span", { class: "rsl", "aria-hidden": "true", text: "/" }), re0, it.on ? cnt : h("span", { class: "rcount" }), tg, btns),
        h("div", { class: "rsub" }, rn, ropts),
        errs[idx] ? h("div", { class: "err", text: errs[idx] }) : null));
      if (it.on) branches(n).forEach(function (b) { box.appendChild(b); });
    });
    pos.appendChild(opt(draft.items.length, "At the end", true)); pos.value = draft.items.length;
    if (!draft.items.length) box.appendChild(h("div", { class: "empty", text: "No rules yet. Add one below." }));
  }
  function splitEnv(body) { var m = String(body).match(/^(.*?)\s+\/\s+(?!\/)([\s\S]*)$/); return m ? [m[1], m[2]] : [String(body), ""]; }
  function splitFrom(L, it) {
    if (dirty()) { toast("Apply or discard your changes first"); return; }
    var n = 0, hit = 0; L.cfg.items.forEach(function (x) { if (x.t === "r" && x.on) { n++; if (x.text === it.text && !hit) hit = n; } });
    location.hash = "#/newlang?parent=" + L.id + "&rule=" + (hit || n);
  }
  function move(i, d) { var j = i + d; if (j < 0 || j >= draft.items.length) return; var t = draft.items[i]; draft.items[i] = draft.items[j]; draft.items[j] = t; refreshDraft(); }
  function checkRule(text) {
    var e = W.makeEngine({ classes: draft.classes, stress: draft.stress, input: draft.input, roman: draft.roman, ipa: draft.ipa, items: [{ t: "r", text: text, note: "", on: true }] });
    return e.errors.length ? e.errors[0].msg : "";
  }
  function insertAt() { var p = parseInt($("sc-pos").value, 10); return isNaN(p) ? draft.items.length : p; }
  /* ---------- the test bench: test words, the effect of the draft on the lexicon, and one rule's effect ---------- */
  var BENCH = { lang: null, tab: "words", rule: null, result: null, timer: null, open: {} };
  function benchWords(L) {
    if (L.scTest == null) { var ents = RT[L.id].entries.filter(function (e) { return e.lang === L.id && e.how !== "zero"; }); return ents.slice(0, 6).map(function (e) { return e.proto; }); }
    return String(L.scTest).split("\n").map(function (x) { return x.trim(); }).filter(Boolean);
  }
  function setBenchWords(L, list) { L.scTest = list.slice(0, 60).join("\n"); if (canEdit(L)) saveWS(); }
  function runTest() { renderBench(); }
  /* one pass over the lexicon with the draft rules: what each rule changes, which entries end up different, which merge */
  function benchAnalyse() {
    var L = activeL(); if (!L || !dEngine) return null;
    var ents = RT[L.id].entries.filter(function (e) { return e.lang === L.id; }), per = {}, changed = [], forms = new Map(), t0 = Date.now();
    ents.forEach(function (e) {
      var dd = dEngine.derive(e.proto, dopts(e)), seen = {};
      dd.steps.forEach(function (st) {
        if (st.word) return;
        var k = st.n; if (!per[k]) per[k] = [];
        if (seen[k]) { seen[k].after = st.after; return; }
        seen[k] = { e: e, before: st.before, after: st.after }; per[k].push(seen[k]);
      });
      if (dd.was !== e.was) changed.push({ e: e, from: e.was, to: dd.was });
      if (!forms.has(dd.was)) forms.set(dd.was, { protos: new Set(), list: [] });
      var g = forms.get(dd.was); g.protos.add(e.proto); g.list.push(e);
    });
    var cols = []; forms.forEach(function (g, f) { if (g.protos.size > 1) cols.push({ form: f, list: g.list }); });
    return { per: per, changed: changed, cols: cols, total: ents.length, ms: Date.now() - t0 };
  }
  function scheduleAnalysis() {
    clearTimeout(BENCH.timer);
    var L = activeL(), n = L && RT[L.id] ? RT[L.id].entries.length : 0;
    if (n > 6000) { fillRuleCounts(); return; }   // very large lexicons: analyse on request
    BENCH.timer = setTimeout(function () { if (!dEngine) return; BENCH.result = benchAnalyse(); fillRuleCounts(); renderBench(); }, n > 1500 ? 350 : 120);
  }
  function fillRuleCounts() {
    var r = BENCH.result;
    Object.keys(RULE_EL).forEach(function (k) {
      var el = RULE_EL[k], c = r ? (r.per[k] || []).length : null;
      el.textContent = c == null ? "" : c.toLocaleString();
      el.className = "rcount" + (c === 0 ? " zero" : "");
      el.title = c == null ? "" : c === 0 ? "This rule changes no entry" : "Rule " + k + " changes " + c + (c === 1 ? " entry" : " entries") + ": click to see them";
    });
  }
  function selectRule(n) {
    BENCH.rule = n; BENCH.tab = "rule";
    [].forEach.call(document.querySelectorAll("#sc-rules .rule"), function (r) { r.classList.toggle("sel", r.getAttribute("data-n") === String(n)); });
    renderBench();
    if (window.matchMedia && !matchMedia("(min-width: 1200px)").matches) $("sc-bench").scrollIntoView({ block: "start", behavior: "smooth" });
  }
  function ruleText(n) { var k = 0, t = ""; draft.items.forEach(function (it) { if (it.t === "r" && it.on) { k++; if (k === n) t = it.text; } }); return t; }
  function renderBench() {
    var box = $("sc-bench"); if (!box || !dEngine) return;
    clear(box);
    var L = activeL(), r = BENCH.result, rt = RT[L.id];
    var tabs = [["words", "Test words"], ["lex", "Lexicon" + (r ? " (" + r.changed.length.toLocaleString() + ")" : "")]];
    if (BENCH.rule) tabs.push(["rule", "Rule " + BENCH.rule]);
    box.appendChild(h("div", { class: "bench-tabs", role: "tablist" }, tabs.map(function (t) {
      return h("button", { type: "button", role: "tab", "aria-selected": BENCH.tab === t[0] ? "true" : "false", text: t[1], onclick: function () { BENCH.tab = t[0]; renderBench(); } });
    })));
    var body = h("div", { class: "bench-body" }); box.appendChild(body);
    if (BENCH.tab === "words") {
      var words = benchWords(L);
      var ta = h("textarea", { class: "inp mono", rows: 3, spellcheck: "false", autocapitalize: "off", "aria-label": "Test words, one per line", placeholder: "Words to test, one per line (" + lab(L).a + " forms)" }); ta.value = words.join("\n");
      ta.onchange = function () { setBenchWords(L, ta.value.split("\n")); renderBench(); };
      var pick = h("input", { class: "inp small", placeholder: "Add an entry from the lexicon…", autocomplete: "off", "aria-label": "Add an entry to the test words" }), pl = h("div", { class: "picklist" });
      pick.oninput = function () {
        clear(pl); var k = fold(pick.value.trim()); if (!k) return;
        rt.entries.filter(function (e) { return e.lang === L.id && (e._w.indexOf(k) === 0 || e._p.indexOf(k) === 0 || e._g.indexOf(k) >= 0); }).slice(0, 6).forEach(function (e) {
          pl.appendChild(h("button", { class: "pickrow", type: "button", onclick: function () { var l2 = benchWords(L).filter(function (x) { return x !== e.proto; }); l2.unshift(e.proto); setBenchWords(L, l2); BENCH.open = {}; BENCH.open[e.proto] = true; renderBench(); } },
            h("span", { class: "was sm", text: e.was }), h("span", { class: "g", text: " ‘" + e.glossNow + "’" })));
        });
      };
      body.appendChild(ta); body.appendChild(h("div", { class: "inline tight" }, pick)); body.appendChild(pl);
      if (!words.length) { body.appendChild(h("p", { class: "hint", text: "Add words to see them go through every stage." })); return; }
      var stNames = null, rows = [];
      words.forEach(function (w) {
        var e = (rt.byProto.get(w) || []).filter(function (x) { return x.lang === L.id; })[0] || null, dd = dEngine.derive(w, e ? dopts(e) : undefined);
        var mids = dd.stages.filter(function (x) { return x.name !== "Proto" && x.name !== "Entered" && x.name !== "Final"; });
        if (!stNames) stNames = mids.map(function (x) { return x.name; });
        rows.push({ w: w, e: e, d: dd, mids: mids });
      });
      var t = h("table", { class: "benchtable" }), hr = h("tr", null, h("th", { scope: "col", text: lab(L).a }));
      (stNames || []).forEach(function (nm) { hr.appendChild(h("th", { scope: "col", text: nm })); });
      hr.appendChild(h("th", { scope: "col", text: lab(L).b }));
      t.appendChild(h("thead", null, hr));
      var tb = h("tbody");
      rows.forEach(function (x) {
        var diff = x.e && x.e.was !== x.d.was;
        var tr = h("tr", { class: "brow" + (BENCH.open[x.w] ? " open" : ""), tabindex: "0", title: "Show every step", onclick: function () { BENCH.open[x.w] = !BENCH.open[x.w]; renderBench(); } },
          h("th", { scope: "row" }, x.e && x.e.raw ? h("span", { class: "mono" }, stressed(x.w)) : h("span", { class: "mono", text: x.w }), x.e ? h("small", { text: x.e.glossNow }) : null),
          x.mids.map(function (m) { return h("td", null, stressed(m.form)); }),
          h("td", { class: "out" }, h("b", { text: x.d.was }), h("small", { class: "ipa", text: x.d.ipa }), diff ? h("small", { class: "was-now", text: "now in lexicon: " + x.e.was }) : null));
        tb.appendChild(tr);
        if (BENCH.open[x.w]) tb.appendChild(h("tr", { class: "bsteps" }, h("td", { colspan: String(2 + (stNames || []).length) }, stepList(x.d, null), x.e ? h("p", { class: "hint" }, link("#/e/" + x.e.id, "Open the entry")) : null)));
      });
      t.appendChild(tb); body.appendChild(h("div", { class: "tablewrap" }, t));
      return;
    }
    if (!r) { body.appendChild(h("p", { class: "hint" }, "Analysing the lexicon… ", h("button", { class: "btn small", type: "button", text: "Analyse now", onclick: function () { BENCH.result = benchAnalyse(); fillRuleCounts(); renderBench(); } }))); return; }
    if (BENCH.tab === "lex") {
      body.appendChild(h("p", { class: "bench-sum" }, h("b", { text: r.changed.length.toLocaleString() }), " of " + r.total.toLocaleString() + " entries would change. ",
        r.cols.length ? h("span", { class: "warn", text: r.cols.length + (r.cols.length === 1 ? " merger" : " mergers") + " of different words." }) : h("span", { class: "okmsg", text: "No two different words merge." })));
      if (r.cols.length) {
        var cu = h("ul", { class: "mergers" });
        r.cols.slice(0, 40).forEach(function (c) { cu.appendChild(h("li", null, h("b", { text: c.form }), " ← ", c.list.slice(0, 5).map(function (e, i) { return [i ? ", " : null, link("#/e/" + e.id, e.glossNow)]; }))); });
        body.appendChild(cu);
      }
      if (!r.changed.length) { body.appendChild(h("p", { class: "hint", text: dirty() ? "Your edits don't change any entry." : "No unapplied edits: the lexicon already matches these rules." })); return; }
      body.appendChild(diffTable(r.changed.map(function (c) { return { e: c.e, a: c.from, b: c.to }; }), "In the lexicon now", "With your edits"));
      return;
    }
    // one rule's effect on the lexicon
    var lst = r.per[BENCH.rule] || [];
    body.appendChild(h("p", { class: "bench-sum" }, h("code", { text: ruleText(BENCH.rule) || "(no rule " + BENCH.rule + ")" })));
    body.appendChild(h("p", { class: "hint" }, lst.length ? h("span", null, "Changes ", h("b", { text: lst.length.toLocaleString() }), " of " + r.total.toLocaleString() + " entries (forms just before and after this rule).") : "This rule changes no entry in the lexicon. Its environment may never occur, or an earlier rule removes what it needs."));
    if (lst.length) body.appendChild(diffTable(lst.map(function (x) { return { e: x.e, a: x.before, b: x.after, st: true }; }), "Before", "After"));
  }
  function diffTable(items, ha, hb) {
    var lim = BENCH.limit || 200, t = h("table", { class: "benchtable diff" }), tb = h("tbody");
    t.appendChild(h("thead", null, h("tr", null, h("th", { scope: "col", text: "Entry" }), h("th", { scope: "col", text: ha }), h("th", { scope: "col", text: hb }))));
    items.slice(0, lim).forEach(function (x) {
      tb.appendChild(h("tr", null, h("td", null, h("a", { href: "#/e/" + x.e.id, text: x.e.was }), h("small", { text: x.e.glossNow })), h("td", { class: "c-f" }, x.st ? stressed(x.a) : x.a), h("td", { class: "c-f" }, x.st ? stressed(x.b) : h("b", { text: x.b }))));
    });
    t.appendChild(tb);
    var wrap = h("div", { class: "tablewrap" }, t);
    if (items.length > lim) wrap.appendChild(h("button", { class: "btn small", type: "button", text: "Show " + Math.min(items.length - lim, 500) + " more", onclick: function () { BENCH.limit = lim + 500; renderBench(); } }));
    return wrap;
  }
  function collisionsIn(entries, derive) {
    var m = new Map();
    entries.forEach(function (e) { var f = derive(e); if (!m.has(f)) m.set(f, { protos: new Set(), list: [] }); var g = m.get(f); g.protos.add(e.proto); g.list.push(e); });
    var out = []; m.forEach(function (g, f) { if (g.protos.size > 1) out.push({ form: f, list: g.list }); });
    return out;
  }
  function report(el, title, ch, cols, tot) {
    clear(el); el.hidden = false;
    el.appendChild(h("div", null, h("b", { text: title }), " " + ch + " of " + tot.toLocaleString() + " forms differ from the current dictionary. ", cols.length ? h("span", { class: "warn", text: cols.length + " pair" + (cols.length === 1 ? "" : "s") + " of different words now sound the same." }) : h("span", { class: "okmsg", text: "No two different words sound the same." })));
    if (cols.length) {
      var ul = h("ul");
      cols.slice(0, 30).forEach(function (c) {
        var li = h("li", null, h("b", { text: c.form }), ": ");
        c.list.slice(0, 4).forEach(function (e, i) { if (i) li.appendChild(document.createTextNode(", ")); li.appendChild(link("#/e/" + e.id, e.gloss)); });
        ul.appendChild(li);
      });
      el.appendChild(ul);
      if (cols.length > 30) el.appendChild(h("p", { class: "hint", text: "…and " + (cols.length - 30) + " more." }));
    }
  }
  function draftAnalysis() {
    var ch = 0, ents = RT[WS.active].entries;
    var cols = collisionsIn(ents, function (e) { var f = dEngine.derive(e.proto, dopts(e)).was; if (f !== e.was) ch++; return f; });
    return { changed: ch, cols: cols, total: ents.length };
  }
  function parseSplit(text) {
    var out = [], bad = null;
    text.split("\n").forEach(function (l) {
      l = l.trim(); if (!l || bad) return;
      var m = l.match(/^(\d+)\s*(?:[-–—]\s*\d+)?\s*[:,]?\s*(.+)$/);
      if (!m) { bad = "Write each line as: 26 Name"; return; }
      out.push({ rule: parseInt(m[1], 10), name: m[2].trim() });
    });
    if (bad) return { err: bad };
    for (var i = 0; i < out.length; i++) if (i && out[i].rule <= out[i - 1].rule) return { err: "Rule numbers must go up." };
    return { list: out };
  }
  function initSC() {
    $("sc-add").onclick = function () {
      var t = $("sc-text").value.trim(); if (!t) return;
      var err = checkRule(t); if (err) { toast(err); return; }
      draft.items.splice(insertAt(), 0, { t: "r", text: t, note: $("sc-note").value.trim(), on: true });
      $("sc-text").value = ""; $("sc-note").value = ""; refreshDraft(); toast("Rule added");
    };
    $("sc-addstage").onclick = function () {
      var c = draft.items.filter(function (x) { return x.t === "s"; }).length;
      draft.items.splice(insertAt(), 0, { t: "s", name: "Stage " + (c + 1), years: "" }); refreshDraft();
    };
    $("sc-setranges").onclick = function () {
      var re = /(\d+)\s*-\s*(\d+)/g, m, ends = [], s = $("sc-ranges").value;
      while ((m = re.exec(s))) ends.push(parseInt(m[2], 10));
      if (!ends.length) { toast("Write ranges like 1-5, 6-10"); return; }
      var rules = draft.items.filter(function (x) { return x.t === "r"; }), out = [], n = 0, k = 0;
      ends.sort(function (a, b) { return a - b; });
      rules.forEach(function (r) { out.push(r); if (r.on) { n++; if (ends.indexOf(n) >= 0) { k++; out.push({ t: "s", name: "Stage " + k, years: "" }); } } });
      draft.items = out; refreshDraft(); toast(k + " stage break" + (k === 1 ? "" : "s") + " set");
    };
    $("sc-pasteadd").onclick = function () {
      var lines = $("sc-paste").value.split("\n").map(function (x) { return x.trim(); }).filter(Boolean), at = insertAt(), ok = 0, bad = 0;
      lines.forEach(function (l) { if (checkRule(l)) { bad++; return; } draft.items.splice(at++, 0, { t: "r", text: l, note: "", on: true }); ok++; });
      $("sc-paste").value = ""; refreshDraft(); toast(ok + " added" + (bad ? ", " + bad + " skipped (errors)" : ""));
    };
    $("sc-dosplit").onclick = function () {
      var L = activeL(); if (!canEdit(L)) return;
      if (dirty()) { toast("Apply or discard your changes first"); return; }
      var p = parseSplit($("sc-split").value); if (p.err) { toast(p.err); return; }
      if (!p.list.length) { toast("Add at least one line"); return; }
      var tot = RT[L.id].eng.ruleCount;
      if (p.list[p.list.length - 1].rule > tot || p.list[0].rule < 1) { toast("Rule numbers must be between 1 and " + tot); return; }
      var cur = L, off = 0, names = [];
      p.list.forEach(function (x) { var after = x.rule - 1 - off; cur = splitLang(cur, after, x.name, "move", {}); off += after; names.push(x.name); });
      draft = null; $("sc-split").value = ""; toast("Created " + names.join(", ")); location.hash = "#/langs";
    };
    $("sc-ftable").onclick = function () { var b = $("sc-ftout"); if (!b.hidden) { b.hidden = true; return; } b.hidden = false; drawFeatureTable(b); };
    [["sc-classes", "classes"], ["sc-input", "input"], ["sc-roman", "roman"], ["sc-ipa", "ipa"], ["sc-features", "features"]].forEach(function (p) { $(p[0]).addEventListener("change", function (e) { draft[p[1]] = e.target.value; refreshDraft(); }); });
    $("sc-stress").onchange = function (e) { draft.stress = e.target.value; refreshDraft(); };
    $("sc-syll").oninput = function (e) { draft.syll = e.target.value.replace(/\s+/g, ""); markDirty(); };
    $("sc-check").onclick = function () { BENCH.result = benchAnalyse(); fillRuleCounts(); BENCH.tab = "lex"; renderBench(); $("sc-bench").scrollIntoView({ block: "nearest" }); };
    $("sc-apply").onclick = function () {
      if (dEngine.errors.length) { toast("Fix the rules marked in red first"); return; }
      var L = activeL(); if (!canEdit(L)) return;
      var r = draftAnalysis(); L.cfg = clone(draft); if (!saveWS()) return; rebuildOne(L);
      report($("sc-report"), "Applied.", r.changed, r.cols, r.total); markDirty(); refreshDraft(); toast("Lexicon re-evolved");
    };
    $("sc-discard").onclick = function () { draft = null; openSC(); toast("Changes discarded"); };
    var rs = $("sc-reset");
    rs.onclick = function () {
      if (rs.getAttribute("data-c") !== "1") { rs.setAttribute("data-c", "1"); rs.textContent = "Tap again to confirm"; setTimeout(function () { rs.removeAttribute("data-c"); rs.textContent = "Clear / reset the rules"; }, 3500); return; }
      rs.removeAttribute("data-c"); rs.textContent = "Clear / reset the rules";
      var L = activeL();
      draft = clone(L.cfg); draft.items = [];
      openSC(); toast("Loaded. Press Apply to use it.");
    };
  }

  /* ---------- splitting languages ---------- */
  function shiftText(t, dy) {
    var m = String(t || "").match(/^\s*(-?\d+(?:\.\d+)?)\s*[–—-]\s*(-?\d+(?:\.\d+)?)\s*$/);
    if (!m) { m = String(t || "").match(/^\s*(-?\d+(?:\.\d+)?)\s*$/); if (!m) return { text: t, end: null }; var e1 = parseFloat(m[1]) - dy; return { text: String(Math.max(0, e1)), end: e1 }; }
    var a = Math.max(0, parseFloat(m[1]) - dy), b = parseFloat(m[2]) - dy;
    return { text: yr(a) + "–" + yr(b), end: b };
  }
  function shiftItems(items, dy) {
    var out = [];
    clone(items).forEach(function (it) {
      if (it.t === "s") { var s = shiftText(it.years, dy); if (s.end !== null && s.end <= 0) return; it.years = s.text; }
      out.push(it);
    });
    return out;
  }
  function splitLang(P, N, name, mode, extra) {
    extra = extra || {};
    var rt = RT[P.id], eng = rt.eng; N = Math.max(0, Math.min(N, eng.ruleCount));
    var splitYear = N ? eng.dateOfRule(N) : 0, idxN = -1;
    eng.items.forEach(function (it) { if (it.t === "r" && it.n === N) idxN = it.idx; });
    var items = P.cfg.items, cut = idxN + 1, head, tail;
    var nxt = items[cut], partial = false;
    if (nxt && nxt.t === "s") { head = items.slice(0, cut + 1); tail = items.slice(cut + 1); }
    else {
      head = items.slice(0, cut); tail = items.slice(cut);
      for (var i = cut; i < items.length; i++) if (items[i].t === "s") {
        var m = eng.items.filter(function (x) { return x.t === "s" && x.idx === i; })[0];
        if (m && N > 0) head.push({ t: "s", name: items[i].name, years: yr(m.start) + "–" + yr(splitYear) });
        break;
      }
    }
    var words = [], pm = new Map();
    rt.entries.forEach(function (e) {
      if ((e.entry || 0) > splitYear) return;
      var f = eng.derive(e.proto, dopts(e, { uptoRule: N })).form;
      if (!pm.has(e.proto)) pm.set(e.proto, f);
      words.push({ e: e, f: f });
    });
    var recs = words.map(function (x) {
      var e = x.e;
      var parts = e.parts.map(function (p) { return [p[0], pm.has(p[1]) ? pm.get(p[1]) : eng.derive(p[1], { uptoRule: N }).form]; });
      return { uid: uid() + Math.random().toString(36).slice(2, 5), proto: x.f, raw: true, entry: 0, pos: e.pos, gloss: e.gloss, note: e.note, how: e.how, parts: parts, inh: true, f: Object.keys(e.f || {}).length ? clone(e.f) : undefined, hist: (e.hist || []).filter(function (ev) { return ev.y <= P.start + splitYear; }), from: { lang: P.id, id: e.id, year: splitYear, rule: N } };
    });
    var C = {
      id: newLangId(name), name: name, fam: extra.fam !== undefined ? extra.fam : P.fam, start: P.start + splitYear, note: extra.note || "",
      lbl: { a: extra.lblA || "Early " + name, b: extra.lblB || name },
      pos: clone(P.pos || []), fields: clone(P.fields || []), cfg: { classes: P.cfg.classes, stress: P.cfg.stress, syll: P.cfg.syll || "", input: P.cfg.input, roman: P.cfg.roman, ipa: P.cfg.ipa, features: P.cfg.features || "", items: mode === "none" ? [] : shiftItems(tail, splitYear) },
      words: recs, parent: { id: P.id, year: splitYear, rule: N }, paradigms: clone(P.paradigms || [])
    };
    if (mode === "move" && !P.pub) P.cfg.items = head;
    var at = WS.langs.indexOf(P); WS.langs.splice(at + 1, 0, C);
    saveWS(); rebuildAll();
    return C;
  }

  /* ---------- languages: list, timeline ---------- */
  function stageAt(rt, rel) {
    var ms = rt.eng.items.filter(function (x) { return x.t === "s"; });
    for (var i = 0; i < ms.length; i++) if (rel >= ms[i].start && rel < ms[i].end) return ms[i].name;
    return rel >= rt.eng.span ? (rt.eng.span > 0 ? "latest form" : "no dated stages") : "early";
  }
  function timeline() {
    var langs = WS.langs, lo = Infinity, hi = -Infinity;
    langs.forEach(function (L) { var sp = RT[L.id].eng.span; lo = Math.min(lo, L.start); hi = Math.max(hi, L.start + sp); });
    if (!isFinite(lo)) { lo = 0; hi = 1; } if (hi <= lo) hi = lo + 1;
    var box = h("div", { class: "card" }), rows = h("div", { class: "tl" }), info = h("div", { class: "hint" });
    var rg = h("input", { type: "range", min: lo, max: hi, step: 1, value: lo, "aria-label": "Year" }), marks = [];
    langs.forEach(function (L) {
      var sp = RT[L.id].eng.span, left = (L.start - lo) / (hi - lo) * 100, w = Math.max(1.5, sp / (hi - lo) * 100);
      var b = h("b"), bar = h("div", { class: "tlbar" }, h("i", { class: L.id === WS.active ? "act" : null, style: "left:" + left + "%;width:" + w + "%" }), b);
      marks.push({ L: L, b: b });
      rows.appendChild(h("div", { class: "tlrow" }, h("span", { class: "n", text: L.name }), bar));
    });
    function draw() {
      var y = parseFloat(rg.value), lines = [];
      marks.forEach(function (m) { m.b.style.left = ((y - lo) / (hi - lo) * 100) + "%"; });
      langs.forEach(function (L) { var rel = y - L.start; lines.push(L.name + ": " + (rel < 0 ? "not yet begun" : stageAt(RT[L.id], rel))); });
      info.textContent = "Year " + yr(y) + " — " + lines.join(" · ");
    }
    rg.oninput = draw; draw();
    box.appendChild(h("b", { text: "Timeline" })); box.appendChild(rows);
    box.appendChild(h("div", { class: "tlaxis" }, h("span", { text: yr(lo) }), h("span", { text: yr(hi) })));
    box.appendChild(rg); box.appendChild(info);
    return box;
  }
  /* ---------- the family graph: descent, borrowing and user-defined relationships ---------- */
  var REL_TYPES = ["contact", "dialect continuum", "shared ancestry", "convergence", "areal (Sprachbund)", "substrate", "superstrate", "adstrate", "mixed origin", "calque source", "hypothetical link"];
  var GW = 176, GH = 50;
  function svgEl(tag, attrs, kids) {
    var e = document.createElementNS("http://www.w3.org/2000/svg", tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { if (attrs[k] != null) e.setAttribute(k, attrs[k]); });
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return e;
  }
  function langDepth(L) { var d = 0, P = L, guard = 0; while (P && P.parent && guard++ < 50) { P = getLang(P.parent.id); if (P) d++; } return d; }
  /* automatic layout, layered: a language sits one column right of everything it descends from or borrows from;
     within a column, languages are grouped by family and ordered by where their sources sit, to keep lines from crossing */
  function autoLayout() {
    var ids = WS.langs.map(function (L) { return L.id; }), preds = {}, rank = {};
    ids.forEach(function (id) { preds[id] = []; rank[id] = 0; });
    WS.langs.forEach(function (L) { if (L.parent && preds[L.parent.id]) preds[L.id].push(L.parent.id); });
    borrowEdges().forEach(function (e) { if (preds[e.b] && preds[e.a] && preds[e.b].indexOf(e.a) < 0) preds[e.b].push(e.a); });
    for (var it = 0; it < ids.length; it++) {   // longest path; cycles (mutual borrowing) simply stop growing
      var ch = false;
      ids.forEach(function (id) { preds[id].forEach(function (p) { if (rank[p] + 1 > rank[id] && rank[p] + 1 <= ids.length) { rank[id] = rank[p] + 1; ch = true; } }); });
      if (!ch) break;
    }
    var famIx = {}; WS.families.forEach(function (f, i) { famIx[f.id] = i; });
    var cols = []; ids.forEach(function (id) { (cols[rank[id]] = cols[rank[id]] || []).push(id); });
    var row = {}, pos = {}, maxH = 0;
    cols.forEach(function (col) {
      if (!col) return;
      col.sort(function (x, y) {
        var X = getLang(x), Y = getLang(y), fx = famIx[X.fam] != null ? famIx[X.fam] : 999, fy = famIx[Y.fam] != null ? famIx[Y.fam] : 999;
        var bx = preds[x].length ? preds[x].reduce(function (s, p) { return s + (row[p] || 0); }, 0) / preds[x].length : 0;
        var by = preds[y].length ? preds[y].reduce(function (s, p) { return s + (row[p] || 0); }, 0) / preds[y].length : 0;
        return (bx - by) || (fx - fy) || ids.indexOf(x) - ids.indexOf(y);
      });
      col.forEach(function (id, i) { row[id] = i; });
      maxH = Math.max(maxH, col.length);
    });
    cols.forEach(function (col, c) {
      if (!col) return;
      var off = (maxH - col.length) * (GH + 22) / 2;
      col.forEach(function (id, i) { pos[id] = { x: 30 + c * (GW + 110), y: 24 + off + i * (GH + 22) }; });
    });
    return { pos: pos };
  }
  function famColor(L) { var f = getFam(L.fam); return f ? relColor("fam:" + f.id) : "transparent"; }
  function borrowEdges() {
    var m = {};
    WS.langs.forEach(function (L) { (L.words || []).forEach(function (w) { if (w.from && !w.inh && w.from.lang && w.from.lang !== L.id && getLang(w.from.lang)) {   // inherited words are descent, not borrowing
           var k = w.from.lang + ">" + L.id; m[k] = (m[k] || 0) + 1; } }); });
    return Object.keys(m).map(function (k) { var ab = k.split(">"); return { a: ab[0], b: ab[1], n: m[k] }; });
  }
  function relColor(t) { var hsh = 0; for (var i = 0; i < t.length; i++) hsh = (hsh * 31 + t.charCodeAt(i)) >>> 0; return ["#7a5a2f", "#2f6b5a", "#6a3f7a", "#7a2f45", "#3f5f7a", "#5a6b2f"][hsh % 6]; }
  function familyGraph(ro) {
    var auto = autoLayout(), lay = WS.layout || {}, pos = {};
    WS.langs.forEach(function (L) { pos[L.id] = lay[L.id] ? { x: lay[L.id].x, y: lay[L.id].y } : auto.pos[L.id] || { x: 40, y: 40 }; });
    var wrap = h("div", { class: "fg" }), svg = svgEl("svg", { class: "fg-svg", role: "img", "aria-label": "Language family graph" });
    var defs = svgEl("defs");
    [["d", "var(--ink)"], ["l", "var(--teal)"], ["r", "#7a7d82"]].forEach(function (m) {
      defs.appendChild(svgEl("marker", { id: "fg-a-" + m[0], viewBox: "0 0 10 10", refX: "9", refY: "5", markerWidth: "5", markerHeight: "5", orient: "auto-start-reverse" }, [svgEl("path", { d: "M0,0 L10,5 L0,10 z", style: "fill:" + m[1] })]));
    });
    svg.appendChild(defs);
    var gBands = svgEl("g"), gEdges = svgEl("g"), gNodes = svgEl("g");
    svg.appendChild(gBands); svg.appendChild(gEdges); svg.appendChild(gNodes);
    var hasManual = Object.keys(lay).some(function (k) { return getLang(k); });
    function border(a, b) {   // where the segment from a's centre toward b leaves a's box
      var cx = a.x + GW / 2, cy = a.y + GH / 2, dx = b.x + GW / 2 - cx, dy = b.y + GH / 2 - cy;
      if (!dx && !dy) return { x: cx, y: cy };
      var t = Math.min(dx ? (GW / 2 + 3) / Math.abs(dx) : Infinity, dy ? (GH / 2 + 3) / Math.abs(dy) : Infinity);
      return { x: cx + dx * t, y: cy + dy * t };
    }
    var edges = [];
    WS.langs.forEach(function (L) { if (L.parent && getLang(L.parent.id)) edges.push({ a: L.parent.id, b: L.id, kind: "d", label: "after rule " + L.parent.rule, dir: true }); });
    borrowEdges().forEach(function (e) { edges.push({ a: e.a, b: e.b, kind: "l", label: e.n + (e.n === 1 ? " loan" : " loans"), dir: true }); });
    (WS.links || []).forEach(function (r) { if (getLang(r.a) && getLang(r.b)) edges.push({ a: r.a, b: r.b, kind: "r", label: r.type, dir: r.dir, col: relColor(r.type), rel: r }); });
    var pairCount = {};
    function fwd(e) { return e.kind !== "r" && pos[e.b].x > pos[e.a].x + GW * 0.6; }
    function drawEdges() {
      while (gEdges.firstChild) gEdges.removeChild(gEdges.firstChild);
      pairCount = {};
      // forward edges fan out from the right side of the source and into the left side of the target, ordered to avoid crossings
      var ins = {}, outs = {};
      edges.forEach(function (e) { if (!pos[e.a] || !pos[e.b] || !fwd(e)) return; (ins[e.b] = ins[e.b] || []).push(e); (outs[e.a] = outs[e.a] || []).push(e); });
      Object.keys(ins).forEach(function (k) { ins[k].sort(function (x, y) { return pos[x.a].y - pos[y.a].y; }).forEach(function (e, i, arr) { e.ty = pos[k].y + GH * (i + 1) / (arr.length + 1); }); });
      Object.keys(outs).forEach(function (k) { outs[k].sort(function (x, y) { return pos[x.b].y - pos[y.b].y; }).forEach(function (e, i, arr) { e.sy = pos[k].y + GH * (i + 1) / (arr.length + 1); }); });
      edges.forEach(function (e) {
        var A = pos[e.a], B = pos[e.b]; if (!A || !B) return;
        var key = [e.a, e.b].sort().join("|"), n = pairCount[key] = (pairCount[key] || 0) + 1;
        var p1 = border(A, B), p2 = border(B, A), mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2;
        var dx = p2.x - p1.x, dy = p2.y - p1.y, len = Math.sqrt(dx * dx + dy * dy) || 1, bend = e.kind === "d" ? 0 : (n % 2 ? 1 : -1) * (18 + 14 * Math.floor((n - 1) / 2)) * (e.kind === "l" ? 1 : 1.4);
        var cx = mx - dy / len * bend, cy = my + dx / len * bend;
        var d;
        var isF = fwd(e);
        if (isF) { var sx = A.x + GW, sy = e.sy, tx = B.x - 3, ty = e.ty, k = (tx - sx) / 2; d = "M" + sx + "," + sy + " C" + (sx + k) + "," + sy + " " + (tx - k) + "," + ty + " " + tx + "," + ty; cx = (sx + tx) / 2; cy = (sy + ty) / 2; }
        else d = "M" + p1.x + "," + p1.y + " Q" + cx + "," + cy + " " + p2.x + "," + p2.y;
        var path = svgEl("path", { d: d, class: "fg-e fg-" + e.kind, "marker-end": e.dir ? "url(#fg-a-" + e.kind + ")" : null, style: e.col ? "stroke:" + e.col : null });
        var lx = isF ? sx + (tx - sx) * 0.3 : (mx + cx) / 2, ly = isF ? sy + (ty - sy) * 0.3 - 1 : (my + cy) / 2;
        var lab = svgEl("text", { x: lx, y: ly - 4, class: "fg-el fg-el-" + e.kind, style: e.col ? "fill:" + e.col : null, "text-anchor": "middle" }, [e.label]);
        var g = svgEl("g", { class: "fg-eg" }, [path, lab]);
        if (e.rel && e.rel.note) g.appendChild(svgEl("title", null, [e.rel.type + ": " + e.rel.note]));
        gEdges.appendChild(g);
      });
    }
    var nodeEls = {};
    WS.langs.forEach(function (L) {
      var p = pos[L.id], rt = RT[L.id], n = rt ? rt.entries.filter(function (e) { return e.lang === L.id; }).length : 0;
      var sub = [L.kind || null, n.toLocaleString() + " entries"].filter(Boolean).join(" · ");
      var g = svgEl("g", { class: "fg-n" + (L.id === WS.active ? " cur" : "") + (L.pub ? " pub" : ""), transform: "translate(" + p.x + "," + p.y + ")", tabindex: "0", role: "link", "aria-label": L.name + ", " + sub }, [
        svgEl("rect", { width: GW, height: GH, rx: 6 }),
        svgEl("rect", { class: "fg-stripe", x: 0.5, y: 6, width: 3, height: GH - 12, rx: 1.5, style: "fill:" + famColor(L) }),
        svgEl("text", { x: 12, y: 21, class: "fg-nm" }, [L.name.length > 24 ? L.name.slice(0, 23) + "…" : L.name]),
        svgEl("text", { x: 12, y: 38, class: "fg-sub" }, [sub.length > 32 ? sub.slice(0, 31) + "…" : sub]),
        svgEl("title", null, [L.name + (getFam(L.fam) ? " (" + getFam(L.fam).name + ")" : "") + (L.note ? " — " + L.note.slice(0, 200) : "")])
      ]);
      nodeEls[L.id] = g;
      g.addEventListener("keydown", function (ev) { if (ev.key === "Enter") location.hash = "#/lang/" + L.id; });
      var drag = null;
      g.addEventListener("pointerdown", function (ev) {
        if (ev.button !== 0) return;
        var m = svg.getScreenCTM(); if (!m) return;
        var pt = { x: (ev.clientX - m.e) / m.a, y: (ev.clientY - m.f) / m.d };
        drag = { ox: pt.x - pos[L.id].x, oy: pt.y - pos[L.id].y, sx: ev.clientX, sy: ev.clientY, moved: false };
        try { g.setPointerCapture(ev.pointerId); } catch (x) {}
      });
      g.addEventListener("pointermove", function (ev) {
        if (!drag) return;
        if (!drag.moved && Math.abs(ev.clientX - drag.sx) + Math.abs(ev.clientY - drag.sy) < 5) return;
        if (ro) return;
        drag.moved = true; g.classList.add("drag");
        var m = svg.getScreenCTM(), x = (ev.clientX - m.e) / m.a - drag.ox, y = (ev.clientY - m.f) / m.d - drag.oy;
        pos[L.id] = { x: Math.max(0, Math.round(x / 2) * 2), y: Math.max(0, Math.round(y / 2) * 2) };
        g.setAttribute("transform", "translate(" + pos[L.id].x + "," + pos[L.id].y + ")"); drawEdges();
      });
      g.addEventListener("pointerup", function () {
        if (!drag) return; var was = drag; drag = null; g.classList.remove("drag");
        if (!was.moved) { location.hash = "#/lang/" + L.id; return; }
        // the first manual move freezes the whole automatic layout, so nothing else jumps
        var next = {}; WS.langs.forEach(function (x) { if (!x.pub) next[x.id] = { x: pos[x.id].x, y: pos[x.id].y }; });
        WS.layout = next; saveWS(); fit();
      });
      gNodes.appendChild(g);
    });
    function fit() {
      var mx = 0, my = 0; WS.langs.forEach(function (L) { mx = Math.max(mx, pos[L.id].x + GW); my = Math.max(my, pos[L.id].y + GH); });
      svg.setAttribute("viewBox", "0 0 " + (mx + 60) + " " + (my + 40)); svg.setAttribute("width", mx + 60); svg.setAttribute("height", my + 40);
    }
    drawEdges(); fit();
    // toolbar and legend
    var bar = h("div", { class: "fg-bar" },
      h("span", { class: "fg-key" }, h("i", { class: "k-d" }), "Descent"),
      h("span", { class: "fg-key" }, h("i", { class: "k-l" }), "Borrowing (from loanword records)"),
      h("span", { class: "fg-key" }, h("i", { class: "k-r" }), "Other relationships"),
      h("span", { class: "fg-sp" }),
      !ro && hasManual ? h("button", { class: "btn small", type: "button", text: "Reset layout", onclick: function () { WS.layout = {}; saveWS(); renderLangs(); } }) : null,
      !ro ? h("button", { class: "btn small", type: "button", text: "Add relationship", onclick: function () { form.hidden = !form.hidden; if (!form.hidden) selA.focus(); } }) : null);
    var opts = function () { return WS.langs.map(function (L) { return h("option", { value: L.id, text: L.name }); }); };
    var selA = h("select", { class: "inp", "aria-label": "From" }, opts()), selB = h("select", { class: "inp", "aria-label": "To" }, opts());
    if (WS.langs[1]) selB.value = WS.langs[1].id;
    var typ = h("input", { class: "inp", list: "reltypes", placeholder: "Type, e.g. contact", "aria-label": "Relationship type", maxlength: "40" });
    var dirc = h("input", { type: "checkbox" }), note = h("input", { class: "inp", placeholder: "Note (optional)", "aria-label": "Note", maxlength: "500" });
    var form = h("div", { class: "fg-form", hidden: true },
      h("datalist", { id: "reltypes" }, REL_TYPES.map(function (t) { return h("option", { value: t }); })),
      h("label", null, h("span", { text: "From" }), selA), h("label", null, h("span", { text: "To" }), selB),
      h("label", null, h("span", { text: "Type" }), typ), h("label", { class: "fg-chk" }, dirc, h("span", { text: "Directed" })),
      h("label", { class: "fg-note" }, h("span", { text: "Note" }), note),
      h("button", { class: "btn primary small", type: "button", text: "Add", onclick: function () {
        if (selA.value === selB.value) { toast("Choose two different languages"); return; }
        var t = typ.value.trim(); if (!t) { toast("Name the type of relationship"); typ.focus(); return; }
        WS.links = (WS.links || []).concat([{ id: "r" + Date.now().toString(36), a: selA.value, b: selB.value, type: t.slice(0, 40), note: note.value.trim().slice(0, 500), dir: dirc.checked }]);
        saveWS(); renderLangs(); toast("Relationship added");
      } }));
    wrap.appendChild(bar); wrap.appendChild(form);
    wrap.appendChild(h("div", { class: "fg-canvas" }, svg));
    var famsUsed = WS.families.filter(function (f) { return WS.langs.some(function (L) { return L.fam === f.id; }); });
    if (famsUsed.length) wrap.appendChild(h("div", { class: "fg-fams" }, h("b", { text: "Families" }), famsUsed.map(function (f) { return h("span", null, h("i", { style: "background:" + relColor("fam:" + f.id) }), f.name); })));
    wrap.appendChild(h("p", { class: "fg-hint", text: ro ? "Select a language to open it." : "Select a language to open it. Drag to rearrange; the layout is saved with the project." }));
    // the relationships as a table, so they can be read and removed precisely
    var rels = (WS.links || []).filter(function (r) { return getLang(r.a) && getLang(r.b); });
    if (rels.length) {
      var tb = h("tbody");
      rels.forEach(function (r) {
        tb.appendChild(h("tr", null, h("td", null, link("#/lang/" + r.a, getLang(r.a).name)), h("td", { class: "fg-arrow", text: r.dir ? "→" : "↔" }), h("td", null, link("#/lang/" + r.b, getLang(r.b).name)),
          h("td", null, h("span", { class: "fg-type", style: "color:" + relColor(r.type), text: r.type })), h("td", { class: "fg-dim", text: r.note || "" }),
          h("td", { class: "rnum" }, ro ? null : h("button", { class: "btn small ghost", type: "button", text: "Remove", onclick: function (ev) {
            var b = ev.target; if (b.getAttribute("data-c") !== "1") { b.setAttribute("data-c", "1"); b.textContent = "Click again"; return; }
            WS.links = WS.links.filter(function (x) { return x !== r; }); saveWS(); renderLangs();
          } }))));
      });
      wrap.appendChild(h("table", { class: "dtable fg-rels" }, h("thead", null, h("tr", null, h("th", { text: "From" }), h("th"), h("th", { text: "To" }), h("th", { text: "Relationship" }), h("th", { text: "Note" }), h("th"))), tb));
    }
    return wrap;
  }
  function langRows(L, famKey, depth, tb) {
    var rt = RT[L.id], sp = rt.eng.span, own = rt.entries.filter(function (e) { return e.lang === L.id; }).length;
    tb.appendChild(h("tr", { class: L.id === WS.active ? "cur" : null },
      h("td", null, h("span", { class: "lt-ind", style: "padding-left:" + depth * 18 + "px" }, depth ? h("span", { class: "lt-br", text: "└ " }) : null, link("#/lang/" + L.id, L.name)), L.id === WS.active ? h("span", { class: "badge", text: "current" }) : null),
      h("td", { class: "fg-dim", text: L.kind || "" }),
      h("td", { class: "fg-dim", text: yr(L.start) + (sp ? "–" + yr(L.start + sp) : "") }),
      h("td", { class: "rnum", text: own.toLocaleString() }),
      h("td", { class: "rnum", text: String(rt.eng.ruleCount) }),
      h("td", { class: "fg-dim", text: L.parent && getLang(L.parent.id) ? "after rule " + L.parent.rule + " of " + getLang(L.parent.id).name : "" })));
    WS.langs.filter(function (c) { return c.parent && c.parent.id === L.id && (getFam(c.fam) ? c.fam : "") === famKey; }).forEach(function (c) { langRows(c, famKey, depth + 1, tb); });
  }
  function renderLangs() {
    var v = clear($("v-langs"));
    v.appendChild(h("div", { class: "pagehead" }, h("h2", { text: "Languages and family" })));
    v.appendChild(h("div", { class: "inline" }, h("a", { class: "btn primary", href: "#/newlang", text: "New language" }), h("a", { class: "btn", href: "#/borrow", text: "Borrow a word" }), h("button", { class: "btn", type: "button", text: "New family", onclick: function () { fform.hidden = !fform.hidden; } })));
    var fname = h("input", { class: "inp", placeholder: "Family name", autocomplete: "off" });
    var fform = h("div", { class: "card", hidden: true }, fname, h("div", { class: "inline" }, h("button", { class: "btn primary", type: "button", text: "Create family", onclick: function () {
      var n = fname.value.trim(); if (!n) { toast("Give the family a name"); return; }
      WS.families.push({ id: newFamId(n), name: n, note: "" }); saveWS(); renderLangs(); toast("Family created");
    } })));
    v.appendChild(fform);
    if (!WS.langs.length) {
      v.appendChild(h("div", { class: "card emptycard" }, h("p", { text: "You have no languages yet." }), h("div", { class: "inline" }, link("#/newlang", "Create a language", "btn primary"), h("button", { class: "btn", type: "button", text: "Add the example", onclick: addExample }))));
      return;
    }
    var roNow = !!(window.GlossoCloud && window.GlossoCloud.readOnly);
    v.appendChild(familyGraph(roNow));
    v.appendChild(timeline());
    var keys = WS.families.map(function (f) { return f.id; });
    if (WS.langs.some(function (L) { return !L.fam || !getFam(L.fam); })) keys.push("");
    keys.forEach(function (k) {
      var fam = getFam(k), inFam = WS.langs.filter(function (L) { return (getFam(L.fam) ? L.fam : "") === k; });
      var head = h("div", { class: "famhead" }, h("h3", { text: fam ? fam.name : "No family" }));
      if (fam && !fam.pub) head.appendChild(h("button", { class: "btn small", type: "button", text: "Edit", onclick: function () { ed.hidden = !ed.hidden; } }));
      v.appendChild(head);
      if (fam) {
        var nm = h("input", { class: "inp", value: fam.name, "aria-label": "Family name" }), nt = h("textarea", { class: "inp", rows: 2, "aria-label": "Notes", text: fam.note || "" });
        var ed = h("div", { class: "card", hidden: true }, nm, nt, h("div", { class: "inline" },
          h("button", { class: "btn primary", type: "button", text: "Save", onclick: function () { fam.name = nm.value.trim() || fam.name; fam.note = nt.value; saveWS(); renderHeader(); renderLangs(); } }),
          h("button", { class: "btn danger", type: "button", text: "Delete family", onclick: function (ev) {
            var b = ev.target; if (b.getAttribute("data-c") !== "1") { b.setAttribute("data-c", "1"); b.textContent = "Tap again (languages are kept)"; return; }
            WS.langs.forEach(function (L) { if (L.fam === fam.id) L.fam = ""; }); WS.families = WS.families.filter(function (f) { return f !== fam; }); saveWS(); renderHeader(); renderLangs();
          } })));
        v.appendChild(ed);
        if (fam.note) v.appendChild(h("p", { class: "hint", text: fam.note }));
      }
      var roots = inFam.filter(function (L) { var P = L.parent && getLang(L.parent.id); return !P || (P.fam || "") !== k; });
      if (!roots.length) v.appendChild(h("p", { class: "hint", text: "No languages yet." }));
      if (roots.length) {
        var tb = h("tbody");
        roots.forEach(function (L) { langRows(L, k, 0, tb); });
        v.appendChild(h("table", { class: "dtable langtable" }, h("thead", null, h("tr", null, h("th", { text: "Language" }), h("th", { text: "Classification" }), h("th", { text: "Period" }), h("th", { class: "rnum", text: "Entries" }), h("th", { class: "rnum", text: "Rules" }), h("th", { text: "Split" }))), tb));
      }
    });
  }
  /* ---------- language overview: the front page of a language's workspace ---------- */
  function inventoryOf(L) {
    var cl = RT[L.id] ? RT[L.id].eng.classes : {}, low = function (a) { return Array.from(new Set((a || []).filter(function (x) { return x === x.toLowerCase(); }))); };
    return { C: low(cl.C), V: low(cl.V) };
  }
  /* a sound's IPA: the language's own ipa mapping first (č > tʃ), then the built-in ligatures */
  function ipaOf(L, sym) {
    var P = window.GlossoPhono, m = parsePairsText(L.cfg.ipa).filter(function (p) { return p[0] === sym; })[0];
    return m ? m[1] : (P && P.IPA[sym]) || sym;
  }
  /* the chart symbol a sound sits under: ʧ for č when the language says č is tʃ */
  function chartSym(L, sym) {
    var P = window.GlossoPhono, ip = ipaOf(L, sym), rev = { "tʃ": "ʧ", "dʒ": "ʤ", "ts": "ʦ", "dz": "ʣ" };
    if (rev[ip]) return rev[ip];
    return Array.from(ip).length === 1 ? ip : sym;
  }
  function panel(title, href, linkText, body) {
    return h("section", { class: "opanel" }, h("div", { class: "ophead" }, h("h3", { text: title }), href ? link(href, linkText || "Open", "olink") : null), body);
  }
  /* the language page is the Overview of that language's workspace; redraw whichever is showing */
  function renderLang(id) {
    if (currentView === "grammar") renderGrammar(); else if (currentView === "overview") renderOverview();
  }
  function renderOverview() { renderOverviewInto(clear($("v-overview")), activeL(), true); }
  function renderOverviewInto(v, L, isActive) {
    if (!L) { v.appendChild(h("div", { class: "empty", text: "That language no longer exists." })); return; }
    var rt = RT[L.id], lb = lab(L), fam = getFam(L.fam), P = L.parent && getLang(L.parent.id);
    var own = rt.entries.filter(function (e) { return e.lang === L.id; });
    var rules = (L.cfg.items || []).filter(function (it) { return it.t === "r"; }).length;
    var kids = WS.langs.filter(function (c) { return c.parent && c.parent.id === L.id; }).sort(function (a, b) { return a.parent.rule - b.parent.rule; });
    if (!isActive) v.appendChild(h("nav", { class: "crumbs", "aria-label": "Breadcrumb" }, link("#/langs", "Languages"), h("span", { text: "/" }), h("span", { text: L.name })));
    // header
    var sub = [L.kind || null, fam ? fam.name : null].filter(Boolean).join(" · ");
    var acts = h("div", { class: "oacts" });
    if (!isActive) acts.appendChild(h("button", { class: "btn primary", type: "button", text: "Open workspace", onclick: function () { setActive(L.id); location.hash = "#/overview"; } }));
    else if (!L.pub) acts.appendChild(h("a", { class: "btn primary", href: "#/add", text: "New entry" }));
    if (!L.pub) acts.appendChild(h("a", { class: "btn", href: "#/editlang/" + L.id, text: "Edit details" }));
    else if (!window.GlossoCloud) acts.appendChild(h("button", { class: "btn", type: "button", text: "Make my own copy", onclick: function () { copyLang(L); } }));
    v.appendChild(h("header", { class: "ohead" }, langTile(L, "lg"), h("div", { class: "ohtxt" }, h("h2", { text: L.name }), sub ? h("p", { class: "osub", text: sub }) : null), acts));
    if (L.note) v.appendChild(h("p", { class: "onote", text: L.note }));
    else if (!L.pub) v.appendChild(h("p", { class: "onote empty" }, "No description yet. ", link("#/editlang/" + L.id, "Add one")));
    if (L.pub) v.appendChild(h("p", { class: "hint", text: window.GlossoCloud ? "You can view this project: browse, learn and export it. To change it, ask the owner to make you an editor." : "This language is published on this site and can't be changed." }));
    // key figures
    var roots = own.filter(function (e) { return e.how === "root"; }).length;
    // the language's record: what it is, where it sits, what it holds
    var sheet = h("dl", { class: "osheet" }), stagesN = (L.cfg.items || []).filter(function (it) { return it.t === "s"; }).map(function (it) { return it.name; });
    function prop(k, val) { sheet.appendChild(h("div", { class: "os-row" }, h("dt", { text: k }), h("dd", null, val == null || val === "" ? h("span", { class: "os-none", text: "—" }) : val))); }
    // free-text properties, edited in place; suggestions only, never a fixed list
    function editable(key, placeholder, sugg) {
      var shown = h("span", { class: key === "native" ? "os-native" : null, text: L[key] || "" });
      if (L.pub || (window.GlossoCloud && window.GlossoCloud.readOnly)) return L[key] ? shown : null;
      var btn = h("button", { class: "os-edit" + (key === "native" ? " os-native" : ""), type: "button", title: "Edit", text: L[key] || "Set…", onclick: function () {
        var dlid = "dl-" + key, inp = h("input", { class: "inp sm", list: sugg ? dlid : null, value: L[key] || "", placeholder: placeholder, "aria-label": placeholder, maxlength: "60" });
        var dl = sugg ? h("datalist", { id: dlid }, sugg.map(function (k) { return h("option", { value: k }); })) : null;
        var fin = false;
        function done(save) { if (fin) return; fin = true; var v2 = inp.value.trim().slice(0, 60); if (save && v2 !== (L[key] || "")) { L[key] = v2; saveWS(); } setTimeout(function () { renderOverview(); renderHeader(); }, 0); }
        inp.onkeydown = function (e) { if (e.key === "Enter") done(true); else if (e.key === "Escape") done(false); };
        inp.onblur = function () { done(true); };
        btn.replaceWith(h("span", null, inp, dl)); inp.focus(); inp.select();
      } });
      return btn;
    }
    var kindEl = editable("kind", "e.g. proto-language", ["Proto-language", "Reconstructed language", "Constructed language", "A priori language", "A posteriori language", "Naturalistic language", "Engineered language", "Auxiliary language", "Fictional language", "Sign language", "Historical stage", "Daughter language", "Dialect", "Creole", "Mixed language", "Hypothetical language", "Experimental language", "Natural language"]);
    prop("Classification", kindEl);
    prop("Native name", editable("native", "The language's name for itself"));
    prop("Script", editable("script", "e.g. Latin alphabet", ["Latin alphabet", "Cyrillic", "Greek", "Arabic", "Hebrew", "Devanagari", "Hangul", "Kana", "Han characters", "Runic", "IPA only", "Invented script", "Unwritten", "Sign notation"]));
    prop("Family", fam ? fam.name : null);
    prop("Descends from", P ? h("span", null, link("#/lang/" + P.id, P.name), h("span", { class: "os-dim", text: " after rule " + L.parent.rule })) : null);
    prop("Daughters", kids.length ? h("span", null, kids.map(function (c, k) { return [k ? ", " : null, link("#/lang/" + c.id, c.name)]; })) : null);
    prop("Period", rt.eng.span ? "years " + yr(L.start) + "–" + yr(L.start + rt.eng.span) : "year " + yr(L.start));
    prop("Forms", lb.a !== lb.b ? lb.a + " → " + lb.b : lb.b);
    prop("Stages", stagesN.length ? stagesN.join(" → ") : null);
    prop("Entries", isActive ? link("#/dict", own.length.toLocaleString() + " (" + roots.toLocaleString() + " roots)") : own.length.toLocaleString());
    prop("Sound-change rules", isActive ? link("#/sc", String(rules)) : String(rules));
    prop("Grammar", isActive ? link("#/grammar", (L.grammar || []).length + " sections, " + (L.paradigms || []).length + " paradigms") : (L.grammar || []).length + " sections");
    v.appendChild(sheet);

    var grid = h("div", { class: "ogrid" });
    // phonology
    var inv = inventoryOf(L), ph = h("div");
    ph.appendChild(h("p", { class: "oline" }, h("b", { text: "Consonants " }), h("span", { class: "ipa", text: inv.C.length ? inv.C.map(function (c) { return ipaOf(L, c); }).join(" ") : "none" })));
    ph.appendChild(h("p", { class: "oline" }, h("b", { text: "Vowels " }), h("span", { class: "ipa", text: inv.V.length ? inv.V.map(function (c) { return ipaOf(L, c); }).join(" ") : "none" })));
    var stressName = { penult: "penultimate", final: "final", initial: "initial", antepenult: "antepenultimate" }[L.cfg.stress] || L.cfg.stress;
    ph.appendChild(h("p", { class: "oline" }, h("b", { text: "Syllables " }), h("span", { class: L.cfg.syll ? "mono" : "hint", text: L.cfg.syll || "not set" }), h("b", { text: "  Stress " }), h("span", { text: stressName })));
    grid.appendChild(panel("Phonology", isActive ? "#/phon" : null, "Phonology", ph));
    // history
    var hi = h("div");
    // the whole lineage: every ancestor with the point where the next language split off, then this language
    var chain = [], cur0 = L, guard = 0;
    while (cur0.parent && getLang(cur0.parent.id) && guard++ < 20) { var up = getLang(cur0.parent.id); chain.unshift({ L: up, rule: cur0.parent.rule, year: cur0.parent.year + up.start }); cur0 = up; }
    if (chain.length) {
      var lin = h("ol", { class: "lineage" });
      chain.forEach(function (c) { lin.appendChild(h("li", null, link("#/lang/" + c.L.id, c.L.name), h("span", { class: "meta", text: " · split after rule " + c.rule + ", year " + yr(c.year) }))); });
      lin.appendChild(h("li", { class: "here" }, h("b", { text: L.name })));
      hi.appendChild(h("div", { class: "oline" }, h("b", { text: "Lineage" }), lin));
      var sis = WS.langs.filter(function (c) { return c !== L && c.parent && L.parent && c.parent.id === L.parent.id; });
      if (sis.length) hi.appendChild(h("p", { class: "oline" }, h("b", { text: "Sisters " }), sis.map(function (c, k) { return [k ? ", " : null, link("#/lang/" + c.id, c.name)]; })));
    }
    else hi.appendChild(h("p", { class: "oline" }, h("b", { text: "Origin " }), h("span", { text: "proto-language (no recorded parent)" })));
    var stages = rt.eng.items.filter(function (x) { return x.t === "s"; });
    if (stages.length) hi.appendChild(h("p", { class: "oline" }, h("b", { text: "Stages " }), h("span", { text: stages.map(function (s0) { return s0.name + (s0.end != null && s0.end !== s0.start ? " (" + yr(L.start + s0.start) + "–" + yr(L.start + s0.end) + ")" : ""); }).join(" → ") })));
    if (kids.length) hi.appendChild(h("p", { class: "oline" }, h("b", { text: "Daughters " }), kids.map(function (c, k) { return [k ? ", " : null, link("#/lang/" + c.id, c.name), h("span", { class: "meta", text: " (after rule " + c.parent.rule + ")" })]; })));
    var loans = own.filter(function (e) { return e.how === "loan"; });
    if (loans.length) hi.appendChild(h("p", { class: "oline" }, h("b", { text: "Borrowings " }), h("span", { text: loans.length + " loanwords" })));
    var lk = [];
    if (!L.pub) lk.push(h("a", { href: "#/newlang?parent=" + L.id, text: "Split off a daughter" }), h("a", { href: "#/borrow?to=" + L.id, text: "Borrow into this" }));
    lk.push(h("a", { href: "#/borrow?from=" + L.id, text: "Lend from this" }));
    hi.appendChild(h("p", { class: "linkrow" }, lk.map(function (x, k) { return [k ? h("span", { class: "dot", text: "·" }) : null, x]; })));
    grid.appendChild(panel("Historical development", "#/langs", "Family tree", hi));
    // grammar documentation
    var gd = h("div");
    if ((L.grammar || []).length) gd.appendChild(h("ol", { class: "olist" }, L.grammar.map(function (g) { return h("li", null, h("a", { href: "#/grammar", "data-sec": g.id, text: g.title, onclick: function () { GR.jump = g.id; if (!isActive) setActive(L.id); } })); })));
    else gd.appendChild(h("p", { class: "hint", text: "No grammar written yet." }));
    if ((L.paradigms || []).length) gd.appendChild(h("p", { class: "oline" }, h("b", { text: "Paradigms " }), h("span", { text: L.paradigms.slice(0, 6).map(function (p0) { return p0.name; }).join(", ") + (L.paradigms.length > 6 ? " and " + (L.paradigms.length - 6) + " more" : "") }), " ", isActive ? link("#/grammar?sec=forms", "All tables", "olink") : null));
    grid.appendChild(panel("Grammar", isActive ? "#/grammar" : null, "Grammar", gd));
    // recent entries
    var rec = L.words.slice(-8).reverse().map(function (w) { return rt.byId.get(L.id + ".m" + w.uid) || own.filter(function (e) { return e.local === "m" + w.uid; })[0]; }).filter(Boolean);
    var rl = h("ul", { class: "orecent" }, rec.map(function (e) { return h("li", null, h("a", { href: "#/e/" + enc(e.id) }, h("span", { class: "was", text: e.was }), h("span", { class: "g", text: e.gloss }), h("span", { class: "p", text: posName(L, e.pos) }))); }));
    grid.appendChild(panel("Recently added", isActive ? "#/dict" : null, "Lexicon", rec.length ? rl : h("p", { class: "hint", text: L.pub ? "No entries." : "No entries yet." })));
    v.appendChild(grid);


    // settings that belong to the language
    var st0 = h("details", { class: "box osettings" }, h("summary", { text: "Language settings: parts of speech, tag categories, sharing, deletion" }));
    st0.appendChild(structureSection(L));
    st0.appendChild(h("p", { class: "linkrow" }, h("a", { href: "#/lang/" + L.id, text: "Share as a file", onclick: function (ev) { ev.preventDefault(); shareLang(L); } })));
    if (!L.pub) {
      var del = h("button", { class: "btn danger", type: "button", text: "Delete this language" });
      del.onclick = function () {
        if (del.getAttribute("data-c") !== "1") { del.setAttribute("data-c", "1"); del.textContent = "Tap again. Its words are deleted."; return; }
        WS.langs.forEach(function (c) { if (c.parent && c.parent.id === L.id) c.parent = null; });
        WS.langs = WS.langs.filter(function (x) { return x !== L; });
        if (WS.active === L.id) WS.active = WS.langs.length ? WS.langs[0].id : ""; draft = null; saveWS(); rebuildAll(); renderSearch(true); toast("Language deleted"); location.hash = "#/langs";
      };
      st0.appendChild(h("div", { class: "sect" }, del));
    }
    v.appendChild(st0);
  }

  /* ---------- phonology: the inventory as IPA charts, syllables, stress and spelling ---------- */
  var PH = { edit: false, st: null };
  function renderPhon() {
    var v = clear($("v-phon")), L = activeL(), PG = window.GlossoPhono; if (!L || !PG) return;
    var ro = !!L.pub, inv = inventoryOf(L), rt = RT[L.id];
    v.appendChild(soundTabs("phon"));
    v.appendChild(h("div", { class: "pagehead" }, h("h2", { text: "Phonology" }), h("span", { class: "hint", text: L.name })));
    var known = PG.allCons().concat(PG.allVow());
    function chart(cons) {
      var t = h("table", { class: "phchart ro" }), places = PG.PLACES.filter(function (p) { return PG.MANNERS.some(function (m) { return m[1][p] && m[1][p].split(" ").some(function (x) { return cons.indexOf(x) >= 0; }); }); });
      if (!places.length) return null;
      t.appendChild(h("thead", null, h("tr", null, h("th"), places.map(function (p) { return h("th", { scope: "col", text: p }); }))));
      var tb = h("tbody");
      PG.MANNERS.forEach(function (m) {
        var cells = places.map(function (p) { return (m[1][p] || "").split(" ").filter(function (x) { return x && cons.indexOf(x) >= 0; }); });
        if (!cells.some(function (c) { return c.length; })) return;
        tb.appendChild(h("tr", null, h("th", { scope: "row", text: m[0] }), cells.map(function (c) { return h("td", null, c.map(function (x) { return h("span", { class: "phs", text: PG.IPA[x] || x }); })); })));
      });
      t.appendChild(tb); return t;
    }
    function vchart(vow) {
      var t = h("table", { class: "phchart ro vow" });
      t.appendChild(h("thead", null, h("tr", null, h("th"), h("th", { text: "Front" }), h("th", { text: "Central" }), h("th", { text: "Back" }))));
      var tb = h("tbody");
      PG.VROWS.forEach(function (r) {
        var cells = [r[1], r[2], r[3]].map(function (c) { return (c || "").split(" ").filter(function (x) { return x && vow.indexOf(x) >= 0; }); });
        if (!cells.some(function (c) { return c.length; })) return;
        tb.appendChild(h("tr", null, h("th", { scope: "row", text: r[0] }), cells.map(function (c) { return h("td", null, c.map(function (x) { return h("span", { class: "phs", text: x }); })); })));
      });
      t.appendChild(tb); return t;
    }
    if (PH.edit && !ro) {
      var stE = PH.st;
      v.appendChild(PG.panel(h, stE, null));
      v.appendChild(h("div", { class: "inline" },
        h("button", { class: "btn primary", type: "button", text: "Save phonology", onclick: function () { savePhon(L, stE); } }),
        h("button", { class: "btn", type: "button", text: "Cancel", onclick: function () { PH.edit = false; renderPhon(); } })));
      v.appendChild(h("p", { class: "hint", text: "Saving updates the sound classes V and C and the natural classes (P N F L G T D), adds spellings for new sounds, and re-evolves the dictionary. Your other classes and spelling rules are kept." }));
      return;
    }
    var tools = h("div", { class: "inline noprint" });
    if (!ro) tools.appendChild(h("button", { class: "btn primary", type: "button", text: "Edit inventory", onclick: function () {
      var sp = {}; parsePairsText(L.cfg.roman).forEach(function (p) { sp[p[0]] = p[1]; });
      PH.st = { cons: inv.C.filter(function (x) { return known.indexOf(x) >= 0; }), vow: inv.V.filter(function (x) { return known.indexOf(x) >= 0; }), syll: L.cfg.syll || "", stress: L.cfg.stress, spell: sp };
      PH.edit = true; renderPhon();
    } }));
    tools.appendChild(h("a", { class: "btn", href: "#/sc", text: "Sound changes" }));
    v.appendChild(tools);

    var odd = inv.C.concat(inv.V).filter(function (x) { return known.indexOf(chartSym(L, x)) < 0; });
    var g = h("div", { class: "phgrid" });
    var invC = inv.C.map(function (x) { return chartSym(L, x); }), invV = inv.V.map(function (x) { return chartSym(L, x); });
    var c1 = chart(invC);
    g.appendChild(h("section", { class: "opanel" }, h("div", { class: "ophead" }, h("h3", { text: "Consonants (" + inv.C.length + ")" })), c1 ? h("div", { class: "phwrap" }, c1) : h("p", { class: "hint", text: "No consonants recognised as IPA." })));
    g.appendChild(h("section", { class: "opanel" }, h("div", { class: "ophead" }, h("h3", { text: "Vowels (" + inv.V.length + ")" })), h("div", { class: "phwrap" }, vchart(invV))));
    v.appendChild(g);
    if (odd.length) v.appendChild(h("p", { class: "hint" }, "Also in the inventory (long vowels, other symbols): ", h("span", { class: "ipa", text: odd.map(function (x) { var i = ipaOf(L, x); return i !== x ? x + " /" + i + "/" : x; }).join("  ") })));

    // phonotactics, stress, natural classes, spelling
    var info = h("dl", { class: "pdl" });
    function row2(k, val) { info.appendChild(h("dt", { text: k })); info.appendChild(h("dd", null, val)); }
    var sylIn = h("input", { class: "inp mono", value: L.cfg.syll || "", placeholder: "(C)V(C)", "aria-label": "Syllable structure", disabled: ro ? true : null });
    var re = PG.sylRegex(L.cfg), bad = re ? rt.entries.filter(function (e) { return e.lang === L.id && e.how === "root" && !PG.sylCheck(L.cfg, rt.eng.derive(e.proto, { uptoRule: 0, raw: e.raw }).form); }) : [];
    var sylMsg = h("span", { class: "hint", text: !L.cfg.syll ? "Not set: words are not checked." : !re ? "Uses a letter that isn't a class." : bad.length ? bad.length + " root" + (bad.length === 1 ? " doesn't" : "s don't") + " fit" : "Every root fits." });
    var sylRow = h("div", { class: "inline" }, sylIn, ro ? null : h("button", { class: "btn", type: "button", text: "Save", onclick: function () {
      var val = sylIn.value.replace(/\s+/g, ""); L.cfg.syll = val; if (draft) draft.syll = val; saveWS(); toast("Syllable structure saved"); renderPhon();
    } }), sylMsg);
    row2("Syllable structure", sylRow);
    if (bad.length) row2("Roots that don't fit", h("span", null, bad.slice(0, 12).map(function (e, k) { return [k ? ", " : null, h("a", { href: "#/e/" + enc(e.id), class: "was", text: e.was })]; }), bad.length > 12 ? " … " + (bad.length - 12) + " more" : ""));
    var stSel = h("select", { class: "inp", "aria-label": "Stress", disabled: ro ? true : null });
    [["penult", "Penultimate (second-to-last syllable)"], ["final", "Final"], ["initial", "Initial"], ["antepenult", "Antepenultimate"]].forEach(function (o) { stSel.appendChild(opt(o[0], o[1], L.cfg.stress === o[0])); });
    stSel.onchange = function () { L.cfg.stress = stSel.value; draft = null; saveWS(); rebuildOne(L); renderSearch(true); toast("Stress changed and the dictionary re-evolved"); };
    row2("Stress", stSel);
    var cls = Object.keys(rt.eng.classes).filter(function (k) { return k !== "V" && k !== "C"; });
    if (cls.length) row2("Natural classes", h("div", { class: "pcls" }, cls.map(function (k) { return h("span", null, h("b", { text: k + " " }), h("span", { class: "ipa", text: Array.from(new Set(rt.eng.classes[k].map(function (x) { return x.toLowerCase(); }))).map(function (x) { return ipaOf(L, x); }).join(" ") })); })));
    var sp2 = parsePairsText(L.cfg.roman).filter(function (p) { return Array.from(p[0].normalize("NFC")).length === 1; });
    var spAll = parsePairsText(L.cfg.roman).length;
    if (spAll > sp2.length) row2("Spelling rules", h("span", { class: "hint", text: (spAll - sp2.length) + " more spelling rules for sequences (e.g. before i and e) are in the orthography settings." }), " ", link("#/sc?sec=settings", "Open them", "olink"));
    row2("Spelling", sp2.length ? h("div", { class: "pcls" }, sp2.map(function (p) { return h("span", null, h("span", { class: "ipa", text: "/" + ipaOf(L, p[0]) + "/ " }), h("b", { text: p[1] })); })) : h("span", { class: "hint", text: "Every sound is written with its own symbol." }));
    v.appendChild(h("section", { class: "opanel" }, h("div", { class: "ophead" }, h("h3", { text: "Phonotactics, stress and spelling" })), info));
    v.appendChild(h("p", { class: "hint" }, "Sound classes, orthography with environments and custom features: ", link("#/sc?sec=settings", "open the orthography settings"), " (with the sound changes, because the rules use them)."));
  }
  function soundTabs(cur) {
    return h("nav", { class: "subtabs", "aria-label": "Sounds" }, [["phon", "#/phon", "Phonology"], ["sc", "#/sc", "Sound changes"]].map(function (t) { return h("a", { href: t[1], "aria-current": t[0] === cur ? "page" : null, text: t[2] }); }));
  }
  function parsePairsText(t) {
    return String(t || "").split("\n").map(function (l) { var i = l.indexOf(">"); if (i < 1 || /\s\/\s/.test(l)) return null; return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }).filter(Boolean);
  }
  function savePhon(L, stE) {
    var PG = window.GlossoPhono;
    if (!stE.vow.length || !stE.cons.length) { toast("Keep at least one consonant and one vowel"); return; }
    var built = PG.build(stE), gen = {};
    built.classes.split("\n").forEach(function (l) { var m = l.match(/^\s*([A-Z])\s*=/); if (m) gen[m[1]] = l; });
    var keep = String(L.cfg.classes || "").split("\n").filter(function (l) { var m = l.match(/^\s*([A-Z])\s*=/); return !(m && ("VCPNFLGTD".indexOf(m[1]) >= 0)); });
    L.cfg.classes = built.classes.split("\n").concat(keep.filter(function (l) { return l.trim(); })).join("\n");
    function merge(old, add) {
      var have = parsePairsText(old).map(function (p) { return p[0]; }), out = String(old || "").trim();
      String(add || "").split("\n").forEach(function (l) { var i = l.indexOf(">"); if (i < 1) return; var a = l.slice(0, i).trim(); if (have.indexOf(a) < 0) out += (out ? "\n" : "") + l; });
      return out;
    }
    // spellings the person typed in the panel replace the old ones for those sounds
    var romanNew = String(L.cfg.roman || "").split("\n").filter(function (l) { var i = l.indexOf(">"); return !(i > 0 && stE.spell[l.slice(0, i).trim()] != null); }).join("\n");
    L.cfg.roman = merge(romanNew, built.roman); L.cfg.input = merge(String(L.cfg.input || "").split("\n").filter(function (l) { var i = l.indexOf(">"); return !(i > 0 && built.input.split("\n").some(function (b) { return b.split(">")[0].trim() === l.slice(0, i).trim(); })); }).join("\n"), built.input);
    L.cfg.ipa = merge(L.cfg.ipa, built.ipa); L.cfg.syll = stE.syll || ""; L.cfg.stress = stE.stress || L.cfg.stress;
    draft = null; PH.edit = false; saveWS(); rebuildOne(L); renderSearch(true); toast("Phonology saved and the dictionary re-evolved"); renderPhon();
  }

  /* ---------- new / edit language ---------- */
  var NL = { kind: "fresh", edit: null }, NL_NAME = "";
  function famOptions(sel, cur) {
    clear(sel); sel.appendChild(opt("", "No family", !cur));
    WS.families.forEach(function (f) { sel.appendChild(opt(f.id, f.name, f.id === cur)); });
    sel.appendChild(opt("__new", "＋ New family…")); sel.value = cur || "";
  }
  function ruleInfo() {
    var P = getLang($("n-parent").value); if (!P) return;
    var rt = RT[P.id], N = Math.max(0, Math.min(parseInt($("n-rule").value, 10) || 0, rt.eng.ruleCount)), y = N ? rt.eng.dateOfRule(N) : 0;
    $("n-ruleinfo").textContent = P.name + " has " + rt.eng.ruleCount + " rules. The new language starts from the words as they stand after rule " + N + ", around year " + yr(P.start + y) + ".";
  }
  function initNL() {
    [].forEach.call($("n-kind").children, function (b) { b.onclick = function () { NL.kind = b.getAttribute("data-k"); syncNL(); }; });
    $("n-fam").onchange = function () { $("n-famnew").hidden = $("n-fam").value !== "__new"; };
    $("n-tpl").onchange = syncNL;
    $("n-parent").onchange = ruleInfo; $("n-rule").oninput = ruleInfo;
    $("n-cancel").onclick = goBack; $("n-back").onclick = goBack; $("n-save").onclick = saveLang;
  }
  function syncNL() {
    [].forEach.call($("n-kind").children, function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-k") === NL.kind ? "true" : "false"); });
    var ed = !!NL.edit;
    if (!WS.langs.length) NL.kind = "fresh";
    $("n-kind").hidden = ed || !WS.langs.length; $("n-fresh").hidden = ed ? !(NL.edit && !NL.edit.parent) : NL.kind !== "fresh"; $("n-child").hidden = ed || NL.kind !== "child";
    if (!ed) ruleInfo();
    $("n-phono").hidden = ed || NL.kind !== "fresh" || $("n-tpl").value !== "basic";
  }
  function openNL(parentId, rule, editId) {
    var E = editId ? getLang(editId) : null;
    NL = { kind: parentId ? "child" : "fresh", edit: E };
    $("n-title").textContent = E ? "Edit language" : "New language";
    $("n-save").textContent = E ? "Save" : "Create language";
    $("n-name").value = E ? E.name : ""; $("n-note").value = E ? E.note || "" : "";
    $("n-lblA").value = E && E.lbl ? E.lbl.a || "" : ""; $("n-lblB").value = E && E.lbl ? E.lbl.b || "" : "";
    var par = parentId ? getLang(parentId) : null;
    famOptions($("n-fam"), E ? E.fam : par ? par.fam : WS.families.length ? WS.families[0].id : ""); $("n-famnew").hidden = true; $("n-famnew").value = "";
    $("n-start").value = E ? E.start : 0;
    var tp = clear($("n-tpl")); tp.appendChild(opt("basic", "Set up its sounds above"));
    WS.langs.forEach(function (L) { tp.appendChild(opt("s:" + L.id, "Copy sounds and spelling of " + L.name)); tp.appendChild(opt("r:" + L.id, "Copy sounds and all rules of " + L.name)); });
    var pp = clear($("n-parent")); WS.langs.forEach(function (L) { pp.appendChild(opt(L.id, L.name, par && L.id === par.id)); });
    if (par) pp.value = par.id;
    $("n-rule").value = rule != null ? rule : 0; $("n-later").value = "move";
    $("n-more").open = !!(E || parentId);
    NL.ph = { cons: GlossoPhono.PRESETS.average.cons.split(" "), vow: GlossoPhono.PRESETS.average.vow.split(" "), syll: "(C)V(C)", stress: "penult", spell: {} };
    var pp0 = clear($("n-phpanel")); pp0.appendChild(GlossoPhono.panel(h, NL.ph, null));
    if (NL_NAME) { $("n-name").value = NL_NAME; NL_NAME = ""; }
    syncNL();
  }
  function saveLang() {
    var name = $("n-name").value.trim(); if (!name) { toast("Give the language a name"); $("n-name").focus(); return; }
    var fam = $("n-fam").value;
    if (fam === "__new") { var fn = $("n-famnew").value.trim(); if (!fn) { toast("Name the new family"); return; } fam = newFamId(fn); WS.families.push({ id: fam, name: fn, note: "" }); }
    var lblA = $("n-lblA").value.trim(), lblB = $("n-lblB").value.trim(), note = $("n-note").value.trim();
    if (NL.edit) {
      var E = NL.edit; E.name = name; E.fam = fam; E.note = note; E.lbl = { a: lblA, b: lblB };
      if (!E.parent) { var s0 = num($("n-start").value, E.start); E.start = s0; }
      saveWS(); rebuildAll(); renderSearch(true); toast("Saved"); location.hash = "#/lang/" + E.id; return;
    }
    if (NL.kind === "child") {
      var P = getLang($("n-parent").value);
      if (P.id === WS.active && dirty()) { toast("Apply or discard your sound-change edits first"); return; }
      var N = parseInt($("n-rule").value, 10); if (isNaN(N) || N < 0) N = 0;
      var mode = $("n-later").value; if (P.pub && mode === "move") mode = "copy";
      var C = splitLang(P, N, name, mode, { fam: fam && getFam(fam) && getFam(fam).pub ? "" : fam, note: note, lblA: lblA, lblB: lblB });
      draft = null; toast(name + " created with " + C.words.length.toLocaleString() + " words"); location.hash = "#/lang/" + C.id; return;
    }
    var cfg = basicCfg(), t = $("n-tpl").value;
    if (t === "basic" && NL.ph) {
      if (!NL.ph.vow.length || !NL.ph.cons.length) { toast("Choose at least one consonant and one vowel"); return; }
      if (NL.ph.syll && !GlossoPhono.sylRegex({ syll: NL.ph.syll, classes: GlossoPhono.build(NL.ph).classes })) { toast("The syllable structure can use C, V, P, N, F, L, G, T, D and brackets"); return; }
      cfg = GlossoPhono.build(NL.ph); delete cfg.features; cfg.features = "";
    }
    if (t !== "basic") { var S = getLang(t.slice(2)); cfg = clone(S.cfg); if (t[0] === "s") cfg.items = []; }
    var L = { id: newLangId(name), name: name, fam: fam, start: num($("n-start").value, 0), note: note, lbl: { a: lblA, b: lblB }, cfg: cfg, words: [], parent: null, paradigms: (t !== "basic" && t[0] === "r") ? clone(getLang(t.slice(2)).paradigms || []) : [] };
    WS.langs.push(L); WS.active = L.id; saveWS(); rebuildAll(); draft = null; renderSearch(true); toast(name + " created. Add its first entry from the Lexicon."); location.hash = "#/dict";
  }

  /* ---------- borrowing ---------- */
  var BR = { src: null, touched: false, ytouched: false };
  function initBorrow() {
    $("b-from").onchange = function () { BR.src = null; $("b-q").value = ""; clear($("b-picklist")); BR.touched = false; brDefaults(); brPreview(); };
    $("b-to").onchange = function () { fillPos($("b-pos"), getLang($("b-to").value), $("b-pos").value); brDefaults(); brPreview(); };
    $("b-q").addEventListener("input", brPick);
    $("b-year").addEventListener("input", function () { BR.ytouched = true; BR.touched = false; brPreview(); });
    $("b-adapt").addEventListener("input", function () { BR.touched = true; brPreview(); });
    ["b-gloss", "b-note"].forEach(function (i) { $(i).addEventListener("input", brPreview); });
    $("b-pos").onchange = brPreview;
    $("b-save").onclick = saveBorrow; $("b-cancel").onclick = goBack; $("b-back").onclick = goBack;
  }
  function openBorrow(q) {
    var f0 = q.from ? GLOB.get(q.from) : null;
    BR = { src: f0 || null, touched: false, ytouched: false };
    var fromL = f0 ? f0.lang : q.fromlang || (WS.langs.filter(function (L) { return L.id !== WS.active; })[0] || WS.langs[0]).id;
    var toL = q.to || (f0 ? (WS.langs.filter(function (L) { return L.id !== f0.lang; })[0] || WS.langs[0]).id : WS.active);
    var targets = ownLangs(); if (!targets.some(function (L) { return L.id === toL; })) toL = (targets.filter(function (L) { return L.id !== fromL; })[0] || targets[0] || {}).id;
    [["b-from", fromL, WS.langs], ["b-to", toL, targets]].forEach(function (p) { var s = clear($(p[0])); p[2].forEach(function (L) { s.appendChild(opt(L.id, L.name, L.id === p[1])); }); s.value = p[1]; });
    $("b-q").value = ""; clear($("b-picklist")); $("b-note").value = "";
    $("b-gloss").value = f0 ? f0.gloss : ""; fillPos($("b-pos"), getLang($("b-to").value), f0 ? f0.pos : "N");
    brDefaults(); brPreview();
  }
  function brDefaults() {
    var s = getLang($("b-from").value), t = getLang($("b-to").value);
    if (!BR.ytouched && s && t) $("b-year").value = Math.max(s.start, t.start);
  }
  function brPick() {
    var q = fold($("b-q").value.trim()), box = clear($("b-picklist")), rt = RT[$("b-from").value];
    if (!q || !rt) return;
    rt.entries.filter(function (e) { return e._g.indexOf(q) >= 0 || e._w.indexOf(q) >= 0 || e._p.indexOf(q) >= 0; })
      .sort(function (a, b) { return (a._g.indexOf(q) === 0 ? 0 : 1) - (b._g.indexOf(q) === 0 ? 0 : 1) || a._g.length - b._g.length; }).slice(0, 8)
      .forEach(function (e) {
        box.appendChild(h("button", { class: "pick", type: "button", onclick: function () { BR.src = e; BR.touched = false; $("b-gloss").value = e.gloss; fillPos($("b-pos"), getLang($("b-to").value), e.pos); clear(box); $("b-q").value = ""; brPreview(); } }, h("b", { text: e.gloss }), h("i", { text: e.was }), h("span", { text: "*" + e.proto })));
      });
  }
  function brPreview() {
    var pk = clear($("b-picked")), src = clear($("b-src")), pv = clear($("b-preview")), yi = $("b-yinfo");
    var S = getLang($("b-from").value), T = getLang($("b-to").value), e = BR.src, Y = num($("b-year").value, 0);
    yi.textContent = S && T ? S.name + " covers years " + yr(S.start) + "–" + yr(S.start + RT[S.id].eng.span) + ". " + T.name + " covers " + yr(T.start) + "–" + yr(T.start + RT[T.id].eng.span) + "." : "";
    if (!e || e.lang !== S.id) { BR.src = null; pk.appendChild(h("p", { class: "hint", text: "Search for the word you want to borrow." })); pv.appendChild(h("p", { class: "hint", text: "The new word appears here." })); return; }
    pk.appendChild(h("div", { class: "card" }, h("div", { class: "l1" }, h("span", { class: "was", text: e.was }), h("span", { class: "ipa", text: e.ipa })), h("div", { class: "gloss", text: e.gloss })));
    var seng = RT[S.id].eng, rel = Y - S.start, warns = [];
    if (rel < 0) warns.push(S.name + " has not begun by year " + yr(Y) + ". Its first form is used.");
    if (e.entry > rel) warns.push("This word entered " + S.name + " only in year " + yr(S.start + e.entry) + ".");
    var dS = seng.derive(e.proto, dopts(e, { until: Math.max(0, rel) }));
    src.appendChild(h("div", { class: "card" }, h("div", { class: "meta", text: "In " + S.name + ", year " + yr(Y) }), h("div", { class: "l1" }, h("span", { class: "was", text: dS.was }), h("span", { class: "ipa", text: dS.ipa })), h("div", { class: "l3" }, h("span", { class: "proto", text: "*" + dS.form }))));
    warns.forEach(function (m) { src.appendChild(h("p", { class: "warn", text: m })); });
    if (!BR.touched) $("b-adapt").value = dS.form.toLowerCase();
    var ad = $("b-adapt").value.trim();
    if (!ad) { pv.appendChild(h("p", { class: "hint", text: "Write the form it takes in " + T.name + "." })); return; }
    var teng = RT[T.id].eng, tr = Y - T.start;
    if (S.id === T.id) pv.appendChild(h("p", { class: "warn", text: "Choose two different languages." }));
    if (tr < 0) pv.appendChild(h("p", { class: "warn", text: T.name + " does not exist yet in year " + yr(Y) + " (it begins in " + yr(T.start) + ")." }));
    var dT = teng.derive(ad, tr > 0 ? { after: tr } : {});
    pv.appendChild(h("div", { class: "meta", text: "In " + T.name + " today" }));
    pv.appendChild(h("div", { class: "l1" }, h("span", { class: "was", text: dT.was }), h("span", { class: "ipa", text: dT.ipa })));
    pv.appendChild(histStrip(dT, dT.was, T));
    var bad = Array.from(ad).filter(function (c) { return !teng.knows(c); });
    if (bad.length) pv.appendChild(h("p", { class: "warn", text: "These symbols are not in " + T.name + "'s sound classes: " + Array.from(new Set(bad)).join(" ") + "." }));
    var homo = RT[T.id].entries.filter(function (x) { return x.was === dT.was; });
    if (homo.length) pv.appendChild(h("p", { class: "warn", text: "Sounds the same as: " + homo.slice(0, 3).map(function (x) { return x.was + " ‘" + x.gloss + "’"; }).join(", ") }));
  }
  function saveBorrow() {
    var S = getLang($("b-from").value), T = getLang($("b-to").value), e = BR.src, Y = num($("b-year").value, 0);
    if (!e) { toast("Choose a word to borrow"); return; }
    if (S.id === T.id) { toast("Choose two different languages"); return; }
    var tr = Y - T.start; if (tr < 0) { toast(T.name + " does not exist yet in year " + yr(Y)); return; }
    var ad = $("b-adapt").value.trim(); if (!ad) { toast("Write the new form"); return; }
    var gloss = $("b-gloss").value.trim(); if (!gloss) { toast("Add a meaning"); return; }
    var rel = Math.max(0, Y - S.start), dS = RT[S.id].eng.derive(e.proto, dopts(e, { until: rel }));
    var rec = { uid: uid(), t: Date.now(), proto: ad, pos: $("b-pos").value, gloss: gloss, how: "loan", entry: tr, parts: [], raw: false,
      note: $("b-note").value.trim() || "Borrowed from " + S.name + " " + dS.was + ", year " + yr(Y) + ".",
      from: { lang: S.id, id: e.id, year: rel, form: dS.form, was: dS.was, ipa: dS.ipa } };
    T.words.push(rec); WS.active = T.id; if (!saveWS()) return; draft = null; rebuildAll(); renderSearch(true);
    toast("Borrowed into " + T.name); location.hash = "#/e/" + T.id + ".m" + rec.uid;
  }

  /* ---------- word history (etymology) ---------- */
  function litGloss(g) { return String(g || "").replace(/\s*\(.*?\)/g, "").trim(); }
  function noteOf(eng, n) { var r = eng.items.filter(function (x) { return x.t === "r" && x.n === n; })[0]; return r ? (r.note || "") : ""; }
  function absText(t, start) {
    if (!start) return t;
    var m = String(t || "").match(/^\s*(-?\d+(?:\.\d+)?)\s*[–—-]\s*(-?\d+(?:\.\d+)?)\s*$/);
    return m ? yr(parseFloat(m[1]) + start) + "–" + yr(parseFloat(m[2]) + start) : t;
  }
  function treeNode(rt, e, depth, path) {
    var li = h("li", { class: "nd" }, link("#/e/" + e.id, "", null));
    var a = li.firstChild; a.appendChild(h("b", { text: e.was })); a.appendChild(document.createTextNode(" ")); a.appendChild(h("i", { text: "*" + e.proto }));
    li.appendChild(document.createTextNode(" ")); li.appendChild(h("small", { text: "‘" + litGloss(e.gloss) + "’" + (e.how === "zero" ? " (same form)" : e.how === "redup" ? " (reduplicated)" : "") }));
    if (e.parts.length && depth < 5) {
      var ul = h("ul", { class: "tr" }), any = false;
      e.parts.forEach(function (p) {
        var pe = primary(rt, p[1]);
        if (pe && pe !== e && path.indexOf(pe.id) < 0) { ul.appendChild(treeNode(rt, pe, depth + 1, path.concat([e.id]))); any = true; }
        else { ul.appendChild(h("li", { class: "nd" }, h("b", { text: "*" + p[1] }), " ", h("small", { text: p[0] ? "‘" + litGloss(p[0]) + "’" : "" }))); any = true; }
      });
      if (any) li.appendChild(ul);
    }
    return li;
  }
  function eraBlock(item, last, txt) {
    var e = item.entry, L = langOf(e), rt = RT[L.id], eng = rt.eng, lb = lab(L), cut = item.cut;
    var o = cut && cut.rule != null && cut.rule !== undefined ? { uptoRule: cut.rule } : cut ? { until: cut.year } : {};
    var d = eng.derive(e.proto, dopts(e, o)), box = h("div");
    box.appendChild(h("div", { class: "lang-hd", text: "In " + L.name }));
    txt.push("", "IN " + L.name.toUpperCase());
    var st0 = d.stages[0], when = e.entry > 0 ? "entered in year " + yr(L.start + e.entry) : "starting form, year " + yr(L.start);
    var first = h("div", { class: "era" }, h("h4", { text: e.entry > 0 ? "Entered the language" : lb.a }), h("div", { class: "when", text: when }), h("div", { class: "form" }, stressed(st0.form)));
    box.appendChild(first); txt.push(" - " + (e.entry > 0 ? "entered" : lb.a) + " (" + when + "): " + st0.form);
    var prev = 0;
    d.stages.forEach(function (s, i) {
      if (!i) return;
      var steps = d.steps.filter(function (x) { return x.n > prev && x.n <= s.upto; }); prev = s.upto;
      if (s.name === "Final" && !steps.length) return;
      var title = s.name === "Final" ? (last ? "Later changes" : "Changes up to this point") : s.name;
      var era = h("div", { class: "era" }, h("h4", { text: title }));
      if (s.years) era.appendChild(h("div", { class: "when", text: "years " + absText(s.years, L.start) }));
      era.appendChild(h("div", { class: "form" }, stressed(s.form)));
      if (steps.length) {
        var ul = h("ul");
        steps.forEach(function (x) {
          var nt = noteOf(eng, x.n);
          ul.appendChild(h("li", null, h("b", { text: "Rule " + x.n + ". " }), nt ? nt + " " : h("code", { text: x.text }), h("span", { class: "ch", text: " " + x.before + " → " + x.after })));
          txt.push("     rule " + x.n + (nt ? " (" + nt.replace(/\.$/, "") + ")" : "") + ": " + x.before + " > " + x.after);
        });
        era.appendChild(ul);
      } else era.appendChild(h("p", { class: "hint", text: "No change." }));
      box.appendChild(era); txt.push(" - " + title + (s.years ? " (years " + absText(s.years, L.start) + ")" : "") + ": " + s.form);
    });
    return { node: box, d: d, L: L };
  }
  function renderEty(id) {
    var v = clear($("v-ety")), e = GLOB.get(id);
    v.appendChild(h("button", { class: "back", type: "button", text: "← Back", onclick: goBack }));
    if (!e) { v.appendChild(h("div", { class: "empty", text: "That entry no longer exists." })); return; }
    var L = langOf(e), rt = RT[L.id], eng = rt.eng, lb = lab(L), txt = [], root = h("div", { class: "ety" });
    var d = eng.derive(e.proto, dopts(e));
    root.appendChild(h("div", { class: "dhead" }, h("div", { class: "l1" }, h("span", { class: "was", text: e.was }), h("span", { class: "ipa", text: e.ipa })), h("div", { class: "dgloss", text: "‘" + e.glossNow + "’" }), h("div", { class: "l3" }, link("#/e/" + e.id, "Open entry"), link("#/lang/" + L.id, L.name))));
    txt.push(e.was + " " + e.ipa + " '" + e.gloss + "' (" + L.name + ")");
    /* the story in a sentence or two */
    var src = e.from && GLOB.get(e.from.id), sentence = "", lit = "";
    if (e.how === "comp" && e.parts.length) { lit = "Literally ‘" + e.parts.map(function (p) { return litGloss(p[0]); }).filter(Boolean).join(" ") + "’"; sentence = "A compound of " + e.parts.map(function (p) { return "*" + p[1] + (p[0] ? " ‘" + litGloss(p[0]) + "’" : ""); }).join(" + ") + "."; }
    else if (e.how === "redup" && e.parts.length) { lit = "An intensive of ‘" + litGloss(e.parts[0][0]) + "’"; sentence = "Made by repeating the start of " + e.parts[0][1] + "."; }
    else if (e.how === "zero" && e.parts.length) { lit = "The same word as ‘" + litGloss(e.parts[0][0]) + "’"; sentence = "It shares its form with " + e.parts[0][1] + " and differs only in how it is used."; }
    else if (e.how === "loan" && src) { lit = "Borrowed from " + langOf(src).name; sentence = "Borrowed from " + langOf(src).name + " " + src.was + " ‘" + litGloss(src.gloss) + "’ in year " + yr(L.start + e.entry) + ", then reshaped by " + L.name + "'s later sound changes."; }
    else if (e.inh && src) { lit = "Inherited from " + langOf(src).name; sentence = "Passed down from " + langOf(src).name + " " + src.was + " when " + L.name + " split off."; }
    else if (e.how === "phrase") { sentence = "A phrase made of separate words."; }
    else { sentence = "A root: no smaller part of the language can be recognised in it."; }
    if (lit) root.appendChild(h("p", { class: "lit", text: lit }));
    var ch = d.steps.length;
    root.appendChild(h("p", null, sentence + " " + (ch ? "It was shaped by " + ch + " sound change" + (ch === 1 ? "" : "s") + ", from " : "It has not changed since it arrived: ") + d.stages[0].form + (ch ? " to " + e.was + "." : ".")));
    txt.push(lit, sentence);
    if ((e.hist || []).length) {
      root.appendChild(h("h3", { text: "How its meaning changed" }));
      var mul = h("ul");
      mul.appendChild(h("li", { text: "It first meant ‘" + e.gloss + "’." }));
      e.hist.slice().sort(function (x, y) { return x.y - y.y; }).forEach(function (ev) { var t = histText(ev, L); mul.appendChild(h("li", { text: t })); txt.push(t); });
      root.appendChild(mul);
    }
    /* where it comes from */
    if (e.parts.length) {
      root.appendChild(h("h3", { text: "What it is made of" }));
      var tr = h("ul", { class: "tr top" }); tr.appendChild(treeNode(rt, e, 0, [])); root.appendChild(tr);
    }
    /* lineage and sound history */
    var anc = [], x = e, guard = 0;
    while (x.from && GLOB.get(x.from.id) && guard++ < 12) { var s = GLOB.get(x.from.id); anc.unshift({ entry: s, cut: x.from.rule != null && x.inh ? { rule: x.from.rule } : { year: x.from.year } }); x = s; }
    root.appendChild(h("h3", { text: anc.length ? "Its journey across languages" : "How it sounded over time" }));
    anc.forEach(function (it, i) {
      var b = eraBlock(it, false, txt); root.appendChild(b.node);
      var nextE = i + 1 < anc.length ? anc[i + 1].entry : e, NL2 = langOf(nextE);
      var how = nextE.how === "loan" && nextE.from ? "Borrowed into " + NL2.name + " in year " + yr(NL2.start + nextE.entry) + ", written " + nextE.proto + "." : NL2.name + " split off here, after rule " + (nextE.from ? nextE.from.rule : "?") + " (year " + yr(NL2.start) + ").";
      root.appendChild(h("p", { class: "branch", text: "⑂ " + how })); txt.push("", how);
    });
    var cur = eraBlock({ entry: e, cut: null }, true, txt); root.appendChild(cur.node);
    root.appendChild(h("div", { class: "era", style: "border-left-color:var(--accent)" }, h("h4", { text: "Result: " + lb.b }), h("div", { class: "form", text: e.was, }), h("div", { class: "when", text: e.ipa })));
    txt.push("RESULT: " + e.was + " " + e.ipa);
    /* relatives */
    var users = rt.users.get(e.proto) || [];
    if (users.length) root.appendChild(h("div", { class: "sect" }, h("h3", { text: "Words built from it" }), list(rt, users, 8, "#/root/" + L.id + "/" + enc(e.proto))));
    var kids = relatedFrom(e);
    if (kids.length) { var kb = h("div"); kids.slice(0, 12).forEach(function (k) { kb.appendChild(row(k, "", true)); }); root.appendChild(h("div", { class: "sect" }, h("h3", { text: "What became of it in other languages" }), kb)); }
    var seen = {};
    e.parts.forEach(function (p) {
      if (seen[p[1]] || e.how === "zero") return; seen[p[1]] = 1;
      var o2 = (rt.users.get(p[1]) || []).filter(function (y) { return y !== e; });
      if (o2.length) root.appendChild(h("div", { class: "sect" }, h("h3", { text: "Other words with ‘" + litGloss(p[0] || p[1]) + "’ (" + o2.length + ")" }), list(rt, o2, 5, "#/root/" + L.id + "/" + enc(p[1]))));
    });
    root.appendChild(h("div", { class: "inline" }, h("button", { class: "btn", type: "button", text: "Copy this history as text", onclick: function () {
      var t = txt.filter(function (z) { return z !== undefined; }).join("\n");
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { toast("Copied"); }, function () { toast("Copy failed"); }); else toast("Copy is not available here");
    } })));
    v.appendChild(root);
  }

  /* ---------- backup, sharing, export ---------- */
  function stamp() { return new Date().toISOString().slice(0, 10); }
  function saveFile(text, name, type) {
    var blob = new Blob([text], { type: type }), f = null;
    try { f = new File([blob], name, { type: type }); } catch (e) {}
    var touch = window.matchMedia && matchMedia("(pointer: coarse)").matches;
    if (touch && f && navigator.canShare && navigator.canShare({ files: [f] })) { navigator.share({ files: [f], title: name }).catch(function () {}); return; }
    var url = URL.createObjectURL(blob), el = h("a", { href: url, download: name });
    document.body.appendChild(el); el.click();
    setTimeout(function () { document.body.removeChild(el); URL.revokeObjectURL(url); }, 1500);
  }
  function backupObj() { return { app: "conlang-workbench", version: 2, kind: "workspace", saved: new Date().toISOString(), ws: serialize() }; }
  function shareLang(L) {
    var fam = getFam(L.fam);
    var o = { app: "conlang-workbench", version: 2, kind: "language", saved: new Date().toISOString(), ws: { v: 2, active: L.id, families: fam ? [fam] : [], langs: [L] } };
    saveFile(JSON.stringify(o), slug(L.name) + ".conlang.json", "application/json");
  }
  function csvCell(s) { s = String(s == null ? "" : s); return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  function exportCSV(L) {
    var rt = RT[L.id], lb = lab(L), fn = (L.fields || []).map(function (f) { return f.name; }), rows = [[lb.b, "IPA", lb.a, "Part of speech", "Meaning", "Formation", "Built from", "Notes"].concat(fn)];
    rt.entries.slice().sort(function (x, y) { return x._w < y._w ? -1 : x._w > y._w ? 1 : 0; }).forEach(function (e) {
      rows.push([e.was, e.ipa, e.proto, posName(langOf(e), e.pos), e.glossNow + ((e.hist || []).length ? " [" + e.hist.map(function (ev) { return histText(ev, L); }).join(" ") + "]" : ""), HOW_LABEL[e.how] || e.how, e.parts.map(function (p) { return p[1] + (p[0] ? " (" + p[0] + ")" : ""); }).join(" + "), e.note].concat(fn.map(function (k) { return (e.f || {})[k] || ""; })));
    });
    saveFile("﻿" + rows.map(function (r) { return r.map(csvCell).join(","); }).join("\r\n"), slug(L.name) + "-dictionary-" + stamp() + ".csv", "text/csv");
  }
  /* ---------- spreadsheets (.xlsx) ---------- */
  function xlsxSheets(L, many, withForms) {
    var rt = RT[L.id], lb = lab(L), fn = (L.fields || []).map(function (f) { return f.name; }), pre = many ? L.name + " – " : "";
    var dict = [[lb.b, "IPA", lb.a, "Part of speech", "Meaning", "Formation", "Built from", "Notes"].concat(fn)];
    var sorted = rt.entries.slice().sort(function (x, y) { return x._w < y._w ? -1 : x._w > y._w ? 1 : 0; });
    sorted.forEach(function (e) {
      dict.push([e.was, e.ipa, e.proto, posName(langOf(e), e.pos), e.glossNow + ((e.hist || []).length ? " [" + e.hist.map(function (ev) { return histText(ev, L); }).join(" ") + "]" : ""), HOW_LABEL[e.how] || e.how, e.parts.map(function (p) { return p[1] + (p[0] ? " (" + p[0] + ")" : ""); }).join(" + "), e.note].concat(fn.map(function (k) { return (e.f || {})[k] || ""; })));
    });
    var sheets = [{ name: pre + "Dictionary", rows: dict, widths: [18, 18, 18, 16, 40, 18, 30, 40] }];
    var sc = [["#", "Rule", "Note", "On"]], titles = [], n = 0;
    (L.cfg.items || []).forEach(function (it) {
      if (it.t === "s") { titles.push(sc.length); sc.push(["", it.name + (it.years ? "  (" + it.years + ")" : ""), "", ""]); }
      else sc.push([++n, it.text, it.note || "", it.on ? "yes" : "no"]);
    });
    if (sc.length > 1) sheets.push({ name: pre + "Sound changes", rows: sc, titleRows: titles, widths: [6, 36, 60, 6] });
    var ps = L.paradigms || [];
    if (ps.length) {
      var tb = [], tt = [];
      ps.forEach(function (p) {
        tt.push(tb.length); tb.push([p.name + (p.pos.length ? "  (" + p.pos.map(function (c) { return posName(L, c); }).join(", ") + ")" : "")].concat(p.cols));
        p.rows.forEach(function (r) { tb.push([r.label].concat(r.cells)); });
        tb.push([]);
      });
      sheets.push({ name: pre + "Tables", rows: tb, header: false, titleRows: tt });
      if (withForms) {
        var fr = [[lb.b, "Meaning", "Table", "Row", "Column", "Form", "IPA", "Earliest form"]], cap = 60000;
        sorted.some(function (e) {
          paradigmsFor(e).forEach(function (p) {
            if (!tableLive(p, null, null)) return;
            p.rows.forEach(function (row, ri) { row.cells.forEach(function (_, ci) {
              if (fr.length > cap) return;
              var r = cellAt(e, p, ri, ci, null); if (!r) return;
              fr.push(r.lost ? [e.was, e.glossNow, p.name, row.label, p.cols[ci], "(lost)", "", ""] : [e.was, e.glossNow, p.name, row.label, p.cols[ci], r.d.was, r.d.ipa, r.early]);
            }); });
          });
          return fr.length > cap;
        });
        if (fr.length > 1) sheets.push({ name: pre + "All forms", rows: fr, widths: [18, 28, 20, 16, 16, 20, 20, 20] });
      }
    }
    if ((L.grammar || []).length) sheets.push({ name: pre + "Grammar", rows: [["Section", "Text"]].concat(L.grammar.map(function (g) { return [g.title, g.body]; })), widths: [28, 100] });
    return sheets;
  }
  function exportXLSX(langs, name) {
    if (!window.MiniXLSX) { toast("Spreadsheet export isn't available here"); return; }
    toast("Building the spreadsheet…");
    setTimeout(function () {
      try {
        var sheets = []; langs.forEach(function (L) { sheets = sheets.concat(xlsxSheets(L, langs.length > 1, true)); });
        saveFile(window.MiniXLSX.build(sheets), slug(name) + "-" + stamp() + ".xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      } catch (err) { toast("Could not build the spreadsheet: " + ((err && err.message) || err)); }
    }, 30);
  }
  /* one forms table as a chart for word e: returns the table element and the data for an image */
  function paradigmChart(e, p, year, mode, lines) {
    var L = langOf(e);
    var data = { title: e.was + " · " + p.name, subtitle: "‘" + e.glossNow + "’ · " + L.name + (year != null ? " · year " + yr(year) : ""), cols: p.cols.slice(), rows: [] };
    var tbl = h("table", { class: "gchart" }), thr = h("tr", null, h("th", { scope: "col" }));
    p.cols.forEach(function (c) { thr.appendChild(h("th", { scope: "col", text: c })); });
    tbl.appendChild(h("thead", null, thr));
    var tbody = h("tbody");
    p.rows.forEach(function (row2, ri) {
      var tr = h("tr", null, h("th", { scope: "row", text: row2.label })), drow = { label: row2.label, cells: [] };
      row2.cells.forEach(function (t, ci) {
        var r = cellAt(e, p, ri, ci, year), td = h("td");
        if (!r) { td.appendChild(h("span", { class: "lost", text: "—" })); drow.cells.push({ main: "—", dim: true }); }
        else if (r.lost) { td.appendChild(h("span", { class: "lost", text: "—" })); td.appendChild(h("small", { text: "lost " + yr(r.lost) })); drow.cells.push({ main: "—", sub: "lost " + yr(r.lost), dim: true }); if (lines) lines.push(p.name + " / " + row2.label + " / " + p.cols[ci] + ": (lost)"); }
        else {
          var main = mode === "ipa" ? r.d.ipa : mode === "early" ? r.early : r.d.was;
          var sub = mode === "spell" ? r.d.ipa : mode === "hist" ? r.early + " → " + r.d.was : "";
          td.appendChild(h("span", { class: "gv", text: main })); if (sub) td.appendChild(h("small", { class: mode === "hist" ? "rust" : "", text: sub }));
          if (r.remade) td.appendChild(h("small", { class: "remade", text: "⟳ " + yr(r.remade.y) }));
          drow.cells.push({ main: main, sub: sub, subColor: mode === "hist" ? "rust" : "" });
          if (lines) lines.push(p.name + " / " + row2.label + " / " + p.cols[ci] + ": " + r.d.was + " " + r.d.ipa + "  (" + r.early + ")");
        }
        tr.appendChild(td);
      });
      tbody.appendChild(tr); data.rows.push(drow);
    });
    tbl.appendChild(tbody);
    return { el: h("div", { class: "chartwrap" }, tbl), data: data };
  }
  function chartButton(getData, fileName) {
    return h("button", { class: "btn small noprint", type: "button", text: "Save as image", onclick: function () {
      if (!window.GlossoChart) return;
      window.GlossoChart.png(getData()).then(function (b) { if (b) saveFile(b, slug(fileName) + ".png", "image/png"); else toast("Could not draw the chart"); });
    } });
  }
  function mergeWS(w) {
    var added = 0, idMap = {};
    w.families.forEach(function (f) { if (!getFam(f.id)) WS.families.push(f); });
    w.langs.forEach(function (L2) {
      var L = getLang(L2.id);
      if (L) {
        var have = new Set(L.words.map(function (x) { return x.uid; }));
        if (!L2.words.length || L2.words.some(function (x) { return have.has(x.uid); })) { L2.words.forEach(function (x) { if (!have.has(x.uid)) { L.words.push(x); added++; } }); return; }
        var old = L2.id; L2.id = newLangId(L2.name); L2.name = L2.name + " (imported)"; idMap[old] = L2.id;
      }
      WS.langs.push(L2); added += L2.words.length;
    });
    Object.keys(idMap).forEach(function (old) {
      var nw = idMap[old];
      w.langs.forEach(function (L2) {
        if (L2.parent && L2.parent.id === old) L2.parent.id = nw;
        (L2.paradigms || []).forEach(function (p) { if (p.origin === old) p.origin = nw; });
        L2.words.forEach(function (x) { if (x.from && x.from.id.indexOf(old + ".") === 0) { x.from.id = nw + x.from.id.slice(old.length); x.from.lang = nw; } });
      });
    });
    return added;
  }
  function importObj(o, mode) {
    var inc;
    if (o && o.app === "conlang-workbench" && o.ws && Array.isArray(o.ws.langs)) inc = clone(o.ws);
    else { toast("That file is not a Glossopoeia or Conlang Workbench backup."); return Promise.resolve(); }
    return upgrade(inc).then(function (w) {
      if (!w.langs.length) { toast("That backup has no languages in it."); return; }
      var msg;
      if (mode === "replace") { WS = w; attachSite(); msg = "Backup restored: " + w.langs.length + " language" + (w.langs.length === 1 ? "" : "s"); }
      else { var n = mergeWS(w); if (!getLang(WS.active)) WS.active = w.active && getLang(w.active) ? w.active : WS.langs[0].id; msg = n.toLocaleString() + " words added"; }
      saveWS(); draft = null; rebuildAll(); renderSearch(true); renderMore(); toast(msg);
    }, function () { toast("Could not read that backup."); });
  }
  /* the Latin to Italian example, added to this project as a ready-made language */
  function exampleLang() { return WS.langs.filter(function (L) { return L.sample; })[0] || null; }
  /* example copies made before an update keep the old data; offer the new version */
  var EXV = 3;
  function isExample(L) { return !!(L && (L.sample || L.exv || (L.id === "italian" && L.lbl && L.lbl.a === "Vulgar Latin"))); }
  function staleExample() { return WS.langs.filter(function (L) { return isExample(L) && (L.exv || 0) < EXV; })[0] || null; }
  function exampleBanner() {
    var old = $("exupd"); if (old) old.remove();
    var L = staleExample(), list = $("list");
    if (!L || !list || L.pub) return;
    try { if (localStorage.getItem("glosso-exupd-" + EXV) === "no") return; } catch (x) {}
    var bar = h("div", { class: "box exupd", id: "exupd" },
      h("p", null, h("b", { text: "A newer version of the Latin to Italian example is ready." }), " It now has over 2,000 of the most common Italian words, with every form checked against real Italian. Updating replaces the example's languages, so changes you made to them will be lost."),
      h("div", { class: "inline" },
        h("button", { class: "btn primary", type: "button", text: "Update the example", onclick: function () { updateExample(this); } }),
        h("button", { class: "btn", type: "button", text: "Not now", onclick: function () { try { localStorage.setItem("glosso-exupd-" + EXV, "no"); } catch (x) {} bar.remove(); } })));
    list.parentNode.insertBefore(bar, list);
  }
  function updateExample(btn) {
    if (btn) { btn.disabled = true; btn.textContent = "Updating…"; }
    fetch("example.json", { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }).then(function (d) { return upgrade(d); }).then(function (w) {
      var wasSample = WS.langs.some(function (L) { return L.sample; });
      w.families.forEach(function (f) { if (!getFam(f.id)) WS.families.push(f); });
      w.langs.forEach(function (N) {
        if (wasSample) N.sample = true;
        var i = -1; WS.langs.forEach(function (L, k) { if (L.id === N.id) i = k; });
        if (i >= 0) WS.langs[i] = N; else WS.langs.push(N);
      });
      WS.active = w.langs[0].id; if (!saveWS()) return;
      rebuildAll(); renderSearch(true); toast("Updated the example"); location.hash = "#/dict";
    }).catch(function () { if (btn) { btn.disabled = false; btn.textContent = "Update the example"; } toast("Could not load the update. Check your connection and try again."); });
  }
  function addExample() {
    var ex = exampleLang();
    if (ex) { setActive(ex.id); location.hash = "#/dict"; return; }
    toast("Loading the example…");
    fetch("example.json").then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }).then(function (d) { return upgrade(d); }).then(function (w) {
      w.langs.forEach(function (L) { L.sample = true; });
      mergeWS(w); WS.active = (exampleLang() || WS.langs[0]).id; saveWS(); draft = null; rebuildAll(); renderSearch(true);
      toast("Added the Latin to Italian example"); location.hash = "#/dict";
    }).catch(function () { toast("Could not load the example. Check your connection and try again."); });
  }
  function renderMore() {
    var words = 0, rules = 0; WS.langs.forEach(function (L) { words += L.words.length; rules += RT[L.id] ? RT[L.id].eng.ruleCount : 0; });
    $("more-stats").textContent = WS.langs.length ? WS.langs.length + " language" + (WS.langs.length === 1 ? "" : "s") + " in " + WS.families.length + " famil" + (WS.families.length === 1 ? "y" : "ies") + ", " + words.toLocaleString() + " words and " + rules + " sound changes in this project." : "Nothing is stored on this device yet.";
    var sel = clear($("m-csvlang")); WS.langs.forEach(function (L) { sel.appendChild(opt(L.id, L.name, L.id === WS.active)); });
    $("m-csvbox").hidden = !WS.langs.length;
    if ($("m-pubbox")) $("m-pubbox").hidden = !ownLangs().length;
    soundCard();
    $("m-example").textContent = exampleLang() ? "Open the Latin to Italian example" : "Add the Latin to Italian example";
    $("m-ver").textContent = "Glossopoeia Studio " + VERSION + " · based on Conlang Workbench";
  }
  function initMore() {
    $("m-export").onclick = function () { saveFile(JSON.stringify(backupObj()), "conlang-backup-" + stamp() + ".json", "application/json"); };
    $("m-copy").onclick = function () {
      var t = JSON.stringify(backupObj());
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { toast("Backup copied"); }, function () { toast("Copy failed. Use Export instead."); });
      else toast("Copy is not available here. Use Export.");
    };
    $("m-import").onchange = function (e) {
      var f = e.target.files[0]; if (!f) return; var r = new FileReader();
      r.onload = function () { var o; try { o = JSON.parse(r.result); } catch (x) { toast("Could not read that file."); return; } importObj(o, $("m-mode").value); };
      r.readAsText(f); e.target.value = "";
    };
    $("m-pasteimport").onclick = function () { var o; try { o = JSON.parse($("m-paste").value); } catch (x) { toast("Could not read that text."); return; } importObj(o, $("m-mode").value).then(function () { $("m-paste").value = ""; }); };
    $("m-csv").onclick = function () { var L = getLang($("m-csvlang").value); if (L) exportCSV(L); };
    $("m-xlsx").onclick = function () { var L = getLang($("m-csvlang").value); if (L) exportXLSX([L], L.name); };
    $("m-xlsxall").onclick = function () { if (WS.langs.length) exportXLSX(WS.langs.slice(), (window.GlossoCloud && window.GlossoCloud.name) || "conlangs"); };
    $("m-example").onclick = addExample;
    var er = $("m-erase");
    er.onclick = function () {
      if (er.getAttribute("data-c") !== "1") { er.setAttribute("data-c", "1"); er.textContent = "Tap again to erase everything"; setTimeout(function () { er.removeAttribute("data-c"); er.textContent = "Erase everything on this device"; }, 4000); return; }
      er.removeAttribute("data-c"); er.textContent = "Erase everything on this device";
      store.clear().then(function () { WS = { v: 2, active: "", families: [], langs: [], learn: newLearn() }; attachSite(); draft = null; rebuildAll(); renderSearch(true); toast("Everything was erased from this device"); location.hash = "#/welcome"; });
    };
  }

  /* ---------- paradigms and all forms ---------- */
  var POSALIAS = { verb: ["Vt", "Vi"], verbs: ["Vt", "Vi"], noun: ["N"], nouns: ["N"], adj: ["A"], adjective: ["A"], any: [], all: [] };
  var PAR_EXAMPLE = "name: Noun cases\npos: N\ncols: Singular | Plural\nNominative | V | V+lAr\nGenitive | V+in | V+lAr+in\nrules: A > e / {e i} C* _\nrules: A > a / {a o u} C* _";
  function parseParadigm(text, L) {
    var p = { name: "", pos: [], cond: "", tags: "", tagcells: [], where: [], rules: [], after: [], changes: [], from: null, until: null, cols: [], rows: [] }, err = null, codes = posList(L).map(function (x) { return x[0]; });
    String(text).split("\n").forEach(function (raw) {
      var line = raw.trim(); if (!line || err) return;
      // when <tags>: Row / Column = form   (a different form for words with these tags)
      var wm = line.match(/^when\s+(.+?)\s*:\s*(.+?)\s*\/\s*(.+?)\s*=\s*(.*)$/i);
      if (wm) {
        var pw = TG.parse(wm[1]); if (pw.error) { err = "when " + wm[1] + ": " + pw.error; return; }
        p.tagcells.push({ when: wm[1].trim(), row: wm[2].trim(), col: wm[3].trim(), t: wm[4].trim() || "-" }); return;
      }
      if (/^when\b/i.test(line)) { err = "Write it as  when masculine & !hard: Row / Column = form  (use * for every row or column)"; return; }
      var tm = line.match(/^tags\s*:\s*(.*)$/i);
      if (tm) { var pt = TG.parse(tm[1]); if (pt.error) { err = "tags: " + pt.error; return; } p.tags = tm[1].trim(); return; }
      var cm = line.match(/^change\s+(-?\d+(?:\.\d+)?)\s*:\s*(.+?)\s*\/\s*(.+?)\s*=\s*(.*)$/i);
      if (cm) { p.changes.push({ y: parseFloat(cm[1]), row: cm[2].trim(), col: cm[3].trim(), t: cm[4].trim() || "-" }); return; }
      if (/^change\b/i.test(line)) { err = "Write a change as  change 500: Row / Column = new form  (use * for every row or column)"; return; }
      var fu = line.match(/^(from|until)\s*:\s*(-?\d+(?:\.\d+)?)?\s*$/i);
      if (fu) { if (fu[2] != null) p[fu[1].toLowerCase()] = parseFloat(fu[2]); return; }
      var m = line.match(/^(name|pos|if|where|cols|rules?|after)\s*:\s*(.*)$/i);
      if (m) {
        var k = m[1].toLowerCase(), val = m[2].trim();
        if (k === "name") p.name = val;
        else if (k === "if") p.cond = val;
        else if (k === "cols") p.cols = val.split("|").map(function (x) { return x.trim(); });
        else if (k === "rule" || k === "rules") { if (val) p.rules.push(val); }
        else if (k === "after") { if (val) p.after.push(val); }
        else if (k === "where") {
          if (!val) return;
          var w = val.match(/^(.+?)\s*(!=|=)\s*(.+)$/);
          if (!w) { err = "Write a condition as  where: Noun class = II  (or !=)"; return; }
          p.where.push([w[1].trim(), w[2], w[3].trim()]);
        }
        else val.split(/[\s,]+/).filter(Boolean).forEach(function (t) {
          var al = POSALIAS[t.toLowerCase()];
          if (al) al.forEach(function (x) { if (p.pos.indexOf(x) < 0) p.pos.push(x); });
          else if (codes.indexOf(t) >= 0) { if (p.pos.indexOf(t) < 0) p.pos.push(t); }
          else err = "Unknown part of speech “" + t + "”. This language has: " + codes.join(", ") + ".";
        });
        return;
      }
      var parts = line.split("|").map(function (x) { return x.trim(); });
      if (parts.length < 2) { err = "Write each row as: Label | cell | cell"; return; }
      p.rows.push({ label: parts[0], cells: parts.slice(1) });
    });
    if (err) return { err: err };
    if (!p.name) return { err: "Add a line  name: …" };
    if (!p.cols.length || !p.cols[0]) return { err: "Add a line  cols: Column one | Column two" };
    if (!p.rows.length) return { err: "Add at least one row" };
    for (var i = 0; i < p.rows.length; i++) if (p.rows[i].cells.length !== p.cols.length) return { err: "Row “" + p.rows[i].label + "” has " + p.rows[i].cells.length + " cells but there are " + p.cols.length + " columns." };
    if (p.cond) { try { new RegExp(p.cond); } catch (x) { return { err: "The if: line is not a valid pattern." }; } }
    for (var c = 0; c < p.changes.length; c++) {
      var ch = p.changes[c];
      if (ch.row !== "*" && findRow(p, ch.row) < 0) return { err: "change " + ch.y + ": there is no row “" + ch.row + "”." };
      if (ch.col !== "*" && findCol(p, ch.col) < 0) return { err: "change " + ch.y + ": there is no column “" + ch.col + "”." };
      var refs = ch.t.match(/\[[^\]]+\]/g) || [];
      for (var q = 0; q < refs.length; q++) if (!refCell(p, refs[q].slice(1, -1), 0, 0)) return { err: "change " + ch.y + ": can't find " + refs[q] + ". Use [Row / Column], [Column] or [Row]." };
    }
    var bad = null;
    [p.rules, p.after].forEach(function (list) { list.forEach(function (r) { var c = TG.splitCond(r); if (!bad && c.cond) { var pc = TG.parse(c.cond); if (pc.error) bad = "In [" + c.cond + "]: " + pc.error; } }); });
    for (var tci = 0; tci < p.tagcells.length && !bad; tci++) {
      var tcl = p.tagcells[tci];
      if (tcl.row !== "*" && findRow(p, tcl.row) < 0) bad = "when " + tcl.when + ": there is no row “" + tcl.row + "”.";
      else if (tcl.col !== "*" && findCol(p, tcl.col) < 0) bad = "when " + tcl.when + ": there is no column “" + tcl.col + "”.";
    }
    if (bad) return { err: bad };
    [["rules", p.rules.map(function (r) { return TG.splitCond(r).rule; })], ["after", p.after.map(function (r) { return TG.splitCond(r).rule; })]].forEach(function (g) {
      if (bad || !g[1].length) return;
      var en = W.makeEngine({ classes: L.cfg.classes, stress: L.cfg.stress, input: "", roman: "", ipa: "", items: g[1].map(function (t) { return { t: "r", text: t, note: "", on: true }; }) });
      if (en.errors.length) bad = "In " + g[0] + ": “" + g[1][en.errors[0].n - 1] + "”: " + en.errors[0].msg;
    });
    if (bad) return { err: bad };
    return { p: p };
  }
  function fmtParadigm(p) {
    return "name: " + p.name + "\npos: " + p.pos.join(" ") + (p.cond ? "\nif: " + p.cond : "") + (p.tags ? "\ntags: " + p.tags : "") + (p.where || []).map(function (w) { return "\nwhere: " + w[0] + " " + w[1] + " " + w[2]; }).join("") + (p.rules || []).map(function (r) { return "\nrules: " + r; }).join("") + (p.after || []).map(function (r) { return "\nafter: " + r; }).join("") + (p.from != null ? "\nfrom: " + p.from : "") + (p.until != null ? "\nuntil: " + p.until : "") + "\ncols: " + p.cols.join(" | ") + "\n" + p.rows.map(function (r) { return r.label + " | " + r.cells.join(" | "); }).join("\n") + (p.changes || []).map(function (c) { return "\nchange " + c.y + ": " + c.row + " / " + c.col + " = " + c.t; }).join("") + (p.tagcells || []).map(function (c) { return "\nwhen " + c.when + ": " + c.row + " / " + c.col + " = " + c.t; }).join("");
  }
  function structureSection(L) {
    var box = h("div", { class: "sect" }, h("h3", { text: "Parts of speech and tags" }),
      h("p", { class: "hint", text: "Tags are one system. A tag category such as gender, noun class or declension has a fixed set of values and each word takes one of them; any other tag is a free label (animate, formal, hard). Forms tables, conditions and grammar rules treat both the same way: masculine & !hard, Noun class = II." }));
    var pt = h("textarea", { class: "inp mono", rows: 6, spellcheck: "false", "aria-label": "Parts of speech" }); pt.value = posList(L).map(function (p) { return p[0] + " = " + p[1]; }).join("\n");
    var ft = h("textarea", { class: "inp mono", rows: 4, spellcheck: "false", placeholder: "Noun class (N): I, II, III\nGender (N A): masculine, feminine, neuter\nDeclension (N): a-stem, i-stem\nEtymology note:", "aria-label": "Tag categories" }); ft.value = fmtFields(L.fields);
    var msg = h("p", { class: "warn" });
    box.appendChild(h("details", { class: "box" }, h("summary", { text: "Parts of speech (" + posList(L).length + ") and tag categories (" + (L.fields || []).filter(function (f) { return f.choices.length; }).length + ")" }),
      h("label", { class: "lab", text: "Parts of speech, one per line:  code = Name" }), pt,
      h("label", { class: "lab", text: "Tag categories, one per line:  Name (parts of speech): value, value. Leave the values empty for a free-text detail instead." }), ft, msg,
      L.pub ? null : h("button", { class: "btn primary", type: "button", text: "Save", onclick: function () {
        var a1 = parsePos(pt.value); if (a1.err) { msg.textContent = a1.err; return; }
        var a2 = parseFields(ft.value); if (a2.err) { msg.textContent = a2.err; return; }
        if (!a1.pos.length) { msg.textContent = "Keep at least one part of speech."; return; }
        L.pos = a1.pos; L.fields = a2.fields; saveWS(); rebuildOne(L); renderSearchChips(); toast("Saved"); renderLang(L.id);
      } })));
    return box;
  }
  /* "which words use this table": a tag condition with a plain-English reading and the language's tags to tap */
  function tagBuilder(L, ta) {
    function cur() { var m = ta.value.match(/^tags\s*:\s*(.*)$/im); return m ? m[1].trim() : ""; }
    function put(v) {
      v = v.trim();
      if (/^tags\s*:/im.test(ta.value)) ta.value = v ? ta.value.replace(/^tags\s*:.*$/im, "tags: " + v) : ta.value.replace(/^tags\s*:.*\n?/im, "");
      else if (v) ta.value = ta.value.replace(/^(pos\s*:.*)$/im, "$1\ntags: " + v) === ta.value ? "tags: " + v + "\n" + ta.value : ta.value.replace(/^(pos\s*:.*)$/im, "$1\ntags: " + v);
    }
    var inp = h("input", { class: "inp", autocomplete: "off", autocapitalize: "off", spellcheck: "false", placeholder: "Every word (type tags, e.g. masculine & !hard)", "aria-label": "Tags this table applies to" });
    inp.value = cur();
    var say = h("p", { class: "hint" });
    function show() {
      var v = inp.value.trim(), pr = TG.parse(v);
      say.textContent = !v ? "Applies to every word of the parts of speech below." : pr.error ? "⚠ " + pr.error : "Applies to words that are " + TG.describe(v) + "."
        + (RT[L.id] ? " (" + RT[L.id].entries.filter(function (e) { return tagTest(v, e); }).length + " words)" : "");
      say.className = pr.error ? "warn" : "hint";
    }
    inp.oninput = function () { show(); if (!TG.parse(inp.value).error) put(inp.value); };
    ta.addEventListener("input", function () { if (document.activeElement === ta) { inp.value = cur(); show(); } });
    var chips = h("div", { class: "chips tagpick" }), tags = (L.fields || []).filter(function (f) { return f.choices.length; }).reduce(function (o, f) { return o.concat(f.choices.map(function (c) { return { name: c, n: 0 }; })); }, []).concat(allTags(L)).slice(0, 40), neg = false;
    var notBtn = h("button", { class: "chip", type: "button", "aria-pressed": "false", text: "not…", title: "The next tag you tap is one the words must NOT have" });
    notBtn.onclick = function () { neg = !neg; notBtn.setAttribute("aria-pressed", neg ? "true" : "false"); };
    chips.appendChild(notBtn);
    tags.forEach(function (t) {
      chips.appendChild(h("button", { class: "chip", type: "button", text: t.name, onclick: function () {
        var term = /[\s]/.test(t.name) ? '"' + t.name + '"' : t.name;
        inp.value = (inp.value.trim() ? inp.value.trim() + " & " : "") + (neg ? "!" : "") + term;
        neg = false; notBtn.setAttribute("aria-pressed", "false"); inp.oninput();
      } }));
    });
    show();
    return h("div", { class: "tagbuild" }, h("label", { class: "lab", text: "Which words use this table" }), inp, say, tags.length ? chips : h("p", { class: "hint", text: "Give words tags on their edit page (Tags), then choose them here." }));
  }
  function paradigmSection(L, again) {
    again = again || function () { renderLang(L.id); };
    var box = h("div", { class: "sect", id: "forms-sect" }, h("h3", { text: "Forms (paradigms)" }),
      h("p", { class: "hint", text: "Tables of inflected forms: cases, plurals, tenses, agreement, anything. Each cell is the word (V) plus endings; + joins pieces into one word before the sound changes run, a space makes a separate word, V~ drops the last vowel. Limit a table with pos:, tags: (like masculine & !hard), where: (a property) or if: (a pattern). A line  when animate: Accusative / * = [Genitive]  gives words with those tags a different form, and a rule line can start with a condition:  rules: [masculine & hard] a > e / _ #. Add rules: lines for alternations such as vowel harmony, and after: lines for rules on the finished form. Open any word and tap All forms." }));
    (L.paradigms || []).forEach(function (p) {
      var ta = h("textarea", { class: "inp par", spellcheck: "false", autocapitalize: "off", "aria-label": p.name }); ta.value = fmtParadigm(p);
      var msg = h("p", { class: "warn" });
      var inh = p.origin && p.origin !== L.id && getLang(p.origin);
      box.appendChild(h("details", { class: "box" }, h("summary", { text: p.name + (inh ? "  (from " + inh.name + ")" : "") + (p.tags ? "  · " + TG.describe(p.tags) : "") }), L.pub ? null : tagBuilder(L, ta), ta, msg,
        h("div", { class: "inline" },
          h("button", { class: "btn primary", type: "button", text: "Save", hidden: !!L.pub, onclick: function () {
            var r = parseParadigm(ta.value, L); if (r.err) { msg.textContent = r.err; return; }
            p.name = r.p.name; p.pos = r.p.pos; p.cond = r.p.cond; p.tags = r.p.tags; p.tagcells = r.p.tagcells; p.where = r.p.where; p.rules = r.p.rules; p.after = r.p.after; p.changes = r.p.changes; p.from = r.p.from; p.until = r.p.until; p.cols = r.p.cols; p.rows = r.p.rows; delete FIDX[L.id]; saveWS(); toast("Saved"); again();
          } }),
          h("button", { class: "btn danger", type: "button", text: "Delete", hidden: !!L.pub, onclick: function (ev) {
            var b = ev.target; if (b.getAttribute("data-c") !== "1") { b.setAttribute("data-c", "1"); b.textContent = "Tap again"; return; }
            L.paradigms = L.paradigms.filter(function (x) { return x !== p; }); saveWS(); again();
          } }))));
    });
    if (L.pub) return box;
    var nta = h("textarea", { class: "inp par", spellcheck: "false", autocapitalize: "off", "aria-label": "New paradigm" }); nta.value = PAR_EXAMPLE;
    var nmsg = h("p", { class: "warn" });
    box.appendChild(h("details", { class: "box" }, h("summary", { text: "Add a paradigm" }), tagBuilder(L, nta), nta, nmsg,
      h("button", { class: "btn primary", type: "button", text: "Add", onclick: function () {
        var r = parseParadigm(nta.value, L); if (r.err) { nmsg.textContent = r.err; return; }
        r.p.id = slug(r.p.name) + "-" + uid().slice(-3); r.p.origin = L.id; L.paradigms.push(r.p); delete FIDX[L.id]; saveWS(); toast("Added"); again();
      } })));
    return box;
  }
  function vset(eng) { var s = new Set(); (eng.classes.V || []).forEach(function (x) { s.add(x.toLowerCase()); }); return s; }
  function applyTemplate(tmpl, base, conv, V) {
    return tmpl.trim().split(/\s+/).map(function (w) {
      return w.split("+").map(function (m) {
        if (m === "V") return base;
        if (m === "V~") { var cs = Array.from(base); if (cs.length && V.has(cs[cs.length - 1])) cs.pop(); return cs.join(""); }
        var cut = m.match(/^V-(\d+)$/);   // V-3: the word without its last 3 letters (amāre → am)
        if (cut) { var cs2 = Array.from(base); return cs2.slice(0, Math.max(0, cs2.length - +cut[1])).join(""); }
        return conv(m);
      }).join("");
    }).join(" ");
  }
  function ancestorChain(e) {
    var chain = [e], x = e, g = 0;
    while (x.inh && x.from && GLOB.get(x.from.id) && g++ < 12) { x = GLOB.get(x.from.id); chain.unshift(x); }
    return chain;
  }
  function lineagePath(O, tgt) {
    var path = [getLang(tgt)], x = getLang(tgt), g = 0;
    while (x && x.id !== O && x.parent && g++ < 12) { x = getLang(x.parent.id); if (x) path.unshift(x); }
    return x && x.id === O ? path : null;
  }
  /* ---------- computing inflected forms, including grammar that changes over time ---------- */
  /* run an internal form from chain position k to the end of the chain (or to `year`, an absolute year) */
  function evolveFrom(chain, k, cur, opts0, year) {
    var segs = [], last = chain.length - 1;
    for (var i = k; i <= last; i++) {
      var rtx = RT[chain[i].lang], o = i === k ? opts0 : { raw: true };
      if (i < last) o.uptoRule = chain[i + 1].from.rule;
      var stop = false;
      if (year != null) { o.until = year - rtx.L.start; if (i < last && year < RT[chain[i + 1].lang].L.start) stop = true; }
      var d = rtx.eng.derive(cur, o); segs.push({ L: rtx.L, d: d }); cur = d.form; if (stop) break;
    }
    return segs;
  }
  /* a cell as first defined by the table (no later grammar changes) */
  function baseCell(e, p, tmpl, year) {
    tmpl = String(tmpl || "").trim(); if (!tmpl || tmpl === "-") return null;
    var chain = ancestorChain(e), O = p.origin || e.lang, si = -1, pure = tmpl === "V", segs, early;
    chain.forEach(function (x, i) { if (x.lang === O) si = i; });
    if (si >= 0) {
      var a = chain[si], cur = pure ? a.proto : preRules(p, a.lang, applyTemplate(tmpl, a.proto.toLowerCase(), function (m) { return m; }, vset(RT[a.lang].eng)), e);
      var oa = pure ? dopts(a) : (a.raw ? { raw: true, restress: true } : (a.entry > 0 ? { after: a.entry } : {}));
      if (!pure && a === e) { var xa = wordExtra(e); if (xa && xa.length) oa.extra = xa; }
      segs = evolveFrom(chain, si, cur, oa, year);
    } else {
      var rte = RT[e.lang], path = lineagePath(O, e.lang);
      var conv = function (m) {
        if (!path || path.length < 2) return m; var c = m.toLowerCase();
        for (var j = 0; j < path.length - 1; j++) c = RT[path[j].id].eng.derive(c, { raw: j > 0, uptoRule: path[j + 1].parent.rule }).form.toLowerCase();
        return c;
      };
      var str = pure ? e.proto : preRules(p, e.lang, applyTemplate(tmpl, e.proto.toLowerCase(), conv, vset(rte.eng)), e);
      var o2 = pure ? dopts(e) : (e.raw ? { raw: true, restress: true } : (e.entry > 0 ? { after: e.entry } : {}));
      if (!pure) { var xb = wordExtra(e); if (xb && xb.length) o2.extra = xb; }
      if (year != null) o2.until = year - rte.L.start;
      segs = [{ L: rte.L, d: rte.eng.derive(str, o2) }];
    }
    early = segs[0].d.stages[0].form;
    return { segs: segs, d: segs[segs.length - 1].d, early: early, pure: pure };
  }
  function findCol(p, name) { return p.cols.indexOf(name); }
  function findRow(p, name) { for (var i = 0; i < p.rows.length; i++) if (p.rows[i].label === name) return i; return -1; }
  /* resolve [Row / Col], [Col] or [Row] relative to the current cell */
  function refCell(p, ref, ri, ci) {
    var parts = ref.split("/").map(function (x) { return x.trim(); });
    if (parts.length === 2) { var r = parts[0] === "*" ? ri : findRow(p, parts[0]), c = parts[1] === "*" ? ci : findCol(p, parts[1]); return r >= 0 && c >= 0 ? [r, c] : null; }
    var c1 = findCol(p, parts[0]); if (c1 >= 0) return [ri, c1];
    var r1 = findRow(p, parts[0]); if (r1 >= 0) return [r1, ci];
    return null;
  }
  function changesFor(p, ri, ci) {
    var rl = p.rows[ri].label, cl = p.cols[ci];
    return (p.changes || []).map(function (c, i) { return { c: c, i: i }; })
      .filter(function (x) { return (x.c.row === "*" || x.c.row === rl) && (x.c.col === "*" || x.c.col === cl); })
      .sort(function (a, b) { return a.c.y - b.c.y || a.i - b.i; }).map(function (x) { return x.c; });
  }
  /* a cell at `year` (null = latest). strict: ignore changes made in that very year (used for analogy) */
  /* "when masculine & !hard: Plural = V~+i" lines: the last one that matches this word wins */
  function tagCellFor(e, p, ri, ci) {
    var out = null, rl = p.rows[ri].label, cl = p.cols[ci];
    (p.tagcells || []).forEach(function (c) { if ((c.row === "*" || c.row === rl) && (c.col === "*" || c.col === cl) && tagTest(c.when, e)) out = c.t; });
    return out;
  }
  function formKey(p, ri, ci) { return p.id + "|" + p.rows[ri].label + "|" + p.cols[ci]; }
  function cellAt(e, p, ri, ci, year, strict, depth) {
    depth = depth || 0;
    // an irregular form written in for this word replaces the regular one
    var ov = e.forms && e.forms[formKey(p, ri, ci)];
    if (ov != null && String(ov).trim()) {
      var Lo = RT[e.lang] ? RT[e.lang].L : null, dov = { was: String(ov).trim(), ipa: "", form: String(ov).trim(), stages: [{ name: "Irregular form", form: String(ov).trim() }], steps: [] };
      return { segs: [{ L: Lo, d: dov }], d: dov, early: dov.was, pure: false, override: true };
    }
    var evs = changesFor(p, ri, ci).filter(function (c) { return year == null || (strict ? c.y < year : c.y <= year); });
    var ev = evs.length ? evs[evs.length - 1] : null, r, tc = tagCellFor(e, p, ri, ci);
    // a "when" line can give words with certain tags a different form; one that copies another cell starts from the beginning
    if (!ev && tc != null && /\[[^\]]+\]/.test(tc) && depth <= 6) ev = { y: (RT[e.lang] ? RT[e.lang].L.start : 0), t: tc, tag: true };
    if (!ev || depth > 6) r = baseCell(e, p, tc != null ? tc : p.rows[ri].cells[ci], year);
    else {
      var t = String(ev.t || "").trim();
      if (!t || t === "-") return { lost: ev.y };
      var chain = ancestorChain(e), stem = baseCell(e, p, "V", ev.y);
      if (!stem) return null;
      var Lk = stem.segs[stem.segs.length - 1].L, k = 0;
      chain.forEach(function (x, i) { if (x.lang === Lk.id) k = i; });
      if (chain[k].lang !== Lk.id) chain = [e];
      var V0 = vset(RT[Lk.id].eng), base = stem.d.form.toLowerCase(), single = /^\[[^\]]+\]$/.test(t), built;
      var resolve = function (ref) { var rc = refCell(p, ref, ri, ci); if (!rc) return null; return cellAt(e, p, rc[0], rc[1], ev.y, true, depth + 1); };
      if (single) { var one = resolve(t.slice(1, -1)); if (!one || one.lost) return { lost: ev.y }; built = one.d.form; }
      else built = preRules(p, Lk.id, t.split(/\s+/).map(function (w) {
        return w.split("+").map(function (m) {
          if (m === "V") return base;
          if (m === "V~") { var cs = Array.from(base); if (cs.length && V0.has(cs[cs.length - 1])) cs.pop(); return cs.join(""); }
          var cut2 = m.match(/^V-(\d+)$/); if (cut2) { var cs3 = Array.from(base); return cs3.slice(0, Math.max(0, cs3.length - +cut2[1])).join(""); }
          var rm = m.match(/^\[(.+)\]$/);
          if (rm) { var x = resolve(rm[1]); return x && !x.lost ? x.d.form.toLowerCase() : ""; }
          return m;
        }).join("");
      }).join(" "), e);
      var o = { raw: true, restress: !single }, rel = ev.y - Lk.start; if (rel > 0) o.after = rel;
      var segs = evolveFrom(chain, k, built, o, year);
      var shown = RT[Lk.id].eng.spell(built.toLowerCase()).was;
      r = ev.tag ? { segs: segs, d: segs[segs.length - 1].d, early: shown, pure: false, tagged: true } : { segs: stem.segs.concat([{ remade: ev, built: shown }]).concat(segs), d: segs[segs.length - 1].d, early: shown, remade: ev, pure: false };
    }
    if (!r || r.lost) return r;
    var aft = rulesFor(p.after, e);
    if (!r.pure && aft.length) {
      var last = r.segs[r.segs.length - 1], Lz = last.L, dl = r.d, f2 = ruleEngine(Lz.id, aft).applyRules(dl.form);
      if (f2 !== dl.form) { var sp = RT[Lz.id].eng.spell(f2); r.d = { was: sp.was, ipa: sp.ipa, form: f2, stages: dl.stages.concat([{ name: "After rules", form: f2 }]), steps: dl.steps }; r.segs[r.segs.length - 1] = { L: Lz, d: r.d }; }
    }
    return r;
  }
  /* kept for callers that only know a template */
  function cellForm(e, p, tmpl, year) { return baseCell(e, p, tmpl, year); }
  var RULE_ENGINES = new Map();
  function ruleEngine(langId, rules) {
    var L = getLang(langId), key = langId + "\u0001" + L.cfg.classes + "\u0001" + rules.join("\n");
    if (!RULE_ENGINES.has(key)) RULE_ENGINES.set(key, W.makeEngine({ classes: L.cfg.classes, stress: L.cfg.stress, input: "", roman: "", ipa: "", items: rules.map(function (t) { return { t: "r", text: t, note: "", on: true }; }) }));
    return RULE_ENGINES.get(key);
  }
  function preRules(p, langId, str, e) { var rs = rulesFor(p.rules, e); return rs.length ? ruleEngine(langId, rs).applyRules(str) : str; }
  function paradigmsFor(e) {
    var L = langOf(e), pr = e.proto.toLowerCase();
    return (L.paradigms || []).filter(function (p) {
      if (p.pos.length && p.pos.indexOf(e.pos) < 0) return false;
      if (p.cond) { try { if (!new RegExp(p.cond).test(pr)) return false; } catch (x) { return false; } }
      if (p.tags && !tagTest(p.tags, e)) return false;
      return (p.where || []).every(function (w) { var v = (e.f || {})[w[0]] || ""; return w[1] === "=" ? v === w[2] : v !== w[2]; });
    });
  }
  function tableLive(p, year, endY) { var Y = year == null ? (endY == null ? Infinity : endY) : year; return (p.from == null || Y >= p.from) && (p.until == null || Y < p.until); }
  var FM = { mode: "spell", view: "chart" };
  function stageChain(r) {
    var out = h("div", { class: "chain" }), first = true;
    function put(x) { if (!first) out.appendChild(h("span", { class: "arr", text: " → " })); out.appendChild(document.createTextNode(x)); first = false; }
    r.segs.forEach(function (s, si) {
      if (s.remade) { out.appendChild(h("span", { class: "remade", text: " ⟳ remade in year " + yr(s.remade.y) + ": " })); out.appendChild(document.createTextNode(s.built)); first = false; return; }
      if (si && !r.segs[si - 1].remade) out.appendChild(document.createTextNode(" ⑂ "));
      var last = null;
      s.d.stages.forEach(function (st2, k) { if (si && !r.segs[si - 1].remade && k === 0) { last = st2.form; return; } if (st2.form !== last) { if (!(si && r.segs[si - 1].remade && k === 0)) put(st2.form); last = st2.form; } });
    });
    out.appendChild(h("span", { class: "arr", text: " → " })); out.appendChild(h("b", { text: r.d.was }));
    return out;
  }
  function renderForms(id) {
    var v = clear($("v-forms")), e = GLOB.get(id);
    v.appendChild(h("button", { class: "back", type: "button", text: "← Back", onclick: goBack }));
    if (!e) { v.appendChild(h("div", { class: "empty", text: "That entry no longer exists." })); return; }
    var L = langOf(e), rt = RT[L.id], ps = paradigmsFor(e), chain = ancestorChain(e);
    v.appendChild(h("div", { class: "dhead" }, h("div", { class: "l1" }, h("span", { class: "was", text: e.was }), h("span", { class: "ipa", text: e.ipa }), h("span", { class: "pos", text: posName(L, e.pos) })),
      h("div", { class: "dgloss", text: e.glossNow }), h("div", { class: "l3" }, link("#/e/" + e.id, "Open entry"), link("#/grammar?lang=" + enc(L.id) + "&sec=forms", "Edit tables"))));
    if (!ps.length) { v.appendChild(h("p", { class: "hint" }, "No forms tables apply to this word in " + L.name + ". Add one on ", link("#/grammar?lang=" + enc(L.id) + "&sec=forms", "the Grammar tab"), ".")); return; }
    var lo = RT[chain[0].lang].L.start + (chain.length === 1 ? Math.max(0, e.entry) : 0), hi = L.start + rt.eng.span, endY = hi, year = null;
    ps.forEach(function (p) { (p.changes || []).forEach(function (c) { if (c.y > hi) hi = c.y; }); if (p.from != null && p.from > hi) hi = p.from; if (p.until != null && p.until > hi) hi = p.until; });
    var views = h("div", { class: "chips", role: "group", "aria-label": "Layout" });
    [["chart", "Chart"], ["cards", "Cards"]].forEach(function (m) { chip(views, m[0], m[1], FM.view, function (k) { FM.view = k; draw(); }); });
    v.appendChild(views);
    var modes = h("div", { class: "chips", role: "group", "aria-label": "Show" }), out = h("div");
    [["spell", "Spelling"], ["ipa", "IPA"], ["early", "Earliest form"], ["hist", "All stages"]].forEach(function (m) { chip(modes, m[0], m[1], FM.mode, function (k) { FM.mode = k; draw(); }); });
    v.appendChild(modes);
    var yl = h("div", { class: "hint" }), rg = null;
    if (hi > lo) {
      rg = h("input", { type: "range", min: lo, max: hi, step: 1, value: hi, "aria-label": "Year" });
      rg.oninput = function () { year = parseFloat(rg.value) >= hi ? null : parseFloat(rg.value); draw(); };
      v.appendChild(rg);
    }
    v.appendChild(yl); v.appendChild(out);
    var lines = [];
    function draw() {
      clear(out); lines = [];
      yl.textContent = hi > lo ? (year == null ? "Showing the latest forms. Drag to see them in an earlier year (" + yr(lo) + "–" + yr(hi) + ")." : "Showing the forms as they were in year " + yr(year) + ".") : "";
      ps.forEach(function (p) {
        out.appendChild(h("h3", { text: p.name }));
        if (!tableLive(p, year, endY)) { out.appendChild(h("p", { class: "hint", text: year != null && p.from != null && year < p.from ? "Not yet in use: this table appears in year " + yr(p.from) + "." : "No longer in use after year " + yr(p.until) + "." })); return; }
        var chg = (p.changes || []).filter(function (c) { return year == null || c.y <= year; });
        if (chg.length) out.appendChild(h("p", { class: "hint", text: "Includes " + chg.length + " later grammar change" + (chg.length === 1 ? "" : "s") + ". Cells marked ⟳ were remade." }));
        if (FM.view === "chart") {
          var pc = paradigmChart(e, p, year, FM.mode, lines);
          out.appendChild(pc.el);
          out.appendChild(h("div", { class: "inline" }, chartButton(function () { return pc.data; }, e.was + "-" + p.name)));
          return;
        }
        var grid = h("div", { class: "fgrid" });
        p.rows.forEach(function (row2, ri) {
          var card = h("div", { class: "fcard" }, h("h4", { text: row2.label })), any = false;
          row2.cells.forEach(function (t, ci) {
            var r = cellAt(e, p, ri, ci, year); if (!r) return; any = true;
            var val = h("span", { class: "fv" });
            if (r.lost) { val.appendChild(h("span", { class: "lost", text: "—" })); val.appendChild(h("small", { text: "lost in year " + yr(r.lost) })); lines.push(p.name + " / " + row2.label + " / " + p.cols[ci] + ": (lost)"); }
            else {
              if (FM.mode === "spell") val.appendChild(document.createTextNode(r.d.was));
              else if (FM.mode === "ipa") val.appendChild(document.createTextNode(r.d.ipa));
              else if (FM.mode === "early") val.appendChild(document.createTextNode(r.early));
              else { val.appendChild(h("span", { text: r.d.was })); val.appendChild(stageChain(r)); }
              if (r.remade && FM.mode !== "hist") val.appendChild(h("small", { class: "remade", text: "⟳ remade in year " + yr(r.remade.y) + " as " + r.remade.t }));
              lines.push(p.name + " / " + row2.label + " / " + p.cols[ci] + ": " + r.d.was + " " + r.d.ipa + "  (" + r.early + ")");
            }
            card.appendChild(h("div", { class: "frow" }, h("span", { class: "fc", text: p.cols[ci] }), val));
          });
          if (any) grid.appendChild(card);
        });
        out.appendChild(grid);
      });
      out.appendChild(h("div", { class: "inline" }, h("button", { class: "btn", type: "button", text: "Copy all forms as text", onclick: function () {
        var t = e.was + " '" + e.gloss + "' (" + L.name + ")" + (year != null ? ", year " + yr(year) : "") + "\n" + lines.join("\n");
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { toast("Copied"); }, function () { toast("Copy failed"); }); else toast("Copy is not available here");
      } })));
    }
    draw();
    if (e.mine && !L.pub && e.lang === L.id) v.appendChild(irregularFormsEditor(e, L, ps));
  }
  /* irregular forms: type a form over any cell; empty = the regular form */
  function irregularFormsEditor(e, L, ps) {
    var w = L.words.filter(function (m) { return L.id + ".m" + m.uid === e.id; })[0];
    var plain = {}; Object.keys(e).forEach(function (k) { plain[k] = e[k]; }); plain.forms = null;
    var cur = w && w.forms ? clone(w.forms) : {}, count = Object.keys(cur).length, inputs = [];
    var box = h("details", { class: "box irrforms" }, h("summary", { text: "Irregular forms" + (count ? " (" + count + ")" : "") }),
      h("p", { class: "hint", text: "If this word has forms the rules don't produce (like Italian ho, hai, ha for avere), type them here. Leave a box empty to keep the regular form shown in grey." }));
    ps.forEach(function (p) {
      if (!tableLive(p, null, L.start + RT[L.id].eng.span)) return;
      box.appendChild(h("h4", { text: p.name }));
      var grid = h("div", { class: "irrgrid" });
      p.rows.forEach(function (row, ri) { row.cells.forEach(function (t, ci) {
        if (!String(t).trim() || String(t).trim() === "-") return;
        var reg = cellAt(plain, p, ri, ci, null), key = formKey(p, ri, ci);
        var inp = h("input", { class: "inp", autocomplete: "off", autocapitalize: "off", spellcheck: "false", placeholder: reg && !reg.lost ? reg.d.was : "—", "aria-label": (p.rows.length > 1 ? row.label + " " : "") + p.cols[ci] });
        inp.value = cur[key] || ""; inputs.push([key, inp]);
        grid.appendChild(h("label", { class: "irrcell" }, h("span", { text: (p.rows.length > 1 ? row.label + " · " : "") + p.cols[ci] }), inp));
      }); });
      box.appendChild(grid);
    });
    box.appendChild(h("div", { class: "inline" }, h("button", { class: "btn primary", type: "button", text: "Save irregular forms", onclick: function () {
      if (!w) return;
      var f = {}; inputs.forEach(function (x) { var val = x[1].value.trim(); if (val) f[x[0]] = val; });
      if (Object.keys(f).length) w.forms = f; else delete w.forms;
      if (!saveWS()) return; rebuildOne(L); toast("Saved"); renderForms(e.id);
    } })));
    return box;
  }

  /* ---------- search inside inflected forms (built in the background, on demand) ---------- */
  var FIDX = {}, fidxBusy = {};
  function formIndex(L) {
    var rt = RT[L.id], key = rt.rev + ":" + JSON.stringify(L.paradigms || []).length;
    var ix = FIDX[L.id];
    if (ix && ix.key === key) return ix.done ? ix : null;
    if (fidxBusy[L.id] === key) return null;
    fidxBusy[L.id] = key;
    var items = [], ents = rt.entries.slice(), i = 0;
    (function step() {
      if (fidxBusy[L.id] !== key) return;
      var t0 = Date.now();
      while (i < ents.length && Date.now() - t0 < 12) {
        var e = ents[i++];
        paradigmsFor(e).forEach(function (p) {
          if (!tableLive(p, null, L.start + rt.eng.span)) return;
          p.rows.forEach(function (row2, ri) {
            row2.cells.forEach(function (t, ci) {
              if (String(t).trim() === "V" && !(p.changes || []).length) return;
              var r; try { r = cellAt(e, p, ri, ci, null); } catch (x) { r = null; }
              if (!r || r.lost) return;
              items.push({ e: e, was: r.d.was, f: fold(r.d.was), early: fold(r.early), label: (p.name ? p.name + ": " : "") + row2.label + ", " + p.cols[ci] });
            });
          });
        });
      }
      if (i < ents.length) setTimeout(step, 0);
      else { FIDX[L.id] = { key: key, done: true, items: items }; delete fidxBusy[L.id]; if (st.q.trim() && currentView === "search") renderSearch(false); }
    })();
    return null;
  }

  /* ---------- formatted text (a small, safe Markdown subset) ---------- */
  function mdInline(text, parent) {
    var re = /(\[\[([^\]|]+)(?:\|([^\]]+))?\]\]|\*\*([^*]+)\*\*|\*([^*\s][^*]*?)\*|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\))/g, last = 0, m;
    text = String(text || "");
    while ((m = re.exec(text))) {
      if (m.index > last) parent.appendChild(document.createTextNode(text.slice(last, m.index)));
      // [[word]] or [[word|shown text]]: a link to the word's entry in the lexicon
      if (m[2] != null) { parent.appendChild(wordLink(MD_LANG || activeL(), m[2].trim(), m[3] ? m[3].trim() : null)); last = re.lastIndex; continue; }
      m = [m[0], null, m[4], m[5], m[6], m[7], m[8]];
      if (m[2] != null) parent.appendChild(h("strong", { text: m[2] }));
      else if (m[3] != null) parent.appendChild(h("em", { text: m[3] }));
      else if (m[4] != null) parent.appendChild(h("code", { text: m[4] }));
      else {
        var url = m[6], ext = /^https?:\/\//i.test(url), ok = ext || /^#\//.test(url) || /^mailto:/i.test(url);
        parent.appendChild(ok ? h("a", { href: url, text: m[5], target: ext ? "_blank" : null, rel: ext ? "noopener noreferrer" : null }) : document.createTextNode(m[5]));
      }
      last = re.lastIndex;
    }
    if (last < text.length) parent.appendChild(document.createTextNode(text.slice(last)));
    return parent;
  }
  function mdTable(rows) {
    var cells = rows.map(function (r) { return r.trim().replace(/^\||\|$/g, "").split("|").map(function (c) { return c.trim(); }); });
    var t = h("table"), start = 0;
    if (cells.length > 1 && cells[1].every(function (c) { return /^:?-{2,}:?$/.test(c); })) {
      t.appendChild(h("thead", null, h("tr", null, cells[0].map(function (c) { return mdInline(c, h("th")); }))));
      start = 2;
    }
    var tb = h("tbody");
    cells.slice(start).forEach(function (r) { tb.appendChild(h("tr", null, r.map(function (c) { return mdInline(c, h("td")); }))); });
    t.appendChild(tb);
    return h("div", { class: "tablewrap" }, t);
  }
  /* grammatical labels (ACC, PST, 3PL) in small capitals; the meanings in plain text */
  function glossLabel(text) {
    var el = h("small"), re = /[1-3]?[A-Z][A-Z0-9]+|[1-3][A-Z]+/g, last = 0, m;
    while ((m = re.exec(text))) { if (m.index > last) el.appendChild(document.createTextNode(text.slice(last, m.index))); el.appendChild(h("span", { class: "gl-abbr", text: m[0].toLowerCase() })); last = re.lastIndex; }
    if (last < text.length) el.appendChild(document.createTextNode(text.slice(last)));
    return el;
  }
  /* interlinear glossed examples (Leipzig style). Labelled lines:
       text: the sentence as written     ipa: its pronunciation
       morph: segmented with - and =      gloss: one gloss per segmented word
       tr: 'free translation'             note: a comment
     or the short form: segmented words, glosses, then translation lines. */
  var EXN = 0;
  /* a segmented word in an example: the whole word links to its entry, or else each morpheme that is in the lexicon */
  function glossWord(w) {
    var L = MD_LANG || activeL(), b = h("b"), bare = w.replace(/[.,;:!?“”"'()]/g, "");
    var whole = L && lexFind(L, bare.replace(/[-=]/g, ""));
    if (whole) { b.appendChild(h("a", { class: "lexlink", href: "#/e/" + whole.id, title: whole.was + " ‘" + whole.glossNow + "’", text: w })); return b; }
    w.split(/([-=])/).forEach(function (part) {
      var e = /^[-=]$/.test(part) || part.replace(/[.,;:!?“”"'()]/g, "").length < 2 ? null : lexFind(L, part.replace(/[.,;:!?“”"'()]/g, ""));
      b.appendChild(e ? h("a", { class: "lexlink", href: "#/e/" + e.id, title: e.was + " ‘" + e.glossNow + "’", text: part }) : document.createTextNode(part));
    });
    return b;
  }
  function glossBlock(lines) {
    lines = lines.filter(function (x) { return x.trim(); });
    var f = {}, labelled = lines.some(function (l) { return /^\s*(text|ipa|morph|seg|gloss|tr|trans|note)\s*:/i.test(l); });
    if (labelled) lines.forEach(function (l) { var m = l.match(/^\s*(text|ipa|morph|seg|gloss|tr|trans|note)\s*:\s*(.*)$/i); if (m) { var k = m[1].toLowerCase(); k = k === "seg" ? "morph" : k === "trans" ? "tr" : k; f[k] = (f[k] ? f[k] + " " : "") + m[2].trim(); } });
    else { f.morph = (lines[0] || "").trim(); f.gloss = (lines[1] || "").trim(); f.tr = lines.slice(2).map(function (x) { return x.trim(); }).join(" "); }
    var a = (f.morph || f.text || "").split(/\s+/).filter(Boolean), g = (f.gloss || "").split(/\s+/).filter(Boolean);
    var box = h("figure", { class: "gloss-ex" }), n = ++EXN, body = h("div", { class: "gl-body" });
    if (f.text && f.morph) body.appendChild(h("div", { class: "gl-text", text: f.text }));
    if (f.ipa) body.appendChild(h("div", { class: "gl-ipa", text: /^[\[\/]/.test(f.ipa) ? f.ipa : "[" + f.ipa + "]" }));
    var row2 = h("div", { class: "gl-words" });
    a.forEach(function (w, k) { row2.appendChild(h("span", { class: "gl-w" }, glossWord(w), glossLabel(g[k] || ""))); });
    if (a.length) body.appendChild(row2);
    if (g.length && a.length && g.length !== a.length) body.appendChild(h("div", { class: "gl-warn noprint", text: a.length + " segmented words but " + g.length + " glosses" }));
    a.forEach(function (w, k) { var ms = w.split(/[-=]/).length, gs = (g[k] || "").split(/[-=]/).length; if (g[k] && ms !== gs && !body.querySelector(".gl-warn")) body.appendChild(h("div", { class: "gl-warn noprint", text: "“" + w + "” has " + ms + " morphemes but its gloss has " + gs }));; });
    if (f.tr) body.appendChild(mdInline(/^['‘"“]/.test(f.tr) ? f.tr : "‘" + f.tr + "’", h("div", { class: "gl-tr" })));
    if (f.note) body.appendChild(mdInline(f.note, h("div", { class: "gl-note" })));
    box.appendChild(h("span", { class: "gl-n", text: "(" + n + ")" })); box.appendChild(body);
    return box;
  }
  var BLOCK_START = /^(```|#{1,4}\s|\s*\||\s*[-*]\s+|\s*\d+[.)]\s+|>)/;
  function md(src, keepCount) {
    if (!keepCount) EXN = 0;
    var out = h("div", { class: "md" }), lines = String(src || "").replace(/\r/g, "").split("\n"), i = 0;
    while (i < lines.length) {
      var l = lines[i];
      if (!l.trim()) { i++; continue; }
      var fm = l.match(/^```\s*(\w*)\s*$/);
      if (fm) { var buf = []; i++; while (i < lines.length && !/^```\s*$/.test(lines[i])) buf.push(lines[i++]); i++; out.appendChild(fm[1] === "gloss" ? glossBlock(buf) : h("pre", { text: buf.join("\n") })); continue; }
      var hm = l.match(/^(#{1,4})\s+(.*)$/);
      if (hm) { out.appendChild(mdInline(hm[2], h(hm[1].length <= 2 ? "h3" : "h4"))); i++; continue; }
      if (/^\s*\|/.test(l)) { var rows = []; while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(lines[i++]); out.appendChild(mdTable(rows)); continue; }
      if (/^\s*[-*]\s+/.test(l)) { var ul = h("ul"); while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) ul.appendChild(mdInline(lines[i++].replace(/^\s*[-*]\s+/, ""), h("li"))); out.appendChild(ul); continue; }
      if (/^\s*\d+[.)]\s+/.test(l)) { var ol = h("ol"); while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) ol.appendChild(mdInline(lines[i++].replace(/^\s*\d+[.)]\s+/, ""), h("li"))); out.appendChild(ol); continue; }
      if (/^>/.test(l)) { var q = []; while (i < lines.length && /^>/.test(lines[i])) q.push(lines[i++].replace(/^>\s?/, "")); out.appendChild(mdInline(q.join(" "), h("blockquote"))); continue; }
      var para = [l.trim()]; i++;
      while (i < lines.length && lines[i].trim() && !BLOCK_START.test(lines[i])) para.push(lines[i++].trim());
      out.appendChild(mdInline(para.join(" "), h("p")));
    }
    return out;
  }

  /* ---------- grammar ---------- */
  /* topics to document; nothing is forced: pick the ones the language needs */
  var GRAMMAR_TOPICS = [
    ["Phonology", "Consonants, vowels and their allophones. The inventory itself is on the Phonology page."],
    ["Phonotactics", "Syllable structure, permitted clusters, and restrictions on word-initial and word-final sounds."],
    ["Morphological type", "Is the language isolating, agglutinative, fusional or polysynthetic? Prefixing or suffixing?"],
    ["Noun classes and gender", "How many classes, how a noun's class is assigned, and where class shows up (agreement, articles)."],
    ["Number", "Singular, plural, dual, collective… and how each is marked."],
    ["Case", "The cases, their uses, and how they are marked. Tables of endings live under Forms tables."],
    ["Pronouns", "Personal, demonstrative, interrogative and relative pronouns; clusivity, politeness."],
    ["Tense", "Past, present, future, and finer distinctions (remoteness)."],
    ["Aspect", "Perfective, imperfective, progressive, habitual…"],
    ["Mood and modality", "Indicative, subjunctive, imperative, evidentials."],
    ["Voice and valency", "Passive, antipassive, causative, applicative, reflexive."],
    ["Agreement", "What agrees with what (verb with subject, adjective with noun), and in which features."],
    ["Adpositions", "Prepositions or postpositions, and what they govern."],
    ["Word order", "Basic order of subject, object and verb; modifiers in the noun phrase."],
    ["Noun phrase", "Order of determiners, numerals, adjectives, possessors and relative clauses."],
    ["Clause structure", "Copular, intransitive, transitive and ditransitive clauses."],
    ["Relative clauses", "How relative clauses are formed: gap, resumptive pronoun, relativiser."],
    ["Complement clauses", "Clauses after verbs of saying, thinking and wanting."],
    ["Conditionals", "Real and unreal conditions."],
    ["Questions", "Yes–no questions and content questions."],
    ["Negation", "Sentential and constituent negation, negative pronouns."],
    ["Glossed examples", "```gloss\ntext: \nipa: \nmorph: \ngloss: \ntr: \n```"]
  ];
  function topicPicker(L, done) {
    var have = (L.grammar || []).map(function (g) { return g.title.toLowerCase(); }), boxes = [];
    var list = h("div", { class: "topics" }, GRAMMAR_TOPICS.map(function (t) {
      var cb = h("input", { type: "checkbox", value: t[0], disabled: have.indexOf(t[0].toLowerCase()) >= 0 ? true : null }); boxes.push(cb);
      return h("label", { class: have.indexOf(t[0].toLowerCase()) >= 0 ? "dim" : null }, cb, h("span", { text: t[0] }));
    }));
    return h("details", { class: "box topicpick noprint", open: !(L.grammar || []).length ? true : null }, h("summary", { text: "Add sections from the topic list" }),
      h("p", { class: "hint", text: "Pick only what " + L.name + " needs. Each becomes a section with a short prompt you can replace." }), list,
      h("button", { class: "btn primary", type: "button", text: "Add selected", onclick: function () {
        var n = 0; boxes.forEach(function (cb) { if (cb.checked && !cb.disabled) { var t = GRAMMAR_TOPICS.filter(function (x) { return x[0] === cb.value; })[0]; L.grammar.push({ id: uid(), title: t[0], body: t[1] }); n++; } });
        if (!n) { toast("Tick the topics to add"); return; } saveWS(); toast(n + " section" + (n === 1 ? "" : "s") + " added"); renderGrammar(); done && done();
      } }));
  }
  /* desktop: an outline beside the grammar so any section is one click away */
  function gramOutline(v, L) {
    var aside = h("nav", { class: "goutline noprint", "aria-label": "Grammar outline" }, h("div", { class: "gol-h", text: "Contents" }));
    (L.grammar || []).forEach(function (g, i) { aside.appendChild(h("a", { href: "#/grammar", text: (i + 1) + ". " + g.title, onclick: function (ev) { ev.preventDefault(); var el = $("gs-" + g.id); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); } })); });
    var ft = $("gram-forms"); if (ft) aside.appendChild(h("a", { href: "#/grammar", text: "Forms tables (" + (L.paradigms || []).length + ")", onclick: function (ev) { ev.preventDefault(); $("gram-forms").scrollIntoView({ behavior: "smooth", block: "start" }); } }));
    var main = h("div", { class: "gmain" }), kids = [].slice.call(v.children);
    kids.forEach(function (c, k) { if (k > 1) main.appendChild(c); });
    v.appendChild(h("div", { class: "glayout" }, aside, main));
  }
  var GRAMMAR_TEMPLATE = [
    ["Sounds", "Describe the consonants and vowels, stress and syllable shapes.\n\n| | Labial | Alveolar | Velar |\n|---|---|---|---|\n| Stops | p b | t d | k g |\n| Nasals | m | n | |"],
    ["Nouns", "How nouns show number, case or possession."],
    ["Verbs", "Tense, aspect, mood and agreement. Tables of endings live under the language's **Forms**, and every verb shows **All forms**."],
    ["Word order", "Basic order of subject, object and verb, and where adjectives and other modifiers go."],
    ["Examples", "Glossed examples use a gloss block:\n\n```gloss\nword-one word-two\nmeaning-1 meaning-2\n'Free translation.'\n```"]
  ];
  var GR = { editing: null };
  /* forms tables shown as grammar sections: a chart for an example word, and the table's definition */
  var GF = { ex: {}, mode: "spell" };
  /* tags: which there are, automatic tag rules, and every grammar rule that depends on tags */
  function gramTags(v, L, ro) {
    var tags = allTags(L), ps = L.paradigms || [];
    var used = [];
    ps.forEach(function (p) {
      if (p.tags) used.push([p.name, "used by words that are " + TG.describe(p.tags)]);
      (p.tagcells || []).forEach(function (c) { used.push([p.name, (c.row === "*" ? "every row" : c.row) + " / " + (c.col === "*" ? "every column" : c.col) + " is " + c.t + " for words that are " + TG.describe(c.when)]); });
      (p.rules || []).concat(p.after || []).forEach(function (r) { var c = TG.splitCond(r); if (c.cond) used.push([p.name, "the change " + c.rule + " applies to words that are " + TG.describe(c.cond)]); });
    });
    if (ro && !tags.length && !used.length) return;
    var sec = h("section", { class: "gsec", id: "gram-tags" }, h("h3", { text: "Tags" }));
    sec.appendChild(h("p", { class: "hint", text: "Tags are labels you give words (animate, masculine, hard, formal…). Forms tables, their rules and single forms can depend on them, so a word gets the right forms from its tags." }));
    if (tags.length) {
      var list = h("div", { class: "chips tagchips" });
      tags.forEach(function (t) { list.appendChild(h("a", { class: "chip tag" + (t.auto === t.n ? " auto" : ""), href: "#/dict?tag=" + encodeURIComponent(t.name) }, t.name + " · " + t.n)); });
      sec.appendChild(list);
    } else sec.appendChild(h("p", { class: "hint", text: "No word has a tag yet. Open a word, tap Edit, and add tags under Tags." }));
    if (used.length) {
      var ul = h("ul", { class: "tagrules" });
      used.forEach(function (u) { ul.appendChild(h("li", null, h("b", { text: u[0] + ": " }), h("span", { text: u[1] }))); });
      sec.appendChild(h("h4", { text: "Rules that use tags" })); sec.appendChild(ul);
    }
    // automatic tags
    var at = h("details", { class: "box", open: L.autotags ? true : null }, h("summary", { text: "Tag words automatically" }));
    at.appendChild(h("p", { class: "hint", text: "One rule per line:  tag = condition. Every word that meets the condition gets the tag, so you don't have to tag each one. Conditions can use tags, properties (Gender=feminine), parts of speech (noun), endings (ends:a), the oldest form (proto:us$), and & | ! ( )." }));
    var ta = h("textarea", { class: "inp mono", rows: 5, spellcheck: "false", autocapitalize: "off", disabled: ro ? true : null, placeholder: "feminine = noun & ends:a\nanimate = human | animal\nhard = ends:co | ends:go", "aria-label": "Automatic tag rules" });
    ta.value = L.autotags || "";
    var msg = h("p", { class: "hint" });
    function check() {
      var r = TG.parseAuto(ta.value);
      if (r.errors.length) { msg.className = "warn"; msg.textContent = "Line " + r.errors[0].line + ": " + r.errors[0].msg; return r; }
      msg.className = "hint";
      var rt = RT[L.id], counts = r.rules.map(function (x) { return x.tag + ": " + (rt ? rt.entries.filter(function (e) { var c = tagCtx(e, L); c.tags = new Set((e.tags || []).map(TG.norm)); return TG.test(x.ast, c); }).length : 0) + " words"; });
      msg.textContent = counts.length ? counts.join(" · ") : "";
      return r;
    }
    ta.addEventListener("input", function () { clearTimeout(ta._t); ta._t = setTimeout(check, 250); });
    at.appendChild(ta); at.appendChild(msg);
    if (!ro) at.appendChild(h("button", { class: "btn primary", type: "button", text: "Save tag rules", onclick: function () {
      var r = check(); if (r.errors.length) return;
      L.autotags = ta.value.trim(); if (!saveWS()) return; rebuildOne(L); delete FIDX[L.id]; toast("Saved"); renderGrammar();
      setTimeout(function () { var g = $("gram-tags"); if (g) g.scrollIntoView({ block: "start" }); }, 30);
    } }));
    check();
    sec.appendChild(at);
    v.appendChild(sec);
  }
  function gramForms(v, L, ro) {
    var ps = L.paradigms || [], rt = RT[L.id];
    if (!ps.length && ro) return;
    var wrap = h("div", { id: "gram-forms" });
    if (ps.length) {
      var modes = h("div", { class: "chips noprint", role: "group", "aria-label": "Show" });
      [["spell", "Spelling"], ["ipa", "IPA"], ["early", "Earliest form"], ["hist", "All stages"]].forEach(function (m) { chip(modes, m[0], m[1], GF.mode, function (k) { GF.mode = k; renderGrammar(); }); });
      wrap.appendChild(modes);
    }
    ps.forEach(function (p, j) {
      var sec = h("section", { class: "gsec", id: "gp-" + p.id });
      var hd = h("div", { class: "ghead" }, h("h3", { text: (L.grammar.length + j + 1) + ". " + p.name }));
      sec.appendChild(hd);
      if (p.pos.length) sec.appendChild(h("p", { class: "hint", text: "For " + p.pos.map(function (c) { return posName(L, c).toLowerCase(); }).join(", ") + (p.from != null ? " · from year " + yr(p.from) : "") + (p.until != null ? " · until year " + yr(p.until) : "") }));
      var fits = rt ? rt.entries.filter(function (e) { return paradigmsFor(e).some(function (q) { return q.id === p.id; }); }) : [];
      if (!fits.length) sec.appendChild(h("p", { class: "hint", text: "No word in the dictionary uses this table yet." }));
      else {
        var cur = fits.filter(function (e) { return e.id === GF.ex[p.id]; })[0] || fits[0];
        var pick = h("input", { class: "inp noprint", list: "gfl-" + p.id, placeholder: "Example word", value: cur.was, "aria-label": "Example word for " + p.name });
        var dl = h("datalist", { id: "gfl-" + p.id });
        fits.slice(0, 400).forEach(function (e) { dl.appendChild(h("option", { value: e.was, text: e.glossNow })); });
        pick.onchange = function () { var hit = fits.filter(function (e) { return e.was === pick.value || e.proto === pick.value; })[0]; if (hit && hit.id !== cur.id) { GF.ex[p.id] = hit.id; setTimeout(renderGrammar, 0); } };
        sec.appendChild(h("div", { class: "inline noprint" }, h("label", { class: "hint", text: "Example:" }), pick, dl, link("#/forms/" + cur.id, "All forms of this word")));
        var pc = paradigmChart(cur, p, null, GF.mode, null);
        sec.appendChild(pc.el);
        sec.appendChild(h("div", { class: "inline" }, chartButton(function () { return pc.data; }, L.name + "-" + p.name)));
      }
      wrap.appendChild(sec);
    });
    // the table definitions (and adding new tables) sit right under the charts
    var ed = paradigmSection(L, function () { renderGrammar(); });
    ed.classList.add("noprint");
    var hh = ed.querySelector("h3"); if (hh) hh.textContent = ps.length ? "Edit forms tables" : "Forms tables";
    wrap.appendChild(ed);
    v.appendChild(wrap);
  }
  /* grammar as a PDF, made in the app (the print dialog doesn't exist in home-screen apps and in-app browsers) */
  function grammarDoc(L) {
    var blocks = [], n = 0;
    L.grammar.forEach(function (s) { n++; blocks.push({ t: "h2", text: n + ". " + (s.title || "Untitled") }); if (s.body) blocks.push({ t: "md", src: s.body }); });
    (L.paradigms || []).forEach(function (p) {
      n++;
      var fits = RT[L.id] ? RT[L.id].entries.filter(function (e) { return paradigmsFor(e).some(function (q) { return q.id === p.id; }); }) : [];
      if (!fits.length) return;
      var cur = fits.filter(function (e) { return e.id === GF.ex[p.id]; })[0] || fits[0];
      blocks.push({ t: "h2", text: n + ". " + p.name });
      blocks.push({ t: "chart", data: paradigmChart(cur, p, null, GF.mode, null).data });
    });
    return { title: L.name + " grammar", subtitle: [L.lbl && L.lbl.a ? L.lbl.a + " to " + (L.lbl.b || L.name) : "", "Made with Glossopoeia"].filter(Boolean).join(" · "), footer: L.name + " grammar", blocks: blocks };
  }
  function pdfButton(L) {
    var blob = null, name = slug(L.name) + "-grammar.pdf";
    var b = h("button", { class: "btn", type: "button", text: "Save as PDF" });
    function deliver() {
      var f = null; try { f = new File([blob], name, { type: "application/pdf" }); } catch (e) {}
      var touch = window.matchMedia && matchMedia("(pointer: coarse)").matches;
      if (touch && f && navigator.canShare && navigator.canShare({ files: [f] })) {
        navigator.share({ files: [f], title: name }).then(function () { b.textContent = "Save as PDF"; }, function (e) {
          // the share sheet needs a fresh tap after the PDF took a moment to make
          if (e && e.name === "NotAllowedError") { b.textContent = "Tap to save the PDF"; toast("Your PDF is ready"); } else b.textContent = "Save as PDF";
        });
        return;
      }
      var url = URL.createObjectURL(blob), a = h("a", { href: url, download: name });
      document.body.appendChild(a); a.click();
      setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 4000);
      b.textContent = "Save as PDF";
    }
    b.onclick = function () {
      if (blob) { deliver(); return; }
      if (!window.GlossoPDF) { toast("Could not make the PDF. Reload and try again."); return; }
      b.disabled = true; b.textContent = "Making the PDF…";
      setTimeout(function () {
        window.GlossoPDF.make(grammarDoc(L)).then(function (x) { blob = x; b.disabled = false; deliver(); }, function () { b.disabled = false; b.textContent = "Save as PDF"; toast("Could not make the PDF"); });
      }, 30);
    };
    return b;
  }
  /* the section editor's toolbar: find a word in the lexicon and link it, or add a glossed example built from it */
  function insertText(ta, text) {
    var a = ta.selectionStart || 0, b = ta.selectionEnd || 0, v = ta.value;
    ta.value = v.slice(0, a) + text + v.slice(b); ta.focus(); ta.selectionStart = ta.selectionEnd = a + text.length;
  }
  function gramEditTools(L, ta) {
    var q = h("input", { class: "inp small", placeholder: "Find a word in the lexicon…", autocomplete: "off", autocapitalize: "off", spellcheck: "false", "aria-label": "Find a word to insert" });
    var res = h("div", { class: "picklist" });
    q.oninput = function () {
      clear(res); var k = fold(q.value.trim()); if (!k) return;
      RT[L.id].entries.filter(function (e) { return e._w.indexOf(k) === 0 || e._g.indexOf(k) >= 0 || e._p.indexOf(k) === 0; }).slice(0, 8).forEach(function (e) {
        res.appendChild(h("div", { class: "pickrow" }, h("span", { class: "was sm", text: e.was }), h("span", { class: "g", text: " ‘" + e.glossNow + "’ " }),
          h("button", { class: "btn small", type: "button", text: "Link", title: "Insert [[" + e.was + "]]", onclick: function () { insertText(ta, "[[" + e.was + "]]"); q.value = ""; clear(res); } }),
          h("button", { class: "btn small", type: "button", text: "Example", title: "Insert a glossed example with this word", onclick: function () {
            insertText(ta, "\n```gloss\ntext: " + e.was + "\nipa: " + e.ipa.replace(/^\[|\]$/g, "") + "\nmorph: " + e.was + "\ngloss: " + e.glossNow.split(/[;,]/)[0].trim().replace(/\s+/g, ".") + "\ntr: " + e.glossNow.split(/[;,]/)[0].trim() + "\n```\n"); q.value = ""; clear(res);
          } })));
      });
      if (!res.firstChild) res.appendChild(h("p", { class: "hint", text: "No entry matches." }));
    };
    return h("div", { class: "gtools" }, h("div", { class: "inline tight" }, q,
      h("button", { class: "btn small", type: "button", text: "Insert example", onclick: function () { insertText(ta, "\n```gloss\ntext: \nmorph: \ngloss: \ntr: \n```\n"); } })), res);
  }
  function renderGrammar() {
    var v = clear($("v-grammar")), L = activeL(); if (!L) return;
    if (!L.grammar) L.grammar = [];
    EXN = 0; MD_LANG = L;
    var ro = !!L.pub;
    v.appendChild(h("div", { class: "pagehead" }, h("h2", { text: "Grammar" }), h("span", { class: "hint", text: L.name })));
    var tools = h("div", { class: "inline noprint" });
    if (!ro) tools.appendChild(h("button", { class: "btn primary", type: "button", text: "Add a section", onclick: function () { var s = { id: uid(), title: "New section", body: "" }; L.grammar.push(s); GR.editing = s.id; saveWS(); renderGrammar(); } }));
    if (L.grammar.length || (L.paradigms || []).length) tools.appendChild(pdfButton(L));
    v.appendChild(tools);
    if (!L.grammar.length && !(L.paradigms || []).length) {
      v.appendChild(h("div", { class: "card emptycard" }, h("p", { text: ro ? "This language has no grammar notes yet." : "Write the grammar of " + L.name + " here: sounds, nouns, verbs, word order and examples. Sections support tables and glossed examples." }),
        null));
      if (!ro) v.appendChild(topicPicker(L));
      gramForms(v, L, ro); gramTags(v, L, ro);
      return;
    }
    if (L.grammar.length + (L.paradigms || []).length > 2) {
      // one compact "jump to" menu instead of a button per section
      var targets = L.grammar.map(function (s2, i2) { return [(i2 + 1) + ". " + s2.title, "gs-" + s2.id]; })
        .concat((L.paradigms || []).map(function (p, j2) { return [(L.grammar.length + j2 + 1) + ". " + p.name, "gp-" + p.id]; }));
      var toc = h("select", { class: "inp tocsel noprint", "aria-label": "Jump to a section" });
      toc.appendChild(h("option", { value: "", text: "Jump to a section (" + targets.length + ")" }));
      targets.forEach(function (t) { toc.appendChild(h("option", { value: t[1], text: t[0] })); });
      toc.onchange = function () { var el = $(toc.value); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); toc.value = ""; };
      v.appendChild(toc);
    }
    L.grammar.forEach(function (s, i) {
      var card = h("section", { class: "gsec", id: "gs-" + s.id });
      if (GR.editing === s.id && !ro) {
        var ti = h("input", { class: "inp", value: s.title, "aria-label": "Section title" });
        var ta = h("textarea", { class: "inp mono gedit", rows: 14, spellcheck: "true", "aria-label": "Section text" }); ta.value = s.body;
        var pv = h("div", { class: "gpreview" }), pvOn = false;
        var pvb = h("button", { class: "btn", type: "button", text: "Preview", onclick: function () { pvOn = !pvOn; pvb.textContent = pvOn ? "Edit text" : "Preview"; ta.hidden = pvOn; clear(pv); if (pvOn) pv.appendChild(md(ta.value)); } });
        card.appendChild(h("div", { class: "gedcard" }, ti, gramEditTools(L, ta), ta, pv,
          h("p", { class: "hint", text: "**bold**, *italic*, # heading, - list, | table |, [[word]] links to the lexicon, and ```gloss blocks for glossed examples." }),
          h("div", { class: "inline" },
            h("button", { class: "btn primary", type: "button", text: "Save", onclick: function () { s.title = ti.value.trim() || "Untitled"; s.body = ta.value; GR.editing = null; saveWS(); renderGrammar(); } }), pvb,
            h("button", { class: "btn", type: "button", text: "Cancel", onclick: function () { GR.editing = null; renderGrammar(); } }),
            h("button", { class: "btn", type: "button", "aria-label": "Move up", text: "▲", onclick: function () { if (i > 0) { L.grammar.splice(i, 1); L.grammar.splice(i - 1, 0, s); saveWS(); renderGrammar(); } } }),
            h("button", { class: "btn", type: "button", "aria-label": "Move down", text: "▼", onclick: function () { if (i < L.grammar.length - 1) { L.grammar.splice(i, 1); L.grammar.splice(i + 1, 0, s); saveWS(); renderGrammar(); } } }),
            h("button", { class: "btn danger", type: "button", text: "Delete", onclick: function (ev) { var b = ev.target; if (b.getAttribute("data-c") !== "1") { b.setAttribute("data-c", "1"); b.textContent = "Tap again"; return; } L.grammar.splice(i, 1); GR.editing = null; saveWS(); renderGrammar(); } }))));
        setTimeout(function () { ti.focus(); }, 0);
      } else {
        var hd = h("div", { class: "ghead" }, h("h3", { text: (i + 1) + ". " + s.title }));
        if (!ro) hd.appendChild(h("button", { class: "btn small noprint", type: "button", text: "Edit", onclick: function () { GR.editing = s.id; renderGrammar(); } }));
        card.appendChild(hd); card.appendChild(md(s.body, true));
        Array.prototype.forEach.call(card.querySelectorAll(".tablewrap"), function (tw, ti) {
          var tbl = tw.querySelector("table"); if (!tbl || !window.GlossoChart) return;
          tw.parentNode.insertBefore(h("div", { class: "inline" }, chartButton(function () { return window.GlossoChart.fromTable(tbl, s.title); }, L.name + "-" + s.title + "-" + (ti + 1))), tw.nextSibling);
        });
      }
      v.appendChild(card);
    });
    if (!ro) v.appendChild(topicPicker(L));
    gramForms(v, L, ro); gramTags(v, L, ro);
    if (L.grammar.length > 1) gramOutline(v, L);
  }

  /* ---------- learn: lessons and practice ---------- */
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function today() { var d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  function learnState() { if (!WS.learn) WS.learn = newLearn(); return WS.learn; }
  function streakNow() {
    var s = learnState(); if (!s.last) return 0;
    var y = new Date(); y.setDate(y.getDate() - 1);
    var ys = y.getFullYear() + "-" + (y.getMonth() + 1) + "-" + y.getDate();
    return s.last === today() || s.last === ys ? s.streak : 0;
  }
  function lessonKey(L, id) { return L.id.replace(/^site-/, "") + ":" + id; }
  function wordOf(L, u) { var rt = RT[L.id]; return rt ? rt.byId.get(L.id + ".m" + u) : null; }
  function phraseText(L, it) { return it.proto ? RT[L.id].eng.derive(it.proto).was : it.text; }
  function lessonItems(L, lesson) {
    var out = [];
    lesson.items.forEach(function (it) {
      if (it.k === "w") { var e = wordOf(L, it.u); if (e) out.push({ k: "w", e: e, a: e.was, m: litGloss(e.glossNow) || e.glossNow }); }
      else if (it.k === "p") { var t = phraseText(L, it); if (t && it.tr) out.push({ k: "p", a: t, m: it.tr }); }
    });
    return out;
  }
  function plainWords(s) { return String(s).toLowerCase().replace(/[.,!?;:"“”‘’()]/g, " ").replace(/'(?=\s|$)/g, " ").split(/\s+/).filter(Boolean); }
  function sameAnswer(x, y) { return plainWords(x).join(" ") === plainWords(y).join(" "); }
  function distractors(L, item, field, n) {
    var rt = RT[L.id], seen = {}, out = [];
    seen[fold(item[field])] = 1;
    var pool = shuffle(rt.entries.filter(function (e) { return e.pos === (item.e ? item.e.pos : e.pos); })).concat(shuffle(rt.entries));
    for (var i = 0; i < pool.length && out.length < n; i++) {
      var v = field === "a" ? pool[i].was : (litGloss(pool[i].glossNow) || pool[i].glossNow), k = fold(v);
      if (!v || seen[k] || v.indexOf(" ") >= 0 && field === "a") continue; seen[k] = 1; out.push(v);
    }
    return out;
  }
  function buildExercises(L, items) {
    var words = shuffle(items.filter(function (x) { return x.k === "w"; })), phrases = shuffle(items.filter(function (x) { return x.k === "p"; })), ex = [];
    words.forEach(function (w, i) { ex.push({ t: i % 2 ? "mcWord" : "mcMeaning", it: w }); });
    var mid = [];
    shuffle(words).slice(0, Math.min(4, words.length)).forEach(function (w) { mid.push({ t: "type", it: w }); });
    if (words.length >= 4) mid.push({ t: "match", its: shuffle(words).slice(0, Math.min(5, words.length)) });
    phrases.forEach(function (p, i) { mid.push({ t: i % 2 ? "buildEn" : "build", it: p }); });
    ex = ex.slice(0, 6).concat(shuffle(ex.slice(6).concat(mid)));
    return ex.slice(0, 16);
  }
  var LS = null;   // the lesson being played
  function renderLearn() {
    var v = clear($("v-learn")), L = activeL(); if (!L) return;
    if (!L.lessons) L.lessons = [];
    var s = learnState(), ro = !!L.pub;
    v.appendChild(h("div", { class: "pagehead" }, h("h2", { text: "Lessons" }), h("span", { class: "hint", text: L.name })));
    v.appendChild(h("div", { class: "stats" },
      h("div", { class: "stat" }, h("b", { text: String(streakNow()) }), h("span", { text: "days in a row" })),
      h("div", { class: "stat" }, h("b", { text: L.lessons.filter(function (x) { return s.done[lessonKey(L, x.id)]; }).length + "/" + L.lessons.length }), h("span", { text: "lessons done" }))));
    var tools = h("div", { class: "inline" });
    if (RT[L.id].entries.length >= 4) tools.appendChild(h("a", { class: "btn", href: "#/lesson/" + L.id + "/review", text: "Practice random words" }));
    if (!ro) tools.appendChild(h("a", { class: "btn primary", href: "#/lessonedit/" + L.id + "/new", text: "New lesson" }));
    v.appendChild(tools);
    if (!L.lessons.length) {
      var em = h("div", { class: "card emptycard" }, h("p", { text: ro ? "There are no lessons for this language yet." : "Lessons teach words and phrases from your dictionary with quick exercises: picking meanings, typing words, matching pairs and building sentences." }));
      if (!ro && RT[L.id].entries.length >= 4) em.appendChild(h("button", { class: "btn", type: "button", text: "Make starter lessons from my dictionary", onclick: function () { autoLessons(L); saveWS(); renderLearn(); toast("Lessons created"); } }));
      v.appendChild(em); return;
    }
    var path = h("ol", { class: "path" });
    L.lessons.forEach(function (ls, i) {
      var rec = s.done[lessonKey(L, ls.id)], stars = rec ? (rec.best >= 90 ? 3 : rec.best >= 70 ? 2 : 1) : 0;
      var nW = ls.items.filter(function (x) { return x.k === "w"; }).length, nP = ls.items.length - nW;
      path.appendChild(h("li", { class: "lcard" + (rec ? " done" : "") },
        h("span", { class: "lnum", text: rec ? "✓" : String(i + 1) }),
        h("div", { class: "lbody" }, h("b", { text: ls.title }), h("span", { class: "meta", text: [nW ? nW + " word" + (nW === 1 ? "" : "s") : "", nP ? nP + " phrase" + (nP === 1 ? "" : "s") : ""].filter(Boolean).join(" · ") + (rec ? " · best " + rec.best + "%" : "") }),
          null),
        h("div", { class: "lact" }, h("a", { class: "btn primary small", href: "#/lesson/" + L.id + "/" + ls.id, text: rec ? "Again" : "Start" }), ro ? null : h("a", { class: "btn small", href: "#/lessonedit/" + L.id + "/" + ls.id, text: "Edit" }))));
    });
    v.appendChild(path);
  }
  function autoLessons(L) {
    var rt = RT[L.id], groups = [["Nouns", ["N"]], ["Verbs", ["Vt", "Vi"]], ["Describing words", ["A"]], ["Small words", ["PRON", "NUM", "DET", "CONJ", "POST", "ADP", "PART"]]];
    groups.forEach(function (g) {
      var ws = rt.entries.filter(function (e) { return g[1].indexOf(e.pos) >= 0 && e.how !== "phrase"; });
      for (var k = 0; k < 2 && k * 8 < ws.length; k++) {
        var chunk = ws.slice(k * 8, k * 8 + 8); if (chunk.length < 4) break;
        L.lessons.push({ id: uid(), title: g[0] + (k ? " " + (k + 1) : ""), intro: "", items: chunk.map(function (e) { return { k: "w", u: e.local.slice(1) }; }) });
      }
    });
  }
  function renderLessonStart(langId, id) {
    var v = clear($("v-lesson")), L = getLang(langId);
    if (!L) { v.appendChild(h("div", { class: "empty", text: "That language no longer exists." })); return; }
    var lesson = id === "review" ? reviewLesson(L) : (L.lessons || []).filter(function (x) { return x.id === id; })[0];
    if (!lesson) { v.appendChild(h("div", { class: "empty", text: "That lesson no longer exists." })); return; }
    if (WS.active !== L.id) { WS.active = L.id; renderHeader(); renderSearchChips(); }
    var items = lessonItems(L, lesson);
    v.appendChild(h("button", { class: "back", type: "button", text: "← Lessons", onclick: function () { location.hash = "#/learn"; } }));
    v.appendChild(h("h2", { text: lesson.title }));
    if (lesson.intro) v.appendChild(md(lesson.intro));
    if (items.length < 2) { v.appendChild(h("p", { class: "warn", text: "This lesson needs at least two words or phrases." })); return; }
    var tbl = h("div", { class: "card vocab" });
    items.forEach(function (it) { tbl.appendChild(h("div", { class: "frow" }, h("span", { class: "fv", text: it.a }), h("span", { class: "fc", text: it.m }))); });
    v.appendChild(h("details", { class: "box", open: items.length <= 10 ? true : null }, h("summary", { text: "What you'll learn (" + items.length + ")" }), tbl));
    v.appendChild(h("div", { class: "inline" }, h("button", { class: "btn primary big", type: "button", text: "Start lesson", onclick: function () { startLesson(L, lesson, items); } })));
  }
  function reviewLesson(L) {
    var s = learnState(), pool = [];
    (L.lessons || []).forEach(function (ls) { if (s.done[lessonKey(L, ls.id)]) pool = pool.concat(ls.items.filter(function (x) { return x.k === "w"; })); });
    if (pool.length < 6) pool = RT[L.id].entries.filter(function (e) { return e.how !== "phrase"; }).map(function (e) { return { k: "w", u: e.local.slice(1) }; });
    return { id: "review", title: "Practice", intro: "A mix of words" + (pool.length ? "" : "") + " from " + L.name + ".", items: shuffle(pool).slice(0, 8), review: true };
  }
  function startLesson(L, lesson, items) {
    LS = { L: L, lesson: lesson, queue: buildExercises(L, items), i: 0, right: 0, first: 0, total: 0, retried: {} };
    LS.total = LS.queue.length; drawExercise();
  }
  function muteButton() {
    if (!window.GlossoSound) return null;
    var b = h("button", { class: "lmute", type: "button" });
    var ON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
        OFF = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>';
    function sync() { var on = window.GlossoSound.get().on; b.innerHTML = on ? ON : OFF; b.setAttribute("aria-label", on ? "Turn sound off" : "Turn sound on"); b.setAttribute("aria-pressed", on ? "false" : "true"); }
    b.onclick = function () { window.GlossoSound.set({ on: !window.GlossoSound.get().on }); sync(); };
    sync(); return b;
  }
  /* Settings and data: the Sound card */
  function soundCard() {
    var box = $("m-sound"); if (!box || !window.GlossoSound) return;
    var S = window.GlossoSound, p = S.get();
    clear(box).appendChild(h("h3", { text: "Game and sound" }));
    box.appendChild(h("p", { class: "hint", text: "Quests and XP are just for fun: turn them off and nothing else changes. Sound settings are saved on this device." }));
    function check(key, text) {
      var cb = h("input", { type: "checkbox", id: "snd-" + key }); cb.checked = !!p[key];
      cb.onchange = function () { var o = {}; o[key] = cb.checked; S.set(o); p = S.get(); sync(); };
      return h("label", { class: "sndrow", "for": "snd-" + key }, cb, h("span", { text: text }));
    }
    var vol = h("input", { type: "range", min: 0, max: 100, step: 5, value: p.vol, id: "snd-vol", "aria-label": "Volume" }), vtxt = h("span", { class: "sndval", text: p.vol + "%" });
    vol.oninput = function () { vtxt.textContent = vol.value + "%"; S.set({ vol: +vol.value }); };
    vol.onchange = function () { S.play("correct", true); };
    var groups = h("div", { class: "sndgroups" }, check("lessons", "Lessons: right, wrong and finished"), check("app", "Saving words and rules, and when the translator learns"), check("taps", "A soft click on every tap"));
    var volrow = h("div", { class: "sndvol" }, h("label", { class: "lab", "for": "snd-vol", text: "Volume" }), vol, vtxt);
    function sync() { groups.hidden = volrow.hidden = !p.on; }
    var st0 = learnState(), gcb = h("input", { type: "checkbox", id: "game-on" }); gcb.checked = st0.game === true;
    gcb.onchange = function () {
      st0.game = gcb.checked; st0.quests = st0.quests || {};
      if (gcb.checked) WS.langs.forEach(function (L) { delete st0.quests["hide:" + L.id]; });
      saveWS(); renderGame(); renderSearch(false); toast(gcb.checked ? "XP is on" : "XP is off");
    };
    box.appendChild(h("label", { class: "sndrow", "for": "game-on" }, gcb, h("span", { text: "Show XP and level (earned for new words, rules, grammar and lessons)" })));
    box.appendChild(check("on", "Sound effects"));
    box.appendChild(volrow); box.appendChild(groups);
    var demo = ["correct", "wrong", "perfect", "learned"], di = 0;
    box.appendChild(h("button", { class: "btn small", type: "button", text: "Play a sample", onclick: function () { S.play(demo[di++ % demo.length], true); } }));
    sync();
  }
  function drawExercise() {
    var v = clear($("v-lesson")), x = LS.queue[LS.i], L = LS.L;
    var top = h("div", { class: "ltop" }, h("button", { class: "lclose", type: "button", "aria-label": "Leave lesson", text: "×", onclick: function () { LS = null; location.hash = "#/learn"; } }),
      h("div", { class: "lbar", role: "progressbar", "aria-valuemin": 0, "aria-valuemax": LS.queue.length, "aria-valuenow": LS.i }, h("i", { style: "width:" + Math.round(LS.i / LS.queue.length * 100) + "%" })), muteButton());
    v.appendChild(top);
    var body = h("div", { class: "lex" }), foot = h("div", { class: "lfoot" }), check = h("button", { class: "btn primary big", type: "button", text: "Check", disabled: true });
    var answer = null, done = false;
    function setAnswer(val) { answer = val; check.disabled = val == null || val === ""; }
    function finish(ok, correctText, note) {
      if (done) return; done = true;
      sfx(ok ? "correct" : "wrong");
      if (ok) { LS.right++; if (!x.retry) LS.first++; }
      else if (!x.retry) { var c = clone2(x); c.retry = true; LS.queue.push(c); }
      clear(foot); foot.className = "lfoot " + (ok ? "ok" : "bad");
      foot.appendChild(h("div", { class: "lmsg" }, h("b", { text: ok ? (note ? "Correct, but watch the spelling" : "Correct!") : "Not quite" }), (!ok || note) && correctText ? h("div", null, "Answer: ", h("strong", { text: correctText })) : null));
      var cont = h("button", { class: "btn primary big", type: "button", text: "Continue", onclick: next });
      foot.appendChild(cont); setTimeout(function () { cont.focus(); }, 0);
      body.classList.add("locked");
    }
    function next() { LS.i++; if (LS.i >= LS.queue.length) endLesson(); else drawExercise(); }
    function clone2(o) { var c = {}; Object.keys(o).forEach(function (k) { c[k] = o[k]; }); return c; }
    var it = x.it;
    if (x.t === "mcMeaning" || x.t === "mcWord") {
      var askWord = x.t === "mcMeaning", right = askWord ? it.m : it.a;
      body.appendChild(h("p", { class: "lkind", text: askWord ? "What does this mean?" : "Which word means this?" }));
      body.appendChild(h("div", { class: "lprompt" + (askWord ? " conlang" : "") , text: askWord ? it.a : "‘" + it.m + "’" }));
      var opts = shuffle([right].concat(distractors(L, it, askWord ? "m" : "a", 3))), grid = h("div", { class: "opts" });
      opts.forEach(function (o, k) {
        var b = h("button", { class: "opt" + (askWord ? "" : " conlang"), type: "button", "aria-pressed": "false" }, h("span", { class: "key", text: String(k + 1) }), h("span", { text: o }));
        b.onclick = function () { if (done) return; [].forEach.call(grid.children, function (c) { c.setAttribute("aria-pressed", "false"); }); b.setAttribute("aria-pressed", "true"); setAnswer(o); };
        grid.appendChild(b);
      });
      body.appendChild(grid);
      check.onclick = function () { finish(answer === right, right); };
      LS.keys = function (k) { var b = grid.children[k - 1]; if (b) b.click(); };
    } else if (x.t === "type") {
      body.appendChild(h("p", { class: "lkind", text: "Write this in " + L.name }));
      body.appendChild(h("div", { class: "lprompt", text: "‘" + it.m + "’" }));
      var inp = h("input", { class: "inp big conlang", autocomplete: "off", autocapitalize: "off", spellcheck: "false", "aria-label": "Your answer" });
      inp.oninput = function () { setAnswer(inp.value.trim()); };
      body.appendChild(inp); setTimeout(function () { inp.focus(); }, 50);
      check.onclick = function () { var a = answer || ""; if (a === it.a) finish(true, it.a); else if (fold(a) === fold(it.a)) finish(true, it.a, true); else finish(false, it.a); };
    } else if (x.t === "match") {
      body.appendChild(h("p", { class: "lkind", text: "Match the pairs" }));
      var left = h("div", { class: "mcol" }), rightCol = h("div", { class: "mcol" }), sel = null, left2 = x.its.length, mistakes = 0;
      function tile(text, side, idx, cls) {
        var b = h("button", { class: "opt tile " + (cls || ""), type: "button", text: text });
        b.onclick = function () {
          if (b.disabled || done) return;
          if (sel && sel.side === side) { sel.b.setAttribute("aria-pressed", "false"); }
          if (!sel || sel.side === side) { sel = { side: side, idx: idx, b: b }; b.setAttribute("aria-pressed", "true"); return; }
          if (sel.idx === idx) { b.disabled = sel.b.disabled = true; b.classList.add("matched"); sel.b.classList.add("matched"); sel = null; if (--left2 === 0) finish(mistakes === 0, null); }
          else { mistakes++; var o = sel.b; b.classList.add("wrong"); o.classList.add("wrong"); setTimeout(function () { b.classList.remove("wrong"); o.classList.remove("wrong"); o.setAttribute("aria-pressed", "false"); }, 450); sel = null; }
        };
        return b;
      }
      shuffle(x.its.map(function (w, k) { return k; })).forEach(function (k) { left.appendChild(tile(x.its[k].a, "l", k, "conlang")); });
      shuffle(x.its.map(function (w, k) { return k; })).forEach(function (k) { rightCol.appendChild(tile(x.its[k].m, "r", k)); });
      body.appendChild(h("div", { class: "match" }, left, rightCol));
      check.hidden = true;
    } else {
      var toConlang = x.t === "build", target = toConlang ? it.a : it.m, tiles = toConlang ? it.a.split(/\s+/) : plainWords(it.m);
      var extra = toConlang ? distractors(L, { a: "" }, "a", 3) : shuffle(plainWords(LS.lesson.items.filter(function (p) { return p.k === "p" && p.tr !== it.m; }).map(function (p) { return p.tr; }).join(" ")).filter(function (w) { return tiles.indexOf(w) < 0; })).slice(0, 3);
      body.appendChild(h("p", { class: "lkind", text: toConlang ? "Translate into " + L.name : "Translate into English" }));
      body.appendChild(h("div", { class: "lprompt" + (toConlang ? "" : " conlang"), text: toConlang ? it.m : it.a }));
      var line = h("div", { class: "aline", "aria-label": "Your answer" }), bank = h("div", { class: "bank" }), chosen = [];
      function sync() { setAnswer(chosen.map(function (c) { return c.w; }).join(" ")); }
      shuffle(tiles.concat(extra)).forEach(function (w) {
        var b = h("button", { class: "opt tile" + (toConlang ? " conlang" : ""), type: "button", text: w });
        b.onclick = function () {
          if (done) return;
          if (b.parentNode === bank) { line.appendChild(b); chosen.push({ w: w, b: b }); }
          else { bank.appendChild(b); chosen = chosen.filter(function (c) { return c.b !== b; }); }
          sync();
        };
        bank.appendChild(b);
      });
      body.appendChild(line); body.appendChild(bank);
      check.onclick = function () { finish(sameAnswer(answer, target), target); };
    }
    foot.appendChild(check);
    v.appendChild(body); v.appendChild(foot);
    LS.enter = function () { if (done) { var c = foot.querySelector("button"); if (c) c.click(); } else if (!check.disabled && !check.hidden) check.click(); };
  }
  function endLesson() {
    var v = clear($("v-lesson")), L = LS.L, pct = Math.round(LS.first / LS.total * 100), s = learnState();
    var xp = 10 + LS.first;
    s.xp = (s.xp || 0) + xp;
    var t = today(), y = new Date(); y.setDate(y.getDate() - 1); var ys = y.getFullYear() + "-" + (y.getMonth() + 1) + "-" + y.getDate();
    s.streak = s.last === t ? s.streak : s.last === ys ? (s.streak || 0) + 1 : 1; s.last = t;
    if (!LS.lesson.review) { var k = lessonKey(L, LS.lesson.id), r = s.done[k] || { best: 0, n: 0 }; r.best = Math.max(r.best, pct); r.n++; s.done[k] = r; }
    s.quests = s.quests || {}; s.quests["les:" + L.id] = 1;
    saveWS();
    v.appendChild(h("div", { class: "lend" },
      h("h2", { text: LS.lesson.review ? "Practice complete" : "Lesson complete: " + LS.lesson.title }),
      h("div", { class: "stats" }, h("div", { class: "stat" }, h("b", { text: pct + "%" }), h("span", { text: "right first time" })), h("div", { class: "stat" }, h("b", { text: LS.total + "" }), h("span", { text: "exercises" })), h("div", { class: "stat" }, h("b", { text: String(s.streak) }), h("span", { text: s.streak === 1 ? "day of study" : "days in a row" }))),
      h("div", { class: "inline center" }, h("a", { class: "btn primary big", href: "#/learn", text: "Continue" }), h("button", { class: "btn big", type: "button", text: "Practice again", onclick: function () { renderLessonStart(L.id, LS.lesson.id === "review" ? "review" : LS.lesson.id); } }))));
    LS.enter = function () { location.hash = "#/learn"; };
  }
  document.addEventListener("keydown", function (ev) {
    if (currentView !== "lesson" || !LS || !LS.enter) return;
    if (ev.key === "Enter") { ev.preventDefault(); LS.enter(); }
    else if (/^[1-4]$/.test(ev.key) && LS.keys && document.activeElement.tagName !== "INPUT") LS.keys(parseInt(ev.key, 10));
  });

  /* lesson editor */
  var LE = null;
  function renderLessonEdit(langId, id) {
    var v = clear($("v-lessonedit")), L = getLang(langId);
    if (!L || !canEdit(L)) { v.appendChild(h("div", { class: "empty", text: "This lesson can't be edited here." })); return; }
    if (!L.lessons) L.lessons = [];
    var orig = id === "new" ? null : L.lessons.filter(function (x) { return x.id === id; })[0];
    if (id !== "new" && !orig) { v.appendChild(h("div", { class: "empty", text: "That lesson no longer exists." })); return; }
    LE = { L: L, orig: orig, data: orig ? clone(orig) : { id: uid(), title: "", intro: "", items: [] } };
    var D = LE.data;
    v.appendChild(h("button", { class: "back", type: "button", text: "← Lessons", onclick: function () { location.hash = "#/learn"; } }));
    v.appendChild(h("h2", { text: orig ? "Edit lesson" : "New lesson" }));
    var ti = h("input", { class: "inp", value: D.title, placeholder: "e.g. Around the house", "aria-label": "Lesson title" });
    var intro = h("textarea", { class: "inp", rows: 3, placeholder: "A short note shown before the lesson (optional)", "aria-label": "Lesson notes" }); intro.value = D.intro;
    v.appendChild(h("label", { class: "lab", text: "Title" })); v.appendChild(ti);
    v.appendChild(h("label", { class: "lab", text: "Notes" })); v.appendChild(intro);
    var list2 = h("div");
    function drawItems() {
      clear(list2);
      if (!D.items.length) list2.appendChild(h("p", { class: "hint", text: "No words or phrases yet. Add some below." }));
      D.items.forEach(function (it, k) {
        var text, sub;
        if (it.k === "w") { var e = wordOf(L, it.u); text = e ? e.was : "(deleted word)"; sub = e ? e.gloss : ""; }
        else { text = phraseText(L, it); sub = it.tr; }
        list2.appendChild(h("div", { class: "rule" }, h("div", { class: "rline" },
          h("span", { class: "num", text: it.k === "w" ? "W" : "P" }),
          h("div", { class: "grow" }, h("b", { class: "conlang", text: text }), h("div", { class: "hint", text: sub })),
          h("div", { class: "rbtn" },
            h("button", { type: "button", "aria-label": "Move up", text: "▲", onclick: function () { if (k > 0) { D.items.splice(k - 1, 0, D.items.splice(k, 1)[0]); drawItems(); } } }),
            h("button", { type: "button", "aria-label": "Move down", text: "▼", onclick: function () { if (k < D.items.length - 1) { D.items.splice(k + 1, 0, D.items.splice(k, 1)[0]); drawItems(); } } }),
            h("button", { type: "button", "aria-label": "Remove", text: "✕", onclick: function () { D.items.splice(k, 1); drawItems(); } })))));
      });
    }
    v.appendChild(h("h3", { text: "Words and phrases" })); v.appendChild(list2); drawItems();
    var q = h("input", { class: "inp", placeholder: "Search the dictionary to add a word…", autocomplete: "off", "aria-label": "Add a word" }), pl = h("div", { class: "picklist" });
    q.oninput = function () {
      var t = fold(q.value.trim()); clear(pl); if (!t) return;
      RT[L.id].entries.filter(function (e) { return e._g.indexOf(t) >= 0 || e._w.indexOf(t) >= 0; }).sort(function (a2, b2) { return (a2._g.indexOf(t) === 0 ? 0 : 1) - (b2._g.indexOf(t) === 0 ? 0 : 1) || a2._g.length - b2._g.length; }).slice(0, 8).forEach(function (e) {
        var u = e.local.slice(1), has = D.items.some(function (x) { return x.k === "w" && x.u === u; });
        pl.appendChild(h("button", { class: "pick", type: "button", disabled: has ? true : null, onclick: function () { D.items.push({ k: "w", u: u }); q.value = ""; clear(pl); drawItems(); } }, h("b", { text: e.gloss }), h("span", { text: e.was }), has ? h("i", { text: "added" }) : null));
      });
    };
    v.appendChild(q); v.appendChild(pl);
    var lb = lab(L), mode = h("select", { class: "inp", "aria-label": "Phrase is written as" }, opt("text", "Written in " + lb.b + " spelling"), opt("proto", "Written in " + lb.a + " (follows the sound changes)"));
    var ptext = h("input", { class: "inp conlang", placeholder: "Phrase", autocomplete: "off", autocapitalize: "off", spellcheck: "false", "aria-label": "Phrase" });
    var ptr = h("input", { class: "inp", placeholder: "English translation", autocomplete: "off", "aria-label": "Translation" }), ppv = h("p", { class: "hint" });
    function pprev() { ppv.textContent = mode.value === "proto" && ptext.value.trim() ? "Becomes: " + RT[L.id].eng.derive(ptext.value.trim()).was : ""; }
    ptext.oninput = pprev; mode.onchange = pprev;
    v.appendChild(h("details", { class: "box" }, h("summary", { text: "Add a phrase" }), mode, ptext, ptr, ppv,
      h("button", { class: "btn", type: "button", text: "Add phrase", onclick: function () {
        var t = ptext.value.trim(), tr = ptr.value.trim(); if (!t || !tr) { toast("Write the phrase and its translation"); return; }
        D.items.push(mode.value === "proto" ? { k: "p", proto: t, tr: tr } : { k: "p", text: t, tr: tr }); ptext.value = ""; ptr.value = ""; pprev(); drawItems();
      } })));
    var del = orig ? h("button", { class: "btn danger", type: "button", text: "Delete lesson", onclick: function () { if (del.getAttribute("data-c") !== "1") { del.setAttribute("data-c", "1"); del.textContent = "Tap again to delete"; return; } L.lessons = L.lessons.filter(function (x) { return x !== orig; }); saveWS(); location.hash = "#/learn"; } }) : null;
    v.appendChild(h("div", { class: "inline" }, h("button", { class: "btn primary", type: "button", text: "Save lesson", onclick: function () {
      D.title = ti.value.trim(); D.intro = intro.value.trim();
      if (!D.title) { toast("Give the lesson a title"); ti.focus(); return; }
      if (D.items.length < 2) { toast("Add at least two words or phrases"); return; }
      if (orig) L.lessons[L.lessons.indexOf(orig)] = D; else L.lessons.push(D);
      saveWS(); toast("Lesson saved"); location.hash = "#/learn";
    } }), h("a", { class: "btn", href: "#/learn", text: "Cancel" }), del));
  }

  /* ---------- welcome and publishing ---------- */
  function renderWelcome() {
    var box = clear($("w-site"));
    $("w-own").hidden = false;
    // inside an account the visitor has already signed up: show what to do, not the pitch
    var inAccount = !!window.GlossoCloud, ro0 = inAccount && window.GlossoCloud.readOnly;
    $("w-emptyhead").hidden = !inAccount || !ro0;
    $("w-emptyhead").querySelector("p").textContent = ro0 ? "The owner hasn't added a language to this project yet." : "Start by creating its first language. You can add more later, split them into families, and borrow between them.";
    $("w-new").hidden = !!ro0; $("w-example").hidden = !!ro0;
    var wf = clear($("w-first"));
    $("w-or").hidden = !!(TUT && TUT.active());
    if (inAccount && !ro0 && !(TUT && TUT.active())) {
      // one field to get going: everything else gets a default
      var nm = h("input", { class: "inp", autocomplete: "off", placeholder: "e.g. Proto-Kelic", "aria-label": "Name of the first language", maxlength: "80" });
      function go() {
        var v = nm.value.trim(); if (!v) { toast("Enter a name for the language"); nm.focus(); return; }
        NL_NAME = v; location.hash = "#/newlang";   // the sound system comes next
      }
      nm.addEventListener("keydown", function (e) { if (e.key === "Enter") go(); });
      wf.appendChild(h("section", { class: "firstlang" }, h("h2", { text: "Create the first language" }),
        h("p", { class: "hint", text: "A project holds one language or a whole family. Name the first one; the next step sets up its phoneme inventory, syllable structure, stress and orthography. Everything can be changed later." }),
        h("label", { class: "fl-row" }, h("span", { text: "Language name" }), nm, h("button", { class: "btn primary", type: "button", text: "Continue", onclick: go })),
        h("p", { class: "hint" }, "Prefer to be walked through it? ", link("#/tutorial", "Start the guided set-up"), " (phonology, first roots, sound changes, a daughter language).")));
      setTimeout(function () { try { nm.focus({ preventScroll: true }); } catch (x) {} }, 50);
    }
    if (inAccount) { $("w-generic").hidden = true; return; }
    if (!SITE || !SITE.ws.langs.length) { $("w-generic").hidden = false; return; }
    $("w-generic").hidden = true;
    if (SITE.site.title) box.appendChild(h("h2", { class: "sitetitle", text: SITE.site.title }));
    if (SITE.site.intro) box.appendChild(md(SITE.site.intro));
    SITE.ws.langs.forEach(function (L) {
      var rt = RT[L.id]; if (!rt) return;
      box.appendChild(h("div", { class: "card sitelang" }, h("h3", { text: L.name }), L.note ? h("p", { class: "hint", text: L.note }) : null,
        h("div", { class: "meta", text: rt.entries.length.toLocaleString() + " words" + ((L.lessons || []).length ? " · " + L.lessons.length + " lessons" : "") + ((L.grammar || []).length ? " · grammar" : "") }),
        h("div", { class: "inline" },
          h("button", { class: "btn primary", type: "button", text: "Dictionary", onclick: function () { setActive(L.id); location.hash = "#/dict"; } }),
          (L.lessons || []).length ? h("button", { class: "btn", type: "button", text: "Lessons", onclick: function () { setActive(L.id); location.hash = "#/learn"; } }) : null,
          (L.grammar || []).length ? h("button", { class: "btn", type: "button", text: "Grammar", onclick: function () { setActive(L.id); location.hash = "#/grammar"; } }) : null)));
    });
  }
  function publishSection() {
    var box = clear($("m-pub")), own = ownLangs();
    if (!own.length) { box.appendChild(h("p", { class: "hint", text: "Create a language first." })); return; }
    var title = h("input", { class: "inp", placeholder: "Site title, e.g. The Languages of the Northern Lakes", "aria-label": "Site title", value: SITE ? SITE.site.title : "" });
    var intro = h("textarea", { class: "inp", rows: 3, placeholder: "A short welcome for visitors (optional). Formatting like **bold** works.", "aria-label": "Welcome text" }); intro.value = SITE ? SITE.site.intro : "";
    var checks = h("div", { class: "checks" });
    own.forEach(function (L) { checks.appendChild(h("label", { class: "check" }, h("input", { type: "checkbox", value: L.id, checked: true }), " " + L.name)); });
    box.appendChild(title); box.appendChild(intro); box.appendChild(checks);
    box.appendChild(h("button", { class: "btn primary", type: "button", text: "Download published.json", onclick: function () {
      var ids = [].slice.call(checks.querySelectorAll("input:checked")).map(function (c) { return c.value; });
      if (!ids.length) { toast("Choose at least one language"); return; }
      var langs = WS.langs.filter(function (L) { return ids.indexOf(L.id) >= 0; }), fams = WS.families.filter(function (f) { return langs.some(function (L) { return L.fam === f.id; }); });
      var o = { app: "conlang-workbench", version: 2, kind: "site", saved: new Date().toISOString(), site: { title: title.value.trim(), intro: intro.value.trim() }, ws: { v: 2, active: langs[0].id, families: clone(fams), langs: clone(langs) } };
      saveFile(JSON.stringify(o), "published.json", "application/json");
    } }));
  }

  /* ---------- routing ---------- */
  var VIEWS = ["welcome", "overview", "phon", "guide", "grammar", "translate", "learn", "lesson", "lessonedit", "search", "detail", "ety", "forms", "add", "sc", "langs", "lang", "newlang", "borrow", "more"];
  var TUT = null;
  var TABOF = { overview: "overview", phon: "phon", translate: "translate", grammar: "grammar", learn: "learn", lesson: "learn", lessonedit: "learn", welcome: "", guide: "guide", search: "search", detail: "search", ety: "search", forms: "search", add: "search", borrow: "langs", sc: "sc", langs: "langs", lang: "langs", newlang: "langs", more: "more" };
  var NEEDS_LANG = { overview: 1, phon: 1, "": 1, dict: 1, e: 1, root: 1, ety: 1, forms: 1, add: 1, edit: 1, sc: 1, grammar: 1, translate: 1, learn: 1, lesson: 1, lessonedit: 1 };
  /* ---------- the frame: status bar, sidebar collapse, command palette ---------- */
  function renderStatus() {
    var sb = $("statusbar"); if (!sb) return;
    var L = activeL(); clear(sb);
    var cells = [];
    if (L && RT[L.id]) {
      var own = RT[L.id].entries.filter(function (e) { return e.lang === L.id; }).length;
      var rules = L.cfg.items.filter(function (it) { return it.t === "r" && it.on; }).length, stages = L.cfg.items.filter(function (it) { return it.t === "s"; }).length;
      cells.push(h("span", { class: "sb-c strong", text: L.name }));
      cells.push(h("span", { class: "sb-c", text: own.toLocaleString() + (own === 1 ? " entry" : " entries") }));
      cells.push(h("span", { class: "sb-c", text: rules + (rules === 1 ? " rule" : " rules") + (stages ? " · " + stages + (stages === 1 ? " stage" : " stages") : "") }));
      cells.push(h("span", { class: "sb-c", text: lab(L).a + " → " + lab(L).b }));
      if (draft && dirty && dirty()) cells.push(h("a", { class: "sb-c warn", href: "#/sc", text: "Unapplied sound-change edits" }));
    }
    cells.push(h("span", { class: "grow" }));
    if (HIST.back.length) cells.push(h("button", { class: "sb-c sb-btn", type: "button", title: "Undo (Ctrl Z)", text: "Undo · " + HIST.back.length, onclick: function () { histGo(-1); } }));
    var ro = window.GlossoCloud && window.GlossoCloud.readOnly;
    if (ro) cells.push(h("span", { class: "sb-c", text: "Read only" }));
    var sy = $("g-sync"); cells.push(h("span", { class: "sb-c", id: "sb-sync", text: sy && !sy.hidden && sy.textContent ? sy.textContent : window.GlossoCloud ? "Saved to your account" : "Saved on this device" }));
    cells.forEach(function (c) { sb.appendChild(c); });
  }
  function setSideCollapsed(on) {
    document.body.classList.toggle("side-collapsed", on);
    try { localStorage.setItem("gp.side", on ? "1" : "0"); } catch (e) {}
    var b = $("side-collapse"); if (b) { b.setAttribute("aria-label", on ? "Expand the sidebar" : "Collapse the sidebar"); b.title = (on ? "Expand" : "Collapse") + " the sidebar (Ctrl \\)"; }
  }
  function initFrame() {
    try { if (localStorage.getItem("gp.side") === "1") setSideCollapsed(true); } catch (e) {}
    $("side-collapse").onclick = function () { setSideCollapsed(!document.body.classList.contains("side-collapsed")); };
    $("g-undo").onclick = function () { histGo(-1); }; $("g-redo").onclick = function () { histGo(1); };
    $("g-cmd").onclick = function () { openPalette(""); };
    var sy = $("g-sync"); if (sy && window.MutationObserver) new MutationObserver(function () { var c = $("sb-sync"); if (c) c.textContent = sy.textContent || "Saved"; }).observe(sy, { childList: true, characterData: true, subtree: true, attributes: true });
    if (window.GlossoCloud && window.GlossoCloud.readOnly) { $("g-undo").hidden = true; $("g-redo").hidden = true; }
    histButtons();
  }
  /* Ctrl K: one box to jump anywhere — tools, languages, entries, rules, grammar sections — or run a command */
  function openPalette(q0) {
    if ($("palette")) return;
    var L = activeL(), prev = document.activeElement;
    var inp = h("input", { class: "pal-in", type: "text", placeholder: "Search entries, rules, grammar, languages, or type a command", autocomplete: "off", spellcheck: "false", "aria-label": "Search and jump", role: "combobox", "aria-expanded": "true", "aria-controls": "pal-list" });
    var list = h("div", { class: "pal-list", id: "pal-list", role: "listbox" });
    var shade = h("button", { class: "pal-shade", type: "button", "aria-label": "Close" });
    var box = h("div", { class: "pal-box", role: "dialog", "aria-modal": "true", "aria-label": "Search and jump" }, h("div", { class: "pal-head" }, inp, h("kbd", { text: "Esc" })), list, h("div", { class: "pal-foot" }, "↑ ↓ to move · Enter to open · prefix > for commands"));
    var wrap = h("div", { id: "palette", class: "palette" }, shade, box);
    var items = [], sel = 0;
    function close() { wrap.remove(); document.removeEventListener("keydown", onKey, true); if (prev && prev.focus) try { prev.focus(); } catch (e) {} }
    function go(it) { close(); if (it.href) location.hash = it.href; else if (it.run) it.run(); }
    var ro = window.GlossoCloud && window.GlossoCloud.readOnly, ed = L && !L.pub && !ro;
    var COMMANDS = [
      ["Go to Overview", "#/overview"], ["Go to Lexicon", "#/dict"], ["Go to Phonology", "#/phon"], ["Go to Sound changes", "#/sc"], ["Go to Grammar", "#/grammar"],
      ["Go to Languages and family", "#/langs"], ["Go to Import and export", "#/more"], ["Open the guide", "#/guide"],
      ed ? ["New entry", "#/add"] : null, ed ? ["Borrow a word from another language", "#/borrow?to=" + (L ? L.id : "")] : null,
      ed ? ["Add a sound-change rule", null, function () { location.hash = "#/sc"; setTimeout(function () { var x = $("sc-text"); if (x) x.focus(); }, 60); }] : null,
      ed ? ["Test a word in the sound changes", "#/sc"] : null, !ro ? ["New language", "#/newlang"] : null,
      L && !ro ? ["Split off a daughter of " + L.name, "#/newlang?parent=" + L.id] : null,
      ["Undo", null, function () { histGo(-1); }], ["Redo", null, function () { histGo(1); }],
      ["Toggle the sidebar", null, function () { setSideCollapsed(!document.body.classList.contains("side-collapsed")); }],
      ["Search every language's lexicon", null, function () { st.scope = "all"; renderSearchChips(); location.hash = "#/dict"; setTimeout(function () { $("q").value = inp.value.replace(/^>/, ""); $("q").focus(); renderSearch(true); }, 40); }],
      ["All projects", null, function () { location.href = "/dashboard"; }],
    ].filter(Boolean);
    function build() {
      var q = inp.value.trim(), cmdOnly = q.charAt(0) === ">", k = fold(q.replace(/^>\s*/, ""));
      items = [];
      function add(group, label, meta, href, run, cls) { items.push({ group: group, label: label, meta: meta, href: href, run: run, cls: cls }); }
      COMMANDS.forEach(function (c) { if (!k || fold(c[0]).indexOf(k) >= 0) add("Commands", c[0], "", c[1], c[2]); });
      if (!cmdOnly && k) {
        WS.langs.forEach(function (L2) { if (fold(L2.name).indexOf(k) >= 0) add("Languages", L2.name, (RT[L2.id] ? RT[L2.id].entries.length.toLocaleString() + " entries" : ""), null, function () { setActive(L2.id); }); });
        if (L && RT[L.id]) {
          var n = 0;
          RT[L.id].entries.forEach(function (e) {
            if (n >= 12) return;
            if (e._w.indexOf(k) === 0 || e._p.indexOf(k) === 0 || e._g.indexOf(k) >= 0) { n++; add("Entries in " + L.name, e.was, "‘" + e.glossNow + "’ · *" + e.proto + " · " + posName(L, e.pos).toLowerCase(), "#/e/" + enc(e.id), null, "ling"); }
          });
          var rn = 0;
          L.cfg.items.forEach(function (it) { if (it.t === "r" && it.on) { rn++; if (fold(it.text + " " + (it.note || "")).indexOf(k) >= 0) add("Sound-change rules", it.text, "#" + rn + (it.note ? " · " + it.note : ""), "#/sc?rule=" + rn, null, "mono"); } });
          (L.grammar || []).forEach(function (g, i) { if (fold(g.title + " " + (g.body || "")).indexOf(k) >= 0) add("Grammar", (i + 1) + ". " + g.title, "", "#/grammar?s=" + enc(g.id)); });
        }
      }
      if (k && !cmdOnly) items.sort(function (a, b) { return (a.group === "Commands") - (b.group === "Commands"); });
      sel = 0; draw();
    }
    function draw() {
      clear(list); var lastG = null;
      if (!items.length) { list.appendChild(h("p", { class: "pal-empty", text: "Nothing matches. Try part of a word, a meaning, an earlier form, or a rule." })); return; }
      items.slice(0, 60).forEach(function (it, i) {
        if (it.group !== lastG) { list.appendChild(h("div", { class: "pal-g", text: it.group })); lastG = it.group; }
        var row = h("div", { class: "pal-row" + (i === sel ? " on" : ""), role: "option", "aria-selected": i === sel ? "true" : "false", id: "pal-" + i, onclick: function () { go(it); }, onmousemove: function () { if (sel !== i) { sel = i; draw(); } } },
          h("span", { class: "pal-l " + (it.cls || ""), text: it.label }), it.meta ? h("span", { class: "pal-m", text: it.meta }) : null);
        list.appendChild(row);
      });
      inp.setAttribute("aria-activedescendant", "pal-" + sel);
      var on = list.querySelector(".pal-row.on"); if (on) on.scrollIntoView({ block: "nearest" });
    }
    function onKey(e) {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
      else if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); var n0 = Math.min(items.length, 60); if (n0) { sel = (sel + (e.key === "ArrowDown" ? 1 : -1) + n0) % n0; draw(); } }
      else if (e.key === "Enter") { e.preventDefault(); if (items[sel]) go(items[sel]); }
    }
    shade.onclick = close; inp.oninput = build; document.addEventListener("keydown", onKey, true);
    document.body.appendChild(wrap); inp.value = q0 || ""; build(); inp.focus();
  }
  /* what the top bar's breadcrumb calls each screen */
  var SECTION_NAME = { overview: "Overview", search: "Lexicon", detail: "Lexicon", ety: "Lexicon", forms: "Lexicon", add: "Lexicon", phon: "Phonology", sc: "Sound changes", grammar: "Grammar", langs: "Languages and family", lang: "Languages and family", newlang: "Languages and family", borrow: "Lexicon", more: "Import and export", guide: "Guide", translate: "Translate", learn: "Lessons", lesson: "Lessons", lessonedit: "Learn", welcome: "" };
  /* on a wide screen an entry, its history, its paradigm and the entry form open beside the lexicon */
  var SPLITV = { detail: 1, ety: 1, forms: 1, add: 1 };
  function splitWide() { return !!(window.matchMedia && matchMedia("(min-width: 1100px)").matches); }
  function markSelected() {
    var m = (location.hash.match(/^#\/(?:e|ety|forms|edit)\/([^/?]+)/) || [])[1], id = m ? decodeURIComponent(m) : "";
    [].forEach.call(document.querySelectorAll("#list [data-href], #list a.entry"), function (el) {
      var href = el.getAttribute("data-href") || el.getAttribute("href") || "", on = !!id && href === "#/e/" + id;
      if (on) el.setAttribute("aria-selected", "true"); else el.removeAttribute("aria-selected");
    });
    var cur = document.querySelector('#list [aria-selected="true"]');
    if (cur && document.body.classList.contains("split")) { var box = $("v-search"), r = cur.getBoundingClientRect(), br = box.getBoundingClientRect(); if (r.top < br.top + 120 || r.bottom > br.bottom) cur.scrollIntoView({ block: "nearest" }); }
  }
  function show(name) {
    var split = !!SPLITV[name] && splitWide() && WS.langs.length > 0;
    if (currentView === "search" && name !== "search" && !split) searchScroll = window.scrollY;
    if (split && SEARCH_REV !== DATA_REV) renderSearch(false);
    VIEWS.forEach(function (v) { $("v-" + v).hidden = !(v === name || (split && v === "search")); });
    document.body.classList.toggle("split", split);
    // on phones Phonology lives under the Sounds tab, so that tab lights up for it too
    var narrow = window.matchMedia && matchMedia("(max-width: 999px)").matches;
    [].forEach.call(document.querySelectorAll(".tabs a"), function (a) { var t = TABOF[name]; if (t && (a.getAttribute("data-t") === t || (narrow && a.getAttribute("data-alt") === t))) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    var sec = SECTION_NAME[name] || ""; $("cr-sec").textContent = sec; document.querySelector(".cr-secwrap").hidden = !sec;
    if (split) { var pane = $("v-" + name); if (pane) pane.scrollTop = 0; }
    else if (name === "search") window.scrollTo(0, currentView === "search" ? window.scrollY : searchScroll); else window.scrollTo(0, 0);
    checkQuests(); renderGame();
    currentView = name; if (TUT) TUT.check(name);
    document.body.classList.toggle("inlesson", name === "lesson");
    if (name !== "search") { var el = $("v-" + name); el.setAttribute("tabindex", "-1"); try { el.focus({ preventScroll: true }); } catch (x) {} }
    currentView = name;
    markSelected(); renderStatus();
  }
  function showError(err) {
    if (window.console) console.error(err);
    var v = clear($("v-detail"));
    v.appendChild(h("h2", { text: "Something went wrong" }));
    v.appendChild(h("p", { class: "hint", text: "This screen could not be shown. Your data is safe. If it keeps happening, export a backup from More." }));
    v.appendChild(h("pre", { class: "errbox", text: String((err && err.message) || err) }));
    v.appendChild(h("div", { class: "inline" }, link("#/dict", "Go to the lexicon", "btn primary")));
    show("detail");
  }
  function route() {
    try {
      var hash = location.hash || "#/", qi = hash.indexOf("?"), path = (qi >= 0 ? hash.slice(1, qi) : hash.slice(1)).split("/").filter(Boolean), query = {};
      if (qi >= 0) hash.slice(qi + 1).split("&").forEach(function (kv) { var p = kv.split("="); try { query[p[0]] = decodeURIComponent(p[1] || ""); } catch (x) {} });
      var r = path[0] || "";
      // links from search and elsewhere can name the language they are about
      if (query.lang && getLang(query.lang) && WS.active !== query.lang && /^(sc|grammar|phon|overview|dict|learn)$/.test(r)) {
        WS.active = query.lang; saveWS(); draft = null; dEngine = null; BENCH.result = null; renderHeader(); renderSearchChips(); renderSearch(true);
      }
      if (r === "grammar" && query.s) GR.jump = query.s;
      if (!WS.langs.length && NEEDS_LANG[r]) {
        // an empty project: the tabs lead to creating its first language
        var ro0 = window.GlossoCloud && window.GlossoCloud.readOnly;
        if (r && !ro0) { toast("Create this project's first language to start"); location.replace("#/newlang"); return; }
        renderWelcome(); show("welcome"); return;
      }
      if (r === "" && SITE && !ownLangs().length) { renderWelcome(); show("welcome"); return; }
      if ((r === "add" || r === "edit") && activeL() && activeL().pub && !(r === "add" && query.from && GLOB.get(query.from) && !langOf(GLOB.get(query.from)).pub)) { toast("This language is published on this site and can't be changed. Make your own copy from its page."); location.replace("#/lang/" + activeL().id); return; }
      if (r === "welcome") { renderWelcome(); show("welcome"); }
      else if (r === "dict" && query.tag != null) { st.tag = query.tag; renderSearchChips(); renderSearch(true); show("search"); var fd = $("filters"); if (fd && st.tag) fd.open = true; }
      else if (r === "dict") { if (SEARCH_REV !== DATA_REV) renderSearch(false); show("search"); if (query.new === "1") setTimeout(function () { var x = document.querySelector(".qadd input"); if (x) x.focus(); }, 30); }
      else if (r === "grammar") {
        if (query.lang && getLang(query.lang) && WS.active !== query.lang) { WS.active = query.lang; renderHeader(); }
        renderGrammar(); show("grammar");
        if (GR.jump) { var gj = GR.jump; GR.jump = null; setTimeout(function () { var g = $("gs-" + gj); if (g) g.scrollIntoView({ block: "start" }); }, 30); }
        if (query.sec === "forms") setTimeout(function () { var g = $("gram-forms"); if (g) g.scrollIntoView({ block: "start" }); }, 30);
      }
      else if ((r === "translate" && !FEATURES.translate) || (/^(learn|lesson|lessonedit)$/.test(r) && !FEATURES.learn)) { location.replace("#/overview"); return; }
      else if (r === "translate") { TRUI.render($("v-translate")); show("translate"); }
      else if (r === "learn") { renderLearn(); show("learn"); }
      else if (r === "lesson") { renderLessonStart(path[1], path[2]); show("lesson"); }
      else if (r === "lessonedit") { renderLessonEdit(path[1], path[2]); show("lessonedit"); }
      else if (r === "guide") show("guide");
      else if (r === "overview" || r === "") { renderOverview(); show("overview"); if (query.sec === "forms") setTimeout(function () { var fs = $("forms-sect"); if (fs) { var d1 = fs.closest("details"); if (d1) d1.open = true; fs.scrollIntoView({ block: "start" }); } }, 30); }
      else if (r === "phon") { renderPhon(); show("phon"); }
      else if (r === "tutorial") { if (window.GlossoCloud && window.GlossoCloud.readOnly) { location.replace("#/"); return; } TUT.start(); }
      else if (r === "e") { renderDetail(path[1]); show("detail"); }
      else if (r === "root") { renderRoot(path[1], decodeURIComponent(path[2] || "")); show("detail"); }
      else if (r === "ety") { renderEty(path[1]); show("ety"); }
      else if (r === "forms") { renderForms(path[1]); show("forms"); }
      else if (r === "add") { openAdd(null, query.from); show("add"); }
      else if (r === "edit") { openAdd(path[1]); show("add"); }
      else if (r === "sc") { openSC(query); show("sc"); }
      else if (r === "langs") { renderLangs(); show("langs"); }
      else if (r === "lang") {
        // a language's page is its workspace's Overview
        if (!getLang(path[1])) { location.replace("#/langs"); return; }
        if (WS.active !== path[1]) { WS.active = path[1]; saveWS(); draft = null; dEngine = null; BENCH.result = null; renderHeader(); renderSearchChips(); renderSearch(true); }
        location.replace("#/overview" + (query.sec ? "?sec=" + query.sec : "")); return;
      }
      else if (r === "newlang") { openNL(query.parent, query.rule != null ? parseInt(query.rule, 10) : null, null); show("newlang"); }
      else if (r === "editlang") { if (!canEdit(getLang(path[1]))) { location.replace("#/lang/" + path[1]); return; } openNL(null, null, path[1]); show("newlang"); }
      else if (r === "borrow") {
        if (WS.langs.length < 2 || !ownLangs().length) { toast("Borrowing needs two languages, one of them your own. Create one first."); location.replace("#/langs"); return; }
        openBorrow(query); show("borrow");
      }
      else if (r === "more") { renderMore(); if ($("m-pub")) publishSection(); show("more"); }
      else { show("search"); }
    } catch (err) { showError(err); }
  }

  /* ---------- translate ---------- */
  function trCat(L, pos) {
    var c = String(pos || ""), n = posName(L, c).toLowerCase();
    if (c === "ADV" || /adverb/.test(n)) return "adv";
    if (c === "N" || /noun/.test(n) && !/pronoun/.test(n)) return "noun";
    if (/^V/.test(c) || /verb/.test(n)) return "verb";
    if (c === "A" || c === "ADJ" || /adjective/.test(n)) return "adj";
    if (c === "PRON" || /pronoun/.test(n)) return "pron";
    if (c === "DET" || /determiner|article/.test(n)) return "det";
    if (c === "NUM" || /numer|number/.test(n)) return "num";
    if (/^(POST|ADP|PREP)$/.test(c) || /position/.test(n)) return "adp";
    if (c === "CONJ" || /conjunction/.test(n)) return "conj";
    return "part";
  }
  var ADD_PREFILL = null;
  var TRUI = window.GlossoTranslate.ui({
    h: h, clear: clear, toast: toast, saveWS: saveWS, activeL: activeL, quest: function (k) { noteQuest(k); }, RT: function () { return RT; }, paradigmsFor: paradigmsFor, cellAt: cellAt, tableLive: tableLive,
    formIndex: formIndex, fold: fold, litGloss: litGloss, catOf: trCat, uid: uid, entry: function (id) { return GLOB.get(id); },
    prefillAdd: function (gloss, cat) { ADD_PREFILL = { gloss: gloss, pos: { noun: "N", verb: "Vt", adj: "A", adv: "ADV", pron: "PRON", det: "DET", num: "NUM", adp: "ADP", conj: "CONJ" }[cat] || "" }; }
  });

  TUT = window.GlossoTutorial ? window.GlossoTutorial({
    h: h, toast: toast, saveWS: saveWS, learnState: learnState, getLang: getLang, langs: function () { return WS.langs; }, RT: function () { return RT; },
    celebrate: celebrate, renderGame: renderGame, gameOn: gameOn, view: function () { return currentView; },
    readOnly: function () { return !!(window.GlossoCloud && window.GlossoCloud.readOnly); },
    projectName: function () { return (window.GlossoCloud && window.GlossoCloud.name) || ""; },
    setActive: function (id) { if (WS.active !== id) setActive(id); },
    createLang: function (name) { openNL(); $("n-name").value = name; saveLang(); return WS.active; },
    setClasses: function (L, text) {
      if (L.id === WS.active && dirty()) { draft.classes = text; refreshDraft(); toast("Starter sounds filled in: tap Apply to keep them"); return; }
      L.cfg.classes = text; draft = null; saveWS(); rebuildAll(); renderSearch(true); if (currentView === "sc") openSC();
    },
    split: function (P, name) {
      if (P.id === WS.active && dirty()) { toast("Apply or discard your sound-change edits first"); return null; }
      var C = splitLang(P, RT[P.id].eng.ruleCount, name, "copy", { fam: P.fam && getFam(P.fam) && !getFam(P.fam).pub ? P.fam : "", note: "", lblA: "", lblB: "" });
      draft = null; toast(name + " split off with " + C.words.length.toLocaleString() + " words"); return C;
    }
  }) : null;

  window.GlossoStudio = { translate: function (langId, text) { if (langId && getLang(langId)) WS.active = langId; return TRUI.example(text); } };

  /* ---------- start ---------- */
  initSearch(); initAdd(); initSC(); initNL(); initBorrow(); initMore();
  $("w-example").onclick = addExample;
  document.addEventListener("click", function (ev) {
    var j = ev.target.closest && ev.target.closest("[data-jump]");
    if (j) { ev.preventDefault(); var el = $(j.getAttribute("data-jump")); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); }
  });
  try { if (!history.state || typeof history.state.d !== "number") history.replaceState({ d: 0 }, ""); navDepth = history.state.d; } catch (x) {}
  window.addEventListener("hashchange", function () {
    try {
      var s = history.state;
      if (s && typeof s.d === "number") navDepth = s.d; else { navDepth = navDepth + 1; history.replaceState({ d: navDepth }, ""); }
    } catch (x) {}
    route();
  });
  /* keyboard: / search, n new word, g then d/o/p/s/g/l to jump, Ctrl/⌘ K search every language */
  var gPending = 0, KEYS_HELP = "Ctrl K search and jump · Ctrl Z undo · Ctrl Shift Z redo · / search the lexicon · n new entry · g then o d p s g f to jump · ↑ ↓ next entry · Esc close · Ctrl \\ sidebar";
  $("side-keys").onclick = function () { toast(KEYS_HELP); };
  document.addEventListener("keydown", function (ev) {
    var t = ev.target, typing = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
    if ((ev.ctrlKey || ev.metaKey) && (ev.key === "k" || ev.key === "K")) { ev.preventDefault(); openPalette(""); return; }
    if ((ev.ctrlKey || ev.metaKey) && ev.key === "\\") { ev.preventDefault(); setSideCollapsed(!document.body.classList.contains("side-collapsed")); return; }
    if ((ev.ctrlKey || ev.metaKey) && !typing && (ev.key === "z" || ev.key === "Z" || ev.key === "y" || ev.key === "Y")) {
      ev.preventDefault(); histGo((ev.key === "y" || ev.key === "Y" || ev.shiftKey) ? 1 : -1); return;
    }
    if (typing || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (gPending && Date.now() - gPending < 1200) {
      var dest = { d: "#/dict", o: "#/overview", p: "#/phon", s: "#/sc", g: "#/grammar", f: "#/langs" }[ev.key];
      gPending = 0; if (dest) { ev.preventDefault(); location.hash = dest; } return;
    }
    if (ev.key === "g") { gPending = Date.now(); return; }
    if (ev.key === "/") { ev.preventDefault(); location.hash = "#/dict"; setTimeout(function () { $("q").focus(); }, 30); }
    else if (ev.key === "n" && activeL() && !activeL().pub) { ev.preventDefault(); location.hash = "#/add"; }
    else if (ev.key === "?") { ev.preventDefault(); toast(KEYS_HELP); }
    else if (document.body.classList.contains("split") && (ev.key === "Escape")) { ev.preventDefault(); location.hash = "#/dict"; }
    else if (document.body.classList.contains("split") && (ev.key === "ArrowDown" || ev.key === "ArrowUp" || ev.key === "j" || ev.key === "k")) {
      var rows = [].slice.call(document.querySelectorAll("#list [data-href], #list a.entry")), i = -1;
      rows.forEach(function (r0, k) { if (r0.getAttribute("aria-selected") === "true") i = k; });
      var j = i + (ev.key === "ArrowDown" || ev.key === "j" ? 1 : -1);
      if (rows[j]) { ev.preventDefault(); location.replace(rows[j].getAttribute("data-href") || rows[j].getAttribute("href")); }
    }
  });
  window.addEventListener("error", function (e) { if (e && e.message) toast("Something went wrong: " + e.message); });
  Promise.all([readStored().then(function (r) {
    if (!r.ws) return { w: null };
    return upgrade(r.ws).then(function (w) { return { w: w, dirty: r.dirty }; });
  }), loadSite()]).then(function (both) {
    var res = both[0]; SITE = both[1];
    if (res.w) WS = res.w; else WS.learn = newLearn();
    if (window.GlossoCloud && window.GlossoCloud.readOnly) { WS.langs.forEach(function (L) { L.pub = true; }); WS.families.forEach(function (f) { f.pub = true; }); }
    attachSite();
    rebuildAll(); HIST.last = ACT.prev = JSON.stringify(serialize()); if (res.w && res.dirty) saveWS();
    $("boot").hidden = true; initFrame();
    renderSearch(true); route();
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
  }).catch(function (err) {
    if (window.console) console.error(err);
    $("boot").textContent = "Could not open your data (" + ((err && err.message) || err) + "). Check your connection and reload.";
  });
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    var wantReload = false;
    // a new version took over: reload into it unless something is half-typed
    var hadController = !!navigator.serviceWorker.controller, reloaded = false;
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      if (reloaded || !hadController) return;
      var ae = document.activeElement, busy = (typeof dirty === "function" && draft && dirty()) || (ae && /^(INPUT|TEXTAREA)$/.test(ae.tagName) && ae.value);
      if (wantReload || !busy) { reloaded = true; location.reload(); } else $("update").hidden = false;
    });
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").then(function (reg) {
        function offer(wk) {
          $("update").hidden = false;
          $("update-go").onclick = function () { wantReload = true; wk.postMessage("skipWaiting"); };
          $("update-x").onclick = function () { $("update").hidden = true; };
        }
        if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
        reg.addEventListener("updatefound", function () {
          var wk = reg.installing; if (!wk) return;
          wk.addEventListener("statechange", function () { if (wk.state === "installed" && navigator.serviceWorker.controller) offer(wk); });
        });
        document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") reg.update().catch(function () {}); });
      }).catch(function () {});
    });
  }
})();
