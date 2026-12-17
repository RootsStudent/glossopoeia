/* Glossopoeia sound-change engine.
   A rule set is an ordered list of rules and stage markers. Rules are written as
     A > B / L _ R        notation rule (sets {a b}, classes V C, # = word edge, !x = not x, * = nothing; ∅ and 0 also work)
     re /pattern/ > repl  regular-expression rule (JS regex, $1 in the replacement)
     built-in commands    syncope, glides, apocope, aphaeresis, degeminate, hiatus, stress …,
                          and shortcuts such as "final devoicing" (see MACROS)
   Several parts can share one rule number when separated by " ; " (run in turn) or " else " (the
   first part that changes the word wins).
   Lexurgy-style extras:
     [voiced stop] > [fricative]   feature matrices (features come from the IPA table automatically,
                                   and can be declared: Feature / Symbol lines in cfg.features)
     $                             syllable break in an environment
     ltr: / rtl: / propagate:      apply one match at a time left-to-right, right-to-left, or repeat
                                   until nothing changes; cleanup: keeps the rule applying after
                                   every later rule. Prefixes can be combined: "propagate ltr: …"
   During derivation a stressed vowel is written as a capital letter. */
(function (root) {
  "use strict";

  var DEFAULT_CLASSES = "V = a e i o u A E I O U\nC = b c d f g h j k l m n p q r s t v w x y z";

  function defaultConfig() {
    return { classes: DEFAULT_CLASSES, stress: "penult", input: "", roman: "", ipa: "", features: "", items: [] };
  }

  /* ---------- helpers ---------- */
  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&"); }
  function alt(items) {
    var single = items.every(function (x) { return Array.from(x).length === 1; });
    if (single) return "[" + items.map(function (x) { return x.replace(/[\]\\^-]/g, "\\$&"); }).join("") + "]";
    return "(?:" + items.map(esc).join("|") + ")";
  }
  function isUpper(c) { return c !== c.toLowerCase(); }
  function parseClasses(text) {
    var m = {};
    String(text || "").split("\n").forEach(function (l) {
      l = l.trim(); if (!l || l[0] === "#") return;
      var i = l.indexOf("="); if (i < 1) return;
      var name = l.slice(0, i).trim(), items = l.slice(i + 1).trim().split(/\s+/).filter(Boolean);
      if (name && items.length) m[name] = items;
    });
    return m;
  }
  var PAIR_CLASSES = {}, PAIR_ERRORS = [];
  function parsePairs(text) {
    var out = [];
    String(text || "").split("\n").forEach(function (l) {
      l = l.trim(); if (!l || l[0] === "#") return;
      if (/\s\/\s/.test(l)) {
        try { var fn = compileNotation(l, PAIR_CLASSES), tg = l.split(">")[0]; fn.sees = tg !== tg.toLowerCase(); out.push(fn); }
        catch (e) { PAIR_ERRORS.push("“" + l + "”: " + (e.message || e)); }
        return;
      }
      var i = l.indexOf(">"); if (i < 1) return;
      var a = l.slice(0, i).trim(), b = l.slice(i + 1).trim();
      if (b === "∅" || b === "*") b = "";
      if (a) out.push([a, b]);
    });
    return out;
  }
  function applyPairs(w, pairs) {
    pairs.forEach(function (p) { w = typeof p === "function" ? p(w) : w.split(p[0]).join(p[1]); });
    return w;
  }

  /* ---------- features ---------- */
  var IPA_C = "p bilabial stop 0|b bilabial stop 1|t alveolar stop 0|d alveolar stop 1|ʈ retroflex stop 0|ɖ retroflex stop 1|c palatal stop 0|ɟ palatal stop 1|k velar stop 0|g velar stop 1|ɡ velar stop 1|q uvular stop 0|ɢ uvular stop 1|ʔ glottal stop 0|" +
    "m bilabial nasal 1|ɱ labiodental nasal 1|n alveolar nasal 1|ɳ retroflex nasal 1|ɲ palatal nasal 1|ŋ velar nasal 1|ɴ uvular nasal 1|ʙ bilabial trill 1|r alveolar trill 1|ʀ uvular trill 1|ⱱ labiodental tap 1|ɾ alveolar tap 1|ɽ retroflex tap 1|" +
    "ɸ bilabial fricative 0|β bilabial fricative 1|f labiodental fricative 0|v labiodental fricative 1|θ dental fricative 0|ð dental fricative 1|s alveolar fricative 0|z alveolar fricative 1|ʃ postalveolar fricative 0|ʒ postalveolar fricative 1|" +
    "ʂ retroflex fricative 0|ʐ retroflex fricative 1|ç palatal fricative 0|ʝ palatal fricative 1|x velar fricative 0|ɣ velar fricative 1|χ uvular fricative 0|ʁ uvular fricative 1|ħ pharyngeal fricative 0|ʕ pharyngeal fricative 1|h glottal fricative 0|ɦ glottal fricative 1|" +
    "ɬ alveolar lateral-fricative 0|ɮ alveolar lateral-fricative 1|ts alveolar affricate 0|dz alveolar affricate 1|tʃ postalveolar affricate 0|dʒ postalveolar affricate 1|tɕ palatal affricate 0|dʑ palatal affricate 1|pf labiodental affricate 0|" +
    "ʋ labiodental approximant 1|ɹ alveolar approximant 1|ɻ retroflex approximant 1|j palatal approximant 1|ɰ velar approximant 1|w labiovelar approximant 1|l alveolar lateral 1|ɭ retroflex lateral 1|ʎ palatal lateral 1|ʟ velar lateral 1";
  var IPA_V = "i high front 0|y high front 1|ɨ high central 0|ʉ high central 1|ɯ high back 0|u high back 1|ɪ high front 0|ʏ high front 1|ʊ high back 1|e mid front 0|ø mid front 1|ɘ mid central 0|ɵ mid central 1|ɤ mid back 0|o mid back 1|ə mid central 0|" +
    "ɛ mid front 0|œ mid front 1|ɜ mid central 0|ɞ mid central 1|ʌ mid back 0|ɔ mid back 1|æ low front 0|ɐ low central 0|a low central 0|ɶ low front 1|ɑ low back 0|ɒ low back 1";
  var PLACE_GROUP = { bilabial: "labial", labiodental: "labial", labiovelar: "labial", dental: "coronal", alveolar: "coronal", postalveolar: "coronal", retroflex: "coronal", palatal: "dorsal", velar: "dorsal", uvular: "dorsal", pharyngeal: "laryngeal", glottal: "laryngeal" };
  var IPA_FEATS = (function () {
    var m = {};
    IPA_C.split("|").forEach(function (r) { var x = r.split(" "); m[x[0]] = { kind: "consonant", place: x[1], manner: x[2], voice: x[3] === "1" ? "voiced" : "voiceless" }; });
    IPA_V.split("|").forEach(function (r) { var x = r.split(" "); m[x[0]] = { kind: "vowel", height: x[1], backness: x[2], rounding: x[3] === "1" ? "round" : "unround" }; });
    return m;
  })();
  /* every value belongs to one group; a matrix like [voiced fricative] changes those groups only */
  var BUILTIN_GROUPS = {
    kind: ["consonant", "vowel"], voice: ["voiced", "voiceless"],
    manner: ["stop", "fricative", "affricate", "nasal", "trill", "tap", "approximant", "lateral", "lateral-fricative"],
    place: ["bilabial", "labiodental", "labiovelar", "dental", "alveolar", "postalveolar", "retroflex", "palatal", "velar", "uvular", "pharyngeal", "glottal"],
    height: ["high", "mid", "low"], backness: ["front", "central", "back"], rounding: ["round", "unround"], stress: ["stressed", "unstressed"]
  };
  /* values that describe several others: [labial] = bilabial or labiodental, [obstruent], [sonorant] … */
  var CLASSES_OF = {
    labial: function (f) { return PLACE_GROUP[f.place] === "labial"; }, coronal: function (f) { return PLACE_GROUP[f.place] === "coronal"; },
    dorsal: function (f) { return PLACE_GROUP[f.place] === "dorsal"; }, laryngeal: function (f) { return PLACE_GROUP[f.place] === "laryngeal"; },
    obstruent: function (f) { return /stop|fricative|affricate/.test(f.manner || ""); }, sonorant: function (f) { return f.kind === "vowel" || /nasal|trill|tap|approximant|^lateral$/.test(f.manner || ""); },
    continuant: function (f) { return f.kind === "vowel" || /fricative|trill|approximant|lateral/.test(f.manner || ""); },
    liquid: function (f) { return /trill|tap|^lateral$/.test(f.manner || "") || f.place === "alveolar" && f.manner === "approximant"; },
    glide: function (f) { return f.manner === "approximant" && (f.place === "palatal" || f.place === "labiovelar" || f.place === "velar"); },
    syllabic: function (f) { return f.kind === "vowel"; }
  };
  function makeFeatures(cfg, classes) {
    var groups = {}, valueGroup = {}, sym = {}, errors = [];
    function addGroup(g, vals) { groups[g] = vals; vals.forEach(function (v) { valueGroup[v] = g; }); }
    Object.keys(BUILTIN_GROUPS).forEach(function (g) { addGroup(g, BUILTIN_GROUPS[g]); });
    var ipaPairs = parsePairs(cfg.ipa).filter(Array.isArray);
    function ipaOf(s) { return applyPairs(s.toLowerCase(), ipaPairs).replace(/[ːˑʰʷʲ̃]/g, ""); }
    var all = new Set(), anyLong = false;
    Object.keys(classes).forEach(function (k) { classes[k].forEach(function (x) { all.add(x); }); });
    parsePairs(cfg.roman).forEach(function (p) { if (Array.isArray(p)) all.add(p[0]); });
    ipaPairs.forEach(function (p) { all.add(p[0]); });
    all.forEach(function (s) {
      var base = IPA_FEATS[ipaOf(s)] || IPA_FEATS[s.toLowerCase()];
      if (!base) return;
      var f = {}; Object.keys(base).forEach(function (k) { f[k] = base[k]; });
      if (f.kind === "vowel") f.stress = s !== s.toLowerCase() ? "stressed" : "unstressed";
      if (/ː/.test(applyPairs(s.toLowerCase(), ipaPairs))) { f.long = "+long"; anyLong = true; }
      sym[s] = f;
      if (f.kind === "vowel" && s === s.toLowerCase() && s.toUpperCase() !== s && !sym[s.toUpperCase()]) {
        var F = {}; Object.keys(f).forEach(function (k) { F[k] = f[k]; }); F.stress = "stressed"; sym[s.toUpperCase()] = F;
      }
    });
    if (anyLong) addGroup("long", ["+long", "-long"]);   // sounds written with ː in the IPA are long automatically
    /* declarations:  Feature tone: high-tone, low-tone   ·   Feature +long   ·   Symbol aa: vowel low central +long */
    String(cfg.features || "").split("\n").forEach(function (raw, li) {
      var l = raw.replace(/#.*$/, "").trim(); if (!l) return;
      var m = l.match(/^feature\s+\+([\w-]+)\s*$/i);
      if (m) { addGroup(m[1], ["+" + m[1], "-" + m[1]]); return; }
      m = l.match(/^feature\s+([\w-]+)\s*:\s*(.+)$/i);
      if (m) { addGroup(m[1], m[2].split(/[\s,]+/).filter(Boolean)); return; }
      m = l.match(/^symbol\s+(\S+)\s*:\s*(.*)$/i);
      if (m) {
        var f = sym[m[1]] || {}; sym[m[1]] = f;
        m[2].split(/[\s,]+/).filter(Boolean).forEach(function (v) { var g = valueGroup[v]; if (g) f[g] = v; else errors.push("Line " + (li + 1) + ": unknown feature value “" + v + "”"); });
        return;
      }
      errors.push("Line " + (li + 1) + ": write  Feature name: a, b  ·  Feature +name  ·  Symbol x: values");
    });
    Object.keys(groups).forEach(function (g) {
      if (groups[g].length === 2 && groups[g][0] === "+" + g) Object.keys(sym).forEach(function (s) { if (!sym[s][g]) sym[s][g] = "-" + g; });
    });
    function has(f, v) {
      if (v[0] === "!") return !has(f, v.slice(1));
      if (CLASSES_OF[v] && !valueGroup[v]) return CLASSES_OF[v](f);
      var g = valueGroup[v]; if (!g) throw new Error("Unknown feature “" + v + "”. Declare it under Features, or use one like voiced, stop, high, front, stressed.");
      return f[g] === v;
    }
    function match(vals) { return Object.keys(sym).filter(function (s) { return vals.every(function (v) { return has(sym[s], v); }); }); }
    function shift(s, vals) {
      var f = sym[s]; if (!f) return s;
      var want = {}; Object.keys(f).forEach(function (k) { want[k] = f[k]; });
      vals.forEach(function (v) { var g = valueGroup[v]; if (!g) throw new Error("Unknown feature “" + v + "”"); want[g] = v; });
      var keys = Object.keys(want), best = null, bestScore = -1;
      Object.keys(sym).forEach(function (t) {
        var g = sym[t]; if (vals.some(function (v) { return g[valueGroup[v]] !== v; })) return;
        var score = keys.filter(function (k) { return g[k] === want[k]; }).length - Object.keys(g).filter(function (k) { return !(k in want); }).length;
        if (want.place && g.place !== want.place && PLACE_GROUP[g.place] === PLACE_GROUP[want.place]) score += 0.5;   // p → f, not s
        if (score > bestScore || (score === bestScore && t.length < best.length)) { best = t; bestScore = score; }
      });
      return best == null ? s : best;
    }
    return { sym: sym, groups: groups, errors: errors, match: match, shift: shift };
  }

  /* ---------- notation parser ---------- */
  function tokenize(s) { return s.match(/!?\{[^}]*\}[*+?]?|!?\[[^\]]*\][*+?]?|\([^)]*\)[*+?]?|\S+/g) || []; }
  var FEAT = null;   // feature table of the engine being compiled
  var FIXED = false; // the word being derived had its stress marked with ˈ, so stress commands leave it alone
  function parseTok(tok, classes) {
    var neg = false;
    if (tok[0] === "!") { neg = true; tok = tok.slice(1); }
    if (tok === "#") return { type: "bound", neg: neg };
    if (tok === "$") return { type: "syl", neg: neg };
    var m;
    if (tok[0] === "[") {
      m = tok.match(/^\[([^\]]*)\]([*+?]?)$/);
      if (!m) throw new Error("Bad feature matrix " + tok);
      var vals = m[1].trim().split(/[\s,]+/).filter(Boolean);
      if (!vals.length) throw new Error("Empty feature matrix []");
      var hits = FEAT ? FEAT.match(vals) : [];
      if (!hits.length) throw new Error("No sound has all of [" + vals.join(" ") + "]. Check the feature table under Sounds, stress and spelling.");
      hits.sort(function (a, b) { return b.length - a.length; });
      return { type: "set", neg: neg, items: hits, rep: m[2], matrix: vals };
    }
    if (tok[0] === "(") {
      m = tok.match(/^\(([^)]*)\)([*+?]?)$/);
      if (!m) throw new Error("Bad group " + tok);
      return { type: "group", neg: neg, rep: m[2] || "?", toks: tokenize(m[1]).map(function (t) { return parseTok(t, classes); }) };
    }
    if (tok[0] === "{") {
      m = tok.match(/^\{([^}]*)\}([*+?]?)$/);
      if (!m) throw new Error("Bad set " + tok);
      var items = m[1].trim().split(/\s+/).filter(Boolean);
      if (!items.length) throw new Error("Empty set");
      return { type: "set", neg: neg, items: items, rep: m[2] };
    }
    m = tok.match(/^(.*?)([*+?]?)$/);
    var base = m[1], rep = m[2];
    if (!base) { base = tok; rep = ""; }
    if (classes[base]) return { type: "class", neg: neg, items: classes[base], rep: rep, name: base };
    if (/[\[\]{}()]/.test(base)) throw new Error("Write “" + base + "” with a space before the bracket, or the feature matrix on its own: V > [+long]");
    return { type: "lit", neg: neg, items: [base], rep: rep };
  }
  function frag(t) {
    if (t.type === "syl") return "(?:^|\\.|$)";
    if (t.type === "group") return "(?:" + t.toks.map(frag).join("") + ")" + t.rep;
    if (t.type === "bound") throw new Error("# only at the edge of the environment");
    return alt(t.items) + (t.rep || "");
  }
  function sideRegex(toks, side) {
    if (!toks.length) return "";
    var pos = [], negs = [], bound = false;
    toks.forEach(function (t, i) {
      if (t.type === "bound") {
        if ((side === "L" && i === 0) || (side === "R" && i === toks.length - 1)) bound = true;
        else throw new Error("# must be at the outer edge");
      } else if (t.neg) negs.push(t); else pos.push(t);
    });
    if (negs.length) {
      if (toks.length !== 1) throw new Error("! can only be used alone beside the target");
      return side === "L" ? "(?<!" + frag(negs[0]) + ")" : "(?!" + frag(negs[0]) + ")";
    }
    var body = pos.map(frag).join("");
    if (side === "L") return "(?<=" + (bound ? "^" : "") + body + ")";
    return "(?=" + body + (bound ? "$" : "") + ")";
  }

  /* A notation rule:  TARGET > REPLACEMENT / ENVIRONMENT // EXCEPTION
     - several environments or exceptions can be given, separated by " | "
     - TARGET * inserts; REPLACEMENT * deletes (∅ and 0 are accepted too)
     - %1, %2 … in the replacement copy what the 1st, 2nd … target token matched (metathesis, gemination)
     All matches are found on the input word first and then replaced at once (simultaneous application). */
  /* "nothing": * (preferred, never a sound), or the older ∅ and 0 */
  function NOTHING(t) { return t === "*" || t === "∅" || t === "0"; }
  function compileNotation(src, classes) {
    src = src.replace(/\s+(?:→|->|=>)\s+/g, " > ");
    var exc = "", ei = src.indexOf(" // ");
    if (ei >= 0) { exc = src.slice(ei + 4); src = src.slice(0, ei); }
    var gi = src.indexOf(" > ");
    if (gi < 0) throw new Error("Write the rule as  A > B / left _ right");
    var tgt = src.slice(0, gi).trim(), rest = src.slice(gi + 3), repl = rest, env = "";
    var si = rest.indexOf(" / ");
    if (si >= 0) { repl = rest.slice(0, si); env = rest.slice(si + 3); }
    else if (/^\s*\/\s/.test(" " + rest.trim().slice(0, 2))) { repl = ""; env = rest.trim().slice(1); }
    var insert = NOTHING(tgt);
    var T = insert ? [] : tokenize(tgt).map(function (t) { return parseTok(t, classes); });
    if (!insert && !T.length) throw new Error("Nothing to change");
    if (T.some(function (t) { return t.type === "bound" || t.neg; })) throw new Error("The target must be sounds, not # or !");
    if (insert && !env.trim()) throw new Error("Say where to insert, e.g.  * > ə / s _ t");
    var vi = -1;
    T.forEach(function (t, k) { if (vi < 0 && (t.type === "set" || t.type === "class") && t.items.length > 1) vi = k; });
    var tReg = T.map(function (t) { return "(" + frag(t) + ")"; }).join("");
    function envRe(e) {
      var left = [], right = [];
      if (e.trim()) {
        var u = e.indexOf("_");
        if (u < 0) throw new Error("Each environment needs a _ marking the target");
        left = tokenize(e.slice(0, u)).map(function (t) { return parseTok(t, classes); });
        right = tokenize(e.slice(u + 1)).map(function (t) { return parseTok(t, classes); });
      }
      return new RegExp(sideRegex(left, "L") + tReg + sideRegex(right, "R"), "g");
    }
    var res = (env.trim() ? env.split(/\s+\|\s+/) : [""]).map(envRe);
    var excs = exc.trim() ? exc.split(/\s+\|\s+/).map(envRe) : [];
    var varItems = vi >= 0 ? T[vi].items : null;
    if (vi < 0) T.forEach(function (t, k) { if (vi < 0 && t.matrix) vi = k; });
    var rr = repl.trim(), Rt = NOTHING(rr) || rr === "" ? [] : tokenize(repl).map(function (t) {
      if (NOTHING(t)) return { type: "ref", text: "" };   // * inside a longer result deletes that sound
      if (/%\d/.test(t)) return { type: "ref", text: t };
      if (t[0] === "[") { var mm = t.match(/^\[([^\]]*)\]$/); if (!mm) throw new Error("Bad feature matrix " + t); return { type: "fmx", vals: mm[1].trim().split(/[\s,]+/).filter(Boolean) }; }
      return parseTok(t, classes);
    });
    var parts = Rt.map(function (t, k) {
      if (t.type === "ref") return { ref: t.text };
      if (t.type === "fmx") {
        var src = T[Math.min(k, T.length - 1)] || T[vi];
        if (!src || !src.items) throw new Error("A feature matrix in the result needs a sound in the same place on the left");
        var fm = {}; src.items.forEach(function (x) { fm[x] = FEAT.shift(x, t.vals); });
        return { fmap: fm, at: T.indexOf(src) };
      }
      if ((t.type === "set" || t.type === "class") && t.items.length > 1) {
        if (!varItems || varItems.length !== t.items.length) throw new Error("The replacement set must have as many items as the target set");
        return { map: t.items };
      }
      return { lit: t.items ? t.items[0] : "" };
    });
    function collect(re, w, arr) {
      re.lastIndex = 0; var m;
      while ((m = re.exec(w))) { arr.push({ i: m.index, len: m[0].length, g: m.slice(1) }); if (!m[0].length) re.lastIndex++; }
    }
    function build(g) {
      return parts.map(function (p) {
        if (p.fmap) { var got = g[p.at]; return p.fmap.hasOwnProperty(got) ? p.fmap[got] : got; }
        if (p.map) return p.map[varItems.indexOf(g[vi])];
        if (p.ref) return p.ref.replace(/%(\d)/g, function (_, n) { return g[n - 1] || ""; });
        return p.lit;
      }).join("");
    }
    function allHits(w) {
      var hits = [];
      res.forEach(function (re) { collect(re, w, hits); });
      if (!hits.length) return hits;
      var bad = {};
      excs.forEach(function (re) { var hh = []; collect(re, w, hh); hh.forEach(function (x) { bad[x.i + ":" + x.len] = 1; }); });
      return hits.filter(function (m) { return !bad[m.i + ":" + m.len]; });
    }
    function sequential(w, dir) {
      var guard = 0, pos = dir === "rtl" ? Infinity : 0;
      while (guard++ < 400) {
        var hits = allHits(w), pick = null;
        hits.forEach(function (m) {
          if (dir === "rtl") { if (m.i + m.len <= pos && (!pick || m.i > pick.i)) pick = m; }
          else if (m.i >= pos && (!pick || m.i < pick.i || (m.i === pick.i && m.len > pick.len))) pick = m;
        });
        if (!pick) return w;
        var out = build(pick.g);
        w = w.slice(0, pick.i) + out + w.slice(pick.i + pick.len);
        pos = dir === "rtl" ? pick.i - (pick.len === 0 ? 1 : 0) : pick.i + out.length + (pick.len === 0 ? 1 : 0);
        if (dir === "rtl" && pos < 0) return w;
      }
      return w;
    }
    return function (w, dir) {
      if (dir === "ltr" || dir === "rtl") return sequential(w, dir);
      var hits = allHits(w);
      if (!hits.length) return w;
      var bad = {};
      hits.sort(function (a, b) { return a.i - b.i || b.len - a.len; });
      var out = "", pos = 0, lastIns = -1;
      hits.forEach(function (m) {
        if (bad[m.i + ":" + m.len]) return;
        if (m.len === 0) { if (m.i < pos || m.i === lastIns) return; lastIns = m.i; }
        else if (m.i < pos) return;
        out += w.slice(pos, m.i) + build(m.g); pos = m.i + m.len;
      });
      return out + w.slice(pos);
    };
  }

  function compileRegexRule(src) {
    var m = src.match(/^re\s+\/(.*)\/([a-z]*)\s*>\s*(.*)$/);
    if (!m) throw new Error("Write it as  re /pattern/ > replacement");
    var flags = Array.from(new Set(("g" + m[2]).split(""))).join("");
    var re = new RegExp(m[1], flags), rep = NOTHING(m[3].trim()) ? "" : m[3];
    return function (w) { return w.replace(re, rep); };
  }

  /* ---------- built-in procedures ---------- */
  function vowelSet(classes) { return new Set(classes.V || ["a", "e", "i", "o", "u"]); }
  function syllables(w, V) {
    var syl = [], cur = "";
    Array.from(w).forEach(function (ch) { cur += ch; if (V.has(ch) || V.has(ch.toLowerCase())) { syl.push(cur); cur = ""; } });
    return { syl: syl, tail: cur };
  }
  function syncope(V) {
    return function (w) {
      var s = syllables(w, V), N = s.syl.length;
      var st = s.syl.findIndex(function (x) { return Array.from(x).some(isUpper); });
      if (st < 0) st = N > 1 ? N - 2 : 0;
      return s.syl.map(function (x, i) { return (0 < i && i < st && (st - i) % 2 === 1) ? x.slice(0, -1) : x; }).join("") + s.tail;
    };
  }
  function glides(V) {
    var high = "iuIU";
    return function (w) {
      var L = Array.from(w), n = L.length, out = L.slice();
      for (var i = 0; i < n; i++) {
        var c = L[i];
        if (high.indexOf(c) >= 0 && ((i > 0 && V.has(L[i - 1])) || (i < n - 1 && V.has(L[i + 1])))) {
          if (i < n - 1 && high.indexOf(L[i + 1]) >= 0) continue;
          if (i < n - 1 && (("iI".indexOf(c) >= 0 && L[i + 1] === "j") || ("uU".indexOf(c) >= 0 && L[i + 1] === "w"))) continue;
          if (isUpper(c) && i > 0 && high.indexOf(L[i - 1]) >= 0) continue;
          out[i] = "iI".indexOf(c) >= 0 ? "j" : "w";
        }
      }
      return out.join("");
    };
  }

  function restress(V, mode) {
    return function (w) {
      if (FIXED) return w;
      var s = syllables(w.toLowerCase(), V), N = s.syl.length; if (!N) return w;
      var k = mode === "final" ? N - 1 : mode === "initial" ? 0 : mode === "antepenult" ? Math.max(0, N - 3) : (N > 1 ? N - 2 : 0);
      var x = s.syl[k]; s.syl[k] = x.slice(0, -1) + x.slice(-1).toUpperCase();
      return s.syl.join("") + s.tail;
    };
  }
  /* "propagate ltr: rule" → { mods: { propagate, ltr }, body } */
  var MODS = { propagate: 1, ltr: 1, rtl: 1, cleanup: 1, persist: 1 };
  function splitMods(text) {
    var m = String(text).match(/^\s*((?:(?:propagate|ltr|rtl|cleanup|persist)\s+)*(?:propagate|ltr|rtl|cleanup|persist))\s*:\s*([\s\S]*)$/);
    if (!m) return { mods: {}, body: String(text) };
    var mods = {}; m[1].split(/\s+/).forEach(function (k) { if (MODS[k]) mods[k === "persist" ? "cleanup" : k] = true; });
    if (mods.ltr && mods.rtl) throw new Error("A rule can run left-to-right or right-to-left, not both");
    return { mods: mods, body: m[2] };
  }
  /* syllable breaks for rules that use $: a break before the last consonant ahead of each later vowel */
  function syllabified(w, V) {
    var cs = Array.from(w), isV = function (c) { return V.has(c) || V.has(c.toLowerCase()); }, out = [];
    var nuc = []; cs.forEach(function (c, i) { if (isV(c)) nuc.push(i); });
    var breaks = {};
    for (var k = 1; k < nuc.length; k++) { var a = nuc[k - 1], b = nuc[k]; breaks[b - a > 1 ? b - 1 : b] = 1; }
    cs.forEach(function (c, i) { if (breaks[i]) out.push("."); out.push(c); });
    return out.join("");
  }
  /* built-in commands written as ordinary rules */
  var MACROS = {
    "final devoicing": "[voiced obstruent] > [voiceless] / _ #",
    "intervocalic voicing": "[voiceless obstruent] > [voiced] / [vowel] _ [vowel]",
    "lenition": "[stop] > [fricative] / [vowel] _ [vowel]",
    "palatalization": "[velar stop] > [palatal] / _ [front vowel]",
    "vowel reduction": "[unstressed vowel] > [mid central]",
    "umlaut": "[back vowel] > [front] / _ [consonant]* [high front vowel]",
    "nasal assimilation": "n > m / _ [labial] ; n > ŋ / _ [velar]"
  };
  var BUILTINS = ["syncope", "glides", "apocope", "aphaeresis", "degeminate", "hiatus", "stress penult", "stress final", "stress initial", "stress antepenult", "stress weight"].concat(Object.keys(MACROS));
  function isLongSym(c, F) { return !!(F && F.sym[c] && F.sym[c].long === "+long"); }
  function isV(V, c) { return V.has(c) || V.has(c.toLowerCase()); }
  function apocope(V) {   // a final unstressed vowel is lost (in words of two or more syllables)
    return function (w) { var a = Array.from(w), n = a.length, last = a[n - 1]; if (n < 2 || !isV(V, last) || last !== last.toLowerCase() || syllables(w, V).syl.length < 2) return w; return a.slice(0, -1).join(""); };
  }
  function aphaeresis(V) { // a first unstressed vowel is lost before a consonant
    return function (w) { var a = Array.from(w); if (a.length < 3 || !isV(V, a[0]) || a[0] !== a[0].toLowerCase() || isV(V, a[1]) || syllables(w, V).syl.length < 2) return w; return a.slice(1).join(""); };
  }
  function degeminate(V) { // double consonants become single
    return function (w) { var a = Array.from(w), out = []; a.forEach(function (c, i) { if (i && c === a[i - 1] && !isV(V, c)) return; out.push(c); }); return out.join(""); };
  }
  function hiatus(V) {     // of two vowels side by side, the unstressed one is lost (the first, if both are)
    return function (w) {
      var a = Array.from(w), out = [];
      for (var i = 0; i < a.length; i++) {
        var c = a[i], nx = a[i + 1];
        if (isV(V, c) && nx && isV(V, nx)) {
          var cs = c !== c.toLowerCase(), ns = nx !== nx.toLowerCase();
          if (cs && !ns) { out.push(c); i++; continue; }
          continue;
        }
        out.push(c);
      }
      return out.join("");
    };
  }
  function weightStress(V) { // Latin-style: the second-to-last syllable if it is heavy (long vowel or closed), otherwise the third-to-last
    var F = FEAT;
    return function (w) {
      if (FIXED) return w;
      var a = Array.from(w.toLowerCase()), nuc = [];
      a.forEach(function (c, i) { if (isV(V, c)) nuc.push(i); });
      var N = nuc.length; if (!N) return w;
      var k = N - 1;
      if (N === 2) k = 0;
      else if (N >= 3) {
        var pen = nuc[N - 2], next = nuc[N - 1], heavy = isLongSym(a[pen], F) || isLongSym(a[pen].toUpperCase(), F) || next - pen > 2;
        k = heavy ? N - 2 : N - 3;
      }
      a[nuc[k]] = a[nuc[k]].toUpperCase();
      return a.join("");
    };
  }
  function compilePart(part, classes, V) {
    part = part.trim();
    var key = part.toLowerCase().replace(/\s+/g, " ");
    if (key === "syncope") return syncope(V);
    if (key === "glides") return glides(V);
    if (key === "apocope") return apocope(V);
    if (key === "aphaeresis") return aphaeresis(V);
    if (key === "degeminate" || key === "degemination") return degeminate(V);
    if (key === "hiatus") return hiatus(V);
    if (key === "stress weight") return weightStress(V);
    if (MACROS[key]) { var fs = MACROS[key].split(" ; ").map(function (r) { return compileNotation(r, classes); }); return function (w, dir) { fs.forEach(function (f) { w = f(w, dir); }); return w; }; }
    var sm = part.match(/^stress\s+(penult|final|initial|antepenult)$/);
    if (sm) return restress(V, sm[1]);
    if (/^re\s/.test(part)) return compileRegexRule(part);
    var f = compileNotation(part, classes);
    if (/(^|\s)!?\$(\s|$)/.test(part)) return function (w, dir) { return f(syllabified(w, V), dir).replace(/\./g, ""); };
    return f;
  }
  function compileRule(text, classes, V) {
    var sm = splitMods(text), mods = sm.mods, dir = mods.ltr ? "ltr" : mods.rtl ? "rtl" : "";
    var steps = sm.body.split(" ; ").map(function (chunk) {
      var alts = chunk.split(/\s+else\s+/).map(function (p) { return compilePart(p, classes, V); });
      return function (w) {
        for (var i = 0; i < alts.length; i++) { var o = alts[i](w, dir); if (o !== w || i === alts.length - 1) return o; }
        return w;
      };
    });
    var once = function (w) { steps.forEach(function (f) { w = f(w); }); return w; };
    var fn = mods.propagate ? function (w) { for (var i = 0; i < 60; i++) { var o = once(w); if (o === w) return w; w = o; } return w; } : once;
    fn.cleanup = !!mods.cleanup;
    return [fn];
  }

  /* ---------- engine ---------- */
  function makeEngine(cfg) {
    var classes = parseClasses(cfg.classes), V = vowelSet(classes);
    PAIR_CLASSES = classes;
    var feats = makeFeatures(cfg, classes); FEAT = feats; PAIR_ERRORS = [];
    var inputPairs = parsePairs(cfg.input), romanPairs = parsePairs(cfg.roman), ipaPairs = parsePairs(cfg.ipa);
    var items = [], n = 0, errors = [];
    cfg.items.forEach(function (it, idx) {
      if (it.t === "s") { items.push({ t: "s", name: it.name, years: it.years, idx: idx }); return; }
      if (!it.on) { items.push({ t: "r", off: true, text: it.text, idx: idx }); return; }
      n++;
      var o = { t: "r", n: n, text: it.text, note: it.note, idx: idx };
      try { o.fns = compileRule(it.text, classes, V); o.cleanup = o.fns.some(function (f) { return f.cleanup; }); }
      catch (e) { o.err = String(e.message || e); errors.push({ n: n, idx: idx, msg: o.err }); o.fns = []; }
      items.push(o);
    });
    FEAT = null;

    /* ---- dating: every enabled rule gets a year, spread evenly across its stage ---- */
    var prevEnd = 0, seg = [];
    function yrs(txt) {
      var m = String(txt || "").match(/(-?\d+(?:\.\d+)?)\s*[–—-]\s*(-?\d+(?:\.\d+)?)/);
      if (m) return [parseFloat(m[1]), parseFloat(m[2])];
      m = String(txt || "").match(/^\s*(-?\d+(?:\.\d+)?)\s*$/);
      return m ? [prevEnd, parseFloat(m[1])] : null;
    }
    function flush(a, b) { var k = seg.length; seg.forEach(function (r, j) { r.date = a + (b - a) * (j + 1) / k; }); seg = []; }
    items.forEach(function (it) {
      if (it.t === "r") { if (it.off) it.date = prevEnd; else seg.push(it); return; }
      var y = yrs(it.years), a = y ? y[0] : prevEnd, b = y ? y[1] : prevEnd;
      flush(a, b); it.start = a; it.end = b; prevEnd = b;
    });
    flush(prevEnd, prevEnd);
    var span = prevEnd;
    function dateOfRule(k) { for (var i = 0; i < items.length; i++) if (items[i].t === "r" && items[i].n === k) return items[i].date; return 0; }

    function stressWord(w) {
      var s = syllables(w, V), N = s.syl.length; if (!N) return w;
      var k = cfg.stress === "final" ? N - 1 : cfg.stress === "initial" ? 0 : cfg.stress === "antepenult" ? Math.max(0, N - 3) : (N > 1 ? N - 2 : 0);
      var x = s.syl[k]; s.syl[k] = x.slice(0, -1) + x.slice(-1).toUpperCase();
      return s.syl.join("") + s.tail;
    }
    /* o.raw: proto is already in internal symbols (keeps a stress capital if it has one)
       o.after: skip rules dated up to this year; o.until: stop after this year; o.uptoRule: stop after rule number */
    function derive1(proto, o) {
      o = o || {};
      var raw = !!o.raw, w = raw ? String(proto) : applyPairs(String(proto).toLowerCase(), inputPairs);
      /* ˈ before a syllable marks its stress by hand (amerˈō); it is kept through every stress command */
      var mark = !raw && w.indexOf("ˈ") >= 0, start;
      if (mark) {
        var ch = Array.from(w), at = ch.lastIndexOf("ˈ"); ch = ch.filter(function (c, k) { return c !== "ˈ" || k === at; }); at = ch.indexOf("ˈ"); ch.splice(at, 1);
        for (var q = at; q < ch.length; q++) if (isV(V, ch[q])) { ch[q] = ch[q].toUpperCase(); break; }
        start = ch.join("").replace(/ˈ/g, "");
      } else start = raw ? (o.restress ? stressWord(w.toLowerCase()) : w) : stressWord(w);
      var cur = start, fixed0 = FIXED; FIXED = mark;
      var after = o.after == null ? -Infinity : o.after, until = o.until == null ? Infinity : o.until, upto = o.uptoRule == null ? Infinity : o.uptoRule;
      var cleanups = [], steps = [], cnt = 0, seen = 0, stages = [{ name: after > 0 ? "Entered" : "Proto", form: start, years: "", upto: 0 }];
      /* irregular changes of this one word: { date, fns, text }, applied when history reaches their date */
      var extra = (o.extra || []).slice().sort(function (a, b) { return a.date - b.date; }), xi = 0;
      function flushExtra(limit) {
        while (xi < extra.length && extra[xi].date <= limit) {
          var x = extra[xi++]; if (x.date <= after || x.date > until) continue;
          var b0 = cur; x.fns.forEach(function (f) { cur = f(cur); });
          if (cur !== b0) steps.push({ n: "*", text: x.text, before: b0, after: cur, word: true });
        }
      }
      items.forEach(function (it) {
        if (it.t === "s") {
          if (it.end <= after || it.end > until || seen > upto) return;
          flushExtra(it.end);
          stages.push({ name: it.name, form: cur, years: it.years, upto: cnt }); return;
        }
        if (it.off) return;
        seen = it.n;
        if (it.date > until || it.n > upto) return;
        cnt = it.n;
        if (it.date <= after) return;
        flushExtra(it.date - 1e-9);
        var before = cur;
        it.fns.forEach(function (f) { cur = f(cur); });
        cleanups.forEach(function (c) { c.fns.forEach(function (f) { cur = f(cur); }); });
        if (it.cleanup) cleanups.push(it);
        if (cur !== before) steps.push({ n: it.n, text: it.text, before: before, after: cur });
      });
      if (o.uptoRule == null) flushExtra(until);
      FIXED = fixed0;
      var last = items.length ? items[items.length - 1] : null;
      if ((last && last.t !== "s") || o.until != null || o.uptoRule != null) stages.push({ name: "Final", form: cur, years: "", upto: cnt });
      return { start: start, form: cur, steps: steps, stages: stages };
    }
    /* spelling: lines that mention a capital (a stressed vowel) see the stress and run first; the rest see lowercase */
    var romanStress = romanPairs.filter(function (p) { return typeof p === "function" ? p.sees : p[0] !== p[0].toLowerCase(); });
    var romanPlain = romanPairs.filter(function (p) { return romanStress.indexOf(p) < 0; });
    function roman(w) { return applyPairs(applyPairs(w, romanStress).toLowerCase(), romanPlain); }
    function romanShow(w) {   // keeps the stress capital
      var map = {};
      romanPairs.forEach(function (p) { if (Array.isArray(p) && Array.from(p[0]).length === 1) map[p[0]] = p[1]; });
      return Array.from(w).map(function (c) {
        var lo = c.toLowerCase(), m = map.hasOwnProperty(lo) ? map[lo] : lo;
        return c !== lo ? m.toUpperCase() : m;
      }).join("");
    }
    function ipa(w) {
      var cs = Array.from(w), idx = cs.findIndex(isUpper);
      if (idx < 0) { idx = cs.findIndex(function (c) { return V.has(c); }); if (idx < 0) return "[" + applyPairs(w, ipaPairs) + "]"; cs[idx] = cs[idx].toUpperCase(); }
      var j = idx;
      if (j > 0 && (cs[j - 1] === "j" || cs[j - 1] === "w")) j--;
      if (j > 0 && !V.has(cs[j - 1]) && !V.has(cs[j - 1].toLowerCase())) {
        j--;
        if (cs[j] === "s" && j > 0 && cs[j - 1] === "t") j--;
      }
      cs.splice(j, 0, "ˈ");
      return "[" + applyPairs(cs.join("").toLowerCase(), ipaPairs) + "]";
    }
    function derive(proto, o) {
      var words = String(proto).trim().split(/\s+/).filter(Boolean);
      if (!words.length) return { was: "", ipa: "[]", steps: [], stages: [], start: "", form: "" };
      var ds = words.map(function (x) { return derive1(x, o); });
      var stages = ds[0].stages.map(function (s, i) {
        return { name: s.name, years: s.years, upto: s.upto, form: ds.map(function (d) { return romanShow(d.stages[i].form); }).join(" "), internal: ds.map(function (d) { return d.stages[i].form; }).join(" ") };
      });
      return {
        was: ds.map(function (d) { return roman(d.form); }).join(" "),
        ipa: ds.length === 1 ? ipa(ds[0].form) : "[" + ds.map(function (d) { return ipa(d.form).slice(1, -1); }).join(" ") + "]",
        steps: ds.length === 1 ? ds[0].steps.map(function (s) { return { n: s.n, text: s.text, before: romanShow(s.before), after: romanShow(s.after), word: !!s.word }; }) : [],
        stages: stages, start: romanShow(ds[0].start), form: ds.map(function (d) { return d.form; }).join(" ")
      };
    }
    function applyRules(w) {
      var cl = [];
      items.forEach(function (it) {
        if (it.t !== "r" || it.off) return;
        it.fns.forEach(function (f) { w = f(w); });
        cl.forEach(function (c) { c.fns.forEach(function (f) { w = f(w); }); });
        if (it.cleanup) cl.push(it);
      });
      return w;
    }
    function spell(w) {
      var ws = String(w).trim().split(/\s+/).filter(Boolean);
      return { was: ws.map(roman).join(" "), ipa: ws.length === 1 ? ipa(ws[0]) : "[" + ws.map(function (x) { return ipa(x).slice(1, -1); }).join(" ") + "]" };
    }
    function knows(ch) { var c = ch.toLowerCase(); return Object.keys(classes).some(function (k) { return classes[k].indexOf(c) >= 0; }); }
    var featureErrors = feats.errors, spellErrors = PAIR_ERRORS.slice();
    /* a word's irregular changes: [{ y: year relative to the language, rule }] → compiled, or { error } */
    /* the form a template version of a word reaches, when the word itself jumped from x to y:
       the changed stretch is changed in the template form too (fratellu → plural fratelli) */
    function regionReplace(t, x, y) {
      if (t === x) return y;
      var X = x.toLowerCase(), Y = y.toLowerCase(), T = t.toLowerCase(), p = 0, s = 0;
      while (p < X.length && p < Y.length && X[p] === Y[p]) p++;
      while (s < X.length - p && s < Y.length - p && X[X.length - 1 - s] === Y[Y.length - 1 - s]) s++;
      var mx = X.slice(p, X.length - s), my = y.slice(p, y.length - s);
      if (T.slice(0, p) !== X.slice(0, p) || T.substr(p, mx.length) !== mx) return t;
      var orig = t.substr(p, mx.length), out = "";
      Array.from(my).forEach(function (c, k) { out += orig[k] && orig[k] !== orig[k].toLowerCase() ? c.toUpperCase() : c.toLowerCase(); });
      return t.slice(0, p) + out + t.slice(p + mx.length);
    }
    /* per-word changes. A rule like "= fratello" says the word simply became that form in that year
       (an irregular development); base = { proto, after, raw } is the word itself */
    function compileWordRules(list, base) {
      var out = [], jumps = [];
      (list || []).forEach(function (r) {
        if (!r || !String(r.rule || "").trim()) return;
        var txt = String(r.rule).trim(), jm = txt.match(/^=\s*(\S+)$/);
        if (jm) { var j = { date: +r.y || 0, fns: [], text: txt, target: jm[1] }; out.push(j); jumps.push(j); return; }
        try { FEAT = feats; var cr = compileRule(txt, classes, V); out.push({ date: +r.y || 0, fns: cr, text: txt }); }
        catch (e) { out.push({ date: +r.y || 0, fns: [], text: txt, error: e.message || String(e) }); }
        finally { FEAT = null; }
      });
      jumps.forEach(function (j) {
        var y = null, x = null, others = out.filter(function (o) { return !o.target && !o.error; });
        function target() {
          if (y == null) {
            var d = derive1(j.target, { after: 1e9 });   // spelled like a proto: input spelling and stress, no rules
            y = d.start;
            if (base && base.proto != null) x = derive1(base.proto, { after: base.after, raw: base.raw, extra: others, until: j.date }).form;
          }
        }
        j.fns = [function (w) { target(); return x == null ? y : regionReplace(w, x, y); }];
      });
      return out;
    }
    return { derive: derive, compileWordRules: compileWordRules, errors: errors, items: items, ruleCount: n, classes: classes, span: span, dateOfRule: dateOfRule, knows: knows, applyRules: applyRules, spell: spell, features: feats, featureErrors: featureErrors, spellErrors: spellErrors };
  }

  root.SoundEngine = { defaultConfig: defaultConfig, makeEngine: makeEngine, parseClasses: parseClasses, splitMods: splitMods, builtins: BUILTINS, macros: MACROS };
  if (typeof module !== "undefined" && module.exports) module.exports = root.SoundEngine;
})(typeof window !== "undefined" ? window : globalThis);
