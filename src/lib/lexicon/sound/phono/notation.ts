/* Glossopoeia's sound change notation: parsing a whole document, and running it on words.

   A document is a list of statements, one per line:
     p > b / V_V                    a rule: target > change / environment (the arrow is always >)
     == Old Period ==               a section (its result is kept as an earlier form)
     class Stops = [-continuant, -sonorant, -delayed]
     let VOICELESS = [-voice]       a variable: any value, used by name
     func lenite(%x):               a function; its body is indented below it
         %x > [+continuant] / V_V
     lenite(p)                      a call
     feature glottalic              your own binary feature
     symbol ts = t͡s                 a sound of your own (here: ts is one segment)
     diacritic ̄ = [+long]           what a diacritic means
     read ch > t͡ʃ · write t͡ʃ > ch   spelling in and out
   Comments start with // anywhere, or # at the start of a line.

   Everything is parsed into elements (sounds, feature matrices, classes, lists, optional parts …),
   rules are compiled to patterns, and run() applies them in order to a word split into segments. */

import { ALL_FEATURES, FEATURE_GROUPS, featureName, inverseOf, TONES, Inventory, namedFeature, segKey, segText, suggest, wordText, type Bundle, type Segment, type StressMark, type Val } from './features';

export type Severity = 'error' | 'warning' | 'info';
export interface Diagnostic { line: number; col: number; end: number; severity: Severity; msg: string }
interface Src { line: number; col: number; end: number }

/* ───────────── elements ───────────── */
export interface MxEntry { f: string; v: '+' | '-'; greek?: string; src: Src; /** a place or manner name such as velar */ named?: boolean }
export type Elem =
  | { t: 'seg'; seg: Segment; src: Src }
  | { t: 'mx'; mx: MxEntry[]; src: Src }
  | { t: 'cls'; name: string; items: Elem[]; list: Segment[] | null; src: Src }
  | { t: 'set'; alts: Elem[][]; src: Src }
  | { t: 'opt'; inner: Elem[]; src: Src }
  | { t: 'gap'; src: Src } | { t: 'bound'; src: Src } | { t: 'focus'; src: Src } | { t: 'null'; src: Src }
  | { t: 'star'; inner: Elem; src: Src }
  | { t: 'not'; inner: Elem; src: Src }
  | { t: 'ref'; n: number; src: Src }
  | { t: 'mod'; base: Elem; mx: MxEntry[]; src: Src }
  | { t: 'param'; name: string; src: Src }
  | { t: 'idx'; inner: Elem; n: number; src: Src };   // V1: the same sound wherever index 1 appears

export interface Options { dir: 'sim' | 'ltr' | 'rtl'; repeat: boolean }
export interface Rule { line: number; text: string; target: Elem[]; change: Elem[]; envs: { left: Elem[]; right: Elem[] }[]; excs: { left: Elem[]; right: Elem[] }[]; opts: Options; stress?: StressSpec; weight?: Weight }
export interface Step { kind: 'rule'; rule: Rule; label: string; section: string | null; chain: { name: string; line: number; label?: string }[] }
export interface StageStep { kind: 'stage'; name: string; line: number }
export interface FuncDef { name: string; params: string[]; line: number; end: number; body: { line: number; text: string; col: number }[]; doc: string }
export interface NameDef { name: string; kind: 'class' | 'let'; line: number; text: string; builtin?: boolean; doc?: string }
export interface Program {
  diagnostics: Diagnostic[];
  steps: (Step | StageStep)[];
  funcs: FuncDef[];
  names: NameDef[];
  sections: { name: string; line: number }[];
  customFeatures: { name: string; line: number; doc: string }[];
  symbols: { sym: string; line: number; text: string }[];
  diacritics: { ch: string; line: number; text: string }[];
  ruleLines: Set<number>;
  inv: Inventory;
  read: [string, string][];
  write: [string, string][];
  ok: boolean;
}

/* the natural classes every document starts with */
export const BUILTIN_CLASSES: [string, string, string][] = [
  ['V', '[+syllabic]', 'vowels (and syllabic consonants)'],
  ['C', '[-syllabic]', 'consonants (everything that is not a syllable peak, glides included)'],
  ['N', '[+nasal, +consonantal]', 'nasal consonants'],
  ['O', '[-sonorant]', 'obstruents: stops, fricatives, affricates'],
  ['S', '[+sonorant, -syllabic]', 'sonorant consonants: nasals, liquids, glides'],
  ['F', '[+continuant, -sonorant]', 'fricatives'],
  ['STOP', '[-continuant, -sonorant, -delayed]', 'stops (plosives)'],
  ['AFF', '[+delayed]', 'affricates'],
  ['L', '[+consonantal, +sonorant, +approximant]', 'liquids: l r ɾ ɹ ʎ …'],
  ['G', '[-syllabic, -consonantal, +sonorant]', 'glides: j w ɥ ɰ'],
  ['STRESSED', '[+syllabic, +stress]', 'vowels with primary stress'],
  ['SECONDARY', '[+syllabic, +secondary]', 'vowels with secondary stress'],
  ['UNSTRESSED', '[+syllabic, -stress, -secondary]', 'vowels with no stress'],
  ['HEAVY', '[+syllabic, +heavy]', 'vowels of heavy (two-mora) syllables'],
  ['LIGHT', '[+syllabic, -heavy]', 'vowels of light (one-mora) syllables'],
  ['CODA', '[-syllabic, +coda]', 'consonants at the end of a syllable'],
  ['ONSET', '[-syllabic, -coda]', 'consonants at the start of a syllable'],
  ['CLOSED', '[+syllabic, +closed]', 'vowels of closed syllables (ending in a consonant)'],
  ['OPEN', '[+syllabic, -closed]', 'vowels of open syllables'],
];

/* ───────────── small helpers ───────────── */
/** how an agreement variable is written: =voice, !voice, x=back; [αvoice] in rules from earlier versions */
export const varText = (key: string, v: '+' | '-' = '+', f?: string): string => {
  const sign = v === '+' ? '=' : '!';
  if (key.startsWith('=')) return sign + key.slice(1);
  const g = /^(.*?)(place|manner|laryngeal):/.exec(key);
  if (g) return g[1] && !/^[αβγδεζηθ]$/.test(g[1]) ? `${g[1]}${sign}${g[2]}` : g[1] ? `${v === '+' ? '' : '-'}${g[1]}${g[2]}` : sign + g[2];
  if (/^[αβγδεζηθ]$/.test(key)) return `${v === '+' ? '' : '-'}${key}${f ?? ''}`;
  return `${key}${sign}${f ?? ''}`;
};
/** a matrix as written: [=place] stays one entry */
const mxText = (mx: MxEntry[]) => [...new Set(mx.map(x => x.greek ? (x.greek.includes(':') ? varText(x.greek, x.v) : varText(x.greek, x.v, x.f)) : x.v + x.f))].join(', ');
const isUpperStart = (c: string) => /[A-Z]/.test(c);
const SPECIAL = new Set([...'[]{}()#_…*!,%/>→']);
/** split at a character outside brackets; returns [text, column] parts */
function splitTop(s: string, sep: string, col0: number): [string, number][] {
  const out: [string, number][] = [];
  let d = 0, cur = '', start = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if ('[{('.includes(c)) d++;
    else if (']})'.includes(c)) d--;
    if (d === 0 && s.startsWith(sep, i)) { out.push([cur, col0 + start]); cur = ''; start = i + sep.length; i += sep.length - 1; continue; }
    cur += c;
  }
  out.push([cur, col0 + start]);
  return out;
}
function matching(s: string, i: number, open: string, close: string): number {
  let d = 0;
  for (let j = i; j < s.length; j++) { if (s[j] === open) d++; else if (s[j] === close) { d--; if (!d) return j; } }
  return -1;
}
/** the first top-level arrow in s */
function findArrow(s: string): { i: number; len: number; bad?: boolean } | null {
  let d = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if ('[{('.includes(c)) d++;
    else if (']})'.includes(c)) d--;
    else if (d === 0) {
      if (c === '>') return s[i - 1] === '=' || s[i - 1] === '-' ? { i: i - 1, len: 2, bad: true } : { i, len: 1 };
      if (c === '→') return { i, len: 1, bad: true };
    }
  }
  return null;
}

/** a list item as text, for traces: p, t͡s, [+voice] */
function itemText(es: Elem[]): string {
  return es.map(e => e.t === 'seg' ? segText(e.seg) : e.t === 'null' ? '0' : e.t === 'cls' ? e.name : e.t === 'mx' ? `[${mxText(e.mx)}]` : '…').join('');
}

/* ───────────── the compiler ───────────── */

