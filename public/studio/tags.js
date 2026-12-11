/* Glossopoeia: word tags and tag conditions.

   Tags are free labels on words: animate, masculine, hard, formal, human, anything.
   A condition says which words something applies to, for example
     masculine and hard          masculine & !hard          animate or human
     masculine but not hard      (noun | pronoun) & !inanimate
   A term matches a word when the word has that tag, or has it as a property value (Gender = masculine),
   or it names the word's part of speech. Special terms:
     Gender=masculine  Gender!=masculine   a property and its value
     pos:N             the part of speech (code or name)
     ends:a  starts:s  how the word is spelled now
     proto:regex       its oldest form
   GlossoTags.parse(text) → { ast } or { error }; GlossoTags.test(ast or text, word) → true/false;
   GlossoTags.describe(text) → plain English; GlossoTags.parseAuto(text) → automatic tag rules. */
(function (root) {
  "use strict";
  function norm(s) { return String(s == null ? "" : s).trim().replace(/\s+/g, " ").toLowerCase(); }
  function cleanTag(s) { return String(s == null ? "" : s).trim().replace(/\s+/g, " ").replace(/[\[\]()&|!,+]/g, "").slice(0, 40); }

  function tokens(text) {
    var out = [], s = String(text || ""), i = 0;
    while (i < s.length) {
      var c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (c === "(" || c === ")") { out.push({ k: c }); i++; continue; }
      if (c === "&" || c === "+" || c === ",") { out.push({ k: "and" }); i += (s[i + 1] === "&" && c === "&") ? 2 : 1; continue; }
      if (c === "|") { out.push({ k: "or" }); i += s[i + 1] === "|" ? 2 : 1; continue; }
      if (c === "!" && s[i + 1] !== "=") { out.push({ k: "not" }); i++; continue; }
      if (c === '"' || c === "'" || c === "“") {
        var close = c === "“" ? "”" : c, j = s.indexOf(close, i + 1); if (j < 0) j = s.length;
        out.push({ k: "term", v: s.slice(i + 1, j) }); i = j + 1; continue;
      }
      var m = s.slice(i).match(/^[^\s()&|+,!"“]+(?:\s*!?=\s*[^\s()&|+,"“]+)?/);
      if (!m) { m = [s.slice(i, i + 1)]; }
      var w = m[0], lw = w.toLowerCase();
      if (lw === "and" || lw === "but") out.push({ k: "and" });
      else if (lw === "or") out.push({ k: "or" });
      else if (lw === "not" || lw === "no" || lw === "without") out.push({ k: "not" });
      else out.push({ k: "term", v: w.replace(/\s+/g, "") });
      i += w.length;
    }
    // "masculine but not hard" and "masculine not hard" both mean masculine and not hard
    var fixed = [];
    out.forEach(function (t, k) {
      if (t.k === "not" && k > 0 && (fixed[fixed.length - 1].k === "term" || fixed[fixed.length - 1].k === ")")) fixed.push({ k: "and" });
      if (t.k === "and" && fixed.length && fixed[fixed.length - 1].k === "and") return;
      // two terms in a row: "masculine hard" means both
      if (t.k === "term" && k > 0 && (fixed[fixed.length - 1].k === "term" || fixed[fixed.length - 1].k === ")")) fixed.push({ k: "and" });
      fixed.push(t);
    });
    return fixed;
  }
  function parse(text) {
    var ts = tokens(text), i = 0;
    if (!ts.length) return { ast: null };
    function peek() { return ts[i]; }
    function or() { var a = and(); while (peek() && peek().k === "or") { i++; a = { op: "or", a: a, b: and() }; } return a; }
    function and() { var a = not(); while (peek() && peek().k === "and") { i++; a = { op: "and", a: a, b: not() }; } return a; }
    function not() { if (peek() && peek().k === "not") { i++; return { op: "not", a: not() }; } return atom(); }
    function atom() {
      var t = ts[i++];
      if (!t) throw new Error("The condition ends too early.");
      if (t.k === "(") { var e = or(); if (!peek() || peek().k !== ")") throw new Error("A ( is not closed."); i++; return e; }
      if (t.k === "term") return { op: "term", v: t.v };
      throw new Error("Unexpected “" + (t.k === ")" ? ")" : t.k) + "”.");
    }
    try { var ast = or(); if (i < ts.length) throw new Error("Unexpected “" + (ts[i].v || ts[i].k) + "”."); return { ast: ast }; }
    catch (e) { return { error: e.message }; }
  }
  var CACHE = new Map();
  function compiled(x) { if (x && typeof x === "object") return x.op ? { ast: x } : x; if (!CACHE.has(x)) { CACHE.set(x, parse(x)); if (CACHE.size > 2000) CACHE.clear(); } return CACHE.get(x); }

  /* w: { tags: Set of lowercase tags, f: {field: value}, pos, posName, was, proto } */
  function term(v, w) {
    var m = v.match(/^([^=!:]+?)(!?=)(.*)$/);
    if (m) {
      var fk = norm(m[1]), fv = norm(m[3]), have = "";
      Object.keys(w.f || {}).forEach(function (k) { if (norm(k) === fk) have = norm(w.f[k]); });
      return m[2] === "=" ? have === fv : have !== fv;
    }
    var c = v.match(/^(pos|ends|starts|proto|tag):(.*)$/i);
    if (c) {
      var k = c[1].toLowerCase(), a = c[2];
      if (k === "pos") return norm(w.pos) === norm(a) || norm(w.posName) === norm(a);
      if (k === "ends") return norm(w.was).slice(-norm(a).length) === norm(a) && !!a;
      if (k === "starts") return norm(w.was).indexOf(norm(a)) === 0 && !!a;
      if (k === "tag") return w.tags.has(norm(a));
      try { return new RegExp(a, "i").test(String(w.proto || "")); } catch (e) { return false; }
    }
    var n = norm(v);
    if (w.tags.has(n)) return true;
    for (var key in (w.f || {})) if (norm(w.f[key]) === n) return true;
    if (n === norm(w.pos) || n === norm(w.posName) || n + "s" === norm(w.posName) || n === norm(w.posName) + "s") return true;
    return false;
  }
  function evalAst(a, w) {
    if (!a) return true;
    if (a.op === "term") return term(a.v, w);
    if (a.op === "not") return !evalAst(a.a, w);
    if (a.op === "and") return evalAst(a.a, w) && evalAst(a.b, w);
    return evalAst(a.a, w) || evalAst(a.b, w);
  }
  function test(cond, w) {
    if (cond == null || cond === "") return true;
    var c = compiled(cond);
    if (c.error) return false;
    return evalAst(c.ast, w);
  }
  function describe(cond) {
    var c = compiled(cond); if (c.error || !c.ast) return String(cond || "");
    function d(a, top) {
      if (a.op === "term") {
        var m = a.v.match(/^([^=!:]+?)(!?=)(.*)$/);
        if (m) return m[1] + (m[2] === "=" ? " is " : " is not ") + m[3];
        var k = a.v.match(/^(pos|ends|starts|proto|tag):(.*)$/i);
        if (k) return { pos: "part of speech " + k[2], ends: "ending in -" + k[2], starts: "starting with " + k[2] + "-", proto: "early form matching " + k[2], tag: k[2] }[k[1].toLowerCase()];
        return a.v;
      }
      if (a.op === "not") return "not " + d(a.a);
      var s = d(a.a) + (a.op === "and" ? " and " : " or ") + d(a.b);
      return top ? s : "(" + s + ")";
    }
    return d(c.ast, true);
  }
  /* automatic tags: one rule per line, "tag = condition" (or "tag: condition"); # starts a comment */
  function parseAuto(text) {
    var rules = [], errors = [];
    String(text || "").split("\n").forEach(function (line, n) {
      var l = line.replace(/#.*$/, "").trim(); if (!l) return;
      var m = l.match(/^([^=:]+?)\s*[=:]\s*(.+)$/);
      if (!m) { errors.push({ line: n + 1, msg: "Write a rule as  tag = condition" }); return; }
      var p = parse(m[2]);
      if (p.error) { errors.push({ line: n + 1, msg: p.error }); return; }
      rules.push({ tag: cleanTag(m[1]), cond: m[2].trim(), ast: p.ast });
    });
    return { rules: rules, errors: errors };
  }
  /* conditional rule lines in a forms table: "[masculine & !hard] a > e / _ #" */
  function splitCond(line) {
    var m = String(line).match(/^\s*\[([^\]]*)\]\s*(.*)$/);
    return m ? { cond: m[1].trim(), rule: m[2] } : { cond: "", rule: String(line) };
  }
  var api = { parse: parse, test: test, describe: describe, parseAuto: parseAuto, splitCond: splitCond, norm: norm, clean: cleanTag };
  root.GlossoTags = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
