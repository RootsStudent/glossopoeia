/* Glossopoeia translator.
   English → conlang with word-order rules that it learns from your corrections,
   and conlang → English word-by-word glosses.
   The core (reading English, ordering, learning) has no DOM and is tested in Node. */
(function (root) {
  "use strict";

  /* ---------------- English word lists ---------------- */
  var DET = { the: 1, a: 1, an: 1, this: 1, that: 1, these: 1, those: 1, every: 1, some: 1, any: 1, each: 1, all: 1, no: 1, many: 1, few: 1, several: 1, both: 1 };
  var DET_PL = { these: 1, those: 1, many: 1, few: 1, several: 1, both: 1 };
  var POSS = { my: ["1", "sg"], your: ["2", ""], his: ["3", "sg"], her: ["3", "sg"], its: ["3", "sg"], our: ["1", "pl"], their: ["3", "pl"] };
  var PRON = { i: ["i", "1", "sg", "nom"], me: ["i", "1", "sg", "acc"], you: ["you", "2", "", ""], he: ["he", "3", "sg", "nom"], him: ["he", "3", "sg", "acc"], she: ["she", "3", "sg", "nom"], it: ["it", "3", "sg", ""], we: ["we", "1", "pl", "nom"], us: ["we", "1", "pl", "acc"], they: ["they", "3", "pl", "nom"], them: ["they", "3", "pl", "acc"], someone: ["someone", "3", "sg", ""], something: ["something", "3", "sg", ""], everyone: ["everyone", "3", "sg", ""], nothing: ["nothing", "3", "sg", ""] };
  var PRON_OF_POSS = { my: "i", your: "you", his: "he", her: "she", its: "it", our: "we", their: "they" };
  var PREP_CASE = { "in": "loc", at: "loc", on: "loc", inside: "loc", "with": "ins", by: "ins", to: "dat", "for": "dat", toward: "dat", towards: "dat", from: "abl", of: "gen" };
  var NUMS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, twenty: 20, hundred: 100, thousand: 1000 };
  var PREP = "in on at to from with of for by under over into onto through near behind after across without about toward towards beside between inside outside around above below beneath among against along before during since until upon within like".split(" ");
  var SUBORD = { because: 1, "if": 1, when: 1, "while": 1, so: 1, but: 1, then: 1, until: 1, after: 0, before: 0 };
  var CONJ = { and: 1, or: 1, but: 1, so: 1, because: 1, if: 1, when: 1, while: 1 };
  var MODAL = { can: 1, could: 1, must: 1, should: 1, may: 1, might: 1 };
  var BE = { am: "pres", is: "pres", are: "pres", was: "past", were: "past", be: "", been: "past", being: "" };
  var HAVE = { has: "pres", have: "pres", had: "past", having: "" };
  var ADV = "very also now today tomorrow yesterday here there again always often never soon still already too only just then always sometimes together away home".split(" ");
  var IRR_PL = { children: "child", men: "man", women: "woman", people: "person", mice: "mouse", feet: "foot", teeth: "tooth", geese: "goose", oxen: "ox", lice: "louse", wolves: "wolf", knives: "knife", leaves: "leaf", wives: "wife", lives: "life", halves: "half", loaves: "loaf", thieves: "thief", sheep: "sheep", fish: "fish", deer: "deer" };
  var IRR_V = {
    saw: "see", seen: "see", came: "come", ate: "eat", eaten: "eat", went: "go", gone: "go", gave: "give", given: "give", took: "take", taken: "take", made: "make", said: "say", knew: "know", known: "know",
    thought: "think", told: "tell", found: "find", got: "get", gotten: "get", held: "hold", built: "build", sold: "sell", bought: "buy", brought: "bring", ran: "run", sat: "sit", stood: "stand",
    slept: "sleep", heard: "hear", felt: "feel", kept: "keep", left: "leave", lost: "lose", met: "meet", paid: "pay", sent: "send", spent: "spend", taught: "teach", caught: "catch", fought: "fight",
    flew: "fly", flown: "fly", grew: "grow", grown: "grow", threw: "throw", thrown: "throw", drew: "draw", drawn: "draw", drank: "drink", drunk: "drink", sang: "sing", sung: "sing", swam: "swim",
    began: "begin", begun: "begin", wrote: "write", written: "write", rode: "ride", ridden: "ride", spoke: "speak", spoken: "speak", broke: "break", broken: "break", chose: "choose", chosen: "choose",
    froze: "freeze", woke: "wake", wore: "wear", tore: "tear", bore: "bear", fell: "fall", fallen: "fall", hid: "hide", hidden: "hide", bit: "bite", bitten: "bite", shook: "shake", forgot: "forget",
    led: "lead", fed: "feed", fled: "flee", bled: "bleed", shot: "shoot", shone: "shine", stole: "steal", stolen: "steal", struck: "strike", swore: "swear", understood: "understand", won: "win",
    wept: "weep", dug: "dig", hung: "hang", lay: "lie", lain: "lie", laid: "lay", rose: "rise", risen: "rise", drove: "drive", driven: "drive", gave_: "give", did: "do", done: "do", had: "have", was: "be", were: "be"
  };
  var ADJ_CLASS = {};
  [["color", "red orange yellow green blue purple violet pink brown black white grey gray golden silver scarlet crimson"],
   ["size", "big small large little tiny huge tall short long wide narrow thick thin great giant enormous high low deep shallow vast"],
   ["age", "old young new ancient fresh"],
   ["shape", "round square flat straight curved sharp crooked"],
   ["temperature", "cold hot warm cool freezing"],
   ["quality", "good bad nice beautiful ugly wise foolish pleasant kind cruel brave happy sad strong weak rich poor clever stupid fine evil holy"],
   ["taste", "sweet sour bitter salty"],
   ["light", "bright dark dim shining"],
   ["material", "wooden stone golden iron woollen"]
  ].forEach(function (x) { x[1].split(" ").forEach(function (w) { if (!ADJ_CLASS[w]) ADJ_CLASS[w] = x[0]; }); });
  var CLASS_NAME = { color: "colour words", size: "size words", age: "age words", shape: "shape words", temperature: "temperature words", quality: "opinion words", taste: "taste words", light: "light words", material: "material words" };
  var CLASS_EX = { color: "red", size: "big", age: "old", shape: "round", temperature: "cold", quality: "good", taste: "sweet", light: "bright", material: "wooden" };

  /* ---------------- tokenizing ---------------- */
  function words(text) {
    var out = [];
    String(text || "").replace(/[’‘`]/g, "'").replace(/[A-Za-zÀ-ÖØ-öø-ÿ0-9]+(?:'[A-Za-z]+)?|,/g, function (m) {
      if (m === ",") { out.push([",", ","]); return m; }
      var lw = m.toLowerCase(), r;
      if (lw === "won't") out.push(["will", m], ["not", m]);
      else if (lw === "can't" || lw === "cannot") out.push(["can", m], ["not", m]);
      else if (lw === "shan't") out.push(["shall", m], ["not", m]);
      else if ((r = lw.match(/^(.+)n't$/))) out.push([r[1], m], ["not", m]);
      else if ((r = lw.match(/^(.+)'s$/))) { if (/^(it|he|she|that|there|what|who|here|where)$/.test(r[1])) out.push([r[1], m], ["is", m]); else out.push([r[1], m], ["'s", m]); }
      else if ((r = lw.match(/^(.+)'re$/))) out.push([r[1], m], ["are", m]);
      else if ((r = lw.match(/^(.+)'m$/))) out.push([r[1], m], ["am", m]);
      else if ((r = lw.match(/^(.+)'ll$/))) out.push([r[1], m], ["will", m]);
      else if ((r = lw.match(/^(.+)'ve$/))) out.push([r[1], m], ["have", m]);
      else if ((r = lw.match(/^(.+)'d$/))) out.push([r[1], m], ["would", m]);
      else if ((r = lw.match(/^(.+)'$/))) out.push([r[1], m], ["'s", m]);
      else out.push([lw, m]);
      return m;
    });
    return out;
  }
  function sentences(text) {
    return String(text || "").replace(/([.!?;])\s+/g, "$1\n").split(/\n+/).map(function (s) { return s.trim(); }).filter(function (s) { return /[A-Za-z0-9À-ÿ]/.test(s); });
  }

  /* candidate dictionary headwords for an English word form */
  function lemmaCands(w) {
    var c = [{ l: w, f: {} }], b;
    function add(l, f, k) { if (l && l.length > 1 && !c.some(function (x) { return x.l === l && x.k === k && JSON.stringify(x.f) === JSON.stringify(f); })) c.push({ l: l, f: f, k: k }); }
    if (IRR_PL[w]) add(IRR_PL[w], { num: "pl" }, "noun");
    if (w === "has") add("have", { s3: 1 }, "verb");
    if (IRR_V[w]) add(IRR_V[w], { tense: "past" }, "verb");
    if (/ies$/.test(w)) { b = w.slice(0, -3) + "y"; add(b, { num: "pl" }, "noun"); add(b, { s3: 1 }, "verb"); }
    if (/ves$/.test(w)) { add(w.slice(0, -3) + "f", { num: "pl" }, "noun"); add(w.slice(0, -3) + "fe", { num: "pl" }, "noun"); }
    if (/(s|x|z|ch|sh|o)es$/.test(w)) { b = w.slice(0, -2); add(b, { num: "pl" }, "noun"); add(b, { s3: 1 }, "verb"); }
    if (/[^su']s$/.test(w)) { b = w.slice(0, -1); add(b, { num: "pl" }, "noun"); add(b, { s3: 1 }, "verb"); }
    if (/ied$/.test(w)) add(w.slice(0, -3) + "y", { tense: "past" }, "verb");
    if (/ed$/.test(w)) { add(w.slice(0, -2), { tense: "past" }, "verb"); add(w.slice(0, -1), { tense: "past" }, "verb"); if (/([^aeiou])\1ed$/.test(w)) add(w.slice(0, -3), { tense: "past" }, "verb"); }
    if (/ing$/.test(w)) { b = w.slice(0, -3); add(b, { prog: 1 }, "verb"); add(b + "e", { prog: 1 }, "verb"); if (/([^aeiou])\1$/.test(b)) add(b.slice(0, -1), { prog: 1 }, "verb"); }
    return c;
  }

  /* ---------------- reading a sentence ---------------- */
  /* lx.find(lemma) → [{ key, cat, cls }] dictionary entries whose meaning is that English word.
     lx.pref(lemma) → preferred entry key or null. lx.drop(lemma) → true if learned to leave out. */
  function classify(ws, lx) {
    var toks = [], i;
    function fnTok(w, cat, extra) {
      var t = { en: w[1], lw: w[0], lemma: w[0], cat: cat, feat: {}, fn: true };
      Object.keys(extra || {}).forEach(function (k) { t[k] = extra[k]; });
      pickEntry(t, [{ l: t.lemma, f: {} }], null, lx, true);
      return t;
    }
    for (i = 0; i < ws.length; i++) {
      var w = ws[i], lw = w[0], prev = toks[toks.length - 1], next = ws[i + 1] ? ws[i + 1][0] : "", t = null;
      if (lw === "'s") { if (prev) prev.gen = true; continue; }
      if (lw === ",") { toks.push({ comma: true, lw: ",", en: ",", feat: {} }); continue; }
      // multi-word meanings in the dictionary ("a pleasant walk", "ice cream")
      for (var n = 3; n >= 2 && !t; n--) {
        if (i + n > ws.length) continue;
        var phrase = ws.slice(i, i + n).map(function (x) { return x[0]; }).join(" "), hit = lx.find(phrase);
        if (hit.length) { t = { en: ws.slice(i, i + n).map(function (x) { return x[1]; }).join(" "), lw: phrase, lemma: phrase, feat: {}, alts: hit }; pickEntry(t, [{ l: phrase, f: {} }], null, lx); i += n - 1; }
      }
      if (!t) {
        if (lw === "her") t = /^(the|a|an)$/.test(next) || !next || PREP.indexOf(next) >= 0 || CONJ[next] ? fnTok(w, "pron", { lemma: "she", pers: "3", pnum: "sg", pcase: "acc" }) : fnTok(w, "poss", { pers: "3", pnum: "sg" });
        else if (DET[lw] && !(lw === "that" && prev && (prev.cat === "verb" || prev.cat === "noun"))) { t = fnTok(w, "det"); if (DET_PL[lw]) t.pl = true; if (lw === "no") t.negdet = true; }
        else if (POSS[lw]) {
          t = fnTok(w, "poss", { pers: POSS[lw][0], pnum: POSS[lw][1] });
          if (!t.e && pickEntry(t, [{ l: PRON_OF_POSS[lw], f: {} }], null, lx, true)) { t.possPron = true; t.cat = "poss"; }
        }
        else if (lw === "you" && /^(all|guys)$/.test(next)) {   // “you all”: the plural you, if the dictionary has one
          t = fnTok(w, "pron", { lemma: "you", pers: "2", pnum: "pl", pcase: "" }); t.en = w[1] + " " + ws[i + 1][1]; t.lw = "you all"; i++;
          var pl = (t.alts || []).filter(function (a) { return /\b(all|plural|pl)\b/i.test(a.e.gloss || ""); })[0];
          if (pl) t.e = pl;
        }
        else if (PRON[lw]) t = fnTok(w, "pron", { lemma: PRON[lw][0], pers: PRON[lw][1], pnum: PRON[lw][2], pcase: PRON[lw][3] });
        else if (NUMS[lw] || /^\d+$/.test(lw)) t = fnTok(w, "num", { val: NUMS[lw] || parseInt(lw, 10) });
        else if (PREP.indexOf(lw) >= 0 && !(lw === "to" && next && guessVerb(next, lx))) t = fnTok(w, "adp");
        else if (lw === "to") continue; // "to" before a verb
        else if (CONJ[lw]) t = fnTok(w, "conj");
        else if (lw === "not" || lw === "never") t = fnTok(w, "neg");
        else if (lw === "will" || lw === "shall" || lw === "would") t = { lw: lw, en: w[1], aux: "fut" };
        else if (lw === "do" || lw === "does" || lw === "did") { t = guessVerb(next, lx) || next === "not" || PRON[next] || DET[next] || POSS[next] ? { lw: lw, en: w[1], aux: lw === "did" ? "past" : "pres" } : null; }
        else if (MODAL[lw] && !lx.find(lw).length) t = { lw: lw, en: w[1], aux: lw === "could" ? "past" : "", modal: true };
        else if (BE.hasOwnProperty(lw)) t = { lw: lw, en: w[1], be: BE[lw] };
        else if (HAVE.hasOwnProperty(lw) && (next === "not" || (next && /ed$|en$/.test(next)) || IRR_V[next])) t = { lw: lw, en: w[1], aux: HAVE[lw] ? "past" : "" };
        else if (ADV.indexOf(lw) >= 0 && !lx.find(lw).some(function (x) { return x.cat !== "adv"; })) t = fnTok(w, "adv");
      }
      if (!t) {
        t = { en: w[1], lw: lw, lemma: lw, feat: {} };
        var want = prev && /^(det|poss|num|adj)$/.test(prev.cat) ? "noun" : prev && (prev.cat === "pron" || prev.aux != null || prev.be != null || (prev.cat === "noun" && !prev.fn)) ? "verb" : null;
        if (!pickEntry(t, lemmaCands(lw), want, lx)) {
          t.unk = true;
          t.cat = /ly$/.test(lw) && lw.length > 4 ? "adv" : ADJ_CLASS[lw] ? "adj" : want === "verb" && /(ed|s)$/.test(lw) ? "verb" : want === "verb" && !prev.fn ? "verb" : "noun";
          var lc = lemmaCands(lw).filter(function (c) { return c.k === t.cat; })[0];
          if (lc && t.cat !== "adj") { t.lemma = lc.l; t.feat = Object.assign({}, lc.f); }
        }
      }
      if (t.cat === "adj") t.cls = (t.cls || ADJ_CLASS[t.lemma]) || "";
      toks.push(t);
    }
    return toks;
  }
  function guessVerb(w, lx) {
    if (!w) return false;
    return lemmaCands(w).some(function (c) { return lx.find(c.l).some(function (x) { return x.cat === "verb"; }); }) || IRR_V[w] || /ing$/.test(w);
  }
  function pickEntry(t, cands, want, lx, fn) {
    var best = null, bs = -1;
    cands.forEach(function (c, ci) {
      var hits = lx.find(c.l), pref = lx.pref(c.l);
      hits.forEach(function (e) {
        if (c.k && c.k !== e.cat) return;
        if (fn && (t.cat === "pron" || t.cat === "poss" || t.cat === "det" || t.cat === "num") && e.cat === "verb") return;
        var s = (ci === 0 ? 3 : 1) + (want && e.cat === want ? 3 : 0) + (pref === e.key ? 10 : 0) + (want === "noun" && e.cat === "adj" ? 2 : 0);
        if (s > bs) { bs = s; best = { c: c, e: e, hits: hits }; }
      });
    });
    if (!best) return false;
    t.lemma = best.c.l; t.e = best.e; t.alts = best.hits;
    if (!t.cat || !fn) t.cat = best.e.cat;
    t.feat = Object.assign({}, t.feat || {}, best.c.f);
    if (best.e.cls) t.cls = best.e.cls;
    if (best.e.field) t.field = best.e.field;
    return true;
  }

  /* verb groups: will / did / is …-ing / has …-ed / not */
  function verbGroups(toks, lx, notes) {
    var out = [], pend = null;
    toks.forEach(function (t, k) {
      if (t.aux != null || t.be != null) {
        if (!pend) pend = {};
        if (t.aux === "fut") pend.tense = "fut";
        else if (t.aux === "past") pend.tense = pend.tense || "past";
        else if (t.aux === "pres") pend.tense = pend.tense || "pres";
        if (t.modal) notes.push("No word for “" + t.lw + "” yet, so it was left out.");
        if (t.be != null) {
          var nx = toks.slice(k + 1).filter(function (x) { return x.cat !== "neg" && x.cat !== "adv"; })[0];
          if (nx && nx.cat === "verb") { pend.tense = pend.tense || (t.be === "past" ? "past" : "pres"); }
          else {
            var cop = { i: t.i, en: t.en, lw: t.lw, lemma: "be", cat: "verb", cop: true, feat: { tense: pend.tense || (t.be === "past" ? "past" : "pres") } };
            pickEntry(cop, [{ l: "be", f: {} }], null, lx, true); cop.cat = "verb"; cop.feat.tense = pend.tense || (t.be === "past" ? "past" : "pres");
            if (pend.neg) cop.feat.neg = "yes";
            pend = null; out.push(cop);
          }
        }
        return;
      }
      if (t.cat === "neg") { if (!pend) pend = {}; pend.neg = true; t.negTok = true; out.push(t); return; }
      if (t.cat === "verb") {
        if (!t.feat.tense) t.feat.tense = "pres";
        if (pend && pend.tense) t.feat.tense = pend.tense;
        if (pend && pend.neg) t.feat.neg = "yes";
        pend = null;
      }
      out.push(t);
    });
    // a "not" before its verb belongs to that verb
    out.forEach(function (t, k) { if (t.negTok) { var v = out.slice(k + 1).filter(function (x) { return x.cat === "verb"; })[0] || out.slice(0, k).reverse().filter(function (x) { return x.cat === "verb"; })[0]; if (v) { v.feat.neg = "yes"; t.ofVerb = v; } } });
    return out;
  }

  /* phrases: noun phrases, adpositional phrases, clause parts */
  function chunk(toks) {
    var i = 0, units = [];
    function npStart(t) { return t && /^(det|poss|num|adj|noun|pron)$/.test(t.cat); }
    function np() {
      var items = [], head = null;
      while (i < toks.length) {
        var t = toks[i];
        if (t.cat === "det" || t.cat === "poss" || t.cat === "num" || t.cat === "adj") { items.push(t); i++; if (t.gen) break; continue; }
        if (t.cat === "noun") {
          var n = toks[i + 1];
          if (n && n.cat === "noun" && !t.gen && !n.fn) { t.nmod = true; items.push(t); i++; continue; }
          head = t; items.push(t); i++; break;
        }
        if (t.cat === "pron") { head = t; items.push(t); i++; break; }
        break;
      }
      var P;
      if (!head && items.length && items.every(function (x) { return x.cat === "adj"; })) P = { kind: "ap", items: items, idx: items[0].i };
      else {
        if (!head && items.length) { head = items[items.length - 1]; head.asHead = true; }
        P = { kind: "np", items: items, head: head, idx: items.length ? items[0].i : 0 };
      }
      // the dog's bone: the possessor goes inside the next noun phrase
      if (head && head.gen && npStart(toks[i])) {
        var owned = np(); P.role = "gen"; P.items.forEach(function (x) { x.feat.case = "gen"; });
        if (owned.kind === "np") { owned.items.unshift(P); owned.idx = P.idx; return owned; }
        units.push(P); return owned;
      }
      // the house of the dog
      while (P.kind === "np" && toks[i] && toks[i].cat === "adp" && toks[i].lemma === "of" && npStart(toks[i + 1])) {
        var of = toks[i]; i++;
        var Q = np(); Q.role = "gen"; Q.items.forEach(function (x) { if (!x.fn || x.cat === "pron") x.feat.case = "gen"; });
        of.genMark = true; of.genOf = Q.head;
        P.items.push({ kind: "pp", items: [of, Q], role: "gen", idx: of.i, adp: of, obj: Q });
      }
      return P;
    }
    while (i < toks.length) {
      var t = toks[i];
      if (npStart(t)) { units.push(np()); continue; }
      if (t.cat === "adp") {
        i++;
        if (npStart(toks[i])) { var obj = np(); units.push({ kind: "pp", items: [t, obj], adp: t, obj: obj, idx: t.i }); }
        else units.push({ kind: "w", items: [t], tok: t, idx: t.i });
        continue;
      }
      units.push({ kind: t.cat === "verb" ? "v" : "w", items: [t], tok: t, idx: t.i }); i++;
    }
    return units;
  }

  /* roles, agreement and the tags that rules match on */
  function annotate(units) {
    var vi = -1, verb = null;
    units.forEach(function (u, k) { if (vi < 0 && u.kind === "v") { vi = k; verb = u.tok; } });
    var after = 0, subj = [];
    units.forEach(function (u, k) {
      if (u.kind === "np" || u.kind === "ap") {
        if (vi < 0) u.role = "np";
        else if (k < vi) { u.role = "subj"; subj.push(u); }
        else if (verb.cop) u.role = "pred";
        else { after++; u.role = "obj"; }
      } else if (u.kind === "pp") u.role = "pp";
      else if (u.kind === "v") u.role = "verb";
      else u.role = u.tok.cat === "neg" ? "neg" : u.tok.cat === "adv" ? "adv" : u.tok.cat === "conj" ? "conj" : u.tok.cat === "adp" ? "pp" : "x";
    });
    if (after >= 2) { var objs = units.filter(function (u) { return u.role === "obj"; }); objs[0].role = "iobj"; }
    // "what do you see": the question word is the object when another subject follows it
    if (subj.length >= 2 && subj[0].head && /^(what|who|whom|which)$/.test(subj[0].head.lemma) && !units.some(function (u) { return u.role === "obj"; })) { subj[0].role = "obj"; subj.shift(); }
    // noun features
    function npFeat(u, cas) {
      if (u.kind !== "np" && u.kind !== "ap") return;
      var head = u.head, num = "sg", two = false, poss = null, pers = "3";
      u.items.forEach(function (x) {
        if (x.kind) { if (x.kind === "np") npFeat(x, "gen"); if (x.kind === "pp") npFeat(x.obj, "gen"); return; }
        if (x.cat === "num" && x.val > 1) { num = "pl"; if (x.val === 2) two = true; }
        if (x.cat === "det" && x.pl) num = "pl";
        if (x.cat === "poss") poss = x.pers + (x.pnum || "");
      });
      if (head && head.feat.num === "pl") num = "pl";
      if (head && head.cat === "pron") { num = head.pnum || (head.lemma === "you" ? "sg" : "sg"); pers = head.pers || "3"; }
      u.num = num; u.pers = pers;
      u.items.forEach(function (x) {
        if (x.kind) return;
        if (x === head || x.cat === "adj" || x.cat === "det" || x.cat === "nmod" || x.nmod) {
          x.feat.num = x === head && head.cat === "pron" ? num : num;
          if (two) x.feat.two = true;
          if (cas && !x.feat.case) x.feat.case = cas;
          if (head && head.cat === "pron" && x === head && head.pcase && !cas) x.feat.case = head.pcase;
          if (head && head.field) x.feat.cls = head.field;
        }
        if (x === head && poss) x.feat.poss = poss;
        if (x.cat === "poss" && x.possPron) { x.feat["case"] = "gen"; x.feat.pers = x.pers; x.feat.num = x.pnum || "sg"; }
        if (x !== head) x.headTok = head;
        if (x === head) x.feat.pers = pers;
      });
    }
    units.forEach(function (u) {
      var cas = u.role === "subj" ? "nom" : u.role === "obj" ? "acc" : u.role === "iobj" ? "dat" : u.role === "pred" ? "nom" : null;
      if (u.kind === "pp") { npFeat(u.obj, PREP_CASE[u.adp.lemma] || null); u.adp.caseOf = u.obj.head; } else npFeat(u, cas);
    });
    if (verb) {
      var sn = subj.length > 1 ? "pl" : subj.length ? subj[0].num : "sg", sp = subj.length ? subj.map(function (s) { return s.pers; }).sort()[0] : "3";
      if (subj.length > 1 && subj.some(function (s) { return s.pers === "1"; })) sp = "1";
      verb.feat.num = sn; verb.feat.pers = sp;
      units.forEach(function (u) { if (u.kind === "v" && u.tok !== verb) { u.tok.feat.num = sn; u.tok.feat.pers = sp; } });
    }
    // tags
    function tagTok(x) {
      var w = "w:" + x.lemma;
      if (x.genMark) return ["adp", w];
      if (x.asHead) return [x.cat, w];
      if (x.cat === "adj") return x.cls ? ["adj", "adj:" + x.cls, w] : ["adj", w];
      if (x.nmod) return ["nmod", w];
      if (x.cat === "noun") return x.field ? ["noun", "noun:" + x.field, w] : ["noun", w];
      return [x.cat || "x", w];
    }
    function tagNP(u) {
      u.items.forEach(function (x) {
        if (x.kind === "np") { x.tags = ["gen"]; tagNP(x); return; }
        if (x.kind === "pp") { x.tags = ["gen"]; tagPP(x); return; }
        x.tags = tagTok(x); if (x === u.head) x.isHead = true;
      });
    }
    function tagPP(u) { u.adp.tags = ["adp", "w:" + u.adp.lemma]; u.obj.tags = ["np"]; u.obj.isHead = true; tagNP(u.obj); }
    units.forEach(function (u) {
      if (u.kind === "np" || u.kind === "ap") { u.tags = u.head && u.head.cat === "pron" && /^(obj|iobj|subj)$/.test(u.role) ? [u.role, u.role + ":pron"] : [u.role]; tagNP(u); }
      else if (u.kind === "pp") { u.tags = ["pp", "pp:" + u.adp.lemma]; tagPP(u); }
      else if (u.kind === "v") { u.tags = ["verb"]; u.tok.tags = ["verb"]; }
      else { u.tags = u.role === "adv" || u.role === "conj" ? [u.role, "w:" + u.tok.lemma] : [u.role]; u.tok.tags = u.tags; }
    });
    return units;
  }

  function scopeOf(node) { return node.kind === "pp" ? "pp" : node.kind === "np" || node.kind === "ap" ? "np" : "cl"; }
  function analyze(text, lx) {
    var notes = [], out = [], idx = 0;
    sentences(text).forEach(function (s) {
      var toks = classify(words(s), lx);
      toks.forEach(function (t) { t.i = idx++; });
      toks = verbGroups(toks, lx, notes);
      // "…because…", "if…": each clause gets its own subject, object and verb
      var segs = [[]], joins = [], openSub = false;
      toks.forEach(function (t, k) {
        if (t.comma) { if (openSub && segs[segs.length - 1].length) { segs.push([]); openSub = false; } return; }
        if (t.cat === "conj" && SUBORD[t.lemma] && k === 0) openSub = true;
        if (t.cat === "conj" && SUBORD[t.lemma] && segs[segs.length - 1].length) { joins.push(t); segs.push([]); }
        // “she sings and he sleeps”: and/or between two whole clauses
        else if (t.cat === "conj" && !SUBORD[t.lemma] && segs[segs.length - 1].some(function (x) { return x.cat === "verb"; }) && toks[k + 1] && /^(pron|det|poss|noun|num)$/.test(toks[k + 1].cat) && toks.slice(k + 1).some(function (x) { return x.cat === "verb"; })) { joins.push(t); segs.push([]); }
        else if (t.cat === "conj" && SUBORD[t.lemma]) joins.push(t);
        else segs[segs.length - 1].push(t);
      });
      var items;
      toks = toks.filter(function (t) { return !t.comma; });
      if (segs.length === 1) items = annotate(chunk(toks));
      else {
        items = [];
        segs.forEach(function (seg, k) {
          if (k > 0 && joins[k - 1]) { var j = joins[k - 1]; j.tags = ["conj", "w:" + j.lemma]; items.push({ kind: "w", items: [j], tok: j, idx: j.i, tags: j.tags, role: "conj" }); }
          if (seg.length) items.push({ kind: "cl", items: annotate(chunk(seg)), tags: ["clause"], idx: seg[0].i });
        });
        if (joins.length >= segs.length) { var j0 = joins[0]; j0.tags = ["conj", "w:" + j0.lemma]; items.unshift({ kind: "w", items: [j0], tok: j0, idx: j0.i, tags: j0.tags, role: "conj" }); }
      }
      out.push({ text: s, kind: "cl", items: items, leaves: toks });
    });
    return { sentences: out, notes: notes };
  }

  /* ---------------- word order ---------------- */
  function tagLevel(tags, t) { return tags ? tags.indexOf(t) : -1; }
  /* does a come before b? → { o: "ab"|"ba", r: rule } or null */
  function decide(a, b, scope, rules) {
    var best = null, bs = -1;
    rules.forEach(function (r, ri) {
      if (r.s !== scope) return;
      var la = tagLevel(a.tags, r.a), lb = tagLevel(b.tags, r.b), o = null, sp;
      if (la >= 0 && lb >= 0) { o = r.o === "before" ? "ab" : "ba"; sp = la + lb; }
      else { la = tagLevel(b.tags, r.a); lb = tagLevel(a.tags, r.b); if (la >= 0 && lb >= 0) { o = r.o === "before" ? "ba" : "ab"; sp = la + lb; } }
      if (o && (sp > bs || (sp === bs))) { bs = sp; best = { o: o, r: r, ri: ri }; }
    });
    return best;
  }
  function firstIdx(n) { if (!n.kind) return n.i == null ? Infinity : n.i; var m = Infinity; n.items.forEach(function (x) { var v = firstIdx(x); if (v < m) m = v; }); return m; }
  function orderNode(node, rules, used) {
    var scope = scopeOf(node), items = node.items.slice();
    items.forEach(function (x) { if (x.kind) orderNode(x, rules, used); });
    var n = items.length, before = items.map(function () { return []; }), indeg = items.map(function () { return 0; });
    for (var a = 0; a < n; a++) for (var b = a + 1; b < n; b++) {
      var d = decide(items[a], items[b], scope, rules);
      if (!d) continue;
      if (used.indexOf(d.r) < 0) used.push(d.r);
      if (d.o === "ab") { before[a].push(b); indeg[b]++; } else { before[b].push(a); indeg[a]++; }
    }
    var done = [], left = items.map(function (_, k) { return k; });
    while (left.length) {
      var ready = left.filter(function (k) { return indeg[k] === 0; });
      if (!ready.length) ready = left.slice(); // a loop of rules: keep the English order
      ready.sort(function (x, y) { return firstIdx(items[x]) - firstIdx(items[y]); });
      var k0 = ready[0]; done.push(k0); left.splice(left.indexOf(k0), 1);
      before[k0].forEach(function (k) { indeg[k]--; });
    }
    node.ordered = done.map(function (k) { return items[k]; });
    return node;
  }
  function flatten(node, out) { out = out || []; (node.ordered || node.items).forEach(function (x) { if (x.kind) flatten(x, out); else out.push(x); }); return out; }
  function order(an, rules) {
    var used = [];
    an.sentences.forEach(function (s) { orderNode(s, rules || [], used); s.out = flatten(s); });
    return used;
  }

  /* ---------------- describing rules ---------------- */
  var TAG_NAME = { "obj:pron": "object pronouns", "iobj:pron": "indirect object pronouns", "subj:pron": "subject pronouns", adj: "adjectives", noun: "the noun", det: "words like “the” and “this”", poss: "words like “my” and “your”", num: "numbers", nmod: "nouns used as modifiers", gen: "the owner (“the dog's”, “of the dog”)", pron: "the pronoun",
    subj: "the subject", obj: "the object", iobj: "the receiver (indirect object)", verb: "the verb", pp: "phrases like “in the house”", adv: "adverbs", neg: "“not”", pred: "what comes after “is”", conj: "linking words", np: "the noun", adp: "prepositions", x: "other words" };
  function tagName(t) {
    if (TAG_NAME[t]) return TAG_NAME[t];
    var m = t.match(/^w:(.+)$/); if (m) return "“" + m[1] + "”";
    m = t.match(/^adj:(.+)$/); if (m) return CLASS_NAME[m[1]] || m[1] + " adjectives";
    m = t.match(/^noun:(.+)$/); if (m) return m[1] + " nouns";
    m = t.match(/^pp:(.+)$/); if (m) return "phrases with “" + m[1] + "”";
    return t;
  }
  function singular(t) { return /^w:|^(noun|subj|obj|iobj|verb|neg|pred|np|pron|gen)$/.test(t); }
  function ruleText(r) {
    var a = tagName(r.a), b = tagName(r.b);
    return a.charAt(0).toUpperCase() + a.slice(1) + (singular(r.a) ? " goes " : " go ") + r.o + " " + b + (r.a === "adp" && r.o === "after" ? " (postpositions)" : "") + ".";
  }

  /* ---------------- learning from a correction ----------------
     an: the analysis that was shown (already ordered).
     pos: Map leaf → position in the corrected sentence (left-out leaves are absent).
     Returns { auto: [rule], ask: [{ text, options: [rule], note }] } */
  function changes(an, pos, rules) {
    var auto = [], ask = [], seen = {};
    function where(n) { if (!n.kind) return pos.has(n) ? pos.get(n) : null; var m = null; n.items.forEach(function (x) { var p = where(x); if (p != null && (m == null || p < m)) m = p; }); return m; }
    function visit(node) {
      var scope = scopeOf(node), items = node.ordered || node.items;
      items.forEach(function (x) { if (x.kind) visit(x); });
      for (var a = 0; a < items.length; a++) for (var b = a + 1; b < items.length; b++) {
        var A = items[a], B = items[b], pa = where(A), pb = where(B);
        if (pa == null || pb == null || pa < pb) continue;
        // B now comes before A
        var opts = options(B, A, scope, "before"), key = opts.map(function (o) { return o.a + ">" + o.b; }).join("|");
        if (!opts.length || seen[key]) continue; seen[key] = 1;
        var cur = decide(A, B, scope, rules), note = cur ? "Before, I used: " + ruleText(cur.r) : "";
        if (opts.length === 1) auto.push(opts[0]);
        else ask.push({ moved: B, other: A, options: opts, note: note, text: B.isHead && !A.isHead ? "You put " + label(A) + " after " + label(B) + ". What should I remember?" : "You put " + label(B) + " before " + label(A) + ". What should I remember?" });
      }
    }
    an.sentences.forEach(visit);
    return { auto: auto, ask: ask };
  }
  function label(n) { if (!n.kind) return "“" + (n.form || n.en) + "”" + (n.form && n.form !== n.en ? " (" + n.en + ")" : ""); return "“" + flatten(n).map(function (x) { return x.form || x.en; }).join(" ") + "”"; }
  /* the ways to generalize "X goes <o> Y" from general to specific */
  function options(X, Y, scope, o) {
    if (X.isHead && !Y.isHead && scope !== "cl") return options(Y, X, scope, o === "before" ? "after" : "before");
    var tx = X.tags || ["x"], ty = Y.tags || ["x"], out = [];
    function push(a, b) { if (a === b) return; if (!out.some(function (r) { return r.a === a && r.b === b; })) out.push({ a: a, b: b, o: o, s: scope }); }
    var xHead = X.isHead || scope === "cl", yHead = Y.isHead || scope === "cl";
    if (yHead && !xHead) tx.forEach(function (t) { push(t, ty[0]); });
    else if (xHead && !yHead) ty.forEach(function (t) { push(tx[0], t); });
    else if (scope === "cl") { push(tx[0], ty[0]); if (tx.length > 1 || ty.length > 1) push(tx[tx.length - 1], ty[ty.length - 1]); }
    else {
      if (tx[0] !== ty[0]) push(tx[0], ty[0]);
      var k = Math.min(tx.length, ty.length);
      for (var j = 1; j < k; j++) if (!/^w:/.test(tx[j]) || !/^w:/.test(ty[j]) || j === k - 1) push(tx[j], ty[j]);
      push(tx[tx.length - 1], ty[ty.length - 1]);
    }
    return out;
  }
  /* add a rule, replacing any with the same two tags */
  function addRule(rules, r, ex, removed) {
    for (var i = rules.length - 1; i >= 0; i--) { var q = rules[i]; if (q.s === r.s && ((q.a === r.a && q.b === r.b) || (q.a === r.b && q.b === r.a))) { if (removed) removed.push(q); rules.splice(i, 1); } }
    var n = { a: r.a, b: r.b, o: r.o, s: r.s }; if (ex) n.ex = String(ex).slice(0, 160); rules.push(n); return n;
  }

  /* ---------------- choosing forms from the forms tables ---------------- */
  var LABEL = {};
  function lab(words, f, v) { words.split(" ").forEach(function (w) { LABEL[w] = [f, v]; }); }
  lab("singular sg sing", "num", "sg"); lab("plural pl plur plurals", "num", "pl"); lab("dual du", "num", "du");
  lab("present pres nonpast non-past", "tense", "pres"); lab("past pst preterite perfect", "tense", "past"); lab("future fut", "tense", "fut");
  lab("nominative nom subject ergative agent", "case", "nom"); lab("accusative acc object objective absolutive patient", "case", "acc"); lab("genitive gen possessive possessor of", "case", "gen"); lab("dative dat recipient", "case", "dat");
  lab("masculine masc", "gender", "m"); lab("feminine fem", "gender", "f"); lab("neuter neut", "gender", "n");
  lab("locative loc", "case", "loc"); lab("prepositional oblique disjunctive", "case", "obl"); lab("instrumental ins instr comitative", "case", "ins"); lab("ablative abl", "case", "abl");
  lab("affirmative positive", "neg", "no"); lab("negative neg negated", "neg", "yes");
  lab("my", "poss", "1sg"); lab("our", "poss", "1pl"); lab("your", "poss", "2"); lab("his her its", "poss", "3sg"); lab("their", "poss", "3pl");
  lab("1st first", "pers", "1"); lab("2nd second", "pers", "2"); lab("3rd third", "pers", "3");
  var NEUTRAL = { forms: 1, form: 1, basic: 1, base: 1, "default": 1, citation: 1, all: 1, plain: 1, normal: 1, person: 1, number: 1, tense: 1, "case": 1, nouns: 1, verbs: 1, noun: 1, verb: 1 };
  var DEFAULT = { num: "sg", tense: "pres", "case": "nom", neg: "no", poss: "none", pers: "3", gender: "m" };
  /* ti: { have: Set of the word's tags, known: Set of every tag in the language } — a column or row
     named after a tag (Animate, Formal) fits only words that have that tag */
  function labelFeats(text, ti) {
    var out = [], unknown = 0, tags = [];
    String(text || "").toLowerCase().replace(/[‘’'“”"()]/g, " ").split(/[\s,/·.+\-–]+/).filter(Boolean).forEach(function (w) {
      var m = w.match(/^([123])(sg|pl|du)$/);
      if (m) { out.push(["pers", m[1]], ["num", m[2]]); return; }
      if (ti && ti.known && ti.known.has(w) && !LABEL[w]) { tags.push(w); return; }
      if (LABEL[w]) out.push(LABEL[w]); else if (!NEUTRAL[w]) unknown++;
    });
    return { feats: out, unknown: unknown, tags: tags };
  }
  /* score one cell for a word with these features; null = does not fit */
  function scoreCell(feat, labels, ti) {
    var s = 0, expressed = {}, bad = false;
    labels.forEach(function (L) {
      var lf = labelFeats(L, ti);
      s -= lf.unknown;
      lf.tags.forEach(function (tg) { if (ti.have && ti.have.has(tg)) s += 3; else bad = true; });
      lf.feats.forEach(function (fv) {
        var f = fv[0], v = fv[1], have = feat[f];
        // a prepositional form goes with the preposition, so the preposition is kept (con me)
        if (f === "case" && v === "obl") { if (/^(loc|ins|abl|dat|gen)$/.test(have || "")) { s += 3; expressed["case"] = 0; } else bad = true; return; }
        if (f === "num" && v === "du") { if (feat.two) { s += 4; expressed.num = 1; } else bad = true; return; }
        if (have == null) { if (DEFAULT[f] === v) s += 1; else bad = true; return; }
        if (have === v) { s += 3; if (v !== DEFAULT[f]) expressed[f] = 1; else expressed[f] = expressed[f] || 0; }
        else bad = true;
      });
    });
    if (bad) return null;
    ["poss", "neg", "tense", "num", "case"].forEach(function (f) { var v = feat[f]; if (v != null && v !== DEFAULT[f] && !(f in expressed)) s -= 2; });
    return { s: s, ex: expressed };
  }
  function sig(t) {
    var f = t.feat || {};
    return [t.cat, t.roleOf || "", f.num || "", f.two ? "2" : "", f["case"] || "", f.tense || "", f.neg || "", f.poss || "", f.pers || ""].join("|");
  }

  var core = { words: words, sentences: sentences, lemmaCands: lemmaCands, analyze: analyze, order: order, flatten: flatten, decide: decide, changes: changes, options: options, addRule: addRule,
    ruleText: ruleText, tagName: tagName, labelFeats: labelFeats, scoreCell: scoreCell, sig: sig, ADJ_CLASS: ADJ_CLASS, CLASS_NAME: CLASS_NAME, CLASS_EX: CLASS_EX };
  root.GlossoTranslate = { core: core };

  /* ---------------- the Translate screen (browser only) ---------------- */
  function ui(api) {
    var h = api.h, clear = api.clear, C = core;
    var TR = { dir: "en", text: "", back: "", an: null, langId: null, fix: null, qs: [], learned: [], gram: null };
    function trData(L) {
      var t = L.tr && typeof L.tr === "object" ? L.tr : {};
      if (!Array.isArray(t.rules)) t.rules = [];
      ["lex", "drop", "cells"].forEach(function (k) { if (!t[k] || typeof t[k] !== "object" || Array.isArray(t[k])) t[k] = {}; });
      if (!Array.isArray(t.ex)) t.ex = [];
      L.tr = t; return t;
    }
    /* the dictionary, by English meaning */
    var GIDX = {};
    function glossIndex(L) {
      var rt = api.RT()[L.id], g = GIDX[L.id];
      if (g && g.rev === rt.rev) return g;
      var map = new Map(), old = new Map();
      function put(m, text, e) {
        String(text || "").split(/[;,\/]/).forEach(function (sense) {
          var k = api.litGloss(sense).toLowerCase().replace(/^(to|a|an|the)\s+/, "").replace(/[.!?]/g, "").trim();
          if (!k) return;
          if (!m.has(k)) m.set(k, []);
          if (m.get(k).indexOf(e) < 0) m.get(k).push(e);
          // “you (all)” matches “you” less well than “you” itself
          if (/[(\[]/.test(sense)) inexact.add(k + "\u0001" + e.id);
        });
      }
      var inexact = new Set();
      rt.entries.forEach(function (e) {
        put(map, e.glossNow || e.gloss, e);
        put(old, [e.gloss].concat((e.hist || []).map(function (x) { return x.g || ""; })).join(";"), e);
      });
      [map, old].forEach(function (m) { m.forEach(function (list, k) { list.sort(function (a, b) { return inexact.has(k + "\u0001" + a.id) - inexact.has(k + "\u0001" + b.id); }); }); });
      g = GIDX[L.id] = { rev: rt.rev, map: map, old: old };
      return g;
    }
    function lexFor(L) {
      var T = trData(L), gi = glossIndex(L);
      return {
        find: function (lemma) {
          var now = gi.map.get(lemma), was = !now && gi.old.get(lemma);
          return (now || was || []).map(function (e) {
            var fv = Object.keys(e.f || {}).map(function (k) { return e.f[k]; }).filter(Boolean)[0];
            return { key: e.id, cat: api.catOf(L, e.pos), cls: C.ADJ_CLASS[lemma] || "", field: fv ? String(fv).toLowerCase() : "", e: e, old: !!was };
          });
        },
        pref: function (lemma) { var u = T.lex[lemma]; return u ? L.id + ".m" + u : null; },
        drop: function (lemma) { return !!T.drop[lemma]; }
      };
    }
    /* forms tables: the best cell for a word with these features */
    function cellsOf(L, e) {
      var rt = api.RT()[L.id], out = [];
      api.paradigmsFor(e).forEach(function (p) {
        if (!api.tableLive(p, null, L.start + rt.eng.span)) return;
        p.rows.forEach(function (row, ri) { row.cells.forEach(function (tm, ci) { if (String(tm).trim() && String(tm).trim() !== "-") out.push({ p: p, ri: ri, ci: ci, labels: [row.label, p.cols[ci], p.name] }); }); });
      });
      return out;
    }
    function formOf(L, e, c) {
      if (!c) return e.was;
      try { var r = api.cellAt(e, c.p, c.ri, c.ci, null); return r && !r.lost ? r.d.was : null; } catch (x) { return null; }
    }
    function cellName(c) { return c ? (c.p.rows.length > 1 ? c.p.rows[c.ri].label + ", " : "") + c.p.cols[c.ci] : "base form"; }
    function tagSetOf(x) { var e = x && x.e && x.e.e; return (e && e.tagSet) || new Set(); }
    function knownTags(L) {
      var rt = api.RT()[L.id], k = KT[L.id];
      if (k && k.rev === rt.rev) return k.set;
      var set = new Set(); rt.entries.forEach(function (e) { if (e.tagSet) e.tagSet.forEach(function (x) { set.add(x); }); });
      KT[L.id] = { rev: rt.rev, set: set }; return set;
    }
    var KT = {};
    function realize(L, t) {
      var T = trData(L), e = t.e && t.e.e;
      t.cell = null; t.ex = {};
      if (!e) { t.form = null; return; }
      // the word's tags, and its noun's (an adjective or article follows the noun's tags)
      var have = new Set(tagSetOf(t)), hd = t.headTok || t.agreeWith;
      if (hd) tagSetOf(hd).forEach(function (x) { have.add(x); });
      var ti = { have: have, known: knownTags(L) };
      var cells = cellsOf(L, e), ov = T.cells[C.sig(t)], best = null;
      if (ov) {
        if (ov.base) best = { c: null, ex: {} };
        else cells.forEach(function (c) { if (c.p.id === ov.p && c.p.rows[c.ri].label === ov.r && c.p.cols[c.ci] === ov.c) best = { c: c, ex: C.scoreCell(t.feat, c.labels) ? C.scoreCell(t.feat, c.labels).ex : {} }; });
        if (best) t.learnedForm = true;
      }
      function pick(feat) {
        var b = null;
        cells.forEach(function (c) {
          var sc = C.scoreCell(feat, c.labels, ti);
          if (sc && (!b || sc.s > b.s)) b = { c: c, s: sc.s, ex: sc.ex };
        });
        return b;
      }
      t.usedPresent = false;
      if (!best) {
        best = pick(t.feat);
        // no future forms: the present stands in (as it often does in speech)
        if (t.cat === "verb" && t.feat.tense === "fut" && !(best && best.ex && best.ex.tense)) {
          var f2 = {}; Object.keys(t.feat).forEach(function (k) { f2[k] = t.feat[k]; }); f2.tense = "pres";
          var b2 = pick(f2); if (b2) { best = b2; t.usedPresent = true; }
        }
      }
      var f = best ? formOf(L, e, best.c) : null;
      if (f == null) { best = { c: null, ex: {} }; f = e.was; }
      t.form = f; t.cell = best.c; t.ex = best.ex || {};
    }
    function fieldsOf(t) { return (t && t.e && t.e.e && t.e.e.f) || {}; }
    function genderOf(f, tags) {
      var g = null;
      Object.keys(f).forEach(function (k) { if (/gender|genus/i.test(k)) { var v = String(f[k]).toLowerCase(); g = /^m/.test(v) ? "m" : /^f/.test(v) ? "f" : /^n/.test(v) ? "n" : g; } });
      if (!g && tags) { if (tags.has("masculine")) g = "m"; else if (tags.has("feminine")) g = "f"; else if (tags.has("neuter")) g = "n"; }
      return g;
    }
    /* words that agree (articles, demonstratives): pick the dictionary word whose properties match the noun */
    function agree(L, t) {
      var T = trData(L), hd = t.headTok, alts = t.alts || [];
      if (alts.length < 2 || !hd || T.lex[t.lemma]) return;
      var hf = fieldsOf(hd), ht = tagSetOf(hd), num = t.feat.num === "pl" ? "plural" : "singular", best = null, bs = -1e9;
      alts.forEach(function (a) {
        var af = (a.e && a.e.f) || {}, sc = 0;
        Object.keys(af).forEach(function (k) {
          var v = String(af[k]).toLowerCase();
          if (/number/i.test(k)) sc += v.indexOf(num) === 0 ? 3 : -3;
          else if (hf[k] != null) sc += String(hf[k]).toLowerCase() === v ? 3 : -3;
        });
        // tags work the same way: an article tagged masculine goes with nouns tagged masculine
        ((a.e && a.e.tagSet) ? Array.from(a.e.tagSet) : []).forEach(function (tg) {
          if (tg === "singular" || tg === "plural") sc += tg === num ? 3 : -3;
          else sc += ht.has(tg) ? 3 : -2;
        });
        if (sc > bs) { bs = sc; best = a; }
      });
      if (best && best !== t.e) t.e = best;
    }
    function translate(L, text) {
      var T = trData(L), lx = lexFor(L), an = C.analyze(text, lx);
      an.sentences.forEach(function (s) {
        s.leaves.forEach(function (t, k) {
          // an adjective after “is” agrees with the subject: la casa è bella
          if (t.cat === "adj" && !t.headTok) for (var j = k - 1; j >= 0; j--) { var x = s.leaves[j]; if (x.cat === "noun" || x.cat === "pron") { t.agreeWith = x; if (x.feat.num) t.feat.num = x.feat.num; break; } }
          agree(L, t);
          var src = t.headTok || t.agreeWith, g = (src && src.cat === "pron" ? ({ she: "f" })[src.lemma] : genderOf(fieldsOf(src), tagSetOf(src))) || genderOf(fieldsOf(t), tagSetOf(t));
          if (g) t.feat.gender = g;
        });
        s.leaves.forEach(function (t) { realize(L, t); });
        s.leaves.forEach(function (t) {
          t.gone = null;
          if (T.drop[t.lemma]) t.gone = "learned";
          else if (t.cat === "poss" && t.headTok && t.headTok.ex && t.headTok.ex.poss) t.gone = "inside";
          else if (t.negTok && t.ofVerb && t.ofVerb.ex && t.ofVerb.ex.neg) t.gone = "inside";
          else if (t.genMark && t.genOf && t.genOf.ex && t.genOf.ex["case"]) t.gone = "inside";
          else if (t.cat === "adp" && t.caseOf && t.caseOf.ex && t.caseOf.ex["case"]) t.gone = "inside";
          else if (!t.e && t.fn && /^(the|a|an)$/.test(t.lemma)) t.gone = "noword";
          else if (!t.e && t.cop) t.gone = "noword";
          else if (T.prodrop && t.cat === "pron" && t.feat["case"] === "nom" && !t.headTok && s.leaves.some(function (x) { return x.cat === "verb" && x.cell; })) t.gone = "prodrop";
        });
      });
      // which rules shaped the order
      an.used = C.order(an, T.rules);
      applyJoins(L, an);
      return an;
    }
    /* joining rules between words, one per line:  il > l' / _ V   ·   il > lo / _ s C | _ z | _ gn
       V = before a vowel, C = before a consonant, anything else is the start of the next word */
    var VOW = /^[aeiouàáâäèéêëìíîïòóôöùúûüāēīōūyəɛɔæø]/i;
    function parseJoins(text) {
      var out = [];
      String(text || "").split("\n").forEach(function (l) {
        l = l.trim(); if (!l || l[0] === "#") return;
        var two = l.match(/^(\S+)\s+(\S+)\s*>\s*(\S+)\s*$/);   // a il > al: two words become one
        if (two) { out.push({ a: two[1].toLowerCase(), a2: two[2].toLowerCase(), b: two[3] }); return; }
        var m = l.match(/^(\S+)\s*>\s*(\S*)\s*\/\s*(.+)$/); if (!m) return;
        out.push({ a: m[1].toLowerCase(), b: m[2], envs: m[3].split("|").map(function (e) { return e.replace(/^\s*_\s*/, "").trim().split(/\s+/).filter(Boolean); }) });
      });
      return out;
    }
    function envMatch(env, next) {
      var i = 0;
      for (var k = 0; k < env.length; k++) {
        var tok = env[k], rest = next.slice(i);
        if (!rest) return false;
        if (tok === "V") { if (!VOW.test(rest)) return false; i++; }
        else if (tok === "C") { if (VOW.test(rest) || !/^\p{L}/u.test(rest)) return false; i++; }
        else { if (rest.toLowerCase().indexOf(tok.toLowerCase()) !== 0) return false; i += tok.length; }
      }
      return true;
    }
    /* rules run in order over the words as they now stand, so "il > l'" can feed "di l' > dell'" */
    function applyJoins(L, an) {
      var js = parseJoins(trData(L).joins);
      an.sentences.forEach(function (s) {
        var vis = s.out.filter(function (t) { return !t.gone; });
        vis.forEach(function (t) { t.shown = t.form; t.joined = null; });
        js.forEach(function (j) {
          for (var k = 0; k < vis.length - 1; k++) {
            var t = vis[k], nx = vis[k + 1];
            if (!t.shown || !nx.shown || t.shown.toLowerCase() !== j.a) continue;
            if (j.a2 != null) {
              if (nx.shown.toLowerCase() !== j.a2) continue;
              t.shown = j.b; t.joined = j.a + " + " + j.a2 + " → " + j.b; nx.gone = "joined"; nx.joinedTo = t;
              vis.splice(k + 1, 1); k--; continue;
            }
            if (j.envs.some(function (env) { return envMatch(env, nx.shown); })) { t.shown = j.b; t.joined = j.a + " → " + j.b; }
          }
        });
      });
    }
    function shown(an) { var out = []; an.sentences.forEach(function (s, si) { s.out.forEach(function (t) { if (!t.gone) out.push(t); }); if (si < an.sentences.length - 1) out.push(null); }); return out; }
    function textOf(an) {
      return an.sentences.map(function (s) {
        var out = "";
        s.out.filter(function (t) { return !t.gone; }).forEach(function (t, k) { out += (k && !out.match(/['’]$/) ? " " : "") + (t.shown != null ? t.shown : t.form || "[" + t.en + "]"); });
        return out + ((s.text || "").match(/[.?!]$/) || [""])[0];
      }).reduce(function (acc, x) { return acc ? acc + (/[.?!]$/.test(acc) ? " " : ". ") + x : x; }, "");
    }
    function glossOf(t) {
      var g = t.en, bits = [];
      if (t.cell) [t.cell.p.rows[t.cell.ri].label, t.cell.p.cols[t.cell.ci]].forEach(function (lb) {
        if (C.labelFeats(lb).feats.some(function (fv) { return t.ex[fv[0]] === 1; })) bits.push(lb);
      });
      return bits.length ? g + " · " + bits.join(", ") : g;
    }
    function chipFor(t, extra) {
      return h("span", { class: "trw" + (t.form ? "" : " unk") + (extra ? " " + extra : "") }, h("span", { class: "trf", text: (t.shown != null ? t.shown : t.form) || "[" + t.en + "]" }), h("span", { class: "trg", text: glossOf(t) }));
    }
    /* every form a word could take: other words with the same meaning, and its table forms */
    function choicesFor(L, t) {
      var out = [], seen = {};
      function push(o) { var k = o.form + "|" + o.kind + "|" + (o.key || "") + "|" + (o.cell ? o.cell.p.id + o.cell.ri + "," + o.cell.ci : ""); if (o.form && !seen[k]) { seen[k] = 1; out.push(o); } }
      if (t.e) {
        push({ kind: "base", form: t.e.e.was, label: "base form", key: t.e.key });
        cellsOf(L, t.e.e).forEach(function (c) { push({ kind: "cell", form: formOf(L, t.e.e, c), cell: c, label: cellName(c), key: t.e.key }); });
      }
      (t.alts || []).forEach(function (a) { if (!t.e || a.key !== t.e.key) push({ kind: "word", form: a.e.was, key: a.key, label: "another word for “" + t.lemma + "”" }); });
      return out;
    }

    /* ---------- conlang → English ---------- */
    function backGloss(L, text) {
      var rt = api.RT()[L.id], base = new Map(), fx = api.formIndex(L), res = [];
      rt.entries.forEach(function (e) { var k = api.fold(e.was); if (!base.has(k)) base.set(k, []); base.get(k).push(e); });
      String(text || "").split(/\s+/).filter(Boolean).forEach(function (w) {
        var k = api.fold(w.replace(/[.,!?;:"“”]/g, "")), hits = [];
        (base.get(k) || []).forEach(function (e) { hits.push({ e: e, label: "" }); });
        if (fx) fx.items.forEach(function (it) {
          if (it.f !== k || hits.some(function (x) { return x.e === it.e && !x.label; })) return;
          var lb = String(it.label).replace(/^[^:]*:\s*/, "").split(/,\s*/).filter(function (p) { return C.labelFeats(p).feats.length || C.labelFeats(p).unknown; }).join(", ");
          hits.push({ e: it.e, label: lb });
        });
        res.push({ w: w, hits: hits });
      });
      return { words: res, pending: !fx };
    }

    /* ---------- screen ---------- */
    var V = null, L = null;
    function render(v) {
      V = v; L = api.activeL(); clear(v); if (!L) return;
      if (TR.langId !== L.id) { TR.an = null; TR.fix = null; TR.qs = []; TR.learned = []; TR.gram = null; TR.langId = L.id; }
      var ro = !!L.pub, T = trData(L);
      v.appendChild(h("div", { class: "pagehead" }, h("h2", { text: "Translate" }), h("span", { class: "hint", text: L.name })));
      var seg = h("div", { class: "seg", role: "group", "aria-label": "Direction" });
      [["en", "From English"], ["back", "Into English"]].forEach(function (d) {
        seg.appendChild(h("button", { type: "button", "aria-pressed": TR.dir === d[0] ? "true" : "false", text: d[1], onclick: function () { TR.dir = d[0]; render(V); } }));
      });
      v.appendChild(seg);
      var ta = h("textarea", { class: "inp trin", rows: 3, id: "tr-in", spellcheck: TR.dir === "en" ? "true" : "false", autocapitalize: "sentences", placeholder: TR.dir === "en" ? "Type English, like: The big red dog sees the cat." : "Type " + L.name + " words" });
      ta.value = TR.dir === "en" ? TR.text : TR.back;
      function go() { if (TR.dir === "en") { TR.text = ta.value; TR.an = ta.value.trim() ? translate(L, ta.value) : null; TR.fix = null; TR.qs = []; TR.learned = []; TR.gram = null; } else TR.back = ta.value; render(V); if (ta.value.trim() && api.quest) api.quest("tr"); }
      ta.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); go(); } });
      v.appendChild(h("div", { class: "card" }, ta, h("div", { class: "inline" }, h("button", { class: "btn primary", type: "button", text: "Translate", onclick: go }),
        ta.value ? h("button", { class: "btn", type: "button", text: "Clear", onclick: function () { if (TR.dir === "en") { TR.text = ""; TR.an = null; TR.fix = null; TR.qs = []; } else TR.back = ""; render(V); setTimeout(function () { var x = document.getElementById("tr-in"); if (x) x.focus(); }, 0); } }) : null)));
      if (TR.dir === "back") { renderBack(v); return; }
      if (TR.an) {
        if (TR.fix) renderFix(v, ro); else renderResult(v, ro);
      } else {
        v.appendChild(h("div", { class: "card trhelp" },
          h("p", { text: "Translations use the words in your dictionary and the forms in your Grammar tables (plural, past, cases and so on)." }),
          h("p", { text: ro ? "This project is view-only, so corrections can't be saved here." : "If the word order or a word is wrong, tap Fix and put it right. The translator remembers, and asks how far to take the rule: for example, all adjectives, only colour words, or only that one word." })));
      }
      renderQs(v);
      renderLearned(v, ro, T);
      renderSettings(v, ro, T);
    }
    /* per-language settings: dropping subject pronouns, joining words */
    function renderSettings(v, ro, T) {
      var d = h("details", { class: "card trknown" }, h("summary", { text: "Settings for " + L.name }));
      var cb = h("input", { type: "checkbox", id: "tr-prodrop", disabled: ro ? true : null }); cb.checked = !!T.prodrop;
      cb.onchange = function () { T.prodrop = cb.checked; api.saveWS(); if (TR.an) TR.an = translate(L, TR.text); render(V); var dd = V.querySelectorAll(".trknown"); if (dd.length) dd[dd.length - 1].open = true; };
      d.appendChild(h("label", { class: "sndrow", "for": "tr-prodrop" }, cb, h("span", { text: "Leave out subject pronouns when the verb ending shows the person (like Italian and Spanish)" })));
      var ta = h("textarea", { class: "inp mono", rows: 5, spellcheck: "false", "aria-label": "Joining rules", disabled: ro ? true : null, placeholder: "il > l' / _ V\nil > lo / _ s C | _ z\nla > l' / _ V" });
      ta.value = T.joins || "";
      d.appendChild(h("p", { class: "lab", text: "Joining words" }));
      d.appendChild(h("p", { class: "hint", text: "Change a word depending on the next one, one rule per line. V means before a vowel, C before a consonant, and anything else is how the next word starts. Ending the new form with ' joins it to the next word, as in l'amico." }));
      d.appendChild(ta);
      if (!ro) d.appendChild(h("button", { class: "btn", type: "button", text: "Save joining rules", onclick: function () { T.joins = ta.value; api.saveWS(); if (TR.an) TR.an = translate(L, TR.text); api.toast("Saved"); render(V); } }));
      v.appendChild(d);
    }
    function renderResult(v, ro) {
      var an = TR.an, row = h("div", { class: "trrow", lang: "" });
      shown(an).forEach(function (t) { row.appendChild(t ? chipFor(t) : h("span", { class: "trbreak" })); });
      var notes = an.notes.slice(), unk = [];
      an.sentences.forEach(function (s) { s.leaves.forEach(function (t) {
        if (t.gone === "noword") notes.push("No word for “" + t.lw + "”, so it was left out.");
        if (t.gone === "joined") notes.push("“" + t.lw + "” joined with the word before it: " + (t.joinedTo && t.joinedTo.joined || "") + ".");
        if (t.gone === "prodrop") notes.push("Left out “" + t.lw + "”: the verb ending already shows who.");
        if (t.usedPresent) notes.push("No future forms for “" + t.en + "”, so the present was used.");
        if (t.gone === "learned") notes.push("Left out “" + t.lw + "” (you taught me that).");
        if (t.gone === "inside") notes.push("“" + t.lw + "” is part of the form of “" + (t.headTok || t.ofVerb || t.genOf || t.caseOf || {}).en + "”.");
        if (!t.form && !t.gone) unk.push(t);
        if (t.e && t.e.old && !t.gone) notes.push("“" + t.e.e.was + "” used to mean “" + t.lemma + "” but now means “" + api.litGloss(t.e.e.glossNow) + "”.");
        if (t.e && t.feat && !t.cell) {
          if (t.feat.num === "pl" && t.cat === "noun") notes.push("No plural form for “" + t.en + "” in your Grammar tables, so the base form was used.");
          if (t.feat.tense && t.feat.tense !== "pres" && t.cat === "verb" && !t.cop) notes.push("No " + (t.feat.tense === "fut" ? "future" : "past") + " form for “" + t.en + "” in your Grammar tables, so the base form was used.");
        }
      }); });
      var copyBtn = h("button", { class: "btn", type: "button", text: "Copy", onclick: function () { try { navigator.clipboard.writeText(textOf(an)); api.toast("Copied"); } catch (x) {} } });
      var card = h("div", { class: "card trout" }, h("p", { class: "trsent", text: textOf(an) }), row,
        h("div", { class: "inline" }, ro ? null : h("button", { class: "btn primary", type: "button", text: "Fix", onclick: function () { startFix(); } }),
          ro ? null : h("button", { class: "btn", type: "button", text: "It's right", onclick: function () { remember(textOf(an), true); api.toast("Saved as a good example."); } }), copyBtn));
      if (unk.length) card.appendChild(h("p", { class: "hint" }, "Not in your dictionary yet: ", unk.map(function (t, k) { return [k ? ", " : "", h("a", { href: "#/add", text: t.lemma, onclick: function () { api.prefillAdd(t.lemma, t.cat); } })]; })));
      var why = an.used.map(C.ruleText).concat(notes);
      if (why.length) {
        var d = h("details", { class: "trwhy" }, h("summary", { text: "Why it looks like this" }));
        var ul = h("ul"); why.forEach(function (w, k) { if (why.indexOf(w) === k) ul.appendChild(h("li", { text: w })); }); d.appendChild(ul);
        card.appendChild(d);
      }
      v.appendChild(card);
    }
    function remember(out, ok) { var T = trData(L); T.ex.unshift({ en: TR.text.slice(0, 300), out: out.slice(0, 300), ok: ok }); T.ex = T.ex.slice(0, 30); api.saveWS(); }

    /* ---------- fixing ---------- */
    function startFix() {
      var seq = [], gone = [];
      TR.an.sentences.forEach(function (s) { s.out.forEach(function (t) { (t.gone ? gone : seq).push(t); }); });
      TR.fix = { seq: seq, gone: gone, pick: new Map(), typed: "" };
      render(V);
    }
    function pickForm(t) { var p = TR.fix.pick.get(t); return p ? p.form : t.form || "[" + t.en + "]"; }
    function renderFix(v) {
      var F = TR.fix, box = h("div", { class: "card trfix" });
      box.appendChild(h("h3", { text: "Put it right" }));
      box.appendChild(h("p", { class: "hint", text: "Move words with the arrows, remove ones that don't belong, or tap a word to pick a different word or form. Or type the right version below." }));
      var list = h("div", { class: "trfixlist" });
      F.seq.forEach(function (t, k) {
        var ch = choicesFor(L, t), sel = null;
        if (ch.length > 1) {
          sel = h("select", { class: "inp trsel", "aria-label": "Form of " + t.en });
          var cur = F.pick.get(t);
          ch.forEach(function (o, j) { var op = h("option", { value: String(j), text: o.form + "  (" + o.label + ")" }); if (cur ? cur === o : (o.form === t.form && (o.kind === "cell" ? t.cell && o.cell.p === t.cell.p && o.cell.ri === t.cell.ri && o.cell.ci === t.cell.ci : o.kind === "base" ? !t.cell : false))) op.selected = true; sel.appendChild(op); });
          sel.onchange = function () { F.pick.set(t, ch[+sel.value]); render(V); };
        }
        list.appendChild(h("div", { class: "trfixrow" },
          h("div", { class: "trfixw" }, h("span", { class: "trf", text: pickForm(t) }), h("span", { class: "trg", text: t.en })),
          sel,
          h("div", { class: "trfixbtns" },
            h("button", { class: "btn small", type: "button", "aria-label": "Move " + t.en + " earlier", text: "▲", disabled: k === 0 ? true : null, onclick: function () { F.seq.splice(k, 1); F.seq.splice(k - 1, 0, t); render(V); } }),
            h("button", { class: "btn small", type: "button", "aria-label": "Move " + t.en + " later", text: "▼", disabled: k === F.seq.length - 1 ? true : null, onclick: function () { F.seq.splice(k, 1); F.seq.splice(k + 1, 0, t); render(V); } }),
            h("button", { class: "btn small danger", type: "button", "aria-label": "Leave out " + t.en, text: "✕", onclick: function () { F.seq.splice(k, 1); F.gone.push(t); render(V); } }))));
      });
      box.appendChild(list);
      if (F.gone.length) box.appendChild(h("div", { class: "inline" }, h("span", { class: "hint", text: "Left out:" }), F.gone.map(function (t, k) {
        return h("button", { class: "btn small", type: "button", text: "+ " + (t.form || t.en), title: "Put “" + t.en + "” back", onclick: function () { F.gone.splice(k, 1); F.seq.push(t); render(V); } });
      })));
      box.appendChild(h("p", { class: "trpreview", text: F.seq.map(pickForm).join(" ") }));
      var typed = h("input", { class: "inp", id: "tr-typed", placeholder: "Or type the right version", autocapitalize: "off", spellcheck: "false" });
      typed.value = F.typed;
      typed.oninput = function () { F.typed = typed.value; };
      box.appendChild(typed);
      box.appendChild(h("div", { class: "inline" },
        h("button", { class: "btn primary", type: "button", text: "Save and learn", onclick: function () { if (F.typed.trim() && !applyTyped(F.typed)) return; learn(); } }),
        h("button", { class: "btn", type: "button", text: "Cancel", onclick: function () { TR.fix = null; render(V); } })));
      v.appendChild(box);
    }
    /* match a typed correction to the words of the translation */
    function applyTyped(text) {
      var F = TR.fix, all = F.seq.concat(F.gone), used = new Set(), seq = [], extra = [];
      text.replace(/[.,!?;:"“”]/g, " ").split(/\s+/).filter(Boolean).forEach(function (w) {
        var k = api.fold(w), hit = null, pick = null;
        all.forEach(function (t) { if (!hit && !used.has(t) && t.form && api.fold(pickForm(t)) === k) hit = t; });
        if (!hit) all.forEach(function (t) { if (!hit && !used.has(t) && t.form && api.fold(t.form) === k) hit = t; });
        if (!hit) all.forEach(function (t) { if (!hit && !used.has(t) && (api.fold(t.en) === k || api.fold(t.lemma) === k || api.fold(t.lw || "") === k)) hit = t; });
        if (!hit) all.forEach(function (t) { if (hit || used.has(t)) return; choicesFor(L, t).forEach(function (o) { if (!pick && api.fold(o.form) === k) pick = o; }); if (pick) hit = t; });
        if (hit) { used.add(hit); seq.push(hit); if (pick) F.pick.set(hit, pick); }
        else extra.push(w);
      });
      if (!seq.length) { api.toast("I couldn't match any of those words to the translation."); return false; }
      F.seq = seq; F.gone = all.filter(function (t) { return !used.has(t); });
      F.extra = extra;
      return true;
    }
    function learn() {
      var F = TR.fix, T = trData(L), an = TR.an, pos = new Map(), msgs = [];
      TR.gram = null;
      F.seq.forEach(function (t, k) { pos.set(t, k); });
      // left out / put back
      an.sentences.forEach(function (s) { s.leaves.forEach(function (t) {
        var kept = pos.has(t);
        if (!kept && !t.gone && F.gone.indexOf(t) >= 0) { T.drop[t.lemma] = 1; msgs.push("Leave out “" + t.lemma + "”."); gramNote("order", t.fn ? "There is no word for “" + t.lemma + "”; it is simply left out." : "“" + t.lemma + "” is usually left out."); }
        if (kept && t.gone === "learned") { delete T.drop[t.lemma]; msgs.push("Keep “" + t.lemma + "” again."); }
      }); });
      // word and form choices
      F.pick.forEach(function (o, t) {
        if (o.kind === "word") { var u = o.key.split(".m").pop(); T.lex[t.lemma] = u; msgs.push("Use " + o.form + " for “" + t.lemma + "”."); }
        else {
          var e0 = o.key && t.e && o.key !== t.e.key;
          if (e0) { T.lex[t.lemma] = o.key.split(".m").pop(); }
          if (o.kind === "cell") T.cells[C.sig(t)] = { p: o.cell.p.id, r: o.cell.p.rows[o.cell.ri].label, c: o.cell.p.cols[o.cell.ci], d: sigText(t) + ": " + cellName(o.cell) };
          else T.cells[C.sig(t)] = { base: 1, d: sigText(t) + ": base form" };
          msgs.push("For " + sigText(t) + ", use the " + (o.kind === "cell" ? "“" + cellName(o.cell) + "”" : "base") + " form.");
          var st = sigText(t);
          gramNote(t.cat === "verb" ? "verb" : "noun", st.charAt(0).toUpperCase() + st.slice(1) + " use the " + (o.kind === "cell" ? "“" + cellName(o.cell) + "”" + (o.cell.p.name ? " form (" + o.cell.p.name + " table)" : " form") : "base form") + ".");
        }
      });
      // word order
      var ch = C.changes(an, pos, T.rules);
      ch.auto.forEach(function (r) { var gone = []; C.addRule(T.rules, r, TR.text, gone); msgs.push(C.ruleText(r)); gramRule(r, gone); });
      TR.qs = ch.ask.map(function (q) { q.en = TR.text; return q; });
      if (F.extra && F.extra.length) msgs.push("I couldn't place: " + F.extra.join(", ") + ". Add " + (F.extra.length > 1 ? "them" : "it") + " to the dictionary so I know what " + (F.extra.length > 1 ? "they mean" : "it means") + ".");
      remember(F.seq.map(pickForm).join(" "), false);
      TR.learned = msgs; TR.fix = null;
      if (root.GlossoSound && (msgs.length || TR.qs.length)) root.GlossoSound.play("learned");
      TR.an = translate(L, TR.text);
      if (TR.gram) TR.gram.example = exampleOf(TR.an);
      api.saveWS(); render(V);
    }
    function sigText(t) {
      var f = t.feat || {}, bits = [];
      if (f.num === "pl") bits.push(f.two ? "two" : "plural"); else if (f.num === "sg" && t.cat === "noun") bits.push("singular");
      if (f["case"]) bits.push({ nom: "subject", acc: "object", gen: "owner", dat: "receiver" }[f["case"]] || f["case"]);
      if (f.tense) bits.push({ pres: "present", past: "past", fut: "future" }[f.tense]);
      if (f.neg === "yes") bits.push("negative");
      if (f.poss) bits.push("with “" + ({ "1sg": "my", "1pl": "our", "2": "your", "2sg": "your", "3sg": "his/her", "3pl": "their" }[f.poss] || f.poss) + "”");
      return bits.join(" ") + " " + ({ noun: "nouns", verb: "verbs", adj: "adjectives", pron: "pronouns" }[t.cat] || "words");
    }
    /* ---------- offering to update the Grammar page ---------- */
    var SEC_FIND = { order: /word order|syntax|sentence/i, noun: /noun|case|number|plural/i, verb: /verb|tense/i };
    var SEC_NEW = { order: "Word order", noun: "Nouns", verb: "Verbs" };
    function gram() { if (!TR.gram) TR.gram = { items: [], example: null }; return TR.gram; }
    function gramNote(kind, text, old) { var g = gram(); if (!g.items.some(function (x) { return x.text === text; })) g.items.push({ kind: kind, text: text, old: old || null }); }
    function gramRule(r, gone) { gramNote("order", C.ruleText(r), gone && gone.length ? C.ruleText(gone[0]) : null); }
    var ABBR = { locative: "LOC", instrumental: "INS", ablative: "ABL", "1st sg": "1SG", "2nd sg": "2SG", "3rd sg": "3SG", "1st pl": "1PL", "2nd pl": "2PL", "3rd pl": "3PL", plural: "PL", singular: "SG", dual: "DU", past: "PST", present: "PRS", future: "FUT", negative: "NEG", nominative: "NOM", accusative: "ACC", genitive: "GEN", dative: "DAT", my: "1SG.POSS", our: "1PL.POSS", your: "2.POSS", his: "3SG.POSS", her: "3SG.POSS", their: "3PL.POSS" };
    function exampleOf(an, en) {
      var ws = [], gs = [];
      shown(an).forEach(function (t) {
        if (!t) return;
        var ab = [], form = t.form || "[" + t.en + "]", stem = t.cat === "pron" && !(t.ex && t.ex["case"]) ? t.lw : t.lemma;
        if (stem === "i") stem = "I";
        stem = String(stem).replace(/\s+/g, ".");
        if (t.cell) [t.cell.p.rows[t.cell.ri].label, t.cell.p.cols[t.cell.ci]].forEach(function (lb) { if (C.labelFeats(lb).feats.some(function (fv) { return t.ex[fv[0]] === 1; })) ab.push(ABBR[lb.toLowerCase()] || lb.toLowerCase().replace(/\s+/g, ".")); });
        var parts = form.split(/\s+/), tmpl = t.cell ? String(t.cell.p.rows[t.cell.ri].cells[t.cell.ci]).trim().split(/\s+/) : [];
        if (parts.length > 1 && tmpl.length === parts.length) {
          var k = 0, isStem = function (x) { return /V|\[/.test(x); }, extra = tmpl.filter(function (x) { return !isStem(x); }).length, left = ab.slice(extra);
          tmpl.forEach(function (x, j) { ws.push(parts[j]); gs.push(isStem(x) ? stem + (left.length ? "-" + left.join("-") : "") : (ab[k++] || "?")); });
        } else { ws.push(form.replace(/\s+/g, "_")); gs.push(stem + (ab.length ? "-" + ab.join("-") : "")); }
      });
      return ws.length ? { words: ws.join(" "), glosses: gs.join(" "), en: (en != null ? en : TR.text).trim() } : null;
    }
    function findSec(kind) { return (L.grammar || []).filter(function (s) { return SEC_FIND[kind].test(s.title); })[0] || null; }
    function planGram() {
      var g = TR.gram, plan = [], by = {};
      g.items.forEach(function (it) {
        var sec = findSec(it.kind), key = sec ? sec.id : "new:" + it.kind;
        if (!by[key]) { by[key] = { sec: sec, title: sec ? sec.title : SEC_NEW[it.kind], kind: it.kind, edits: [] }; plan.push(by[key]); }
        var body = sec ? sec.body : "";
        if (body.indexOf(it.text) >= 0) return;
        if (it.old && body.indexOf(it.old) >= 0) by[key].edits.push({ kind: "swap", old: it.old, text: it.text });
        else by[key].edits.push({ kind: "add", text: it.text });
      });
      plan = plan.filter(function (p) { return p.edits.length; });
      if (g.example && plan.length) {
        var tgt = plan.filter(function (p) { return p.kind === "order"; })[0] || plan[0], body = tgt.sec ? tgt.sec.body : "";
        if (body.indexOf(g.example.words) < 0) tgt.example = g.example;
      }
      return plan;
    }
    function applyGram(plan) {
      if (!L.grammar) L.grammar = [];
      plan.forEach(function (p) {
        var sec = p.sec && L.grammar.indexOf(p.sec) >= 0 ? p.sec : null;
        if (!sec) { sec = { id: api.uid(), title: p.title, body: "" }; L.grammar.push(sec); }
        var body = sec.body, adds = [];
        p.edits.forEach(function (e) { if (e.kind === "swap") body = body.split(e.old).join(e.text); else adds.push("- " + e.text); });
        if (adds.length) body = body.replace(/\s+$/, "") + (body.trim() ? "\n\n" : "") + adds.join("\n");
        if (p.example) {
          var en = p.example.en.replace(/'/g, "’"); if (!/[.!?]$/.test(en)) en += ".";
          var block = "```gloss\n" + p.example.words + "\n" + p.example.glosses + "\n'" + en + "'\n```", norm = function (x) { return String(x).toLowerCase().replace(/[^a-z0-9]+/g, ""); }, swapped = false;
          body = body.replace(/```gloss\n([^\n]*)\n([^\n]*)\n([^\n]*)\n```/g, function (m, a, b, c) { if (!swapped && norm(c) === norm(en)) { swapped = true; return block; } return m; });
          if (!swapped) body = body.replace(/\s+$/, "") + "\n\n" + block;
        }
        sec.body = body;
      });
      TR.gram = null; api.saveWS(); render(V);
      if (root.GlossoSound) root.GlossoSound.play("saved");
      api.toast("Grammar page updated.");
    }
    function renderGram(v) {
      if (!TR.gram || L.pub) return;
      var plan = planGram();
      if (!plan.length) return;
      var card = h("div", { class: "card trgram" }, h("h3", { text: "Update your Grammar page too?" }),
        h("p", { class: "hint", text: "These changes match what the translator just learned." }));
      plan.forEach(function (p) {
        var ul = h("ul");
        p.edits.forEach(function (e) { ul.appendChild(h("li", null, e.kind === "swap" ? [h("s", { text: e.old }), " → ", e.text] : ["Add: ", e.text])); });
        if (p.example) ul.appendChild(h("li", { text: "Example: " + p.example.words + " (‘" + p.example.en + "’)" }));
        card.appendChild(h("div", { class: "trgramsec" }, h("p", { class: "trgramt", text: p.sec ? "In “" + p.title + "”" : "New section “" + p.title + "”" }), ul));
      });
      card.appendChild(h("div", { class: "inline" },
        h("button", { class: "btn primary", type: "button", text: "Update Grammar", onclick: function () { applyGram(plan); } }),
        h("a", { class: "btn", href: "#/grammar", text: "Look at Grammar first" }),
        h("button", { class: "btn", type: "button", text: "Not now", onclick: function () { TR.gram = null; render(V); } })));
      v.appendChild(card);
    }
    function renderQs(v) {
      if (TR.learned.length) v.appendChild(h("div", { class: "card trlearn" }, h("h3", { text: "Learned" }), h("ul", null, TR.learned.map(function (m) { return h("li", { text: m }); }))));
      TR.qs.forEach(function (q, qi) {
        var card = h("div", { class: "card trq" }, h("h3", { text: q.text }), q.note ? h("p", { class: "hint", text: q.note }) : null);
        var opts = h("div", { class: "trqopts" });
        q.options.forEach(function (o) {
          opts.appendChild(h("button", { class: "btn trqbtn", type: "button", text: C.ruleText(o), onclick: function () { answer(qi, o); } }));
        });
        card.appendChild(opts);
        card.appendChild(h("button", { class: "linkbtn", type: "button", text: "Not sure: just remember this one case", onclick: function () { answer(qi, q.options[q.options.length - 1]); } }));
        v.appendChild(card);
      });
      if (!TR.qs.length) renderGram(v);
    }
    function answer(qi, o) {
      var T = trData(L), q = TR.qs[qi], gone = [];
      C.addRule(T.rules, o, q.en, gone);
      TR.qs.splice(qi, 1); TR.learned.push(C.ruleText(o));
      if (root.GlossoSound) root.GlossoSound.play("learned");
      gramRule(o, gone);
      TR.an = translate(L, TR.text); TR.gram.example = exampleOf(TR.an);
      api.saveWS(); render(V);
    }
    function renderLearned(v, ro, T) {
      var items = [];
      T.rules.forEach(function (r, i) { items.push({ text: C.ruleText(r), sub: r.ex ? "From: " + r.ex : "", del: function () { T.rules.splice(i, 1); } }); });
      Object.keys(T.lex).forEach(function (k) { var e = api.entry(L.id + ".m" + T.lex[k]); items.push({ text: "For “" + k + "” use " + (e ? e.was : "a word that was deleted") + ".", del: function () { delete T.lex[k]; } }); });
      Object.keys(T.drop).forEach(function (k) { items.push({ text: "Leave out “" + k + "”.", del: function () { delete T.drop[k]; } }); });
      Object.keys(T.cells).forEach(function (k) { items.push({ text: (T.cells[k].d || "A form choice") + ".", del: function () { delete T.cells[k]; } }); });
      var d = h("details", { class: "card trknown" }, h("summary", { text: "What it has learned (" + items.length + ")" }));
      if (!items.length) d.appendChild(h("p", { class: "hint", text: "Nothing yet. Fix a translation and it will show up here." }));
      var ul = h("ul", { class: "trknownlist" });
      items.forEach(function (it) {
        ul.appendChild(h("li", null, h("div", null, h("div", { text: it.text }), it.sub ? h("div", { class: "hint", text: it.sub }) : null),
          ro ? null : h("button", { class: "btn small", type: "button", "aria-label": "Forget: " + it.text, text: "Forget", onclick: function () { it.del(); api.saveWS(); if (TR.an) TR.an = translate(L, TR.text); render(V); var dd = V.querySelector(".trknown"); if (dd) dd.open = true; } })));
      });
      d.appendChild(ul);
      if (items.length && !ro) d.appendChild(h("button", { class: "btn danger", type: "button", text: "Forget everything", onclick: function (ev) { var b = ev.target; if (b.getAttribute("data-c") !== "1") { b.setAttribute("data-c", "1"); b.textContent = "Tap again to forget everything"; return; } L.tr = null; trData(L); api.saveWS(); TR.an = TR.text ? translate(L, TR.text) : null; render(V); } }));
      v.appendChild(d);
    }
    function renderBack(v) {
      if (!TR.back.trim()) { v.appendChild(h("div", { class: "card trhelp" }, h("p", { text: "Type a sentence in " + L.name + " to see what each word means and which form it is." }))); return; }
      var r = backGloss(L, TR.back), row = h("div", { class: "trrow" }), eng = [];
      r.words.forEach(function (x) {
        var hit = x.hits[0], g = hit ? api.litGloss(hit.e.glossNow || hit.e.gloss) : "?";
        eng.push(hit ? g : "[" + x.w + "]");
        row.appendChild(h("span", { class: "trw" + (hit ? "" : " unk") }, h("span", { class: "trf", text: x.w }), h("span", { class: "trg", text: hit ? g + (hit.label ? " · " + hit.label : "") : "not found" }),
          x.hits.length > 1 ? h("span", { class: "trg", text: "or " + x.hits.slice(1, 3).map(function (o) { return api.litGloss(o.e.glossNow || o.e.gloss) + (o.label ? " · " + o.label : ""); }).join("; ") }) : null));
      });
      v.appendChild(h("div", { class: "card trout" }, h("p", { class: "trsent", text: eng.join(" ") }), row,
        h("p", { class: "hint", text: "Word by word, in " + L.name + " order." + (r.pending ? " Still looking through word forms…" : "") })));
      if (r.pending) setTimeout(function () { if (V && V.isConnected && TR.dir === "back" && !V.hidden) render(V); }, 400);
    }
    /* for scripts and tests: translate a sentence in the active language */
    function example(text) { L = api.activeL(); var an = translate(L, text); return { text: textOf(an), gloss: exampleOf(an, text) }; }
    return { render: render, example: example };
  }
  root.GlossoTranslate.ui = ui;
  if (typeof module !== "undefined" && module.exports) module.exports = core;
})(typeof window !== "undefined" ? window : globalThis);