export function compile(text: string): Program {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const diags: Diagnostic[] = [];
  const err = (src: Src, msg: string, severity: Severity = 'error') => diags.push({ line: src.line, col: src.col, end: Math.max(src.end, src.col + 1), severity, msg });
  const inv = new Inventory();
  const prog: Program = { diagnostics: diags, steps: [], funcs: [], names: [], sections: [], customFeatures: [], symbols: [], diacritics: [], ruleLines: new Set(), inv, read: [], write: [], ok: true };

  // strip comments, keep columns
  const code = lines.map(l => {
    let s = l;
    const m = /^\s*#/.exec(s);
    if (m) return '';
    // "//" starts a comment (outside brackets)
    let d = 0;
    for (let i = 0; i < s.length - 1; i++) { const c = s[i]; if ('[{('.includes(c)) d++; else if (']})'.includes(c)) d--; else if (d <= 0 && c === '/' && s[i + 1] === '/') { s = s.slice(0, i); break; } }
    return s.replace(/\s+$/, '');
  });
  const indent = (s: string) => /^\s*/.exec(s)![0].replace(/\t/g, '    ').length;

  /* pass 1: structure. functions own the indented lines below them; collect names */
  type Top = { line: number; text: string; col: number };
  const top: Top[] = [];
  const valueLines = new Map<string, { kind: 'class' | 'let'; line: number; col: number; expr: string; exprCol: number; nameCol: number }>();
  for (let i = 0; i < code.length; i++) {
    const raw = code[i];
    if (!raw.trim()) continue;
    const col = raw.length - raw.trimStart().length;
    const t = raw.trim();
    const fm = /^func\s+([^\s(]*)\s*\(([^)]*)\)\s*:?\s*$/.exec(t);
    if (/^func\b/.test(t)) {
      const src = { line: i + 1, col, end: raw.length };
      if (!fm) { err(src, 'Write a function as  func name(%a, %b):  with its rules indented on the lines below'); continue; }
      const name = fm[1];
      if (!/^[a-z][a-z0-9-]*$/.test(name)) err({ line: i + 1, col: col + 5, end: col + 5 + name.length }, 'Function names use lowercase letters, digits and hyphens, e.g. intervocalic-voicing');
      const params: string[] = [];
      for (const [p0, pc] of splitTop(fm[2], ',', col + t.indexOf('(') + 1)) {
        const p = p0.trim(); if (!p) continue;
        const ps = { line: i + 1, col: pc + p0.indexOf(p), end: pc + p0.indexOf(p) + p.length };
        if (!/^%[A-Za-z][A-Za-z0-9-]*$/.test(p)) { err(ps, `A parameter starts with %, e.g. %x (not “${p}”)`); continue; }
        if (params.includes(p.slice(1))) err(ps, `${p} is listed twice`);
        params.push(p.slice(1));
      }
      const base = indent(raw);
      const body: FuncDef['body'] = [];
      let j = i + 1;
      for (; j < code.length; j++) {
        if (!code[j].trim()) continue;
        if (indent(code[j]) <= base) break;
        body.push({ line: j + 1, text: code[j].trim(), col: code[j].length - code[j].trimStart().length });
      }
      // a comment line right above the function is its description
      const prev = lines[i - 1]?.trim() ?? '';
      const doc = /^(#|\/\/)/.test(prev) ? prev.replace(/^(#+|\/\/+)\s*/, '') : '';
      if (prog.funcs.some(f => f.name === name)) err(src, `A function called ${name} is already defined (line ${prog.funcs.find(f => f.name === name)!.line})`);
      else prog.funcs.push({ name, params, line: i + 1, end: (body.at(-1)?.line ?? i + 1), body, doc });
      if (!body.length) err(src, `${name} has no rules: indent them on the lines below`, 'warning');
      i = j - 1;
      continue;
    }
    const vm = /^(let|class)\s+(\S+)\s*=\s*(.*)$/.exec(t);
    if (vm) {
      const nameCol = col + t.indexOf(vm[2], vm[1].length);
      const ns = { line: i + 1, col: nameCol, end: nameCol + vm[2].length };
      if (!/^[A-Z][A-Za-z0-9_-]*$/.test(vm[2])) { err(ns, `Names start with a capital letter (${vm[2].charAt(0).toUpperCase() + vm[2].slice(1)}), so they can’t be mistaken for IPA`); continue; }
      const prevDef = valueLines.get(vm[2]);
      if (prevDef) err(ns, `${vm[2]} is already defined on line ${prevDef.line}`, 'warning');
      const exprCol = col + t.length - vm[3].length;
      valueLines.set(vm[2], { kind: vm[1] as 'class' | 'let', line: i + 1, col, expr: vm[3], exprCol, nameCol });
      const prev = lines[i - 1]?.trim() ?? '';
      prog.names.push({ name: vm[2], kind: vm[1] as 'class' | 'let', line: i + 1, text: vm[3].trim(), doc: /^(#|\/\/)/.test(prev) ? prev.replace(/^(#+|\/\/+)\s*/, '') : undefined });
      continue;
    }
    if (/^(let|class)\b/.test(t)) { err({ line: i + 1, col, end: raw.length }, `Write  ${t.split(/\s/)[0]} Name = value`); continue; }
    if (indent(raw) > 0 && top.length && false) continue;
    top.push({ line: i + 1, text: t, col });
  }
  for (const [n, , d] of BUILTIN_CLASSES) if (!valueLines.has(n)) prog.names.push({ name: n, kind: 'class', line: 0, text: BUILTIN_CLASSES.find(b => b[0] === n)![1], builtin: true, doc: d });
  const funcNames = new Set(prog.funcs.map(f => f.name));

  /* pass 2: declarations of features, symbols and diacritics come first, so rules see them wherever they are */
  for (const s of top) {
    const fm = /^feature\s+(.*)$/.exec(s.text);
    if (fm) {
      const m = /^([a-z][a-z0-9-]*)\s*(?::\s*(.*))?$/i.exec(fm[1].trim());
      const src = { line: s.line, col: s.col, end: s.col + s.text.length };
      if (!m) { err(src, 'Write  feature name  (one word), optionally followed by  : what it means'); continue; }
      const name = m[1].toLowerCase();
      if (featureName(name)) { err(src, `${name} is already a feature (${featureName(name)})`, 'warning'); continue; }
      inv.addFeature(name);
      prog.customFeatures.push({ name, line: s.line, doc: m[2] ?? '' });
    }
  }

  /* expression parsing, with the names known so far */
  const valueCache = new Map<string, Elem[] | null>();
  const resolving = new Set<string>();
  let params: Set<string> | null = null;

  const parseMx = (body: string, col: number, line: number): MxEntry[] | null => {
    const out: MxEntry[] = [];
    let ok = true;
    const re = /[^\s,]+/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(body))) {
      const tok = m[0], c = col + m.index, src = { line, col: c, end: c + tok.length };
      // +voice, -voice, voice; agreement: =voice (the same value), !voice (the opposite), x=back / x!front (a named variable);
      // [αvoice] from earlier versions is still read
      const am = /^(?:([a-z][a-z0-9]*)?([=!]))([A-Za-z][A-Za-z0-9-]*)$/.exec(tok);
      const mm = am ? null : /^([+\-−]?)([αβγδεζηθ]?)([A-Za-z][A-Za-z0-9-]*)$/.exec(tok);
      if (!am && !mm) { err(src, `“${tok}” is not a feature value: write +voice, -voice, or =voice to agree with another sound`); ok = false; continue; }
      const raw = am ? am[3] : mm![3];
      const pre = am ? (am[1]?.length ?? 0) + 1 : mm![1].length + mm![2].length;
      const name = featureName(raw, inv.custom);
      if (!name) {
        const sug = suggest(raw, [...ALL_FEATURES.map(x => x.name), ...inv.custom]);
        err({ line, col: c + pre, end: c + tok.length }, `Unknown feature: ${raw}.${sug ? ` Did you mean ${sug}?` : ' See the Features panel for the full list.'}`);
        ok = false; continue;
      }
      let v: '+' | '-' = am ? (am[2] === '!' ? '-' : '+') : mm![1] === '-' || mm![1] === '−' ? '-' : '+';
      const label = am ? am[1] : mm![2] || undefined;   // a named variable (x=…), a Greek letter, or none
      const agrees = !!am || !!label;
      const group = FEATURE_GROUPS[name];
      if (group) {
        if (!agrees) { err(src, `${name} is only used to agree with another sound: write [=${name}]`); ok = false; continue; }
        for (const f of group) out.push({ f, v, greek: label ? `${label}${am ? '' : ''}${name}:${f}` : `=${f}`, src });
        continue;
      }
      const inv0 = inverseOf(name);
      const f = inv0 ?? name;
      if (inv0) v = v === '+' ? '-' : '+';
      const named = !!namedFeature(f);
      if (named && agrees) { err(src, `${raw}: a place or manner name can’t be used to agree. Write [=place] (or [=manner]) to agree in place, or name the features, e.g. [=labial, =coronal, =dorsal]`); ok = false; continue; }
      if (out.some(e => e.f === f && e.greek === (agrees ? (label ?? `=${f}`) : undefined))) err(src, `${f} is given twice in this matrix`, 'warning');
      out.push({ f, v, greek: agrees ? (label ?? `=${f}`) : undefined, src, named: named || undefined });
    }
    const val = (f: string) => out.find(e => e.f === f && !e.greek)?.v;
    for (const [a, b] of [['high', 'low'], ['front', 'back']]) if (val(a) === '+' && val(b) === '+') { err({ line, col: col - 1, end: col + body.length + 1 }, `A sound can’t be both +${a} and +${b}`); ok = false; }
    if (!out.length && ok) { err({ line, col: col - 1, end: col + body.length + 1 }, 'An empty feature matrix [ ] matches nothing: write features such as [+voice]'); return null; }
    return ok ? out : null;
  };

  /** the value of a name (class or let), parsed once */
  const valueOf = (name: string, use: Src): Elem[] | null => {
    if (valueCache.has(name)) return valueCache.get(name)!;
    const def = valueLines.get(name);
    const bi = BUILTIN_CLASSES.find(b => b[0] === name);
    if (!def && !bi) return null;
    if (resolving.has(name)) { err(use, `${name} refers to itself`); return null; }
    resolving.add(name);
    const saved: Set<string> | null = params; params = null;
    let v: Elem[] | null;
    if (def) {
      v = parseSeq(def.expr, def.exprCol, def.line, def.kind === 'class' ? 'class' : 'value');
      if (v && def.kind === 'class') {
        const src = { line: def.line, col: def.exprCol, end: def.exprCol + def.expr.length };
        v = [classOf(name, v, src)];
      }
    } else {
      const items = parseSeq(bi![1], 0, 0, 'class');
      v = items ? [classOf(name, items, { line: 0, col: 0, end: 0 })] : null;
    }
    params = saved;
    resolving.delete(name);
    valueCache.set(name, v);
    return v;
  };
  /** a class: a set of single sounds, given by features, sounds, lists or other classes */
  const classOf = (name: string, items: Elem[], src: Src): Elem => {
    const flat: Elem[] = [];
    for (const it of items) {
      if (it.t === 'set') for (const a of it.alts) { if (a.length === 1) flat.push(a[0]); else err(a[0]?.src ?? src, 'A class is a set of single sounds: each item must be one sound'); }
      else if (it.t === 'seg' || it.t === 'mx' || it.t === 'cls' || it.t === 'mod') flat.push(it);
      else err(it.src, 'A class can contain sounds, feature matrices, lists and other classes');
    }
    const list = flat.every(x => x.t === 'seg') ? flat.map(x => (x as { seg: Segment }).seg) : null;
    return { t: 'cls', name, items: flat, list, src };
  };

  /** parses a sequence of elements */
  function parseSeq(s: string, col0: number, line: number, ctx: 'pattern' | 'env' | 'change' | 'class' | 'value' | 'arg'): Elem[] | null {
    const out: Elem[] = [];
    let ok = true;
    const bad = (c: number, e: number, msg: string) => { err({ line, col: col0 + c, end: col0 + e }, msg); ok = false; };
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      const at = (e: number): Src => ({ line, col: col0 + i, end: col0 + e });
      if (/\s/.test(c)) { i++; continue; }
      if (c === ',') { if (ctx === 'class') { i++; continue; } bad(i, i + 1, 'Unexpected comma: separate environments after / with commas, and list items inside { }'); i++; continue; }
      let el: Elem | null = null;
      if (c === '[') {
        const j = matching(s, i, '[', ']');
        if (j < 0) { bad(i, s.length, 'This [ has no closing ]'); break; }
        const mx = parseMx(s.slice(i + 1, j), col0 + i + 1, line);
        if (mx) el = { t: 'mx', mx, src: at(j + 1) }; else ok = false;
        i = j + 1;
        const dm = /^[1-9][0-9]*/.exec(s.slice(i));
        if (el && dm && ctx !== 'class' && ctx !== 'value') { el = { t: 'idx', inner: el, n: +dm[0], src: { line, col: el.src.col, end: col0 + i + dm[0].length } }; i += dm[0].length; }
      } else if (c === '{') {
        const j = matching(s, i, '{', '}');
        if (j < 0) { bad(i, s.length, 'This { has no closing }'); break; }
        const inner = s.slice(i + 1, j);
        const parts: [string, number][] = inner.includes(',') ? splitTop(inner, ',', col0 + i + 1) : [...inner.matchAll(/\S+/g)].map(m => [m[0], col0 + i + 1 + m.index!] as [string, number]);
        const alts: Elem[][] = [];
        for (const [p, pc] of parts) {
          if (!p.trim()) { bad(i, j + 1, 'An empty item in this list'); continue; }
          const a = parseSeq(p, pc, line, ctx === 'change' ? 'change' : ctx === 'class' ? 'class' : 'pattern');
          if (a) alts.push(a); else ok = false;
        }
        el = { t: 'set', alts, src: at(j + 1) };
        i = j + 1;
      } else if (c === '(') {
        const j = matching(s, i, '(', ')');
        if (j < 0) { bad(i, s.length, 'This ( has no closing )'); break; }
        if (ctx !== 'env') { bad(i, j + 1, '( ) marks an optional part of an environment; it can’t be used in the target or the change'); i = j + 1; continue; }
        const inner = parseSeq(s.slice(i + 1, j), col0 + i + 1, line, 'env');
        if (inner) el = { t: 'opt', inner, src: at(j + 1) }; else ok = false;
        i = j + 1;
      } else if (c === '#') {
        if (ctx !== 'env') { bad(i, i + 1, '# (a word edge) belongs in the environment, after /'); i++; continue; }
        el = { t: 'bound', src: at(i + 1) }; i++;
      } else if (c === '_') {
        if (ctx !== 'env') { bad(i, i + 1, '_ marks the target’s place in an environment, after /'); i++; continue; }
        el = { t: 'focus', src: at(i + 1) }; i++;
      } else if (c === '…' || s.startsWith('...', i)) {
        const len = c === '…' ? 1 : 3;
        if (ctx !== 'env') { bad(i, i + len, '… (anything in between) belongs in an environment'); i += len; continue; }
        el = { t: 'gap', src: at(i + len) }; i += len;
      } else if (c === '*') {
        const prev = out.pop();
        if (!prev || ctx !== 'env' || prev.t === 'focus' || prev.t === 'bound' || prev.t === 'gap') { bad(i, i + 1, '* (any number of) follows a sound, class or matrix in an environment, e.g. C*'); i++; continue; }
        out.push({ t: 'star', inner: prev, src: { ...prev.src, end: col0 + i + 1 } }); i++; continue;
      } else if (c === '!') {
        if (ctx !== 'env') { bad(i, i + 1, '! (anything but) is used in environments, e.g. _!V'); i++; continue; }
        let tok = s.slice(i + 1).match(/^(\[[^\]]*\]|\{[^}]*\}|%?[A-Za-z][A-Za-z0-9_-]*|[^\s\[\]{}()#_…*!,%]+?(?=[\s\[\]{}()#_…*!,%]|$|[A-Z]))/u)?.[0] ?? '';
        if (/^[A-Z]/.test(tok)) {
          // a name: the longest defined one (!V_ is !V then _)
          let k = tok.length;
          for (; k > 0; k--) { const cand = tok.slice(0, k); if (valueLines.has(cand) || BUILTIN_CLASSES.some(b => b[0] === cand)) break; }
          if (k > 0) tok = tok.slice(0, k); else tok = tok.replace(/_.*$/, '');
        } else if (tok.startsWith('%')) tok = tok.replace(/_.*$/, '');
        const rest = parseSeq(tok, col0 + i + 1, line, 'pattern');
        const len = tok.length;
        if (!rest || rest.length !== 1) { bad(i, i + 1 + len, '! is followed by one sound, class or matrix'); i += 1 + Math.max(len, 1); continue; }
        el = { t: 'not', inner: rest[0], src: at(i + 1 + len) }; i += 1 + len;
      } else if (c === '%') {
        const m = /^%([A-Za-z][A-Za-z0-9-]*)/.exec(s.slice(i));
        if (!m) { bad(i, i + 1, '% starts a parameter name, e.g. %x'); i++; continue; }
        if (!params) bad(i, i + m[0].length, `${m[0]} is a parameter: parameters exist only inside a func`);
        else if (!params.has(m[1])) { const sg = suggest(m[1], params); bad(i, i + m[0].length, `This function has no parameter ${m[0]}.${sg ? ` Did you mean %${sg}?` : ''}`); }
        else el = { t: 'param', name: m[1], src: at(i + m[0].length) };
        i += m[0].length;
      } else if ((c === '0' || c === '∅') && !/[0-9]/.test(s[i + 1] ?? '')) {
        if (ctx === 'class') { bad(i, i + 1, 'A class can’t contain 0 (nothing)'); i++; continue; }
        el = { t: 'null', src: at(i + 1) }; i++;
      } else if (/[1-9]/.test(c)) {
        if (ctx !== 'change') { bad(i, i + 1, `A number refers to a part of the target, and is used after the arrow (e.g. C V > 2 1)`); i++; continue; }
        el = { t: 'ref', n: +c, src: at(i + 1) }; i++;
      } else if (isUpperStart(c)) {
        const m = /^[A-Z][A-Za-z0-9_-]*/.exec(s.slice(i))![0];
        // the longest defined name at the start of the run (VCV is V C V; Vn is V n)
        let name = '', k = m.length;
        const known = (x: string) => valueLines.has(x) || BUILTIN_CLASSES.some(b => b[0] === x);
        for (; k > 0; k--) { const cand = m.slice(0, k); if (known(cand)) { name = cand; break; } }
        // a run of capitals that isn't made of defined names (VOICELESS, not V O ICELESS) is one undefined name
        const word = m.split('_')[0].replace(/[0-9]+$/, '');
        if (name && name !== word && /^[A-Z][A-Z0-9-]+$/.test(word)) {
          const splits = (w: string): boolean => !w || [...Array(w.length).keys()].some(j => known(w.slice(0, j + 1)) && splits(w.slice(j + 1)));
          if (!splits(word)) { name = ''; }
        }
        if (!name) {
          const sg = suggest(m, [...valueLines.keys(), ...BUILTIN_CLASSES.map(b => b[0])]);
          const fn = [...funcNames].find(f => f.toLowerCase() === m.toLowerCase());
          bad(i, i + m.length, `Undefined name: ${m}.${sg ? ` Did you mean ${sg}?` : fn ? ` ${fn} is a function: call it on its own line, ${fn}(…)` : ' Define it with  class ' + m + ' = …  or  let ' + m + ' = …'}`);
          i += m.length; continue;
        }
        const v = valueOf(name, at(k));
        if (!v) { ok = false; i += k; continue; }
        const src = at(k);
        if (v.length === 1) el = withSrc(v[0], src);
        else { for (const x of v) out.push(withSrc(x, src)); i += k; el = null; maybeMx(); continue; }
        i += k;
        if (/[1-9]/.test(s[i] ?? '') && v.length === 1 && (v[0].t === 'cls' || v[0].t === 'mx')) {
          // V1, C2: an index, the same sound wherever it appears
          const dm = /^[1-9][0-9]*/.exec(s.slice(i))!;
          if (ctx === 'class' || ctx === 'value') { bad(i, i + dm[0].length, 'Indices (V1) are used in rules, not in definitions'); i += dm[0].length; continue; }
          out.push({ t: 'idx', inner: el, n: +dm[0], src: { line, col: col0 + i - k, end: col0 + i + dm[0].length } });
          i += dm[0].length; el = null; maybeMx(); continue;
        }
      } else if (SPECIAL.has(c) || c === ']' || c === '}' || c === ')') {
        bad(i, i + 1, c === '>' ? 'A second arrow: a rule has one  >' : c === '/' ? 'A second /: separate several environments with commas' : `Unexpected “${c}”`); i++; continue;
      } else {
        // IPA: up to the next space, bracket, special character, capital letter or digit
        let j = i;
        while (j < s.length && !/\s/.test(s[j]) && !SPECIAL.has(s[j]) && !isUpperStart(s[j]) && !/[0-9∅]/.test(s[j]) && s[j] !== ']' && s[j] !== '}' && s[j] !== ')' && !s.startsWith('...', j)) j++;
        if (j === i) { bad(i, i + 1, `Unexpected “${c}”`); i++; continue; }
        const run = s.slice(i, j);
        const segs = inv.segment(run);
        let off = i;
        for (const sg of segs) {
          const len = segText(sg).normalize('NFC').length;
          const src = { line, col: col0 + off, end: col0 + Math.min(j, off + Math.max(len, 1)) };
          if (sg.kind === 'space') continue;
          if (sg.kind === 'seg' && !sg.feats && ctx !== 'value') err(src, `“${segText(sg)}” is not an IPA symbol Glossopoeia knows: it is matched as written but has no features. Declare it with  symbol ${segText(sg)} = …  to give it features.`, 'warning');
          out.push({ t: 'seg', seg: sg, src });
          off += segText(sg).length;
        }
        i = j;
        maybeMx();
        continue;
      }
      if (el) { out.push(el); maybeMx(); }
    }
    return ok ? out : null;

    // a matrix written right after an element (V[+high], e[+nasal], 1[+long]) modifies it
    function maybeMx() {
      if (s[i] !== '[' || !out.length) return;
      const prev = out[out.length - 1];
      if (!(prev.t === 'seg' || prev.t === 'cls' || prev.t === 'ref' || prev.t === 'param' || prev.t === 'set' || prev.t === 'mod' || prev.t === 'mx' || prev.t === 'idx')) return;
      if (prev.t === 'seg' && prev.seg.kind !== 'seg') return;   // after a boundary or stress mark, a matrix is a sound of its own
      const j = matching(s, i, '[', ']');
      if (j < 0) return;
      const mx = parseMx(s.slice(i + 1, j), col0 + i + 1, line);
      // a matrix after a matrix (a variable holding one, then more values) is one matrix
      if (mx && prev.t === 'mx') out[out.length - 1] = { t: 'mx', mx: [...prev.mx.filter(x => !mx.some(y => y.f === x.f)), ...mx], src: { line, col: prev.src.col, end: col0 + j + 1 } };
      else if (mx) out[out.length - 1] = { t: 'mod', base: prev, mx, src: { line, col: prev.src.col, end: col0 + j + 1 } };
      else ok = false;
      i = j + 1;
    }
  }
  const withSrc = (e: Elem, src: Src): Elem => ({ ...e, src } as Elem);

  /* pass 3: symbols and diacritics */
  for (const s of top) {
    let m = /^symbol\s+(\S+)\s*=\s*(.*)$/.exec(s.text);
    if (m) {
      const sym = m[1].normalize('NFD');
      const ecol = s.col + s.text.length - m[2].length;
      const v = parseSeq(m[2], ecol, s.line, 'value');
      const src = { line: s.line, col: s.col, end: s.col + s.text.length };
      if (!v) continue;
      let b: Bundle | null = null;
      const first = v[0];
      if (first?.t === 'seg' && first.seg.feats) b = { ...first.seg.feats };
      else if (first?.t === 'mod' && first.base.t === 'seg' && first.base.seg.feats) { b = { ...first.base.seg.feats }; for (const e of first.mx) { if (e.greek) err(e.src, 'Agreement (=voice) can’t be used in a symbol: give the symbol fixed values'); b[e.f] = e.v; } }
      else if (first?.t === 'mx') { b = {}; for (const f of inv.featureNames()) b[f] = '-'; }
      if (!b) { err(src, 'Give the symbol a known sound to copy (symbol ts = t͡s), a sound with changes (symbol ʔʷ = ʔ[+round]) or its features ([+consonantal, …])'); continue; }
      for (const e of v.slice(first.t === 'mx' ? 0 : 1)) { if (e.t !== 'mx') { err(e.src, 'After the sound, give only feature matrices'); continue; } for (const x of e.mx) { if (x.greek) err(x.src, 'Agreement (=voice) can’t be used in a symbol: give the symbol fixed values'); b[x.f] = x.v; } }
      inv.addSymbol(sym, b, true);
      prog.symbols.push({ sym: m[1], line: s.line, text: m[2].trim() });
      continue;
    }
    m = /^diacritic\s+(\S+)\s*=\s*(.*)$/.exec(s.text);
    if (m) {
      const ch = m[1].replace(/^["'“”‘’]|["'“”‘’]$/g, '').replace(/◌/g, '').normalize('NFD');
      const src = { line: s.line, col: s.col, end: s.col + s.text.length };
      if ([...ch].length !== 1) { err(src, 'Write one diacritic or modifier letter, alone or on ◌: diacritic ◌̄ = [+long]'); continue; }
      const ecol = s.col + s.text.length - m[2].length;
      const v = parseSeq(m[2], ecol, s.line, 'value');
      if (!v) continue;
      if (v.some(e => e.t !== 'mx')) { err(src, 'A diacritic is given feature values: diacritic ◌̄ = [+long]'); continue; }
      const effect: Partial<Bundle> = {};
      for (const e of v) for (const x of (e as { mx: MxEntry[] }).mx) effect[x.f] = x.v;
      inv.diacritics.set(ch, { ch, name: 'declared on line ' + s.line, effect, spacing: !/^\p{M}$/u.test(ch) });
      prog.diacritics.push({ ch, line: s.line, text: m[2].trim() });
      continue;
    }
    if (/^(symbol|diacritic)\b/.test(s.text)) err({ line: s.line, col: s.col, end: s.col + s.text.length }, `Write  ${s.text.split(/\s/)[0]} X = value`);
  }

  /* pass 4: rules, sections, calls, spelling; in order */
  let section: string | null = null;
  const callStack: string[] = [];

  /** compiles one rule line (from the document, or a function body with its arguments) */
  function compileRule(t: string, col: number, line: number, args: Map<string, Elem[]> | null, callSrc: Src | null): Rule | null {
    const a = findArrow(t);
    if (!a) return null;
    if (a.bad) err({ line, col: col + a.i, end: col + a.i + a.len }, `Write the arrow as  >  (not ${t.slice(a.i, a.i + a.len)})`);
    const before = t.slice(0, a.i);
    let after = t.slice(a.i + a.len);
    const afterCol = col + a.i + a.len;
    // options at the end: @ltr @rtl @repeat
    const opts: Options = { dir: 'sim', repeat: false };
    const om = /(\s+@[A-Za-z-]+)+\s*$/.exec(after);
    if (om) {
      let oc = afterCol + om.index;
      for (const o of om[0].split(/(?=\s+@)/)) {
        const name = o.trim().slice(1).toLowerCase();
        const src = { line, col: oc + o.indexOf('@'), end: oc + o.length };
        if (name === 'ltr') opts.dir = 'ltr'; else if (name === 'rtl') opts.dir = 'rtl'; else if (name === 'repeat') opts.repeat = true;
        else { const sg = suggest(name, ['ltr', 'rtl', 'repeat']); err(src, `Unknown option @${name}.${sg ? ` Did you mean @${sg}?` : ' Options are @ltr, @rtl and @repeat.'}`); }
        oc += o.length;
      }
      after = after.slice(0, om.index);
    }
    // change / environments unless exceptions
    const slashParts = splitTop(after, '/', afterCol);
    if (slashParts.length > 2) { const [, c2] = slashParts[2]; err({ line, col: c2 - 1, end: c2 }, 'A second /: separate several environments with commas'); }
    let [changeText, changeCol] = slashParts[0];
    let envText = slashParts[1]?.[0] ?? '', envCol = slashParts[1]?.[1] ?? 0, excText = '', excCol = 0, hadUnless = false;
    const un = (txt: string, c0: number) => { const m = /(^|\s)unless(\s|$)/.exec(txt); return m ? { head: txt.slice(0, m.index), tail: txt.slice(m.index + m[0].length), tailCol: c0 + m.index + m[0].length } : null; };
    const u1 = un(envText, envCol);
    if (slashParts.length > 1 && u1) { hadUnless = true; excText = u1.tail; excCol = u1.tailCol; envText = u1.head; }
    else if (slashParts.length === 1) { const u2 = un(changeText, changeCol); if (u2) { hadUnless = true; excText = u2.tail; excCol = u2.tailCol; changeText = u2.head; } }
    const targetCol = col;
    const subst = (es: Elem[] | null): Elem[] | null => (es && args ? substitute(es, args, callSrc) : es);
    const target = subst(parseSeq(before, targetCol, line, 'pattern'));
    const change = subst(parseSeq(changeText, changeCol, line, 'change'));
    const envOf = (txt: string, c0: number, what: string) => {
      const out: { left: Elem[]; right: Elem[] }[] = [];
      if (!txt.trim()) {
        if (what === 'environment' && slashParts.length > 1) err({ line, col: c0 - 1, end: c0 + 1 }, 'Nothing after /: write where the change happens, e.g. V_V');
        else if (what !== 'environment' && hadUnless) err({ line, col: Math.max(0, c0 - 7), end: c0 }, 'Nothing after unless: write where the rule doesn’t apply, e.g. unless _i');
        return out;
      }
      for (const [p, pc] of splitTop(txt, ',', c0)) {
        if (!p.trim()) { err({ line, col: pc, end: pc + 1 }, `An empty ${what}`); continue; }
        const es = subst(parseSeq(p, pc, line, 'env'));
        if (!es) continue;
        const foci = es.filter(e => e.t === 'focus');
        const psrc = { line, col: pc + p.length - p.trimStart().length, end: pc + p.trimEnd().length };
        if (foci.length === 0) { err(psrc, `This ${what} has no _: write _ where the target is, e.g. V_V`); continue; }
        if (foci.length > 1) { err(foci[1].src, `Only one _ per ${what}: _ stands for the target. To change two sounds at once, put both in the target (V C V > …)`); continue; }
        const k = es.indexOf(foci[0]);
        const left = es.slice(0, k), right = es.slice(k + 1);
        for (const [side, list] of [['left', left], ['right', right]] as const) list.forEach((e, idx) => { if (e.t === 'bound' && !(side === 'left' ? idx === 0 : idx === list.length - 1)) err(e.src, '# is a word edge: it goes at the outer end of an environment (#_ or _#)'); });
        out.push({ left, right });
      }
      return out;
    };
    const envs = envOf(envText, envCol, 'environment');
    const excs = envOf(excText, excCol, 'exception');
    const tsrc = { line, col: targetCol, end: targetCol + before.trimEnd().length };
    if (!target || !change) return null;
    if (!before.trim()) { err({ line, col, end: col + a.i + a.len }, 'Nothing before the arrow: write the target, or 0 to insert'); return null; }
    if (!changeText.trim()) { err({ line, col: col + a.i, end: col + a.i + a.len + 1 }, 'Nothing after the arrow: write the change, or 0 to delete'); return null; }
    const insertion = target.length === 1 && target[0].t === 'null';
    if (target.some(e => e.t === 'null') && !insertion) { err(tsrc, '0 in the target means insertion: write it alone, 0 > e / C_C'); return null; }
    if (insertion && !envs.length) { err(tsrc, 'An insertion needs an environment: where should it go? e.g. 0 > e / #_sC'); return null; }
    const deletion = change.length === 1 && change[0].t === 'null';
    // what the change can say
    const tgt = insertion ? [] : target;
    for (const e of change) {
      if (e.t === 'ref' && (e.n > tgt.length)) err(e.src, `The target has ${tgt.length} part${tgt.length === 1 ? '' : 's'}: there is no part ${e.n}`);
      if (e.t === 'mod' && e.base.t === 'ref' && e.base.n > tgt.length) err(e.src, `The target has ${tgt.length} part${tgt.length === 1 ? '' : 's'}: there is no part ${e.base.n}`);
    }
    const negNamed = (es: Elem[]) => es.forEach(e => {
      const mx = e.t === 'mx' || e.t === 'mod' ? e.mx : [];
      for (const x of mx) if (x.named && x.v === '-') err(x.src, `-${x.f} doesn’t say what the sound becomes: write the new place or manner, e.g. [+alveolar] or [+fricative]`);
      if (e.t === 'set') e.alts.forEach(negNamed);
    });
    negNamed(change);
    const positional = !deletion && !insertion && change.length === tgt.length;
    if (!deletion) change.forEach((e, k) => {
      if (e.t === 'null' && change.length > 1 && !positional) err(e.src, '0 means nothing: alone after the arrow it deletes the target');
      if (e.t === 'mx' && !positional) err(e.src, tgt.length ? `A feature change needs one target part per change part: the target has ${tgt.length}, the change ${change.length}. Use numbers to refer to target parts, e.g. 1[+long]` : 'Features need a sound to change: insert a sound instead, e.g. 0 > ə');
      if (e.t === 'cls' && e.list?.length === 1) return;   // a class of one sound is that sound
      if (e.t === 'cls' && positional && tgt[k]?.t === 'cls' && (tgt[k] as { name: string }).name === e.name) return;   // C > C: the sound stays
      if ((e.t === 'set' || (e.t === 'cls' && e.list)) && positional) {
        const te = tgt[k], n = e.t === 'set' ? e.alts.length : e.list!.length;
        const tn = te.t === 'set' ? te.alts.length : te.t === 'cls' && te.list ? te.list.length : -1;
        if (tn < 0) err(e.src, te.t === 'cls' ? `${te.name} is defined by features, so it has no order to pair with this list; use a feature change, e.g. [+voice]` : 'A list after the arrow pairs with a list (or a class written as a list of sounds) in the same place before it');
        else if (tn !== n) err(e.src, `This list has ${n} item${n === 1 ? '' : 's'}, the one it pairs with has ${tn}`);
      } else if (e.t === 'set' || e.t === 'cls') {
        if (!positional) err(e.src, 'A list or class after the arrow pairs with one in the same place before it; the target and change need the same number of parts');
        else if (e.t === 'cls' && !e.list) err(e.src, `${e.name} is defined by features: after the arrow, use a feature change such as [+voice] instead`);
      }
      if (e.t === 'cls' && !e.list) return;
      if (e.t === 'gap' || e.t === 'bound' || e.t === 'focus' || e.t === 'opt' || e.t === 'star' || e.t === 'not') err(e.src, 'This belongs in the environment');
    });
    for (const e of tgt) if (e.t === 'ref') err(e.src, 'Numbers refer to the target, after the arrow');
    // an index after the arrow (V1) must be matched before it, in the target or the environment
    const idxs = (es: Elem[], acc: Set<number>) => { for (const e of es) { if (e.t === 'idx') acc.add(e.n); else if (e.t === 'mod') idxs([e.base], acc); else if (e.t === 'set') e.alts.forEach(a2 => idxs(a2, acc)); else if (e.t === 'opt') idxs(e.inner, acc); } };
    const seen = new Set<number>(); idxs(tgt, seen); envs.forEach(en => { idxs(en.left, seen); idxs(en.right, seen); });
    const wanted = new Set<number>(); idxs(change, wanted);
    for (const n of wanted) if (!seen.has(n)) {
      const at = change.find(e => { const s2 = new Set<number>(); idxs([e], s2); return s2.has(n); })!;
      err(at.src, `Index ${n} isn’t matched before the arrow: write it in the target or the environment, e.g. V${n} V${n} > V${n}[+long]`);
    }
    // α-values after the arrow must be set before it
    const greekIn = (es: Elem[], acc: Set<string>) => { for (const e of es) walk(e, acc); };
    const walk = (e: Elem, acc: Set<string>) => {
      if (e.t === 'mx') e.mx.forEach(x => x.greek && acc.add(x.greek));
      else if (e.t === 'mod') { walk(e.base, acc); e.mx.forEach(x => x.greek && acc.add(x.greek)); }
      else if (e.t === 'set') e.alts.forEach(a2 => greekIn(a2, acc));
      else if (e.t === 'opt') greekIn(e.inner, acc);
      else if (e.t === 'star' || e.t === 'not') walk(e.inner, acc);
      else if (e.t === 'cls') greekIn(e.items, acc);
    };
    const bound = new Set<string>(); greekIn(tgt, bound); envs.forEach(en => { greekIn(en.left, bound); greekIn(en.right, bound); });
    const used = new Set<string>(); greekIn(change, used);
    for (const g of used) if (!bound.has(g)) {
      const at = change.find(e => { const s2 = new Set<string>(); walk(e, s2); return s2.has(g); })!;
      const shown = g.includes(':') ? varText(g) : g;
      err(at.src, `${shown} has no value: agreement after the arrow must also appear in the target or environment, e.g. [+nasal] > [=place] / _[=place]`);
    }
    // static warnings: matrices no sound has
    const check = (es: Elem[]) => es.forEach(e => {
      if (e.t === 'mx' && !e.mx.some(x => x.greek)) { if (!inv.possible(expandNamed(e.mx))) err(e.src, `No IPA symbol has all of [${e.mx.map(x => x.v + x.f).join(', ')}], so this never matches`, 'warning'); }
      else if (e.t === 'set') e.alts.forEach(check); else if (e.t === 'opt') check(e.inner); else if (e.t === 'star' || e.t === 'not') check([e.inner]);
    });
    check(tgt); envs.forEach(en => { check(en.left); check(en.right); });
    if (diags.some(d => d.severity === 'error' && d.line === line)) return null;
    return { line, text: t, target: tgt, change: deletion ? [] : change, envs: envs.length ? envs : [{ left: [], right: [] }], excs, opts };
  }

  /** parameters inside function bodies are replaced by the call's arguments */
  function substitute(es: Elem[], args: Map<string, Elem[]>, callSrc: Src | null): Elem[] {
    const out: Elem[] = [];
    for (const e of es) {
      if (e.t === 'param') {
        const v = args.get(e.name);
        if (v) out.push(...v);
        continue;
      }
      if (e.t === 'set') out.push({ ...e, alts: e.alts.map(a => substitute(a, args, callSrc)) });
      else if (e.t === 'opt') out.push({ ...e, inner: substitute(e.inner, args, callSrc) });
      else if (e.t === 'star' || e.t === 'not') { const r = substitute([e.inner], args, callSrc); if (r.length === 1) out.push({ ...e, inner: r[0] }); else if (callSrc) err(callSrc, `The argument for a parameter used with ${e.t === 'star' ? '*' : '!'} must be a single sound, class or matrix`); }
      else if (e.t === 'mod' && e.base.t === 'param') {
        const v = args.get(e.base.name);
        if (v && v.length === 1) out.push({ ...e, base: v[0] });
        else if (callSrc) err(callSrc, `%${e.base.name} is modified by features in the function, so its argument must be a single sound, class or matrix`);
      }
      else out.push(e);
    }
    return out;
  }

  /** runs a statement in order: rule, call, section, spelling */
  function statement(t: string, col: number, line: number, args: Map<string, Elem[]> | null, chain: Step['chain'], callSrc: Src | null) {
    const src = { line, col, end: col + t.length };
    let m: RegExpExecArray | null;
    if (!args && ((m = /^==+\s*(.*?)\s*=*$/.exec(t)) || (m = /^section\s+(.+?)\s*:?\s*$/.exec(t)))) {
      const name = m[1].trim() || `Section ${prog.sections.length + 1}`;
      if (section !== null) prog.steps.push({ kind: 'stage', name: section, line });
      section = name; prog.sections.push({ name, line });
      return;
    }
    if (!args && (m = /^(read|write)\s+(.*)$/.exec(t))) {
      const a = findArrow(m[2]);
      if (!a) { err(src, `Write  ${m[1]} ${m[1] === 'read' ? 'ch > t͡ʃ' : 't͡ʃ > ch'}  : what is written, an arrow, what it becomes`); return; }
      const from = m[2].slice(0, a.i).trim().normalize('NFC'), to = m[2].slice(a.i + a.len).trim().normalize('NFC');
      if (a.bad) { err(src, `Write the arrow as  >  (not ${m[2].slice(a.i, a.i + a.len)})`); return; }
      if (!from) { err(src, 'Nothing before the arrow'); return; }
      (m[1] === 'read' ? prog.read : prog.write).push([from, to === '0' || to === '∅' ? '' : to]);
      return;
    }
    if (/^(feature|symbol|diacritic)\b/.test(t)) { if (args) err(src, 'Declarations go at the top level, not inside a function'); return; }
    const addStatement = (extra: Partial<Rule>) => {
      const rule: Rule = { line, text: t, target: [], change: [], envs: [], excs: [], opts: { dir: 'sim', repeat: false }, ...extra };
      prog.ruleLines.add(line);
      prog.steps.push({ kind: 'rule', rule, label: (chain.length ? chain.map(c => c.label ?? c.name).join(' › ') + ' › ' : '') + t, section, chain });
    };
    if ((m = /^(weight|moras?)\b\s*:?\s*(.*)$/i.exec(t)) && !findArrow(t)) {
      const w = m[2].trim().toLowerCase();
      if (!/^(long|coda|closed|vowels?)$/.test(w)) { err(src, 'Write  weight long  (only long vowels and diphthongs make a heavy syllable) or  weight coda  (closed syllables are heavy too)'); return; }
      addStatement({ weight: w === 'coda' || w === 'closed' ? 'coda' : 'long' });
      return;
    }
    if ((m = /^stress\b\s*(.*)$/.exec(t)) && !findArrow(t)) {
      let body = m[1].trim().toLowerCase().replace(/\s+/g, ' ');
      const PLACE: Record<string, StressPick['place']> = { first: 'first', initial: 'first', second: 'second', last: 'last', final: 'last', penult: 'penult', penultimate: 'penult', antepenult: 'antepenult', antepenultimate: 'antepenult' };
      const help = 'Write  stress first ,  stress penult ,  stress penult if heavy else antepenult ,  stress last heavy else first ,  stress secondary alternate  or  stress clear . See Stress in the reference.';
      const sm = /^secondary (.+)$/.exec(body);
      if (sm) {
        const h = sm[1];
        const how: SecondaryHow | null = /^alternate( both)?$/.test(h) ? 'alternate' : h === 'alternate left' ? 'alternate-left' : h === 'alternate right' ? 'alternate-right'
          : h === 'first' || h === 'initial' ? 'first' : h === 'last' || h === 'final' ? 'last' : h === 'heavy' ? 'heavy' : h === 'clear' || h === 'none' ? 'clear' : null;
        if (!how) { err(src, 'Write  stress secondary alternate  (every second syllable from the main stress; add  left  or  right  for one side),  stress secondary first ,  stress secondary last ,  stress secondary heavy  or  stress secondary clear'); return; }
        addStatement({ stress: { where: 'first', keep: false, secondary: how } });
        return;
      }
      if (body === 'clear' || body === 'none') { addStatement({ stress: { where: 'clear', keep: false } }); return; }
      let keep = false;
      if (/ unless stressed$/.test(body)) { keep = true; body = body.replace(/ unless stressed$/, ''); }
      const picks: StressPick[] = [];
      for (const part of body.split(/ else /)) {
        const pm = /^([a-z]+)( if heavy| heavy)?$/.exec(part.trim());
        const place = pm ? PLACE[pm[1]] : undefined;
        if (!pm || !place) { err(src, help); return; }
        if (pm[2] === ' heavy' && place !== 'first' && place !== 'last') { err(src, `Only  first heavy  and  last heavy  pick a heavy syllable by searching; write  ${pm[1]} if heavy  to stress the ${pm[1]} only when it is heavy`); return; }
        picks.push({ place, heavy: pm[2] === ' if heavy' ? 'if' : pm[2] ? 'find' : undefined });
      }
      if (!picks.length) { err(src, help); return; }
      if (picks.slice(0, -1).some(p => !p.heavy)) err(src, 'Everything after the first choice without a condition is never used: put  else  only after  if heavy  or  heavy ', 'warning');
      addStatement({ stress: { where: picks[0].place, keep, picks } });
      return;
    }
    const cm = /^([a-z][a-z0-9-]*)\s*\((.*)\)\s*$/.exec(t);
    if (cm && !findArrow(t.replace(/\([^)]*\)/g, ''))) {
      const f = prog.funcs.find(x => x.name === cm[1]);
      const nameSrc = { line, col, end: col + cm[1].length };
      if (!f) { const sg = suggest(cm[1], funcNames); err(nameSrc, `Undefined function: ${cm[1]}.${sg ? ` Did you mean ${sg}?` : ' Define it with  func ' + cm[1] + '(…):'}`); return; }
      if (callStack.includes(f.name)) { err(src, `${f.name} calls itself (${[...callStack, f.name].join(' → ')}): functions can’t be recursive`); return; }
      const argText = cm[2];
      const argCol = col + t.indexOf('(') + 1;
      const parts = argText.trim() ? splitTop(argText, ',', argCol) : [];
      if (parts.length !== f.params.length) { err(src, `${f.name} takes ${f.params.length} argument${f.params.length === 1 ? '' : 's'}${f.params.length ? ` (${f.params.map(p => '%' + p).join(', ')})` : ''}, but ${parts.length} ${parts.length === 1 ? 'is' : 'are'} given`); return; }
      const am = new Map<string, Elem[]>();
      // an argument written as a list, {p, t, k}, runs the function once per item, in order
      const lists = new Map<string, { alts: Elem[][]; src: Src }>();
      let bad = false;
      parts.forEach(([p, pc], k) => {
        if (!p.trim()) { err({ line, col: pc, end: pc + 1 }, 'An empty argument'); bad = true; return; }
        const v = parseSeq(p, pc, line, 'arg');
        // inside a function calling another, arguments may use the outer parameters
        const v2 = v && args ? substitute(v, args, callSrc) : v;
        if (!v2) { bad = true; return; }
        const pt = p.trim();
        if (v2.length === 1 && v2[0].t === 'set' && pt.startsWith('{') && matching(pt, 0, '{', '}') === pt.length - 1) lists.set(f.params[k], { alts: v2[0].alts, src: v2[0].src });
        am.set(f.params[k], v2);
      });
      if (bad) return;
      const sizes = [...lists.values()].map(x => x.alts.length);
      if (sizes.some(n => n !== sizes[0])) {
        const [a, b] = [...lists.values()];
        err(b.src, `The lists in this call have ${a.alts.length} and ${b.alts.length} items: lists in one call are taken item by item together, so they need the same length`);
        return;
      }
      const rounds = lists.size ? sizes[0] : 1;
      const here = { line, col, end: col + t.length };
      callStack.push(f.name);
      const saved: Set<string> | null = params; params = new Set(f.params);
      for (let r = 0; r < rounds; r++) {
        const round = new Map(am);
        for (const [name, l] of lists) round.set(name, l.alts[r]);
        const what = lists.size ? `${f.name}(${f.params.map(q => { const l = lists.get(q); return l ? itemText(l.alts[r]) : '%' + q; }).join(', ')})` : f.name;
        for (const b of f.body) statement(b.text, b.col, b.line, round, [...chain, { name: f.name, line, label: what }], callSrc ?? here);
      }
      params = saved;
      callStack.pop();
      return;
    }
    if (cm) { /* a rule that happens to look like a call: fall through */ }
    if (findArrow(t)) {
      const before = diags.length;
      const r = compileRule(t, col, line, args, callSrc);
      // errors inside a function body, found with these arguments, are shown at the call too
      if (args && callSrc && diags.slice(before).some(d => d.severity === 'error')) {
        const first = diags.slice(before).find(d => d.severity === 'error')!;
        if (first.line !== callSrc.line) err(callSrc, `In ${chain.at(-1)?.name} (line ${line}): ${first.msg}`);
      }
      if (r) {
        prog.ruleLines.add(line);
        const label = (chain.length ? chain.map(c => c.label ?? c.name).join(' › ') + ' › ' : '') + t;
        prog.steps.push({ kind: 'rule', rule: r, label, section, chain });
      }
      return;
    }
    // not a statement
    const word = t.split(/[\s(]/)[0];
    const kw = suggest(word, ['class', 'let', 'func', 'feature', 'symbol', 'diacritic', 'read', 'write', 'section', 'stress', 'weight']);
    const fn = suggest(word, funcNames);
    err(src, kw && word.length > 2 ? `Unknown keyword “${word}”. Did you mean ${kw}?` : fn ? `Not a rule. Did you mean to call ${fn}(…)?` : 'Not a rule: write  target > change / environment  (e.g. p > b / V_V), or a declaration such as  class Name = …');
  }

  for (const s of top) {
    if (/^(feature|symbol|diacritic)\b/.test(s.text)) continue;
    statement(s.text, s.col, s.line, null, [], null);
  }
  if (section !== null) prog.steps.push({ kind: 'stage', name: section, line: lines.length });
  // body lines of functions never called still get checked
  for (const f of prog.funcs) {
    const called = prog.steps.some(st => st.kind === 'rule' && st.chain.some(c => c.name === f.name));
    if (called || !f.params.length) {
      if (!called) {
        // check the body once with no arguments
        const saved: Set<string> | null = params; params = new Set(f.params);
        const n0 = prog.steps.length, r0 = new Set(prog.ruleLines);
        callStack.push(f.name);
        for (const b of f.body) statement(b.text, b.col, b.line, new Map(), [{ name: f.name, line: f.line }], null);
        callStack.pop();
        prog.steps.splice(n0); prog.ruleLines = new Set([...r0, ...prog.ruleLines]);
        params = saved;
        err({ line: f.line, col: 0, end: 4 + f.name.length + 1 }, `${f.name} is never called`, 'info');
      }
      continue;
    }
    // parameters: check syntax only
    const saved: Set<string> | null = params; params = new Set(f.params);
    for (const b of f.body) {
      if (findArrow(b.text)) {
        const a = findArrow(b.text)!;
        parseSeq(b.text.slice(0, a.i), b.col, b.line, 'pattern');
      }
    }
    params = saved;
    err({ line: f.line, col: 0, end: 4 + f.name.length + 1 }, `${f.name} is never called`, 'info');
  }
  // dedupe diagnostics
  const seen = new Set<string>();
  prog.diagnostics = diags.filter(d => { const k = `${d.line}:${d.col}:${d.msg}`; if (seen.has(k)) return false; seen.add(k); return true; }).sort((a, b) => a.line - b.line || a.col - b.col);
  prog.ok = !prog.diagnostics.some(d => d.severity === 'error');
  return prog;
}

/* ───────────── matching ───────────── */

/** [+velar, +voice] as plain features, for checks that need them (a name with − is left out) */
export const expandNamed = (mx: MxEntry[]): MxEntry[] => mx.flatMap(x => {
  if (!x.named) return [x];
  if (x.v === '-') return [];
  return (Object.entries(namedFeature(x.f)!.match!) as [string, Val][]).filter(([, v]) => v !== '0').map(([f, v]) => ({ f, v: v as '+' | '-', src: x.src }));
});
const satisfies = (b: Bundle, spec: Partial<Bundle>) => Object.entries(spec).every(([f, v]) => (b[f] ?? '0') === v);
export const matchesMx = (b: Bundle, mx: MxEntry[], bind?: Map<string, Val>): boolean => {
  for (const x of mx) {
    if (x.named) { if (satisfies(b, namedFeature(x.f)!.match!) !== (x.v === '+')) return false; continue; }
    const v = b[x.f] ?? '0';
    if (x.greek) {
      // α agrees in any value, including “not specified” (p has no [anterior], so neither does a nasal agreeing with it)
      const want = bind?.get(x.greek);
      if (want) { const need = want === '0' ? '0' : x.v === '+' ? want : want === '+' ? '-' : '+'; if (v !== need) return false; }
    } else if (v === '0' || v !== x.v) return false;
  }
  return true;
};
/** binds the α-values of a matrix to a segment; null if it doesn't match */
function bindMx(seg: Segment, mx: MxEntry[], bind: Map<string, Val>): Map<string, Val> | null {
  if (!seg.feats || !matchesMx(seg.feats, mx, bind)) return null;
  let out = bind;
  for (const x of mx) if (x.greek) {
    const v = (seg.feats[x.f] ?? '0') as Val;
    const val: Val = v === '0' ? '0' : x.v === '+' ? v : v === '+' ? '-' : '+';
    const had = out.get(x.greek);
    // a letter used twice in one matrix must agree with itself: [αanterior, αdistributed] needs both the same
    if (had !== undefined) { if (had !== val) return null; continue; }
    if (out === bind) out = new Map(bind);
    out.set(x.greek, val);
  }
  return out;
}
/** does one segment match a single-sound element? returns the bindings (and the list index for ordered classes) */
function matchOne(e: Elem, seg: Segment, bind: Map<string, Val>): { bind: Map<string, Val>; alt: number } | null {
  if (seg.kind !== 'seg') return null;
  switch (e.t) {
    case 'seg': return segKey(e.seg) === segKey(seg) ? { bind, alt: 0 } : null;
    case 'mx': { const b = bindMx(seg, e.mx, bind); return b ? { bind: b, alt: 0 } : null; }
    case 'cls': {
      for (let k = 0; k < e.items.length; k++) { const r = matchOne(e.items[k], seg, bind); if (r) return { bind: r.bind, alt: k }; }
      return null;
    }
    case 'mod': {
      const r = matchOne(e.base, seg, bind); if (!r) return null;
      const b = bindMx(seg, e.mx, r.bind); return b ? { bind: b, alt: r.alt } : null;
    }
    case 'not': return matchOne(e.inner, seg, bind) ? null : { bind, alt: 0 };
    default: return null;
  }
}

interface Cap { s: number; e: number; alt: number }
/** one single-sound element against one segment, including indices (V1) */
function step1(e: Elem, seg: Segment, st: { bind: Map<string, Val>; same: Map<number, Segment> }): { bind: Map<string, Val>; same: Map<number, Segment>; alt: number } | null {
  if (e.t === 'idx') {
    const r = step1(e.inner, seg, st); if (!r) return null;
    const had = r.same.get(e.n);
    if (had) return segKey(had) === segKey(seg) ? r : null;
    return { ...r, same: new Map(r.same).set(e.n, seg) };
  }
  if (e.t === 'mod' && e.base.t === 'idx') {
    const r = step1(e.base, seg, st); if (!r) return null;
    const b = matchOne({ t: 'mx', mx: e.mx, src: e.src }, seg, r.bind); return b ? { ...r, bind: b.bind } : null;
  }
  const r = matchOne(e, seg, st.bind);
  return r ? { bind: r.bind, same: st.same, alt: r.alt } : null;
}
interface State { bind: Map<string, Val>; caps: Cap[]; same: Map<number, Segment> }

class Matcher {
  constructor(public segs: Segment[]) {}
  /** the next non-suprasegmental position at or after p */
  skip(p: number) { while (p < this.segs.length && this.segs[p].kind === 'supra') p++; return p; }
  leftEdge(p: number) { let j = p - 1; while (j >= 0 && this.segs[j].kind === 'supra') j--; return j < 0 || this.segs[j].kind === 'space'; }
  rightEdge(p: number) { const k = this.skip(p); return k >= this.segs.length || this.segs[k].kind === 'space'; }

  /** matches elements es[k..] from position p; calls done with the end position and state; returns true when done accepts */
  m(es: Elem[], k: number, p: number, st: State, done: (p: number, st: State) => boolean): boolean {
    if (k === es.length) return done(p, st);
    const e = es[k];
    const next = (p2: number, st2: State) => this.m(es, k + 1, p2, st2, done);
    switch (e.t) {
      case 'bound': return (this.leftEdge(p) || this.rightEdge(p)) && next(p, st);
      case 'gap': {
        // any number of sounds within the word, fewest first
        for (let q = p; q <= this.segs.length; q++) {
          if (q > p && this.segs[q - 1].kind === 'space') break;
          if (next(q, st)) return true;
        }
        return false;
      }
      case 'opt': return this.m(e.inner, 0, p, st, (p2, st2) => next(p2, st2)) || next(p, st);
      case 'star': {
        const go = (q: number, s2: State, n: number): boolean => {
          if (n < 50) { const q0 = this.skip(q); if (q0 < this.segs.length) { const r = step1(e.inner, this.segs[q0], s2); if (r && go(q0 + 1, { ...s2, bind: r.bind, same: r.same }, n + 1)) return true; } }
          return next(q, s2);
        };
        return go(p, st, 0);
      }
      case 'set': {
        // longest alternative first
        const order = e.alts.map((a, i) => i).sort((a, b) => e.alts[b].length - e.alts[a].length);
        for (const ai of order) {
          const alt = e.alts[ai];
          if (alt.length === 1 && alt[0].t === 'null') { if (next(p, st)) return true; continue; }
          if (this.m(alt, 0, p, st, (p2, st2) => next(p2, st2))) return true;
        }
        return false;
      }
      case 'seg': if (e.seg.kind === 'supra') { return p < this.segs.length && this.segs[p].kind === 'supra' && this.segs[p].base === e.seg.base && next(p + 1, st); } // fallthrough
      // eslint-disable-next-line no-fallthrough
      case 'mx': case 'cls': case 'mod': case 'not': case 'idx': {
        const q = this.skip(p);
        if (q >= this.segs.length) return false;
        const r = step1(e, this.segs[q], st);
        return !!r && next(q + 1, { ...st, bind: r.bind, same: r.same });
      }
      default: return false;
    }
  }

  /** matches the target as captured parts: each part records its span and which list item matched */
  target(tg: Elem[], k: number, p: number, st: State, done: (p: number, st: State) => boolean): boolean {
    if (k === tg.length) return done(p, st);
    const e = tg[k];
    const start = this.skip(p);
    if (e.t === 'set') {
      const order = e.alts.map((a, i) => i).sort((a, b) => e.alts[b].length - e.alts[a].length);
      for (const ai of order) {
        if (this.m(e.alts[ai], 0, p, st, (p2, st2) => this.target(tg, k + 1, p2, { ...st2, caps: [...st2.caps, { s: start, e: p2, alt: ai }] }, done))) return true;
      }
      return false;
    }
    if (start >= this.segs.length) return false;
    if (e.t === 'seg' && e.seg.kind === 'supra') return false;
    const r = step1(e, this.segs[start], st);
    if (!r) return false;
    return this.target(tg, k + 1, start + 1, { bind: r.bind, same: r.same, caps: [...st.caps, { s: start, e: start + 1, alt: r.alt }] }, done);
  }

  /** finds the target starting at segment i (or inserting at position i) in one of the environments, and not in an exception */
  at(rule: Rule, i: number): { st: State; end: number } | null {
    const insertion = rule.target.length === 0;
    if (!insertion) { const seg = this.segs[i]; if (!seg || seg.kind !== 'seg') return null; }
    for (const env of rule.envs) {
      const res = this.withEnv(rule.target, env, i, insertion, null);
      if (!res) continue;
      if (rule.excs.some(x => this.withEnv(rule.target, x, i, insertion, res.end))) continue;
      return res;
    }
    return null;
  }
  private withEnv(tg: Elem[], env: { left: Elem[]; right: Elem[] }, i: number, insertion: boolean, mustEnd: number | null): { st: State; end: number } | null {
    let found: { st: State; end: number } | null = null;
    const afterLeft = (p: number, st: State) => {
      if (insertion ? p !== i : this.skip(p) !== i) return false;
      return this.target(tg, 0, insertion ? p : i, st, (pe, st2) => {
        if (mustEnd !== null && pe !== mustEnd) return false;
        return this.m(env.right, 0, pe, st2, (_p, st3) => { found = { st: st3, end: pe }; return true; });
      });
    };
    const empty: State = { bind: new Map(), caps: [], same: new Map() };
    if (!env.left.length) { this.m([], 0, i, empty, afterLeft); return found; }
    for (let s = i; s >= 0; s--) {
      if (this.m(env.left, 0, s, empty, afterLeft)) return found;
    }
    return null;
  }
}

/* ───────────── changing ───────────── */

/** keeps a changed bundle coherent: values a change implies for features it doesn't mention
    (a vowel made [+back] is no longer [+front]; a consonant made [+nasal] is a sonorant stop) */
export function imply(t: Bundle, changed: Set<string>, was: Bundle) {
  const set = (f: string, v: Val) => { if (!changed.has(f) && (t[f] ?? '0') !== '0') t[f] = v; };
  const setAny = (f: string, v: Val) => { if (!changed.has(f)) t[f] = v; };
  const on = (f: string) => changed.has(f) && t[f] === '+';
  const off = (f: string) => changed.has(f) && t[f] === '-';
  for (const tn of TONES) if (on(tn)) for (const o of TONES) if (o !== tn) setAny(o, '-');
  if (on('high')) set('low', '-');
  if (on('low')) set('high', '-');
  if (on('front')) set('back', '-');
  if (on('back')) set('front', '-');
  if (t.syllabic === '+' || t.consonantal === '-') { if (changed.has('round')) set('labial', t.round); }
  if (on('round') && t.consonantal === '+') setAny('labial', '+');
  // delabializing kʷ tʷ: the lips came with the rounding (a labial such as pʷ keeps its lips)
  if (off('round') && t.consonantal === '+' && t.syllabic !== '+' && (t.dorsal === '+' || t.coronal === '+') && t.labiodental !== '+' && was.round === '+') setAny('labial', '-');
  if (on('spread')) set('constricted', '-');
  if (on('constricted')) set('spread', '-');
  if (on('tap')) set('trill', '-');
  if (on('trill')) set('tap', '-');
  if (t.consonantal === '+' && t.syllabic !== '+') {
    if (on('nasal')) { set('sonorant', '+'); set('continuant', '-'); set('approximant', '-'); set('strident', '-'); set('delayed', '-'); set('lateral', '-'); }
    if (off('nasal') && was.nasal === '+' && was.sonorant === '+') set('sonorant', '-');
    if (on('continuant')) { set('delayed', '-'); if (t.sonorant === '+' && t.nasal === '+') { set('nasal', '-'); } }
    if (on('delayed')) { set('continuant', '-'); if (t.coronal === '+' && !changed.has('strident')) t.strident = '+'; }
    if (off('sonorant')) { set('approximant', '-'); set('nasal', '-'); }
    if (on('coronal') && (t.anterior ?? '0') === '0') { t.anterior = '+'; t.distributed = '-'; }
    if (off('coronal')) { t.anterior = '0'; t.distributed = '0'; }
    if (on('dorsal') && t.high === '-' && t.back === '-' && t.front === '-') { set('high', '+'); set('back', '+'); }
    if (on('labial')) { /* p t k: labial adds lips */ }
  }
  if (changed.has('voice') && t.voice === '-' && t.sonorant === '+' && t.syllabic === '+') { /* voiceless vowel: a diacritic */ }
}

export interface RunWarning { line: number; msg: string }

function applyMx(inv: Inventory, seg: Segment, mx: MxEntry[], bind: Map<string, Val>, warn: (m: string) => void): Segment {
  if (seg.kind !== 'seg') return seg;
  if (!seg.feats) { warn(`“${segText(seg)}” has no known features, so [${mxText(mx)}] left it unchanged`); return seg; }
  const t: Bundle = { ...seg.feats };
  const changed = new Set<string>();
  for (const x of mx) {
    if (x.named) {
      if (x.v === '-') continue;   // reported when the rule is read
      for (const [f, v] of Object.entries(namedFeature(x.f)!.set!) as [string, Val][]) { t[f] = v; changed.add(f); }
      continue;
    }
    let v: Val = x.v;
    if (x.greek) { const b = bind.get(x.greek); if (!b) continue; v = b === '0' ? '0' : x.v === '+' ? b : b === '+' ? '-' : '+'; }
    t[x.f] = v; changed.add(x.f);
  }
  // weight follows from the word
  for (const f of ['heavy', 'closed', 'coda']) if (changed.has(f)) { warn(`[${f}] follows from the syllable: change [+long], or add or remove a consonant, instead`); t[f] = seg.feats[f]; changed.delete(f); }
  // [stress] and [secondary] are not part of the sound: they move the ˈ and ˌ marks, after the rule
  let mark: StressMark | undefined;
  if (changed.has('stress') || changed.has('secondary')) {
    if (seg.feats.syllabic !== '+') warn(`${segText(seg)} is not a vowel, so it can’t carry stress`);
    else if (changed.has('stress') && t.stress !== seg.feats.stress) mark = t.stress === '+' ? '+' : '-';
    else if (changed.has('secondary') && t.secondary !== seg.feats.secondary) mark = t.secondary === '+' ? '2+' : '2-';
    t.stress = seg.feats.stress; t.secondary = seg.feats.secondary; changed.delete('stress'); changed.delete('secondary');
    if (!changed.size) return mark ? { ...seg, stressMark: mark } : seg;
  }
  imply(t, changed, seg.feats);
  const built = inv.build(t, seg, changed);
  const r = mark ? { ...built, seg: { ...built.seg, stressMark: mark } } : built;
  if (!r.exact) warn(`No IPA symbol has exactly the features of ${segText(seg)} with [${mxText(mx)}]; the closest, ${segText(r.seg)}, was used`);
  return r.seg;
}

/** what one part of the change produces; k is the target part it stands for (null when the change is not part by part) */
function producePart(inv: Inventory, e: Elem, k: number | null, segs: Segment[], st: State, warn: (m: string) => void): Segment[] {
  const caps = st.caps;
  const partSegs = (c: Cap | undefined) => (c ? segs.slice(c.s, c.e).filter(x => x.kind === 'seg') : []);
  const modify = (list: Segment[], mx: MxEntry[]) => list.map(x => applyMx(inv, x, mx, st.bind, warn));
  const literal = (es: Elem[]): Segment[] => es.flatMap(x => (x.t === 'seg' ? [x.seg] : x.t === 'mod' && x.base.t === 'seg' ? modify([x.base.seg], x.mx) : []));
  switch (e.t) {
    case 'null': return [];
    case 'seg': return [e.seg];
    case 'mx': return k === null ? [] : modify(partSegs(caps[k]), e.mx);
    case 'ref': return partSegs(caps[e.n - 1]);
    case 'idx': { const sg = st.same.get(e.n); return sg ? [sg] : []; }
    case 'set': return k === null ? [] : literal(e.alts[caps[k]?.alt ?? 0] ?? []);
    case 'cls': return e.list?.length === 1 ? [e.list[0]] : k === null ? [] : !e.list ? partSegs(caps[k]) : [e.list[caps[k]?.alt ?? 0]].filter(Boolean);
    case 'mod': {
      if (e.base.t === 'ref') return modify(partSegs(caps[e.base.n - 1]), e.mx);
      if (e.base.t === 'idx') { const sg = st.same.get(e.base.n); return sg ? modify([sg], e.mx) : []; }
      return modify(producePart(inv, e.base, k, segs, st, warn), e.mx);
    }
    default: return [];
  }
}
/** what the change produces for one match, as a whole (insertion, deletion, or a change of a different length) */
function produce(inv: Inventory, rule: Rule, segs: Segment[], st: State, warn: (m: string) => void): Segment[] {
  if (!rule.target.length) return rule.change.flatMap(e => producePart(inv, e, null, segs, st, warn));
  if (!rule.change.length) return [];
  return rule.change.flatMap(e => producePart(inv, e, null, segs, st, warn));
}

/** the word with one match replaced; suprasegmentals inside the target stay in place */
function splice(segs: Segment[], st: State, start: number, end: number, rep: Segment[], positional: boolean, parts: Segment[][] | null): Segment[] {
  const before = segs.slice(0, start), after = segs.slice(end);
  if (positional && parts) {
    const mid: Segment[] = [];
    st.caps.forEach((c, k) => {
      const prevEnd = k === 0 ? start : st.caps[k - 1].e;
      mid.push(...segs.slice(prevEnd, c.s).filter(s => s.kind === 'supra'));
      mid.push(...parts[k]);
    });
    return [...before, ...mid, ...after];
  }
  const supra = segs.slice(start, end).filter(s => s.kind === 'supra');
  return [...before, ...supra, ...rep, ...after];
}

/* ───────────── stress and syllable weight ───────────── */

export type Weight = 'long' | 'coda';
export interface RunCtx { weight: Weight }
const isVowel = (s: Segment) => s.kind === 'seg' && s.feats?.syllabic === '+';
const isStressMark = (s: Segment, ch?: string) => s.kind === 'supra' && (ch ? s.base === ch : s.base === 'ˈ' || s.base === 'ˌ');
const wordOf = (segs: Segment[], i: number): [number, number] => {
  let a = i, b = i;
  while (a > 0 && segs[a - 1].kind !== 'space') a--;
  while (b < segs.length && segs[b].kind !== 'space') b++;
  return [a, b];
};
/** where a stress mark goes before the vowel at v: before its onset (one consonant, or an obstruent and a liquid or glide) */
function onsetStart(segs: Segment[], v: number): number {
  const [a] = wordOf(segs, v);
  let k = v - 1;
  const cons: number[] = [];
  while (k >= a && segs[k].kind === 'seg' && !isVowel(segs[k])) { cons.push(k); k--; }
  if (k >= a && segs[k].kind === 'supra') return k + 1;          // a written boundary: right after it
  if (k < a) return a;                                            // the start of the word: the whole cluster
  if (!cons.length) return v;
  const near = segs[cons[0]], far = cons[1] !== undefined ? segs[cons[1]] : null;
  const liquid = near.feats?.sonorant === '+' && near.feats?.nasal !== '+';
  return far && far.feats?.sonorant === '-' && liquid ? cons[1] : cons[0];
}
/** the vowels of the word a..b in closed syllables, and in heavy (two-mora) ones: a long vowel, a diphthong, and with  weight coda  a closed syllable */
function syllables(segs: Segment[], a: number, b: number, weight: Weight): { heavy: Set<number>; closed: Set<number>; codas: Set<number> } {
  const nuclei: number[] = [];
  for (let k = a; k < b; k++) if (isVowel(segs[k])) nuclei.push(k);
  const heavy = new Set<number>(), closed = new Set<number>(), codas = new Set<number>();
  nuclei.forEach((v, j) => {
    let hv = segs[v].feats?.long === '+';
    const end = j + 1 < nuclei.length ? onsetStart(segs, nuclei[j + 1]) : b;
    for (let k = v + 1; k < end; k++) if (segs[k].kind === 'seg') codas.add(k);
    let coda = segs.slice(v + 1, end).filter(x => x.kind === 'seg');
    if (coda[0]?.feats?.consonantal === '-' && coda[0].feats.sonorant === '+' && coda[0].feats.syllabic !== '+') { hv = true; coda = coda.slice(1); }   // a diphthong: ai, au, ai̯
    if (coda.length) closed.add(v);
    if (weight === 'coda' && coda.length) hv = true;
    if (hv) heavy.add(v);
  });
  return { heavy, closed, codas };
}
const heavyNuclei = (segs: Segment[], a: number, b: number, weight: Weight) => syllables(segs, a, b, weight).heavy;
/** each vowel's [stress] (after ˈ), [secondary] (after ˌ) and [heavy], within its word */
export function markStress(segs: Segment[], weight: Weight = 'long'): Segment[] {
  // a stress mark with only consonants before it in its word goes to the start of the word (sˈkwira → ˈskwira)
  for (let k = 0; k < segs.length; k++) {
    if (!isStressMark(segs[k])) continue;
    let a = k;
    while (a > 0 && segs[a - 1].kind === 'seg' && !isVowel(segs[a - 1])) a--;
    if (a < k && (a === 0 || segs[a - 1].kind === 'space')) segs = [...segs.slice(0, a), segs[k], ...segs.slice(a, k), ...segs.slice(k + 1)];
  }
  const heavy = new Set<number>(), closed = new Set<number>(), codas = new Set<number>();
  for (let i = 0; i < segs.length;) { const [a, b] = wordOf(segs, i); const sy = syllables(segs, a, b, weight); sy.heavy.forEach(v => heavy.add(v)); sy.closed.forEach(v => closed.add(v)); sy.codas.forEach(v => codas.add(v)); i = b + 1; }
  let pending: string | null = null;
  return segs.map((s, k) => {
    if (s.kind === 'space') { pending = null; return s; }
    if (s.kind === 'supra') { if (isStressMark(s)) pending = s.base; return s; }
    if (!s.feats) return s;
    if (s.feats.syllabic !== '+') { const cd: Val = codas.has(k) ? '+' : '-'; return s.feats.coda === cd ? s : { ...s, feats: { ...s.feats, coda: cd } }; }
    const st: Val = pending === 'ˈ' ? '+' : '-', sec: Val = pending === 'ˌ' ? '+' : '-', hv: Val = heavy.has(k) ? '+' : '-', cl: Val = closed.has(k) ? '+' : '-';
    pending = null;
    if (s.feats.stress === st && s.feats.secondary === sec && s.feats.heavy === hv && s.feats.closed === cl) return s;
    return { ...s, feats: { ...s.feats, stress: st, secondary: sec, heavy: hv, closed: cl } };
  });
}
const STRESS: Segment = { kind: 'supra', base: 'ˈ', marks: [], feats: null };
const SECONDARY: Segment = { kind: 'supra', base: 'ˌ', marks: [], feats: null };
const DOT: Segment = { kind: 'supra', base: '.', marks: [], feats: null };
/** removes the marks ch of the word around i (a mark inside a syllabified word becomes a break) */
function unstressWord(segs: Segment[], i: number, ch = 'ˈ'): Segment[] {
  const [a, b] = wordOf(segs, i);
  const dotted = segs.slice(a, b).some(s => s.kind === 'supra' && s.base === '.');
  const out: Segment[] = [];
  segs.forEach((s, k) => {
    if (k >= a && k < b && isStressMark(s, ch)) {
      const prev = out[out.length - 1], next = segs[k + 1];
      if (dotted && k > a && !(prev?.kind === 'supra') && !(next?.kind === 'supra')) out.push(DOT);
      return;
    }
    out.push(s);
  });
  return out;
}
/** the stress mark that belongs to the vowel at v: the nearest ˈ or ˌ before it with no vowel between, or -1 */
function governing(segs: Segment[], v: number): number {
  let k = v - 1;
  while (k >= 0 && segs[k].kind !== 'space' && !isStressMark(segs[k]) && !isVowel(segs[k])) k--;
  return k >= 0 && isStressMark(segs[k]) ? k : -1;
}
/** puts ˈ (removing the word's other primary stress) or ˌ on the vowel at v, replacing the mark it had */
function placeMark(segs: Segment[], v: number, ch: 'ˈ' | 'ˌ'): Segment[] {
  const target = segs[v];
  let out = ch === 'ˈ' ? unstressWord(segs, v) : segs;
  const g = governing(out, out.indexOf(target));
  if (g >= 0) out = [...out.slice(0, g), ...out.slice(g + 1)];
  const at = onsetStart(out, out.indexOf(target));
  const mark = ch === 'ˈ' ? STRESS : SECONDARY;
  if (at > 0 && out[at - 1].kind === 'supra' && out[at - 1].base === '.') return [...out.slice(0, at - 1), mark, ...out.slice(at)];
  return [...out.slice(0, at), mark, ...out.slice(at)];
}
/** after a rule that changed [stress] or [secondary]: move the marks it asked for */
function resolveStress(segs: Segment[], weight: Weight): Segment[] {
  let out = segs;
  for (;;) {
    const v = out.findIndex(s => s.stressMark);
    if (v < 0) break;
    const want = out[v].stressMark!;
    out = [...out.slice(0, v), { ...out[v], stressMark: undefined }, ...out.slice(v + 1)];
    if (want === '+') out = placeMark(out, v, 'ˈ');
    else if (want === '2+') out = placeMark(out, v, 'ˌ');
    else {
      const g = governing(out, v);
      if (g >= 0 && out[g].base === (want === '-' ? 'ˈ' : 'ˌ')) out = [...out.slice(0, g), ...out.slice(g + 1)];
    }
  }
  return markStress(out, weight);
}

export type StressPlace = 'first' | 'second' | 'last' | 'penult' | 'antepenult' | 'clear';
/** one choice in  stress penult if heavy else antepenult : a place, only if heavy ('if'), or the first/last heavy syllable ('find') */
export interface StressPick { place: Exclude<StressPlace, 'clear'>; heavy?: 'if' | 'find' }
export type SecondaryHow = 'alternate' | 'alternate-left' | 'alternate-right' | 'first' | 'last' | 'heavy' | 'clear';
export interface StressSpec { where: StressPlace; keep: boolean; picks?: StressPick[]; secondary?: SecondaryHow }

function choose(nuclei: number[], heavy: Set<number>, picks: StressPick[]): number {
  const n = nuclei.length;
  const at = (p: StressPick['place']) => p === 'first' ? 0 : p === 'second' ? Math.min(1, n - 1) : p === 'last' ? n - 1 : p === 'penult' ? Math.max(0, n - 2) : Math.max(0, n - 3);
  for (const p of picks) {
    if (p.heavy === 'find') {
      const order = [...Array(n).keys()];
      if (p.place === 'last') order.reverse();
      const j = order.find(x => heavy.has(nuclei[x]));
      if (j !== undefined) return j;
      continue;
    }
    const j = at(p.place);
    if (p.heavy === 'if' && !heavy.has(nuclei[j])) continue;
    return j;
  }
  return -1;
}
/** stress first, stress penult if heavy else antepenult, stress secondary alternate …: on every word */
function assignStress(segs: Segment[], spec: StressSpec, weight: Weight): Segment[] {
  let out = segs;
  let i = 0;
  while (i < out.length) {
    const [a, b] = wordOf(out, i);
    const nuclei: number[] = [];
    for (let k = a; k < b; k++) if (isVowel(out[k])) nuclei.push(k);
    const has = out.slice(a, b).some(s => isStressMark(s, 'ˈ'));
    let next = out;
    if (spec.secondary === 'clear') next = unstressWord(out, a, 'ˌ');
    else if (spec.secondary) {
      const n = nuclei.length;
      const p = nuclei.findIndex(v => { const g = governing(out, v); return g >= 0 && out[g].base === 'ˈ'; });
      const heavy = heavyNuclei(out, a, b, weight);
      const want = [...Array(n).keys()].filter(j => {
        if (j === p) return false;
        switch (spec.secondary) {
          case 'alternate': return p >= 0 && Math.abs(j - p) % 2 === 0;
          case 'alternate-left': return p >= 0 && j < p && (p - j) % 2 === 0;
          case 'alternate-right': return p >= 0 && j > p && (j - p) % 2 === 0;
          case 'first': return j === 0 && (p < 0 || p > 1);
          case 'last': return j === n - 1 && (p < 0 || p < n - 2);
          case 'heavy': return heavy.has(nuclei[j]);
          default: return false;
        }
      });
      for (const j of want.reverse()) if (governing(next, nuclei[j]) < 0) next = placeMark(next, nuclei[j], 'ˌ');
    } else if (spec.where === 'clear') { if (has) next = unstressWord(out, a); }
    else if (nuclei.length && !(spec.keep && has)) {
      const j = choose(nuclei, heavyNuclei(out, a, b, weight), spec.picks ?? [{ place: spec.where }]);
      if (j >= 0) next = placeMark(out, nuclei[j], 'ˈ');
    }
    i = b + (next.length - out.length) + 1;
    out = next;
  }
  return markStress(out, weight);
}

/** applies one rule to a word; ctx carries settings such as syllable weight from one rule to the next */
export function applyRule(inv: Inventory, rule: Rule, word: Segment[], warn: (m: string) => void, ctx: RunCtx = { weight: 'long' }): Segment[] {
  if (rule.weight) { ctx.weight = rule.weight; return markStress(word, ctx.weight); }
  if (rule.stress) return assignStress(word, rule.stress, ctx.weight);
  const res = applyRuleInner(inv, rule, word, warn);
  return res.some(s => s.stressMark) ? resolveStress(res, ctx.weight) : markStress(res, ctx.weight);
}
function applyRuleInner(inv: Inventory, rule: Rule, word: Segment[], warn: (m: string) => void): Segment[] {
  const once = (segs: Segment[]): Segment[] => {
    const mt = new Matcher(segs);
    const insertion = !rule.target.length;
    const positional = !!rule.change.length && rule.change.length === rule.target.length;
    const partsOf = (st: State, on: Segment[]): Segment[][] => rule.change.map((e, k) => producePart(inv, e, k, on, st, warn));
    if (rule.opts.dir === 'sim') {
      const edits: { s: number; e: number; st: State }[] = [];
      for (let i = 0; i <= segs.length;) {
        const r = mt.at(rule, i);
        if (r) {
          edits.push({ s: i, e: insertion ? i : r.end, st: r.st });
          i = insertion ? i + 1 : Math.max(r.end, i + 1);
        } else i++;
      }
      if (!edits.length) return segs;
      let out: Segment[] = [], last = 0;
      for (const ed of edits) {
        out = out.concat(segs.slice(last, ed.s));
        const parts = positional ? partsOf(ed.st, segs) : null;
        const rep = positional ? [] : produce(inv, rule, segs, ed.st, warn);
        // the replacement for this match alone (the word up to its end, spliced, from its start)
        const mid = splice(segs.slice(0, ed.e), ed.st, ed.s, ed.e, rep, positional, parts).slice(ed.s);
        out = out.concat(mid);
        last = ed.e;
      }
      return out.concat(segs.slice(last));
    }
    // left to right (or right to left), each change seen by the next match
    let cur = segs;
    const ltr = rule.opts.dir === 'ltr';
    let guard = 0;
    for (let i = ltr ? 0 : cur.length; ltr ? i <= cur.length : i >= 0; guard++) {
      if (guard > 5000) { warn('Stopped after 5000 changes'); break; }
      const m2 = new Matcher(cur);
      const r = m2.at(rule, i);
      if (!r) { i += ltr ? 1 : -1; continue; }
      const parts = positional ? partsOf(r.st, cur) : null;
      const rep = positional ? [] : produce(inv, rule, cur, r.st, warn);
      const end = insertion ? i : r.end;
      const next = splice(cur, r.st, i, end, rep, positional, parts);
      const grown = next.length - cur.length;
      cur = next;
      i = ltr ? Math.max(end + grown, i + 1) : i - 1;
    }
    return cur;
  };
  if (!rule.opts.repeat) return once(word);
  let cur = word;
  for (let n = 0; n < 100; n++) {
    const next = once(cur);
    if (wordText(next) === wordText(cur)) return next;
    cur = next;
  }
  warn('@repeat stopped after 100 rounds: the rule keeps changing the word');
  return cur;
}

/* ───────────── running ───────────── */

export interface TraceRow { line: number; label: string; before: string; after: string; section: string | null }
export interface RunResult { input: string; output: string; spelled: string; stages: { name: string; form: string }[]; trace: TraceRow[]; warnings: RunWarning[] }
export interface RunFilter { lines?: [number, number]; section?: string; func?: string }

/** spelling to sounds or back: one pass through the word, the longest matching spelling first (ch before c), earlier lines first on ties */
export function respell(s: string, pairs: [string, string][]) {
  const text = s.normalize('NFC');
  if (!pairs.length) return text;
  const list = pairs.map(([a, b], i) => [a.normalize('NFC'), b.normalize('NFC'), i] as const).filter(([a]) => a.length)
    .sort((x, y) => y[0].length - x[0].length || x[2] - y[2]);
  let out = '';
  for (let i = 0; i < text.length;) {
    const hit = list.find(([a]) => text.startsWith(a, i));
    if (hit) { out += hit[1]; i += hit[0].length; } else { out += text[i]; i++; }
  }
  return out;
}

/** the steps a filter selects */
export function selectSteps(prog: Program, f?: RunFilter): (Step | StageStep)[] {
  if (!f) return prog.steps;
  if (f.lines) {
    const [a, b] = f.lines;
    return prog.steps.filter(s => s.kind === 'rule' && ((s.rule.line >= a && s.rule.line <= b) || s.chain.some(c => c.line >= a && c.line <= b)));
  }
  if (f.section) return prog.steps.filter(s => s.kind === 'rule' && s.section === f.section);
  if (f.func) {
    const fromCalls = prog.steps.filter(s => s.kind === 'rule' && s.chain.some(c => c.name === f.func));
    if (fromCalls.length) return fromCalls;
    // a function without parameters that is never called: run its body
    const fd = prog.funcs.find(x => x.name === f.func);
    if (!fd || fd.params.length) return [];
    // compile the body with the document's declarations, keeping the body's own line numbers
    const lines = new Array(fd.end).fill('');
    for (const n of prog.names) if (!n.builtin && n.line) lines[n.line - 1] = `${n.kind} ${n.name} = ${n.text}`;
    for (const x of prog.customFeatures) lines[x.line - 1] = `feature ${x.name}`;
    for (const x of prog.symbols) lines[x.line - 1] = `symbol ${x.sym} = ${x.text}`;
    for (const x of prog.diacritics) lines[x.line - 1] = `diacritic ${x.ch} = ${x.text}`;
    for (const o of prog.funcs) if (o.name !== fd.name) { lines[o.line - 1] = `func ${o.name}(${o.params.map(q => '%' + q).join(', ')}):`; for (const b of o.body) lines[b.line - 1] = '    ' + b.text; }
    for (const b of fd.body) lines[b.line - 1] = b.text;
    lines[fd.line - 1] = '';
    const p2 = compile(lines.join('\n'));
    return p2.steps.filter(x => x.kind === 'rule' && fd.body.some(b => b.line === x.rule.line || x.chain.some(c => c.line === b.line)))
      .map(x => (x.kind === 'rule' ? { ...x, label: `${fd.name} › ${x.label}`, chain: [{ name: fd.name, line: fd.line }, ...x.chain] } : x));
  }
  return prog.steps;
}

export function run(prog: Program, word: string, filter?: RunFilter): RunResult {
  const warnings: RunWarning[] = [];
  const input = word.trim().normalize('NFC');
  const steps = selectSteps(prog, filter);
  // the syllable weight in force where the run starts
  const ctx: RunCtx = { weight: 'long' };
  const first = steps.find(x => x.kind === 'rule');
  for (const x of prog.steps) { if (x === first || (first && x.kind === 'rule' && first.kind === 'rule' && x.rule === first.rule)) break; if (x.kind === 'rule' && x.rule.weight) ctx.weight = x.rule.weight; }
  let segs = markStress(prog.inv.segment(respell(input, prog.read)), ctx.weight);
  for (const s of segs) if (s.kind === 'seg' && !s.feats) { warnings.push({ line: 0, msg: `“${segText(s)}” in ${input} is not an IPA symbol Glossopoeia knows; rules with features skip it` }); break; }
  const trace: TraceRow[] = [];
  const stages: { name: string; form: string }[] = [];
  for (const st of steps) {
    if (st.kind === 'stage') { const f = wordText(segs); if (!stages.length || stages[stages.length - 1].form !== f) stages.push({ name: st.name, form: f }); continue; }
    const before = wordText(segs);
    const warn = (msg: string) => { if (!warnings.some(w => w.line === st.rule.line && w.msg === msg)) warnings.push({ line: st.rule.line, msg }); };
    const next = applyRule(prog.inv, st.rule, segs, warn, ctx);
    const after = wordText(next);
    if (after !== before) trace.push({ line: st.rule.line, label: st.label, before, after, section: st.section });
    segs = next;
  }
  const output = wordText(segs);
  return { input, output, spelled: respell(output, prog.write), stages, trace, warnings };
}
