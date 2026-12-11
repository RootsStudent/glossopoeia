/* Glossopoeia: phonology set-up.
   IPA consonant and vowel charts to pick an inventory from, a syllable template, stress and spelling.
   build() turns the choice into a sound-engine config; sylCheck() tells whether a word fits the template. */
(function (root) {
  "use strict";
  // internal symbols are single characters; affricates use ligatures and are shown as IPA via the ipa mapping
  var PLACES = ["Labial", "Dental", "Alveolar", "Postalveolar", "Palatal", "Velar", "Uvular", "Glottal"];
  var MANNERS = [
    ["Plosive", { Labial: "p b", Alveolar: "t d", Palatal: "c ɟ", Velar: "k g", Uvular: "q", Glottal: "ʔ" }],
    ["Nasal", { Labial: "m", Alveolar: "n", Palatal: "ɲ", Velar: "ŋ" }],
    ["Affricate", { Alveolar: "ʦ ʣ", Postalveolar: "ʧ ʤ" }],
    ["Fricative", { Labial: "f v", Dental: "θ ð", Alveolar: "s z", Postalveolar: "ʃ ʒ", Palatal: "ç", Velar: "x ɣ", Uvular: "χ ʁ", Glottal: "h" }],
    ["Approximant", { Labial: "w", Palatal: "j" }],
    ["Lateral", { Alveolar: "l", Palatal: "ʎ" }],
    ["Trill / tap", { Alveolar: "r ɾ" }]
  ];
  var VROWS = [["Close", "i y", "ɨ", "u"], ["Close-mid", "e ø", "ə", "o"], ["Open-mid", "ɛ", "", "ɔ"], ["Open", "æ", "a", "ɑ"]];
  var IPA = { "ʦ": "ts", "ʣ": "dz", "ʧ": "tʃ", "ʤ": "dʒ" };
  var ROMAN = { "c": "ky", "ɟ": "gy", "ʔ": "'", "ɲ": "ny", "ŋ": "ng", "ʦ": "ts", "ʣ": "dz", "ʧ": "ch", "ʤ": "j", "θ": "th", "ð": "dh", "ʃ": "sh", "ʒ": "zh", "ç": "hy",
    "x": "kh", "ɣ": "gh", "χ": "qh", "ʁ": "rh", "j": "y", "ʎ": "ly", "ɾ": "r", "y": "ü", "ø": "ö", "ɨ": "ï", "ə": "ë", "ɛ": "è", "ɔ": "ò", "æ": "ä", "ɑ": "â" };
  var PRESETS = {
    small: { name: "Small", cons: "p t k m n s h w l", vow: "a e i o u" },
    average: { name: "Average", cons: "p b t d k g m n ŋ f s ʃ h ʧ w j l r", vow: "a e i o u" },
    large: { name: "Large", cons: "p b t d k g q ʔ m n ɲ ŋ f v θ s z ʃ ʒ x ɣ h ʦ ʧ ʤ w j l ʎ r", vow: "i y ɨ u e ø ə o ɛ ɔ a" }
  };
  var SYLL = [["CV", "Only open syllables, as in Hawaiian"], ["CVC", "Every syllable has an onset and a coda"], ["(C)V", "Optional onset, no codas"], ["(C)V(C)", "Optional onset and coda"], ["(C)(C)V(C)(C)", "Clusters at both edges, as in English"]];

  function allCons() { var o = []; MANNERS.forEach(function (m) { PLACES.forEach(function (p) { if (m[1][p]) o = o.concat(m[1][p].split(" ")); }); }); return o; }
  function allVow() { var o = []; VROWS.forEach(function (r) { [r[1], r[2], r[3]].forEach(function (c) { if (c) o = o.concat(c.split(" ")); }); }); return o; }

  /* the spelling of each sound: the default unless that letter is already used by another chosen sound */
  function spellings(cons, vow, over) {
    var sel = cons.concat(vow), out = {}, used = {};
    sel.forEach(function (s) { if (!ROMAN[s]) { out[s] = s; used[s] = 1; } });
    sel.forEach(function (s) {
      if (out[s]) return;
      var r = (over && over[s]) || ROMAN[s];
      if (s === "ɾ" && sel.indexOf("r") >= 0) r = "rr";
      if (s === "j" && sel.indexOf("y") >= 0) r = "j";
      if (used[r] && !(over && over[s])) r = s;
      out[s] = r; used[r] = 1;
    });
    if (over) Object.keys(over).forEach(function (s) { if (sel.indexOf(s) >= 0 && over[s]) out[s] = over[s]; });
    return out;
  }
  /* a config for the sound engine; natural classes come along for writing rules */
  function build(o) {
    var cons = o.cons, vow = o.vow, sp = spellings(cons, vow, o.spell);
    var up = vow.map(function (v) { return v.toUpperCase(); }).filter(function (v, i) { return v !== vow[i]; });
    var pick = function (manners) { var out = []; MANNERS.forEach(function (m) { if (manners.indexOf(m[0]) < 0) return; PLACES.forEach(function (p) { if (m[1][p]) m[1][p].split(" ").forEach(function (s) { if (cons.indexOf(s) >= 0) out.push(s); }); }); }); return out; };
    var lines = ["V = " + vow.concat(up).join(" "), "C = " + cons.join(" ")];
    [["P", ["Plosive"]], ["N", ["Nasal"]], ["F", ["Fricative"]], ["L", ["Lateral", "Trill / tap"]], ["G", ["Approximant"]]].forEach(function (g) {
      var s = pick(g[1]); if (s.length) lines.push(g[0] + " = " + s.join(" "));
    });
    var vl = cons.filter(function (s) { return /^[ptkqʔcfθsʃçxχhʦʧ]$/.test(s); }), vd = cons.filter(function (s) { return vl.indexOf(s) < 0; });
    if (vl.length) lines.push("T = " + vl.join(" "));
    if (vd.length && vl.length) lines.push("D = " + vd.join(" "));
    var sel = cons.concat(vow), input = [], roman = [], ipa = [];
    sel.forEach(function (s) { if (sp[s] !== s) { input.push([sp[s], s]); roman.push(s + " > " + sp[s]); } if (IPA[s]) ipa.push(s + " > " + IPA[s]); });
    input.sort(function (a, b) { return b[0].length - a[0].length; });
    return { classes: lines.join("\n"), stress: o.stress || "penult", input: input.map(function (p) { return p[0] + " > " + p[1]; }).join("\n"), roman: roman.join("\n"), ipa: ipa.join("\n"), features: "", items: [], syll: o.syll || "" };
  }

  /* does a word (internal symbols, any case) fit a syllable template like (C)V(C)? */
  function sylRegex(cfg) {
    var t = String(cfg && cfg.syll || "").replace(/\s+/g, ""); if (!t) return null;
    var cl = {};
    String(cfg.classes || "").split("\n").forEach(function (l) { var m = l.match(/^\s*([A-Z])\s*=\s*(.*)$/); if (m) cl[m[1]] = m[2].split(/\s+/).filter(Boolean).map(function (x) { return x.toLowerCase(); }); });
    var out = "", ok = true;
    for (var i = 0; i < t.length; i++) {
      var c = t[i];
      if (c === "(") out += "(?:"; else if (c === ")") out += ")?";
      else if (cl[c]) out += "(?:" + Array.from(new Set(cl[c])).sort(function (a, b) { return b.length - a.length; }).map(function (x) { return x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }).join("|") + ")";
      else { ok = false; break; }
    }
    if (!ok) return null;
    try { return new RegExp("^(?:" + out + ")+$"); } catch (e) { return null; }
  }
  function sylCheck(cfg, internal) {
    var re = sylRegex(cfg); if (!re) return true;
    return String(internal || "").toLowerCase().split(/\s+/).filter(Boolean).every(function (w) { return re.test(w); });
  }
  /* a random root that fits the template */
  function makeRoot(cfg, rnd) {
    rnd = rnd || Math.random;
    var t = String(cfg && cfg.syll || "(C)V(C)").replace(/\s+/g, ""), cl = {};
    String(cfg.classes || "").split("\n").forEach(function (l) { var m = l.match(/^\s*([A-Z])\s*=\s*(.*)$/); if (m) cl[m[1]] = m[2].split(/\s+/).filter(function (x) { return x && x === x.toLowerCase(); }); });
    function syl() {
      var s = "", opt = false, i;
      for (i = 0; i < t.length; i++) {
        var c = t[i];
        if (c === "(") { opt = rnd() < 0.45; continue; }
        if (c === ")") { opt = false; continue; }
        if (opt) continue;
        var set = cl[c]; if (set && set.length) s += set[Math.floor(rnd() * set.length)];
      }
      return s;
    }
    var n = rnd() < 0.6 ? 2 : 1, w = ""; for (var k = 0; k < n; k++) w += syl();
    return w;
  }


  /* the set-up panel. st = { cons: [], vow: [], syll, stress, spell: {} }; onchange() after every edit */
  function panel(h, st, onchange) {
    var box = h("div", { class: "phono" });
    function redraw() { var n = panel(h, st, onchange); box.replaceWith(n); onchange && onchange(); }
    function toggle(list, s) { var i = list.indexOf(s); if (i >= 0) list.splice(i, 1); else list.push(s); redraw(); }
    function sym(s, list) {
      var on = list.indexOf(s) >= 0, shown = IPA[s] || s;
      return h("button", { class: "ph" + (on ? " on" : ""), type: "button", "aria-pressed": on ? "true" : "false", title: shown, text: shown, onclick: function () { toggle(list, s); } });
    }
    var pre = h("div", { class: "chips" }, h("span", { class: "hint", text: "Start from: " }));
    Object.keys(PRESETS).forEach(function (k) { pre.appendChild(h("button", { class: "chip", type: "button", text: PRESETS[k].name, onclick: function () { st.cons = PRESETS[k].cons.split(" "); st.vow = PRESETS[k].vow.split(" "); st.spell = {}; redraw(); } })); });
    box.appendChild(h("h3", { text: "Consonants" }));
    box.appendChild(pre);
    var t = h("table", { class: "phchart" }), hr = h("tr", null, h("th"));
    var usedPlaces = PLACES.filter(function (p) { return MANNERS.some(function (m) { return m[1][p]; }); });
    usedPlaces.forEach(function (p) { hr.appendChild(h("th", { scope: "col", text: p })); });
    t.appendChild(h("thead", null, hr));
    var tb = h("tbody");
    MANNERS.forEach(function (m) {
      var tr = h("tr", null, h("th", { scope: "row", text: m[0] }));
      usedPlaces.forEach(function (p) { var td = h("td"); if (m[1][p]) m[1][p].split(" ").forEach(function (x) { td.appendChild(sym(x, st.cons)); }); tr.appendChild(td); });
      tb.appendChild(tr);
    });
    t.appendChild(tb);
    box.appendChild(h("div", { class: "phwrap" }, t));
    box.appendChild(h("h3", { text: "Vowels" }));
    var vt = h("table", { class: "phchart vow" });
    vt.appendChild(h("thead", null, h("tr", null, h("th"), h("th", { scope: "col", text: "Front" }), h("th", { scope: "col", text: "Central" }), h("th", { scope: "col", text: "Back" }))));
    var vb = h("tbody");
    VROWS.forEach(function (r) {
      var tr = h("tr", null, h("th", { scope: "row", text: r[0] }));
      [r[1], r[2], r[3]].forEach(function (c) { var td = h("td"); if (c) c.split(" ").forEach(function (x) { td.appendChild(sym(x, st.vow)); }); tr.appendChild(td); });
      vb.appendChild(tr);
    });
    vt.appendChild(vb);
    box.appendChild(h("div", { class: "phwrap" }, vt));
    box.appendChild(h("p", { class: "hint", text: st.cons.length + " consonants, " + st.vow.length + " vowels." + (st.vow.length ? "" : " Choose at least one vowel.") }));

    box.appendChild(h("h3", { text: "Syllable structure" }));
    var si = h("input", { class: "inp mono", value: st.syll, placeholder: "(C)V(C)", "aria-label": "Syllable template", autocomplete: "off", autocapitalize: "off", spellcheck: "false" });
    si.addEventListener("input", function () { st.syll = si.value.replace(/\s+/g, ""); onchange && onchange(); });
    box.appendChild(si);
    var sc = h("div", { class: "chips" });
    SYLL.forEach(function (x) { sc.appendChild(h("button", { class: "chip" + (st.syll === x[0] ? " on" : ""), type: "button", title: x[1], text: x[0], onclick: function () { st.syll = x[0]; redraw(); } })); });
    box.appendChild(sc);
    box.appendChild(h("p", { class: "hint", text: "C is any consonant, V any vowel, brackets are optional. You can use the natural classes too: P plosives, N nasals, F fricatives, L liquids, G glides, e.g. (C)V(N) for codas that can only be nasals. Words that don't fit are flagged when you add them." }));

    box.appendChild(h("h3", { text: "Stress" }));
    var ss = h("select", { class: "inp", "aria-label": "Stress" });
    [["penult", "Second-to-last syllable (penultimate)"], ["final", "Last syllable (final)"], ["initial", "First syllable (initial)"], ["antepenult", "Third-to-last syllable (antepenultimate)"]].forEach(function (o) {
      var op = h("option", { value: o[0], text: o[1] }); if (st.stress === o[0]) op.selected = true; ss.appendChild(op);
    });
    ss.addEventListener("change", function () { st.stress = ss.value; onchange && onchange(); });
    box.appendChild(ss);

    var sp = spellings(st.cons, st.vow, st.spell), odd = st.cons.concat(st.vow).filter(function (x) { return sp[x] !== x || ROMAN[x]; });
    box.appendChild(h("h3", { text: "Spelling" }));
    box.appendChild(h("p", { class: "hint", text: odd.length ? "How each sound is written. You type words with these letters; IPA is shown alongside." : "Every sound is written with its own letter." }));
    if (odd.length) {
      var g = h("div", { class: "phspell" });
      odd.forEach(function (x) {
        var inp = h("input", { class: "inp mono", value: sp[x], "aria-label": "Spelling of " + (IPA[x] || x), autocomplete: "off", autocapitalize: "off", spellcheck: "false" });
        inp.addEventListener("change", function () { st.spell[x] = inp.value.trim() || x; onchange && onchange(); });
        g.appendChild(h("label", null, h("span", { class: "ipa", text: "/" + (IPA[x] || x) + "/" }), inp));
      });
      box.appendChild(g);
    }
    return box;
  }

  root.GlossoPhono = { panel: panel,  PLACES: PLACES, MANNERS: MANNERS, VROWS: VROWS, PRESETS: PRESETS, SYLL: SYLL, IPA: IPA, allCons: allCons, allVow: allVow, spellings: spellings, build: build, sylRegex: sylRegex, sylCheck: sylCheck, root: makeRoot };
  if (typeof module !== "undefined" && module.exports) module.exports = root.GlossoPhono;
})(typeof window !== "undefined" ? window : globalThis);
