/* Guided tutorial: builds a proto-language step by step on the real screens.
   A small coach card follows you around, says what to do and why, and ticks a step off
   as soon as the work is done (a word added, a rule applied, a daughter split off). */
(function () {
  "use strict";
  window.GlossoTutorial = function (api) {
    var h = api.h, el = null, ticking = false;

    var GLOSSES = ["water", "fire", "mother", "father", "eye", "hand", "eat", "see", "sun", "stone", "one", "two", "tree", "night", "go", "big"];
    var RULES = [
      { r: "{p t k} > {b d g} / V _ V", n: "Stops become voiced between vowels" },
      { r: "k > s / _ {i e}", n: "k softens before i and e" },
      { r: "p > f / # _", n: "p becomes f at the start of a word" },
      { r: "u > o / _ #", n: "Final u lowers to o" },
      { r: "h > *", n: "h disappears everywhere" }
    ];

    function st() { return api.learnState(); }
    function T() { return st().tut || null; }
    function L() { var t = T(); return t && t.lang ? api.getLang(t.lang) : null; }
    function words(Lg) { var rt = api.RT()[Lg.id]; return rt ? rt.entries.filter(function (e) { return e.lang === Lg.id; }) : []; }
    function rules(Lg) { return (Lg.cfg && Lg.cfg.items || []).filter(function (it) { return it.t === "r"; }).length; }
    function daughter() { var Lg = L(); return Lg ? api.langs().filter(function (c) { return c.parent && c.parent.id === Lg.id; })[0] || null : null; }

    /* the inventory, read from the language's "V = …" and "C = …" lines */
    function inventory(Lg) {
      var out = { V: [], C: [] };
      String(Lg && Lg.cfg && Lg.cfg.classes || "").split("\n").forEach(function (ln) {
        var m = ln.match(/^\s*([VC])\s*=\s*(.*)$/); if (!m) return;
        out[m[1]] = m[2].split(/\s+/).filter(function (s) { return s && s === s.toLowerCase(); });
      });
      if (!out.V.length) out.V = ["a", "e", "i", "o", "u"];
      if (!out.C.length) out.C = ["p", "t", "k", "m", "n", "s", "l", "r"];
      return out;
    }
    var seed = 7;
    function rnd(n) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; }
    function root(inv) {
      var shapes = ["CVCV", "CVC", "CVCVC", "VCV", "CVCCV"], s = shapes[rnd(shapes.length)], out = "";
      for (var i = 0; i < s.length; i++) { var set = inv[s[i]]; out += set[rnd(set.length)]; }
      return out;
    }

    /* each step: what it asks, where it happens, and how we know it's done */
    var STEPS = [
      { id: "name", t: "Name your proto-language",
        p: "A proto-language is the ancestor of a family, the language its daughters grew out of. Linguists mark its words with a star, like *pater, because they are reconstructed rather than written down. Yours will be the root of everything you build here.",
        done: function () { return !!L(); } },
      { id: "sounds", t: "Choose its sounds", href: "#/sc", manual: true,
        p: "Every language has a set of sounds. Open “Sounds, stress and spelling” to see the vowels (V) and consonants (C) your language uses. Edit them, or tap the starter set below for a small, natural-sounding inventory. Real proto-languages often have five vowels and around a dozen consonants.",
        done: function (t) { return !!t.sounds; } },
      { id: "w1", t: "Add your first word", href: "#/add",
        p: "Give a meaning and its earliest form. Keep proto roots short: one or two syllables like kama or til. Need ideas? Tap one below to fill the form, then save.",
        done: function () { var Lg = L(); return !!Lg && words(Lg).length >= 1; } },
      { id: "w6", t: "Build a small core vocabulary", href: "#/add",
        p: "Add a few more everyday words: body parts, family, nature, basic verbs. These are the words that last longest in real languages, so they're perfect for watching sound changes later.",
        goal: 6, done: function () { var Lg = L(); return !!Lg && words(Lg).length >= 6; } },
      { id: "r1", t: "Write your first sound change", href: "#/sc",
        p: "Sound changes are how a language turns into its descendants. “A > B / L _ R” means A becomes B between L and R. Tap an idea below to fill it in, press Add rule, then Apply to save it.",
        done: function () { var Lg = L(); return !!Lg && rules(Lg) >= 1; } },
      { id: "r2", t: "Add a second change", href: "#/sc",
        p: "Order matters: each rule works on the result of the ones before it. Add another change, Apply, and use the Test box to watch a word move through both.",
        done: function () { var Lg = L(); return !!Lg && rules(Lg) >= 2; } },
      { id: "split", t: "Split off a daughter language",
        p: "A daughter language starts as its parent and goes its own way. Name it below: it inherits every word, and from now on its sound changes are its own.",
        done: function () { return !!daughter(); } },
      { id: "history", t: "Trace a word's history",
        p: "Open a word in the daughter language and look at its history: you'll see the proto form and each sound change that shaped it. This is the heart of historical linguistics.",
        done: function (t) { return !!t.history; } }
    ];

    function active() { var t = T(); return !!(t && t.on && !t.finished); }
    function curStep() { var t = T(); for (var i = 0; i < STEPS.length; i++) if (!STEPS[i].done(t)) return i; return STEPS.length; }

    function start() {
      var s = st(), t = s.tut;
      if (!t || t.finished) {
        t = s.tut = { on: true, min: false, lang: null, sounds: false, history: false, got: {} };
        // a project that already has one language of its own: use it
        var roots = api.langs().filter(function (Lg) { return !Lg.pub && !Lg.parent; });
        if (roots.length === 1 && words(roots[0]).length < 6) t.lang = roots[0].id;
      }
      t.on = true; t.min = false; api.saveWS();
      var i = curStep();
      if (t.lang) api.setActive(t.lang);
      var go = STEPS[i] && STEPS[i].href;
      if (!api.langs().length) location.replace("#/welcome");
      else if (go && location.hash !== go) location.replace(go); else location.replace("#/dict");
      render();
    }
    function stop(finish) {
      var t = T(); if (!t) return;
      t.on = false; if (finish) t.finished = true;
      api.saveWS(); render();
    }

    /* called after every screen change and save */
    function check(view) {
      var t = T(); if (!t || !t.on || t.finished) { render(); return; }
      if (view && (view === "detail" || view === "ety") && daughter() && /^#\/(e|ety)\//.test(location.hash)) {
        var dl = daughter(), id = decodeURIComponent(location.hash.split("/")[2] || "");
        if (words(dl).some(function (e) { return e.id === id; })) t.history = true;
      }
      var i = curStep(), gained = 0;
      for (var k = 0; k < i; k++) if (!t.got[STEPS[k].id]) { t.got[STEPS[k].id] = 1; gained++; }
      if (gained) {
        var s = st(); s.xp = (s.xp || 0) + gained * 15; api.saveWS();
        if (i >= STEPS.length) { s.xp += 100; t.finished = true; t.on = true; api.saveWS(); api.celebrate(); api.toast("Tutorial complete! +100 XP"); }
        else { api.toast("Step done: " + STEPS[i - 1].t + " · +" + gained * 15 + " XP"); if (api.gameOn()) api.celebrate(); }
        api.renderGame();
      }
      render();
    }
    function soon() { if (ticking) return; ticking = true; setTimeout(function () { ticking = false; check(api.view()); }, 60); }

    /* ---------- the coach card ---------- */
    function render() {
      var t = T();
      if (!el) { el = h("aside", { id: "tut", class: "tut", "aria-live": "polite" }); document.body.appendChild(el); }
      while (el.firstChild) el.removeChild(el.firstChild);
      if (!t || !t.on || api.readOnly()) { el.hidden = true; document.body.classList.remove("has-tut"); return; }
      el.hidden = false; document.body.classList.add("has-tut");
      var i = curStep(), n = STEPS.length;
      if (t.finished) {
        el.className = "tut";
        el.appendChild(h("div", { class: "tut-top" }, h("span", { class: "tut-badge", text: "🏆" }), h("b", { text: "You built a proto-language!" })));
        el.appendChild(h("p", { text: (L() ? L().name : "Your proto-language") + " has words, sound changes and a daughter" + (daughter() ? ", " + daughter().name : "") + ". Next you could describe its grammar, make a forms table, or split off a second daughter and compare them." }));
        el.appendChild(h("div", { class: "tut-btns" },
          h("a", { class: "btn", href: "#/grammar", text: "Grammar" }),
          h("button", { class: "btn primary", type: "button", text: "Finish", onclick: function () { stop(true); } })));
        return;
      }
      if (t.min) {
        el.className = "tut min";
        el.appendChild(h("button", { class: "tut-pill", type: "button", "aria-label": "Open the tutorial", onclick: function () { t.min = false; api.saveWS(); render(); } },
          h("span", { text: "🧭" }), h("b", { text: "Tutorial" }), h("small", { text: (i + 1) + "/" + n })));
        return;
      }
      el.className = "tut";
      var S = STEPS[i];
      var dots = h("div", { class: "tut-dots", "aria-label": "Step " + (i + 1) + " of " + n });
      for (var k = 0; k < n; k++) dots.appendChild(h("i", { class: k < i ? "on" : k === i ? "cur" : "" }));
      el.appendChild(h("div", { class: "tut-top" }, h("span", { class: "tut-badge", text: String(i + 1) }),
        h("div", { class: "tut-h" }, h("small", { text: "Step " + (i + 1) + " of " + n }), h("b", { text: S.t })),
        h("button", { class: "tut-x", type: "button", "aria-label": "Fold the tutorial", title: "Fold", text: "–", onclick: function () { t.min = true; api.saveWS(); render(); } })));
      el.appendChild(dots);
      el.appendChild(h("p", { text: S.p }));
      var extra = body(S, t); if (extra) el.appendChild(extra);
      var btns = h("div", { class: "tut-btns" });
      if (S.href && !onScreen(S.href)) btns.appendChild(h("button", { class: "btn primary", type: "button", text: "Take me there", onclick: function () { if (L()) api.setActive(L().id); location.hash = S.href; } }));
      if (S.manual) btns.appendChild(h("button", { class: "btn primary", type: "button", text: "Done, next step", onclick: function () { t[S.id] = true; api.saveWS(); check(api.view()); } }));
      btns.appendChild(h("button", { class: "tut-skip", type: "button", text: "Stop tutorial", onclick: function () { if (confirmStop()) stop(false); } }));
      el.appendChild(btns);
    }
    function confirmStop() { return true; }
    function onScreen(href) { return location.hash.split("?")[0] === href; }

    function chips(items, onpick) {
      var box = h("div", { class: "tut-chips" });
      items.forEach(function (it) { box.appendChild(h("button", { class: "tut-chip", type: "button", onclick: function () { onpick(it); } }, h("b", { text: it.a }), it.b ? h("small", { text: it.b }) : null)); });
      return box;
    }
    /* put a field near the top of the screen, clear of the coach card */
    function reveal(id) { var x = document.getElementById(id); if (!x) return; var y = x.getBoundingClientRect().top + window.scrollY - 180; window.scrollTo({ top: Math.max(0, y), behavior: "smooth" }); }
    function fill(id, v) { var x = document.getElementById(id); if (!x) return false; x.value = v; x.dispatchEvent(new Event("input", { bubbles: true })); return true; }

    function body(S, t) {
      var Lg = L();
      if (S.id === "name") {
        var own = api.langs().filter(function (x) { return !x.pub && !x.parent; });
        var nm = h("input", { class: "inp", placeholder: "e.g. Proto-Kelic", "aria-label": "Name of the proto-language", maxlength: "80", value: suggestName() });
        function go() { var v = nm.value.trim(); if (!v) { api.toast("Give it a name first"); nm.focus(); return; } t.lang = api.createLang(v); api.saveWS(); check(api.view()); }
        nm.addEventListener("keydown", function (e) { if (e.key === "Enter") go(); });
        var wrap = h("div", null, h("div", { class: "inline" }, nm, h("button", { class: "btn primary", type: "button", text: "Create", onclick: go })));
        if (own.length) wrap.appendChild(h("p", { class: "tut-or" }, "Or use one you have: ", own.slice(0, 3).map(function (x) {
          return h("button", { class: "tut-link", type: "button", text: x.name, onclick: function () { t.lang = x.id; api.setActive(x.id); api.saveWS(); check(api.view()); } });
        })));
        return wrap;
      }
      if (!Lg) return null;
      if (S.id === "sounds") {
        return chips([{ a: "Starter set", b: "a e i o u · p t k b d g m n s h l r w j" }], function () {
          api.setClasses(Lg, "V = a e i o u A E I O U\nC = p t k b d g m n s h l r w j");
          api.toast("Starter sounds set for " + Lg.name);
        });
      }
      if (S.id === "w1" || S.id === "w6") {
        var have = {}; words(Lg).forEach(function (e) { have[String(e.gloss || "").toLowerCase()] = 1; });
        var inv = inventory(Lg); seed = words(Lg).length * 31 + 7;
        var ideas = GLOSSES.filter(function (g) { return !have[g]; }).slice(0, 4).map(function (g) { return { a: "*" + root(inv), b: g }; });
        var box = h("div", null);
        if (S.goal) box.appendChild(h("div", { class: "tut-meter" }, h("i", { style: "width:" + Math.round(Math.min(words(Lg).length, S.goal) / S.goal * 100) + "%" }), h("span", { text: words(Lg).length + " / " + S.goal + " words" })));
        box.appendChild(chips(ideas, function (it) {
          if (!onScreen("#/add")) { api.setActive(Lg.id); location.hash = "#/add"; }
          setTimeout(function () {
            var rb = document.querySelector('#a-method [data-m="root"]'); if (rb && rb.getAttribute("aria-pressed") !== "true") rb.click();
            fill("a-gloss", it.b); fill("a-proto", it.a.slice(1));
            reveal("a-gloss");
          }, 80);
        }));
        return box;
      }
      if (S.id === "r1" || S.id === "r2") {
        var done = {}; (Lg.cfg.items || []).forEach(function (it) { done[it.text] = 1; });
        return chips(RULES.filter(function (r) { return !done[r.r]; }).slice(0, 3).map(function (r) { return { a: r.r, b: r.n }; }), function (it) {
          if (!onScreen("#/sc")) { api.setActive(Lg.id); location.hash = "#/sc"; }
          setTimeout(function () { fill("sc-text", it.a); fill("sc-note", it.b); reveal("sc-text"); }, 80);
        });
      }
      if (S.id === "split") {
        var dn = h("input", { class: "inp", placeholder: "e.g. Old Kelic", "aria-label": "Name of the daughter language", maxlength: "80" });
        function sp() {
          var v = dn.value.trim(); if (!v) { api.toast("Name the daughter first"); dn.focus(); return; }
          var r = api.split(Lg, v); if (r) check(api.view());
        }
        dn.addEventListener("keydown", function (e) { if (e.key === "Enter") sp(); });
        return h("div", { class: "inline" }, dn, h("button", { class: "btn primary", type: "button", text: "Split off", onclick: sp }));
      }
      if (S.id === "history") {
        var d = daughter(), ws = d ? words(d) : [];
        // prefer a word the sound changes actually touched
        var w = ws.filter(function (e) { return String(e.proto || "").toLowerCase() !== String(e.was || "").toLowerCase(); })[0] || ws[0];
        if (!w) return null;
        return h("div", { class: "tut-btns" }, h("button", { class: "btn primary", type: "button", text: "Open “" + (w.gloss || w.form) + "”", onclick: function () { api.setActive(d.id); location.hash = "#/e/" + encodeURIComponent(w.id); } }));
      }
      return null;
    }
    function suggestName() {
      var n = api.projectName() || "";
      return /^(my proto-language|untitled conlang|glossarium)$/i.test(n) ? "" : n;
    }

    return { start: start, stop: stop, check: check, soon: soon, active: active, render: render,
      progress: function () { var t = T(); return t && t.finished ? STEPS.length : curStep(); }, total: STEPS.length,
      finished: function () { var t = T(); return !!(t && t.finished); } };
  };
})();
