/* A sound-change engine for Lexurgy-style rule files (.lsc).
   Independent implementation of the published rule language: features, symbols, diacritics,
   classes, elements, syllables, deromanizer/romanizers, named rules with modifiers, Then/Else
   blocks, deferred and cleanup rules, captures, repeaters, matrices with variables, negation,
   intersection, environments and exclusions. */
/* eslint-disable @typescript-eslint/no-explicit-any */

type FV = string | null;
type Mat = Record<string, FV>;

interface Feature { name: string; values: string[]; def: string | null; syllable: boolean }
interface Dia { str: string; mat: Mat; before: boolean; first: boolean; floating: boolean; syllable: boolean; idx: number }
interface Seg { k: 0; b: string; d: Dia[]; syl: Mat; touch?: Mat }
interface Mark { k: 1 | 2 }
type Tok = Seg | Mark;
const BRK: Mark = { k: 1 };
const WB: Mark = { k: 2 };
const isSeg = (t: Tok | undefined): t is Seg => !!t && t.k === 0;

export class LscError extends Error {
  line: number;
  constructor(msg: string, line = 0) { super(msg); this.line = line; }
}

/* ───────── declarations ───────── */
interface MV { neg: boolean; kind: 'val' | 'absent' | 'var'; f: Feature; v: FV }
type El =
  | { t: 'text'; segs: Seg[]; exact: boolean; src: string }
  | { t: 'mat'; vals: MV[] }
  | { t: 'alt'; opts: El[] }
  | { t: 'seq'; els: El[] }
  | { t: 'ref'; name: string }
  | { t: 'cap'; el: El; n: number }
  | { t: 'capref'; n: number; inexact: boolean; syl: boolean }
  | { t: 'rep'; el: El; min: number; max: number }
  | { t: 'neg'; el: El }
  | { t: 'and'; a: El; b: El; not: boolean }
  | { t: 'trans'; a: El; b: El }
  | { t: 'env'; el: El; envs: Env[]; excls: Env[] }
  | { t: 'empty' } | { t: 'brk' } | { t: 'bound' } | { t: 'wb' } | { t: 'syl' };
interface Env { before: El | null; after: El | null }

class Decl {
  feats = new Map<string, Feature>();
  valueOf = new Map<string, { f: Feature; v: string }>();
  syms = new Map<string, Mat>();
  symOrder: string[] = [];
  dias: Dia[] = [];
  classes = new Map<string, El>();
  hasSyl = false;
  private symEntries: { str: string; b: string; d: Dia[] }[] | null = null;
  private repCache = new Map<string, { b: string; d: Dia[] } | null>();

  feature(name: string, values: string[], def: string | null, syllable: boolean, line: number) {
    if (this.feats.has(name)) throw new LscError(`Feature ${name} is declared twice`, line);
    const f: Feature = { name, values, def, syllable };
    this.feats.set(name, f);
    for (const v of values) {
      if (this.valueOf.has(v)) throw new LscError(`Feature value ${v} is used by two features`, line);
      this.valueOf.set(v, { f, v });
    }
  }
  value(name: string, line: number) {
    const r = this.valueOf.get(name);
    if (!r) throw new LscError(`Unknown feature value "${name}"`, line);
    return r;
  }
  norm(f: Feature, v: FV): FV { return v === f.def ? null : v; }
  matOf(names: string[], line: number): Mat {
    const m: Mat = {};
    for (const n of names) { const { f, v } = this.value(n, line); m[f.name] = this.norm(f, v); }
    return m;
  }
  invalidate() { this.symEntries = null; this.repCache.clear(); }

  symMat(b: string): Mat { return this.syms.get(b) ?? {}; }
  segFeats(s: Seg, withSyl = true, floating = true): Mat {
    const m: Mat = { ...this.symMat(s.b) };
    for (const d of s.d) if (floating || !d.floating) apply(m, d.mat);
    if (withSyl) apply(m, s.syl);
    return clean(m);
  }

  entries() {
    if (this.symEntries) return this.symEntries;
    const out: { str: string; b: string; d: Dia[] }[] = [];
    for (const s of this.symOrder) {
      out.push({ str: s, b: s, d: [] });
      const cps = Array.from(s);
      if (cps.length > 1) for (const d of this.dias) if (d.first && !d.syllable) out.push({ str: cps[0] + d.str + cps.slice(1).join(''), b: s, d: [d] });
    }
    out.sort((a, b) => b.str.length - a.str.length);
    return (this.symEntries = out);
  }

  /* text → tokens */
  tokenize(str: string, literal = false): Tok[] {
    const s = str.normalize('NFC');
    const out: Tok[] = [];
    const before = literal ? [] : this.dias.filter(d => d.before).sort((a, b) => b.str.length - a.str.length);
    const after = literal ? [] : this.dias.filter(d => !d.before).sort((a, b) => b.str.length - a.str.length);
    const all = [...before, ...after];
    let i = 0;
    while (i < s.length) {
      if (s[i] === '.' && this.hasSyl) { out.push(BRK); i++; continue; }
      const pend: Dia[] = [];
      for (;;) {
        const d = before.find(x => s.startsWith(x.str, i));
        if (!d || i + d.str.length >= s.length) break;
        pend.push(d); i += d.str.length;
      }
      let b: string | null = null;
      let d0: Dia[] = [];
      if (!literal) for (const e of this.entries()) if (s.startsWith(e.str, i)) { b = e.b; d0 = e.d; i += e.str.length; break; }
      if (b == null) {
        const cp = String.fromCodePoint(s.codePointAt(i)!);
        i += cp.length;
        b = cp;
        if (!literal) {
          const nfd = cp.normalize('NFD');
          if (nfd.length > 1) {
            let rest = nfd.slice(1);
            const got: Dia[] = [];
            while (rest) { const d = all.find(x => rest.startsWith(x.str)); if (!d) break; got.push(d); rest = rest.slice(d.str.length); }
            if (!rest) { b = nfd[0]; d0 = got; }
          }
        }
        while (i < s.length && /\p{M}/u.test(s[i]) && !after.some(x => s.startsWith(x.str, i))) { b += s[i]; i++; }
      }
      const post: Dia[] = [];
      if (!literal) for (;;) { const d = after.find(x => s.startsWith(x.str, i)); if (!d) break; post.push(d); i += d.str.length; }
      const seg: Seg = { k: 0, b, d: [], syl: {} };
      for (const d of [...pend, ...d0, ...post]) {
        if (d.syllable) apply(seg.syl, d.mat);
        else if (!seg.d.includes(d)) seg.d.push(d);
      }
      seg.syl = clean(seg.syl);
      seg.d = this.orderDias(seg.d);
      out.push(seg);
    }
    return out;
  }

  orderDias(ds: Dia[]): Dia[] {
    const keys = new Set<string>();
    for (const d of ds) for (const k of Object.keys(d.mat)) { if (keys.has(k)) return ds; keys.add(k); }
    return [...ds].sort((a, b) => a.idx - b.idx);
  }

  /* find symbol + diacritics with exactly these (segment-level) features */
  represent(base: string | null, target: Mat): { b: string; d: Dia[] } | null {
    const T = clean(target);
    const key = (base ?? '\u0000') + '|' + JSON.stringify(Object.entries(T).sort());
    if (this.repCache.has(key)) return this.repCache.get(key)!;
    let cands: string[];
    if (base != null && !this.syms.has(base)) cands = [base];
    else cands = base != null ? [base, ...this.symOrder.filter(x => x !== base)] : [...this.symOrder];
    let res: { b: string; d: Dia[] } | null = null;
    const segDias = this.dias.filter(d => !d.syllable);
    for (let L = 0; L <= Math.min(6, segDias.length) && !res; L++) {
      for (const c of cands) {
        const d = diaSearch(this.symMat(c), T, segDias, L);
        if (d) { res = { b: c, d: this.orderDias(d) }; break; }
      }
    }
    this.repCache.set(key, res);
    return res;
  }
  sylDias(target: Mat): Dia[] {
    const T = clean(target);
    if (!Object.keys(T).length) return [];
    const sd = this.dias.filter(d => d.syllable);
    for (let L = 1; L <= Math.min(6, sd.length); L++) { const r = diaSearch({}, T, sd, L); if (r) return this.orderDias(r); }
    return [];
  }

  renderSeg(s: Seg): string {
    let base = s.b;
    const firsts = s.d.filter(d => d.first && !d.before).map(d => d.str).join('');
    if (firsts) { const cps = Array.from(base); base = cps[0] + firsts + cps.slice(1).join(''); }
    return s.d.filter(d => d.before).map(d => d.str).join('') + base + s.d.filter(d => !d.before && !d.first).map(d => d.str).join('');
  }
  render(toks: Tok[]): string {
    const words: Tok[][] = [[]];
    for (const t of toks) { if (t.k === 2) words.push([]); else words[words.length - 1].push(t); }
    return words.map(w => {
      const syls: Seg[][] = [[]];
      for (const t of w) { if (t.k === 1) syls.push([]); else syls[syls.length - 1].push(t as Seg); }
      return syls.filter(x => x.length).map(sy => {
        const parts = sy.map(s => this.renderSeg(s));
        const ds = this.sylDias(sy[0].syl);
        if (ds.length) {
          const fi = ds.filter(d => d.first && !d.before).map(d => d.str).join('');
          if (fi) { const cps = Array.from(parts[0]); parts[0] = cps[0] + fi + cps.slice(1).join(''); }
          return ds.filter(d => d.before).map(d => d.str).join('') + parts.join('') + ds.filter(d => !d.before && !d.first).map(d => d.str).join('');
        }
        return parts.join('');
      }).join('.');
    }).join(' ').normalize('NFC');
  }
}

function apply(m: Mat, d: Mat) { for (const k in d) m[k] = d[k]; }
function clean(m: Mat): Mat { const o: Mat = {}; for (const k in m) if (m[k] != null) o[k] = m[k]; return o; }
function eqMat(a: Mat, b: Mat) {
  for (const k in a) if ((a[k] ?? null) !== (b[k] ?? null)) return false;
  for (const k in b) if ((a[k] ?? null) !== (b[k] ?? null)) return false;
  return true;
}
function diaSearch(M: Mat, T: Mat, dias: Dia[], maxDepth: number): Dia[] | null {
  const needed = new Set<string>();
  for (const k of new Set([...Object.keys(M), ...Object.keys(T)])) if ((M[k] ?? null) !== (T[k] ?? null)) needed.add(k);
  if (!needed.size) return maxDepth === 0 ? [] : null;
  if (maxDepth === 0) return null;
  const seen = new Set<string>();
  const dfs = (fixed: Set<string>, depth: number, chosen: Dia[]): Dia[] | null => {
    let done = true;
    for (const n of needed) if (!fixed.has(n)) { done = false; break; }
    if (done) return chosen.length === maxDepth ? [...chosen].reverse() : null;
    if (depth === 0) return null;
    const key = [...fixed].sort().join(',') + '#' + depth;
    if (seen.has(key)) return null;
    seen.add(key);
    for (const d of dias) {
      if (chosen.includes(d)) continue;
      let ok = true, adds = false;
      for (const k in d.mat) {
        if (fixed.has(k)) continue;
        if ((d.mat[k] ?? null) !== (T[k] ?? null)) { ok = false; break; }
        adds = true;
      }
      if (!ok || !adds) continue;
      const f2 = new Set(fixed); for (const k in d.mat) f2.add(k);
      const r = dfs(f2, depth - 1, [...chosen, d]);
      if (r) return r;
    }
    return null;
  };
  return dfs(new Set(), maxDepth, []);
}

/* ───────── lexer for rule text ───────── */
type TT = 'WS' | 'CHANGE' | 'COND' | 'EXCL' | 'ANCHOR' | 'LB' | 'RB' | 'COMMA' | 'LP' | 'RP' | 'LK' | 'RK' | 'STAR' | 'PLUS' | 'Q' |
  'HYPHEN' | 'COLON' | 'DCOLON' | 'QCOLON' | 'TILDE' | 'BANG' | 'DOT' | 'DOLLAR' | 'DDOLLAR' | 'AT' | 'AND' | 'ANDNOT' | 'GT' | 'SYL' | 'TEXT' | 'EOF';
interface Tk { t: TT; v: string }
const SPECIAL = new Set([...'\\,.=>()*[]{}+?/-_:!~$@#&']);
function lex(src: string, line: number): Tk[] {
  const out: Tk[] = [];
  let i = 0;
  const push = (t: TT, v: string) => out.push({ t, v });
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { while (i < src.length && /\s/.test(src[i])) i++; push('WS', ' '); continue; }
    const two = src.slice(i, i + 2);
    if (two === '=>') { push('CHANGE', two); i += 2; continue; }
    if (two === '//') { push('EXCL', two); i += 2; continue; }
    if (two === '::') { push('DCOLON', two); i += 2; continue; }
    if (two === '?:') { push('QCOLON', two); i += 2; continue; }
    if (two === '$$') { push('DDOLLAR', two); i += 2; continue; }
    if (two === '&!') { push('ANDNOT', two); i += 2; continue; }
    if (/^<syl>/i.test(src.slice(i, i + 5))) { push('SYL', '<syl>'); i += 5; continue; }
    const single: Record<string, TT> = { '/': 'COND', '_': 'ANCHOR', '{': 'LB', '}': 'RB', ',': 'COMMA', '(': 'LP', ')': 'RP', '[': 'LK', ']': 'RK',
      '*': 'STAR', '+': 'PLUS', '?': 'Q', '-': 'HYPHEN', ':': 'COLON', '~': 'TILDE', '!': 'BANG', '.': 'DOT', '$': 'DOLLAR', '@': 'AT', '&': 'AND', '>': 'GT' };
    if (single[c]) { push(single[c], c); i++; continue; }
    let v = '';
    while (i < src.length) {
      const ch = src[i];
      if (ch === '\\' && i + 1 < src.length) { const cp = String.fromCodePoint(src.codePointAt(i + 1)!); v += cp; i += 1 + cp.length; continue; }
      if (/\s/.test(ch) || (SPECIAL.has(ch) && ch !== '=') || /^<syl>/i.test(src.slice(i, i + 5))) break;
      if (ch === '=' && src[i + 1] === '>') break;
      v += ch; i++;
    }
    if (!v) throw new LscError(`Unexpected character "${c}"`, line);
    push('TEXT', v);
  }
  // whitespace around operators carries no meaning
  const sticky = new Set<TT>(['CHANGE', 'COND', 'EXCL', 'COMMA', 'DCOLON', 'QCOLON']);
  const res: Tk[] = [];
  for (let k = 0; k < out.length; k++) {
    const t = out[k];
    if (t.t === 'WS') {
      const p = res[res.length - 1], n = out[k + 1];
      if (!p || !n) continue;
      if (sticky.has(p.t) || sticky.has(n.t) || p.t === 'LP' || p.t === 'LK' || p.t === 'LB' || n.t === 'RP' || n.t === 'RK' || n.t === 'RB') continue;
    }
    res.push(t);
  }
  res.push({ t: 'EOF', v: '' });
  return res;
}

/* ───────── parser ───────── */
class P {
  i = 0;
  constructor(public tk: Tk[], public d: Decl, public line: number, public literal = false) {}
  peek(o = 0) { return this.tk[Math.min(this.i + o, this.tk.length - 1)]; }
  is(t: TT, o = 0) { return this.peek(o).t === t; }
  next() { return this.tk[this.i++]; }
  expect(t: TT, what: string) { if (!this.is(t)) throw this.err(`Expected ${what}`); return this.next(); }
  err(msg: string) { const p = this.peek(); return new LscError(`${msg}${p.t === 'EOF' ? ' at end of line' : ` near "${p.v}"`}`, this.line); }
  stop(t: TT) { return ['CHANGE', 'COND', 'EXCL', 'ANCHOR', 'COMMA', 'RP', 'RB', 'DCOLON', 'QCOLON', 'EOF'].includes(t); }

  ruleElement(): El {
    const el = this.uncond();
    if (this.is('COND') || this.is('EXCL')) { const { envs, excls } = this.compoundEnv(); return { t: 'env', el, envs, excls }; }
    return el;
  }
  uncond(): El {
    const items = [this.free()];
    while (this.is('WS') && !this.stop(this.peek(1).t)) { this.next(); items.push(this.free()); }
    return items.length === 1 ? items[0] : { t: 'seq', els: items };
  }
  free(): El {
    let el = this.postfixed();
    while (this.is('AND') || this.is('ANDNOT') || this.is('GT')) {
      const op = this.next().t;
      const rhs = this.postfixed();
      el = op === 'GT' ? { t: 'trans', a: el, b: rhs } : { t: 'and', a: el, b: rhs, not: op === 'ANDNOT' };
    }
    return el;
  }
  postfixed(): El {
    let el: El;
    let negated = false;
    if (this.is('BANG')) { this.next(); el = { t: 'neg', el: this.simple() }; negated = true; } else el = this.simple();
    if (this.is('DOLLAR') && this.is('TEXT', 1) && /^\d+$/.test(this.peek(1).v)) { this.next(); el = { t: 'cap', el, n: +this.next().v }; return el; }
    if (!negated) {
      if (this.is('PLUS')) { this.next(); return { t: 'rep', el, min: 1, max: Infinity }; }
      if (this.is('Q')) { this.next(); return { t: 'rep', el, min: 0, max: 1 }; }
      if (this.is('STAR')) {
        this.next();
        if (this.is('TEXT') && /^\d+$/.test(this.peek().v)) { const n = +this.next().v; return { t: 'rep', el, min: n, max: n }; }
        if (this.is('LP')) {
          this.next();
          let lo = 0, hi = Infinity;
          if (this.is('TEXT')) lo = +this.next().v;
          this.expect('HYPHEN', '"-" in a repeat range');
          if (this.is('TEXT')) hi = +this.next().v;
          this.expect('RP', '")"');
          return { t: 'rep', el, min: lo, max: hi };
        }
        return { t: 'rep', el, min: 0, max: Infinity };
      }
    }
    return el;
  }
  simple(): El {
    const t = this.peek();
    switch (t.t) {
      case 'LP': { this.next(); const inner = this.ruleElement(); this.expect('RP', '")"'); return inner; }
      case 'LB': {
        this.next();
        const opts = [this.ruleElement()];
        while (this.is('COMMA')) { this.next(); opts.push(this.ruleElement()); }
        this.expect('RB', '"}"');
        return { t: 'alt', opts };
      }
      case 'LK': return this.matrix();
      case 'AT': { this.next(); const n = this.expect('TEXT', 'a class name after @').v; return { t: 'ref', name: n }; }
      case 'TILDE': {
        this.next(); this.expect('DOLLAR', '"$"');
        const n = this.expect('TEXT', 'a capture number').v;
        return { t: 'capref', n: +n, inexact: true, syl: false };
      }
      case 'DOLLAR': {
        this.next();
        if (this.is('TEXT') && /^\d+$/.test(this.peek().v)) return { t: 'capref', n: +this.next().v, inexact: false, syl: false };
        if (this.is('DOT') && this.is('TEXT', 1) && /^\d+$/.test(this.peek(1).v)) { this.next(); return { t: 'capref', n: +this.next().v, inexact: false, syl: true }; }
        return { t: 'bound' };
      }
      case 'DDOLLAR': this.next(); return { t: 'wb' };
      case 'STAR': this.next(); return { t: 'empty' };
      case 'DOT': this.next(); return this.d.hasSyl || this.literal ? { t: 'brk' } : this.text('.');
      case 'SYL': this.next(); return { t: 'syl' };
      case 'HYPHEN': this.next(); return this.text('-');
      case 'TEXT': { this.next(); return this.text(t.v); }
      default: throw this.err('Unexpected symbol');
    }
  }
  text(v: string): El {
    const segs = this.d.tokenize(v, this.literal).filter(isSeg);
    let exact = false;
    if (this.is('BANG')) { this.next(); exact = true; }
    return { t: 'text', segs, exact, src: v };
  }
  matrix(): El {
    this.expect('LK', '"["');
    const vals: MV[] = [];
    while (!this.is('RK')) {
      if (this.is('EOF')) throw this.err('Unclosed "["');
      if (this.is('WS')) { this.next(); continue; }
      let neg = false;
      if (this.is('BANG')) { this.next(); neg = true; }
      const t = this.next();
      if (t.t === 'STAR') {
        const n = this.expect('TEXT', 'a feature name').v;
        const f = this.d.feats.get(n);
        if (!f) throw new LscError(`Unknown feature "${n}"`, this.line);
        vals.push({ neg, kind: 'absent', f, v: null });
      } else if (t.t === 'DOLLAR') {
        const n = this.expect('TEXT', 'a feature name').v;
        const f = this.d.feats.get(n);
        if (!f) throw new LscError(`Unknown feature "${n}"`, this.line);
        vals.push({ neg, kind: 'var', f, v: null });
      } else if (t.t === 'PLUS' || t.t === 'HYPHEN') {
        const n = this.expect('TEXT', 'a feature name').v;
        const { f, v } = this.d.value((t.t === 'PLUS' ? '+' : '-') + n, this.line);
        vals.push({ neg, kind: 'val', f, v: this.d.norm(f, v) });
      } else if (t.t === 'TEXT') {
        const { f, v } = this.d.value(t.v, this.line);
        vals.push({ neg, kind: 'val', f, v: this.d.norm(f, v) });
      } else throw new LscError(`Unexpected "${t.v}" in a feature matrix`, this.line);
    }
    this.next();
    return { t: 'mat', vals };
  }
  envList(): Env[] {
    if (this.is('LB')) {
      // a list of environments if an anchor appears at depth 1
      let depth = 0, anchored = false;
      for (let k = this.i; k < this.tk.length; k++) {
        const t = this.tk[k].t;
        if (t === 'LB' || t === 'LP' || t === 'LK') depth++;
        else if (t === 'RB' || t === 'RP' || t === 'RK') { depth--; if (depth === 0) break; }
        else if (t === 'ANCHOR' && depth === 1) { anchored = true; break; }
      }
      if (anchored) {
        this.next();
        const out = [this.env()];
        while (this.is('COMMA')) { this.next(); out.push(this.env()); }
        this.expect('RB', '"}"');
        return out;
      }
    }
    return [this.env()];
  }
  env(): Env {
    let before: El | null = null, after: El | null = null;
    if (!this.is('ANCHOR')) { before = this.uncond(); if (this.is('WS')) this.next(); }
    if (this.is('ANCHOR')) {
      this.next();
      if (this.is('WS')) { this.next(); after = this.uncond(); }
      else if (!this.stop(this.peek().t)) after = this.uncond();
    }
    return { before, after };
  }
  compoundEnv() {
    let envs: Env[] = [], excls: Env[] = [];
    if (this.is('COND')) { this.next(); envs = this.envList(); }
    if (this.is('EXCL')) { this.next(); excls = this.envList(); }
    return { envs, excls };
  }
  end() { if (this.is('WS')) this.next(); if (!this.is('EOF')) throw this.err('Unexpected text'); }
}

/* ───────── rules and blocks ───────── */
interface Expr { kind: 'expr'; from: El; to: El; envs: Env[]; excls: Env[]; fromTop: El[]; toTop: El[]; lift: Map<El, number>; line: number; src: string }
interface KwItem { kind: 'kw'; kw: 'unchanged' | 'off' }
interface RefItem { kind: 'ref'; name: string; line: number }
type Item = Expr | KwItem | RefItem | Block;
interface Mods { propagate: boolean; dir: 'sim' | 'ltr' | 'rtl'; filters: El[]; defer: boolean; cleanup: boolean }
interface Part { type: 'first' | 'then' | 'else'; mods: Mods | null; items: Item[] }
interface Block { kind: 'block'; parts: Part[] }
interface Rule { name: string; mods: Mods; block: Block; line: number; usesWB: boolean; literal: boolean; role: 'rule' | 'derom' | 'rom' | 'inter' }
interface SylPattern { onset?: El; rel?: El; nucleus?: El; coda?: El; el?: El; mat: MV[] | null; envs: Env[]; excls: Env[]; structured: boolean }
type Step = { kind: 'rule'; rule: Rule } | { kind: 'syl'; mode: 'explicit' | 'clear' | 'patterns'; patterns: SylPattern[] };

const noMods = (): Mods => ({ propagate: false, dir: 'sim', filters: [], defer: false, cleanup: false });

interface Pick { i: number; n: number }
interface St { caps: Record<number, Tok[]>; vars: Record<string, FV>; ch: Record<number, Pick[]>; sub: Record<number, { a: number; b: number }[]>; it?: Record<number, { spans: { a: number; b: number }[]; path: Pick[] }[]>; xb: number[]; top: number }
interface Ctx { t: Tok[]; noSkip: number; lift: Map<El, number> | null }
type K = (p: number, st: St) => any;
interface Rec { a: number; b: number; path?: Pick[]; cur?: { v: number }; from?: El; keepFloat?: boolean }
interface Claim { s: number; e: number; rep: Tok[] }

export interface TraceStep { rule: string; before: string; after: string }
export interface RunResult { input: string; output: string; phonetic: string; stages: { name: string; form: string }[]; trace: TraceStep[]; error: string | null; warnings: string[] }

export class SoundChanger {
  d = new Decl();
  steps: Step[] = [];
  rules = new Map<string, Rule>();
  elements = new Map<string, El>();
  derom: Rule | null = null;
  rom: Rule | null = null;
  private sylMode: 'none' | 'explicit' | 'patterns' = 'none';
  private sylPatterns: SylPattern[] = [];
  private lastPhonetic = '';
  /** forms that the syllable patterns could not divide, during the current word */
  private warnings: string[] = [];
  get ruleCount() { return this.steps.filter(s => s.kind === 'rule' && s.rule.role === 'rule' && !s.rule.mods.defer).length; }

  /* ── matching ── */
  resolve(name: string): El {
    const e = this.elements.get(name) ?? this.d.classes.get(name);
    if (!e) throw new LscError(`Unknown class or element @${name}`);
    return e;
  }

  segAt(c: Ctx, p: number, dir: number) {
    const t = c.t;
    if (dir > 0) {
      let q = p;
      while (q < t.length && t[q].k === 1) { if (c.noSkip === p) return null; q++; }
      return isSeg(t[q]) ? { i: q, n: q + 1 } : null;
    }
    let q = p - 1;
    while (q >= 0 && t[q].k === 1) q--;
    return isSeg(t[q]) ? { i: q, n: q } : null;
  }
  edge(c: Ctx, p: number, dir: number) { const t = c.t; return dir > 0 ? p >= t.length || t[p].k === 2 : p <= 0 || t[p - 1].k === 2; }

  litMatch(lit: Seg, s: Seg, exact: boolean) {
    if (lit.b !== s.b) return false;
    if (exact) return eqMat(this.d.segFeats(lit, false), this.d.segFeats(s, false)) && this.sylOk(lit, s);
    if (!eqMat(this.d.segFeats(lit, false, false), this.d.segFeats(s, false, false))) return false;
    const full = this.d.segFeats(s, false);
    for (const dd of lit.d) if (dd.floating) for (const k in dd.mat) if ((full[k] ?? null) !== (dd.mat[k] ?? null)) return false;
    return this.sylOk(lit, s);
  }
  sylOk(lit: Seg, s: Seg) { for (const k in lit.syl) if ((s.syl[k] ?? null) !== lit.syl[k]) return false; return true; }
  segEq(a: Seg, b: Seg, inexact: boolean) {
    return a.b === b.b && eqMat(this.d.segFeats(a, false, !inexact), this.d.segFeats(b, false, !inexact));
  }
  matMatch(vals: MV[], s: Seg, st: St): St | null {
    const f = this.d.segFeats(s);
    let vars = st.vars, changed = false;
    for (const v of vals) {
      const cur = f[v.f.name] ?? null;
      let ok: boolean;
      if (v.kind === 'val') ok = cur === v.v;
      else if (v.kind === 'absent') ok = cur === null;
      else {
        if (Object.prototype.hasOwnProperty.call(vars, v.f.name)) ok = vars[v.f.name] === cur;
        else { if (!changed) { vars = { ...vars }; changed = true; } vars[v.f.name] = cur; ok = true; }
      }
      if (v.neg) ok = !ok;
      if (!ok) return null;
    }
    return changed ? { ...st, vars } : st;
  }
  single(el: El): 'one' | 'zero' | 'multi' {
    switch (el.t) {
      case 'text': return el.segs.length === 1 ? 'one' : 'multi';
      case 'mat': case 'capref': return 'one';
      case 'alt': { const k = el.opts.map(o => this.single(o)); return k.every(x => x === 'one') ? 'one' : k.every(x => x === 'zero') ? 'zero' : 'multi'; }
      case 'ref': return this.single(this.resolve(el.name));
      case 'cap': return this.single(el.el);
      case 'and': return this.single(el.a);
      case 'env': return this.single(el.el);
      case 'bound': case 'brk': case 'wb': case 'empty': return 'zero';
      default: return 'multi';
    }
  }

  m(el: El, p: number, dir: number, st: St, c: Ctx, k: K): any {
    const t = c.t;
    switch (el.t) {
      case 'text': {
        const lits = dir > 0 ? el.segs : [...el.segs].reverse();
        const go = (j: number, q: number): any => {
          if (j === lits.length) return k(q, st);
          const a = this.segAt(c, q, dir);
          if (!a || !this.litMatch(lits[j], t[a.i] as Seg, el.exact)) return null;
          return go(j + 1, a.n);
        };
        return go(0, p);
      }
      case 'mat': {
        const a = this.segAt(c, p, dir);
        if (!a) return null;
        const st2 = this.matMatch(el.vals, t[a.i] as Seg, st);
        return st2 ? k(a.n, st2) : null;
      }
      case 'alt': {
        for (let i = 0; i < el.opts.length; i++) {
          let st2 = st;
          if (st.top >= 0 && el.opts.length > 1) st2 = { ...st, ch: { ...st.ch, [st.top]: [...(st.ch[st.top] ?? []), { i, n: el.opts.length }] } };
          const o = el.opts[i];
          let r;
          if (dir > 0 && st.top >= 0 && c.lift?.get(el) === st.top) {
            const els = o.t === 'seq' ? o.els : [o];
            const top = st.top;
            r = this.seqRec(els, 0, p, st2, c, [], (q, st3, spans) => k(q, { ...st3, sub: { ...st3.sub, [top]: spans } }));
          } else r = this.m(o, p, dir, st2, c, k);
          if (r) return r;
        }
        return null;
      }
      case 'seq': {
        if (dir > 0 && st.top >= 0 && c.lift?.get(el) === st.top) {
          const top = st.top;
          return this.seqRec(el.els, 0, p, st, c, [], (q, s3, spans) => k(q, { ...s3, sub: { ...s3.sub, [top]: spans } }));
        }
        const els = dir > 0 ? el.els : [...el.els].reverse();
        const go = (j: number, q: number, s2: St): any => j === els.length ? k(q, s2) : this.m(els[j], q, dir, s2, c, (q2, s3) => go(j + 1, q2, s3));
        return go(0, p, st);
      }
      case 'ref': return this.m(this.resolve(el.name), p, dir, st, c, k);
      case 'cap': return this.m(el.el, p, dir, st, c, (q, s2) => k(q, { ...s2, caps: { ...s2.caps, [el.n]: dir > 0 ? t.slice(p, q) : t.slice(q, p) } }));
      case 'capref': {
        const L = st.caps[el.n];
        if (!L) return null;
        const segs = L.filter(isSeg);
        const seq = dir > 0 ? segs : [...segs].reverse();
        let q = p;
        for (const s of seq) {
          const a = this.segAt(c, q, dir);
          if (!a || !this.segEq(s, t[a.i] as Seg, el.inexact)) return null;
          q = a.n;
        }
        return k(q, st);
      }
      case 'rep': {
        if (dir > 0 && st.top >= 0 && c.lift?.get(el) === st.top) {
          const top = st.top;
          const inner = el.el.t === 'seq' ? el.el.els : [el.el];
          type It = { spans: { a: number; b: number }[]; path: Pick[] };
          const go2 = (n: number, q: number, s2: St, its: It[]): any => {
            if (n < el.max) {
              const before = (s2.ch[top] ?? []).length;
              const r = this.seqRec(inner, 0, q, s2, c, [], (q2, s3, spans) => q2 === q ? null : go2(n + 1, q2, s3, [...its, { spans, path: (s3.ch[top] ?? []).slice(before) }]));
              if (r) return r;
            }
            return n >= el.min ? k(q, { ...s2, it: { ...(s2.it ?? {}), [top]: its } }) : null;
          };
          return go2(0, p, st, []);
        }
        const go = (n: number, q: number, s2: St): any => {
          if (n < el.max) {
            const r = this.m(el.el, q, dir, s2, c, (q2, s3) => q2 === q ? null : go(n + 1, q2, s3));
            if (r) return r;
          }
          return n >= el.min ? k(q, s2) : null;
        };
        return go(0, p, st);
      }
      case 'neg': {
        const kind = this.single(el.el);
        if (kind === 'one') {
          const a = this.segAt(c, p, dir);
          if (!a) return null;
          const hit = this.m(el.el, p, dir, st, c, q => q === a.n ? true : null);
          return hit ? null : k(a.n, st);
        }
        const hit = this.m(el.el, p, dir, st, c, () => true);
        return hit ? null : k(p, st);
      }
      case 'and':
        return this.m(el.a, p, dir, st, c, (q, s2) => {
          const r = this.exactly(el.b, p, q, dir, s2, c);
          if (el.not) return r ? null : k(q, s2);
          return r ? k(q, r) : null;
        });
      case 'trans': throw new LscError('The ">" operator is not supported yet');
      case 'env':
        return this.m(el.el, p, dir, st, c, (q, s2) => {
          const [s, e] = dir > 0 ? [p, q] : [q, p];
          const s3 = this.envs(el.envs, el.excls, s, e, s2, c);
          return s3 ? k(q, s3) : null;
        });
      case 'empty': return k(p, st);
      case 'brk':
        if (dir > 0) { if (t[p]?.k === 1) return k(p + 1, { ...st, xb: [...st.xb, p] }); }
        else if (t[p - 1]?.k === 1) return k(p - 1, { ...st, xb: [...st.xb, p - 1] });
        return this.edge(c, p, dir) ? k(p, st) : null;
      case 'bound': return this.edge(c, p, dir) ? k(p, st) : null;
      case 'wb':
        if (dir > 0) return t[p]?.k === 2 ? k(p + 1, st) : null;
        return t[p - 1]?.k === 2 ? k(p - 1, st) : null;
      case 'syl': {
        if (dir > 0) {
          let q = p;
          if (t[q]?.k === 1) q++;
          if (q > 0 && isSeg(t[q - 1])) return null;
          const s0 = q;
          while (isSeg(t[q])) q++;
          return q > s0 ? k(q, st) : null;
        }
        let q = p;
        if (t[q - 1]?.k === 1) q--;
        if (isSeg(t[q])) return null;
        const s0 = q;
        while (isSeg(t[q - 1])) q--;
        return q < s0 ? k(q, st) : null;
      }
    }
  }
  exactly(b: El, p: number, q: number, dir: number, st: St, c: Ctx): St | null {
    const [s, e] = dir > 0 ? [p, q] : [q, p];
    const segs = c.t.slice(s, e).filter(isSeg);
    if (b.t === 'mat' && segs.length > 1) {
      if (b.vals.every(v => v.f.syllable)) return this.matMatch(b.vals, segs[0], st);
      return null;
    }
    return this.m(b, p, dir, st, c, (q2, s2) => q2 === q ? s2 : null) ?? null;
  }
  seqRec(els: El[], j: number, p: number, st: St, c: Ctx, spans: { a: number; b: number }[], k: (q: number, st: St, spans: { a: number; b: number }[]) => any): any {
    if (j === els.length) return k(p, st, spans);
    return this.m(els[j], p, 1, st, c, (q, s2) => this.seqRec(els, j + 1, q, s2, c, [...spans, { a: p, b: q }], k));
  }
  envs(envs: Env[], excls: Env[], s: number, e: number, st: St, c0: Ctx): St | null {
    const c: Ctx = { t: c0.t, noSkip: -1, lift: null };
    const one = (env: Env, s1: St): St | null => {
      const st0 = { ...s1, top: -1 };
      const after = (s2: St) => env.after ? this.m(env.after, e, 1, s2, c, (_q, s3) => s3) : s2;
      return (env.before ? this.m(env.before, s, -1, st0, c, (_q, s2) => after(s2)) : after(st0)) ?? null;
    };
    let res: St | null = null;
    if (!envs.length) res = st;
    else for (const env of envs) { res = one(env, st); if (res) break; }
    if (!res) return null;
    for (const ex of excls) if (one(ex, res)) return null;
    return { ...res, top: st.top };
  }

  findAt(ex: Expr, t: Tok[], p: number, claims: Claim[]) {
    const c: Ctx = { t, noSkip: p, lift: ex.lift };
    const st0: St = { caps: {}, vars: {}, ch: {}, sub: {}, xb: [], top: -1 };
    const top = (i: number, q: number, st: St, recs: Rec[]): any => {
      if (i === ex.fromTop.length) {
        const s = p, e = q;
        if (overlaps(claims, s, e)) return null;
        const st2 = this.envs(ex.envs, ex.excls, s, e, st, c);
        return st2 ? { s, e, recs, st: st2 } : null;
      }
      return this.m(ex.fromTop[i], q, 1, { ...st, top: i }, c, (q2, s2) => top(i + 1, q2, s2, [...recs, { a: q, b: q2, path: s2.ch[i] ?? [], from: ex.fromTop[i] }]));
    };
    return top(0, p, st0, []) as { s: number; e: number; recs: Rec[]; st: St } | null;
  }

  /* ── emitting ── */
  emitExpr(ex: Expr, mm: { s: number; e: number; recs: Rec[]; st: St }, t: Tok[]): Tok[] {
    const { recs, st } = mm;
    if (recs.length === ex.toTop.length) return recs.flatMap((r, i) => this.emitPair(ex, r, ex.toTop[i], i, st, t, false));
    if (recs.length === 1) { const r = this.emitPair(ex, recs[0], { t: 'seq', els: ex.toTop }, 0, st, t, true); if (r) return r; }
    const whole: Rec = { a: mm.s, b: mm.e, path: recs.flatMap(r => r.path ?? []), cur: { v: 0 }, from: recs.length === 1 ? recs[0].from : undefined, keepFloat: recs.every(r => this.floats(r.from)) };
    const st2 = { ...st, xb: rangeIdx(t, mm.s, mm.e, 1) };
    return ex.toTop.flatMap(el => this.emit(el, whole, st2, t, true));
  }
  unwrapFrom(el: El): El {
    for (;;) {
      if (el.t === 'cap' || el.t === 'env') el = el.el;
      else if (el.t === 'ref') el = this.resolve(el.name);
      else if (el.t === 'and') el = el.a;
      else return el;
    }
  }
  emitPair(ex: Expr, r: Rec, to: El, i: number, st: St, t: Tok[], soft: true): Tok[] | null;
  emitPair(ex: Expr, r: Rec, to: El, i: number, st: St, t: Tok[], soft: false): Tok[];
  emitPair(ex: Expr, r: Rec, to: El, i: number, st: St, t: Tok[], soft: boolean): Tok[] | null {
    const toEls = to.t === 'seq' ? to.els : [to];
    const x = this.unwrapFrom(r.from!);
    const its = st.it?.[i];
    if (its && x.t === 'rep') {
      const inner = x.el.t === 'seq' ? x.el.els : [x.el];
      if (its.every(it => it.spans.length === toEls.length))
        return its.flatMap(it => it.spans.flatMap((sp, j) => this.emit(toEls[j], { a: sp.a, b: sp.b, from: inner[j], path: it.path, cur: { v: 0 }, keepFloat: this.floats(inner[j]) }, st, t)));
    }
    const sub = st.sub[i];
    if (sub && sub.length === toEls.length && toEls.length > 1) {
      let froms: El[] | null = null, path = r.path ?? [];
      if (x.t === 'seq') froms = x.els;
      else if (x.t === 'alt' && path.length) { froms = this.optEls(x, path[0].i); path = path.slice(1); }
      return sub.flatMap((sp, j) => this.emit(toEls[j], { a: sp.a, b: sp.b, from: froms?.[j], path, cur: { v: 0 }, keepFloat: this.floats(froms?.[j]) }, st, t));
    }
    if (soft) return null;
    let a = r.a;
    const lead: Tok[] = [];
    while (a < r.b && t[a].k === 1 && !st.xb.includes(a)) { lead.push(BRK); a++; }
    const out = this.emit(to, { ...r, a, cur: { v: 0 }, keepFloat: this.floats(r.from) }, st, t);
    return out.length ? [...lead, ...out] : out;
  }
  optEls(el: El, ch: number): El[] | null {
    while (el.t === 'cap' || el.t === 'ref') el = el.t === 'cap' ? el.el : this.resolve(el.name);
    if (el.t !== 'alt') return null;
    const o = el.opts[ch];
    return o ? (o.t === 'seq' ? o.els : [o]) : null;
  }
  floats(el: El | undefined): boolean {
    while (el && (el.t === 'cap' || el.t === 'ref' || el.t === 'env')) el = el.t === 'cap' || el.t === 'env' ? el.el : this.resolve(el.name);
    if (!el) return true;
    if (el.t === 'neg') return false;
    if (el.t === 'text') return !el.exact;
    if (el.t === 'alt') return el.opts.every(o => this.floats(o));
    return true;
  }
  pick(r: Rec, n: number): number | undefined {
    const path = r.path ?? [];
    const cur = r.cur ?? (r.cur = { v: 0 });
    for (let j = cur.v; j < path.length; j++) if (path[j].n === n) { cur.v = j + 1; return path[j].i; }
    return undefined;
  }
  fromLit(r: Rec): Seg[] | null {
    let el = r.from;
    const probe: Rec = { a: 0, b: 0, path: r.path, cur: { v: 0 } };
    while (el && (el.t === 'cap' || el.t === 'ref' || el.t === 'alt')) {
      if (el.t === 'cap') el = el.el;
      else if (el.t === 'ref') el = this.resolve(el.name);
      else if (el.opts.length === 1) el = el.opts[0];
      else { const i = this.pick(probe, el.opts.length); if (i === undefined) return null; el = el.opts[i]; }
    }
    return el && el.t === 'text' ? el.segs : null;
  }
  emit(el: El, r: Rec, st: St, t: Tok[], whole = false): Tok[] {
    const span = t.slice(r.a, r.b);
    const nSeg = span.filter(isSeg).length;
    switch (el.t) {
      case 'empty': return [];
      case 'text': {
        const fl = this.fromLit(r);
        const mention = new Set<string>();
        for (const s of [...el.segs, ...(fl ?? [])]) for (const k in s.syl) mention.add(k);
        if (!whole && nSeg === el.segs.length && nSeg > 0) {
          const out: Tok[] = [];
          let j = 0;
          for (let q = r.a; q < r.b; q++) {
            const tk = t[q];
            if (tk.k === 1) { if (!st.xb.includes(q)) out.push(BRK); continue; }
            if (tk.k === 2) { out.push(tk); continue; }
            out.push(this.replLit(tk as Seg, el.segs[j], fl && fl.length === el.segs.length ? fl[j] : null, mention, r.keepFloat !== false));
            j++;
          }
          return out;
        }
        const fls: Dia[] = [];
        if (r.keepFloat !== false) for (const x of span) if (isSeg(x)) for (const dd of x.d) if (dd.floating && !fls.includes(dd) && !fl?.some(f => f.d.includes(dd))) fls.push(dd);
        const inh: Mat = {};
        for (const x of span) if (isSeg(x)) for (const f in x.syl) if (inh[f] == null && x.syl[f] != null) inh[f] = x.syl[f];
        return el.segs.map((s, i) => {
          const n: Seg = { k: 0, b: s.b, d: [...s.d], syl: { ...inh, ...s.syl } };
          if (i === 0) { for (const dd of fls) if (!n.d.includes(dd) && !n.d.some(x => Object.keys(x.mat).some(k => k in dd.mat))) n.d.push(dd); n.d = this.d.orderDias(n.d); }
          if (mention.size) { n.touch = {}; for (const f of mention) n.touch[f] = s.syl[f] ?? null; }
          return n;
        });
      }
      case 'mat': {
        if (nSeg === 0) return r.from && this.unwrapFrom(r.from).t !== 'empty' ? [] : [this.conjure(el.vals, st)];
        const out: Tok[] = [];
        for (let q = r.a; q < r.b; q++) {
          const tk = t[q];
          if (tk.k === 1) { if (!st.xb.includes(q)) out.push(BRK); continue; }
          out.push(tk.k === 2 ? tk : this.applyMat(tk as Seg, el.vals, st));
        }
        return out;
      }
      case 'capref': {
        const L = st.caps[el.n];
        if (!L) throw new LscError(`Capture $${el.n} is not defined on the left of =>`);
        if (el.syl) return L.map(x => {
          if (!isSeg(x)) return x;
          const n: Seg = { ...x, d: [...x.d], syl: { ...x.syl }, touch: {} };
          for (const f of this.d.feats.values()) if (f.syllable) n.touch![f.name] = x.syl[f.name] ?? null;
          return n;
        });
        return L.filter(isSeg).map(x => ({ k: 0, b: x.b, d: [...x.d], syl: {} }) as Seg);
      }
      case 'alt': {
        if (el.opts.length === 1) return this.emit(el.opts[0], r, st, t, whole);
        const idx = this.pick(r, el.opts.length);
        if (idx === undefined) throw new LscError('An alternative list on the right of => needs one on the left with the same number of options');
        return this.emit(el.opts[idx], r, st, t, whole);
      }
      case 'ref': return this.emit(this.resolve(el.name), r, st, t, whole);
      case 'seq': return el.els.flatMap(x => this.emit(x, r, st, t, true));
      case 'cap': return this.emit(el.el, r, st, t, whole);
      case 'wb': return [WB];
      case 'brk': return [BRK];
      default: throw new LscError(`This kind of element can't be used on the right of =>`);
    }
  }
  replLit(old: Seg, lit: Seg, from: Seg | null, mention: Set<string>, keep = true): Seg {
    const n: Seg = { k: 0, b: lit.b, d: [...lit.d], syl: { ...old.syl } };
    for (const d of old.d) {
      if (!keep || !d.floating || n.d.includes(d) || from?.d.includes(d)) continue;
      if (n.d.some(x => Object.keys(x.mat).some(k => k in d.mat))) continue;
      n.d.push(d);
    }
    n.d = this.d.orderDias(n.d);
    if (mention.size) { n.touch = {}; for (const f of mention) { const v = lit.syl[f] ?? null; n.touch[f] = v; if (v == null) delete n.syl[f]; else n.syl[f] = v; } }
    return n;
  }
  applyMat(s: Seg, vals: MV[], st: St): Seg {
    const f = this.d.segFeats(s, false);
    const n: Seg = { k: 0, b: s.b, d: s.d, syl: { ...s.syl }, touch: s.touch ? { ...s.touch } : undefined };
    let segChange = false;
    for (const v of vals) {
      if (v.neg) throw new LscError('A negated feature value cannot be used on the right of =>');
      let val: FV;
      if (v.kind === 'val') val = v.v;
      else if (v.kind === 'absent') val = null;
      else {
        if (!Object.prototype.hasOwnProperty.call(st.vars, v.f.name)) throw new LscError(`Feature variable $${v.f.name} is not bound on the left of =>`);
        val = st.vars[v.f.name];
      }
      if (v.f.syllable) { n.touch = n.touch ?? {}; n.touch[v.f.name] = val; if (val == null) delete n.syl[v.f.name]; else n.syl[v.f.name] = val; }
      else { if ((f[v.f.name] ?? null) !== val) segChange = true; f[v.f.name] = val; }
    }
    if (segChange || s.d.length) {
      const rep = this.d.represent(s.b, f);
      if (!rep) throw new LscError(`No symbol or diacritic combination has the features [${Object.values(clean(f)).join(' ')}] (from ${this.d.renderSeg(s)})`);
      n.b = rep.b; n.d = rep.d;
    }
    return n;
  }
  conjure(vals: MV[], st: St): Seg {
    const f: Mat = {}, syl: Mat = {};
    for (const v of vals) {
      let val: FV = v.kind === 'val' ? v.v : null;
      if (v.kind === 'var') {
        if (!Object.prototype.hasOwnProperty.call(st.vars, v.f.name)) throw new LscError(`Feature variable $${v.f.name} is not bound`);
        val = st.vars[v.f.name];
      }
      (v.f.syllable ? syl : f)[v.f.name] = val;
    }
    const rep = this.d.represent(null, f);
    if (!rep) throw new LscError(`No symbol has the features [${Object.values(clean(f)).join(' ')}]`);
    return { k: 0, b: rep.b, d: rep.d, syl: clean(syl) };
  }

  /* ── applying ── */
  passes(s: Seg, filters: El[]) {
    const c: Ctx = { t: [s], noSkip: -1, lift: null };
    const st: St = { caps: {}, vars: {}, ch: {}, sub: {}, xb: [], top: -1 };
    return filters.every(f => this.m(f, 0, 1, st, c, q => q === 1 ? true : null));
  }
  applyExprs(exprs: Expr[], t: Tok[], filters: El[], dir: Mods['dir'], ruleName: string): { t: Tok[]; matched: boolean } {
    let idx: number[] | null = null;
    let vt = t;
    if (filters.length) {
      idx = []; vt = [];
      t.forEach((tk, q) => { if (tk.k === 2 || (isSeg(tk) && this.passes(tk, filters))) { vt.push(tk); idx!.push(q); } });
    }
    const emit = (ex: Expr, mm: any) => {
      try { return this.emitExpr(ex, mm, vt); } catch (e: any) { throw new LscError(`Rule ${ruleName}: ${e.message}`, ex.line); }
    };
    if (dir !== 'sim' && !filters.length) {
      let cur = dir === 'ltr' ? 0 : t.length, matched = false;
      for (let guard = 0; guard < 2000; guard++) {
        let best: any = null, bestEx: Expr | null = null;
        for (const ex of exprs) {
          if (dir === 'ltr') { for (let p = cur; p <= vt.length; p++) { const mm = this.findAt(ex, vt, p, []); if (mm) { if (!best || mm.s < best.s) { best = mm; bestEx = ex; } break; } } }
          else { for (let p = Math.min(cur, vt.length); p >= 0; p--) { const mm = this.findAt(ex, vt, p, []); if (mm) { if (!best || mm.s > best.s) { best = mm; bestEx = ex; } break; } } }
        }
        if (!best) break;
        const rep = emit(bestEx!, best);
        vt = build(vt, [{ s: best.s, e: best.e, rep }]);
        matched = true;
        cur = dir === 'ltr' ? best.s + Math.max(rep.length, best.e > best.s ? 0 : 1) || best.s + 1 : best.s - 1;
        if (dir === 'ltr' && rep.length === 0 && best.e === best.s) cur = best.s + 1;
        if (cur < 0 || cur > vt.length) break;
      }
      return { t: vt, matched };
    }
    const claims: Claim[] = [];
    for (const ex of exprs) {
      for (let p = 0; p <= vt.length;) {
        const mm = this.findAt(ex, vt, p, claims);
        if (mm) { claims.push({ s: mm.s, e: mm.e, rep: emit(ex, mm) }); p = mm.e > mm.s ? mm.e : p + 1; }
        else p++;
      }
    }
    if (!claims.length) return { t, matched: false };
    if (!idx) return { t: build(t, claims), matched: true };
    const ix = idx;
    const mapped: Claim[] = [];
    for (const c of claims) {
      if (c.s === c.e) { const o = c.s < ix.length ? ix[c.s] : ix.length ? ix[ix.length - 1] + 1 : t.length; mapped.push({ s: o, e: o, rep: c.rep }); continue; }
      const os = ix.slice(c.s, c.e);
      if (c.rep.length === os.length) os.forEach((o, i) => mapped.push({ s: o, e: o + 1, rep: [c.rep[i]] }));
      else { mapped.push({ s: os[0], e: os[0] + 1, rep: c.rep }); for (const o of os.slice(1)) mapped.push({ s: o, e: o + 1, rep: [] }); }
    }
    return { t: build(t, mapped), matched: true };
  }

  inline(items: Item[], seen = new Set<string>()): (Expr | { complex: Item })[] {
    const out: (Expr | { complex: Item })[] = [];
    for (const it of items) {
      if (it.kind === 'expr') out.push(it);
      else if (it.kind === 'ref') {
        const r = this.rules.get(it.name);
        if (!r) throw new LscError(`Unknown rule :${it.name}`, it.line);
        const simple = r.block.parts.length === 1 && !r.mods.propagate && r.mods.dir === 'sim' && !r.mods.filters.length && !seen.has(r.name);
        if (simple) out.push(...this.inline(r.block.parts[0].items, new Set([...seen, r.name])));
        else out.push({ complex: it });
      } else if (it.kind === 'block') out.push({ complex: it });
    }
    return out;
  }
  applyItems(items: Item[], t: Tok[], filters: El[], dir: Mods['dir'], name: string): { t: Tok[]; matched: boolean } {
    let matched = false;
    const list = this.inline(items);
    let group: Expr[] = [];
    const flush = () => {
      if (!group.length) return;
      const r = this.applyExprs(group, t, filters, dir, name);
      t = r.t; matched = matched || r.matched; group = [];
    };
    for (const it of list) {
      if ('complex' in it) {
        flush();
        const c = it.complex;
        let r;
        if (c.kind === 'ref') { const rule = this.rules.get(c.name)!; r = this.applyMods(rule.block, rule.mods, t, filters, name); }
        else r = this.applyBlock(c as Block, t, filters, dir, name);
        t = r.t; matched = matched || r.matched;
      } else group.push(it);
    }
    flush();
    return { t, matched };
  }
  applyBlock(b: Block, t: Tok[], filters: El[], dir: Mods['dir'], name: string): { t: Tok[]; matched: boolean } {
    let any = false;
    for (const part of b.parts) {
      if (part.type === 'else' && any) continue;
      const r = part.mods
        ? this.applyMods({ kind: 'block', parts: [{ type: 'first', mods: null, items: part.items }] }, part.mods, t, filters, name)
        : this.applyItems(part.items, t, filters, dir, name);
      t = r.t; any = any || r.matched;
    }
    return { t, matched: any };
  }
  applyMods(b: Block, mods: Mods, t: Tok[], filters: El[], name: string): { t: Tok[]; matched: boolean } {
    const f2 = [...filters, ...mods.filters];
    if (!mods.propagate) return this.applyBlock(b, t, f2, mods.dir, name);
    let matched = false;
    const seen = new Set<string>([this.d.render(t)]);
    for (let n = 0; n < 20000; n++) {
      const r = this.applyBlock(b, t, f2, mods.dir, name);
      const after = this.d.render(r.t);
      if (!r.matched || seen.has(after)) {
        if (r.matched && after !== this.d.render(t)) throw new LscError(`Rule ${name} keeps changing the word back and forth (propagate loop)`);
        return { t: r.t, matched: matched || r.matched };
      }
      seen.add(after); t = r.t; matched = true;
    }
    throw new LscError(`Rule ${name} keeps changing the word (propagate loop)`);
  }
  applyRule(rule: Rule, t: Tok[]): Tok[] {
    const run = (w: Tok[]) => this.tidy(this.applyMods(rule.block, rule.mods, w, [], rule.name).t);
    if (rule.usesWB) return run(t);
    const words = splitWords(t);
    return joinWords(words.map(run));
  }

  /* ── syllables ── */
  tidy(t: Tok[], norm = true): Tok[] {
    const out: Tok[] = [];
    for (const tk of t) {
      if (tk.k === 1) { const p = out[out.length - 1]; if (!p || p.k !== 0) continue; }
      if (tk.k === 2 && out[out.length - 1]?.k === 1) out.pop();
      out.push(tk);
    }
    while (out.length && out[out.length - 1].k === 1) out.pop();
    if (norm) this.normSyl(out);
    return out;
  }
  normSyl(t: Tok[]) {
    const sylFeats = [...this.d.feats.values()].filter(f => f.syllable).map(f => f.name);
    let start = 0;
    const flush = (s: number, e: number) => {
      const segs = t.slice(s, e).filter(isSeg);
      if (!segs.length) return;
      for (const f of sylFeats) {
        const touched = segs.filter(x => x.touch && f in x.touch).map(x => x.touch![f]);
        let v: FV;
        if (touched.length) v = touched.find(x => x != null) ?? null;
        else v = segs.map(x => x.syl[f]).find(x => x != null) ?? null;
        for (const x of segs) { if (v == null) delete x.syl[f]; else x.syl[f] = v; }
      }
      for (const x of segs) delete x.touch;
    };
    for (let q = 0; q <= t.length; q++) if (q === t.length || t[q].k !== 0) { flush(start, q); start = q + 1; }
    if (!sylFeats.length) for (const x of t) if (isSeg(x)) delete x.touch;
  }
  syllabify(t: Tok[]): Tok[] {
    return joinWords(splitWords(t).map(w => this.syllabifyWord(w)));
  }
  syllabifyWord(w: Tok[]): Tok[] {
    const segs = w.filter(isSeg).map(s => ({ ...s, syl: { ...s.syl } }));
    const n = segs.length;
    if (!n) return segs;
    const c: Ctx = { t: segs, noSkip: -1, lift: null };
    const st0: St = { caps: {}, vars: {}, ch: {}, sub: {}, xb: [], top: -1 };
    const structured = this.sylPatterns.some(p => p.structured);
    const cands = (i: number) => {
      const out: { e: number; pi: number; nl: number; cl: number }[] = [];
      this.sylPatterns.forEach((pt, pi) => {
        const local: typeof out = [];
        const ok = (e: number, st: St) => e > i && this.envs(pt.envs, pt.excls, i, e, st, c);
        if (!pt.structured) {
          this.m(pt.el!, i, 1, st0, c, (e, st) => { if (ok(e, st) && !local.some(x => x.e === e)) local.push({ e, pi, nl: 0, cl: 0 }); return null; });
        } else {
          const onset: El = pt.rel ? { t: 'seq', els: [pt.rel, pt.onset!] } : pt.onset!;
          this.m(onset, i, 1, st0, c, (a, s1) => this.m(pt.nucleus!, a, 1, s1, c, (b, s2) => {
            if (b === a) return null;
            const fin = (e: number, s3: St) => { if (ok(e, s3) && !local.some(x => x.e === e)) local.push({ e, pi, nl: b - a, cl: e - b }); return null; };
            return pt.coda ? this.m(pt.coda, b, 1, s2, c, fin) : fin(b, s2);
          }));
          local.sort((x, y) => y.nl - x.nl || (pt.rel ? y.cl - x.cl : x.cl - y.cl));
        }
        out.push(...local);
      });
      if (!structured) out.sort((x, y) => x.e - y.e || x.pi - y.pi);
      return out;
    };
    const fail = new Set<number>();
    const go = (i: number): { s: number; e: number; pi: number }[] | null => {
      if (i === n) return [];
      if (fail.has(i)) return null;
      for (const cd of cands(i)) { const rest = go(cd.e); if (rest) return [{ s: i, e: cd.e, pi: cd.pi }, ...rest]; }
      fail.add(i);
      return null;
    };
    const res = go(0);
    if (!res) {
      // Lexurgy leaves such a word as it was; say so, since rules about syllables then see one syllable
      const form = this.d.render(w);
      if (!this.warnings.includes(form)) this.warnings.push(form);
      return w;
    }
    const out: Tok[] = [];
    for (const sy of res) {
      if (out.length) out.push(BRK);
      const pt = this.sylPatterns[sy.pi];
      for (let q = sy.s; q < sy.e; q++) {
        const s = segs[q];
        if (pt.mat) for (const v of pt.mat) { if (v.v == null) delete s.syl[v.f.name]; else s.syl[v.f.name] = v.v; s.touch = { ...(s.touch ?? {}), [v.f.name]: v.v }; }
        out.push(s);
      }
    }
    return out;
  }

  /* ── running ── */
  runWord(input: string): RunResult {
    const trace: TraceStep[] = [];
    const stages: { name: string; form: string }[] = [];
    const cols = input.split('\t');
    let error: string | null = null;
    this.warnings = [];
    const outs: string[] = [], phon: string[] = [];
    for (const col of cols) {
      try { outs.push(this.runPhrase(col.trim(), trace, stages)); phon.push(this.lastPhonetic); }
      catch (e: any) { error = e.message; outs.push(''); phon.push(''); break; }
    }
    const warnings = this.warnings.map(f => `“${f}” does not fit the syllable patterns, so it was left undivided.`);
    return { input, output: outs.join('\t'), phonetic: phon.join('\t'), stages, trace, error, warnings };
  }
  private parsePhrase(s: string, literal: boolean): Tok[] {
    return joinWords(s.split(/ +/).filter(Boolean).map(w => this.d.tokenize(w, literal)));
  }
  private runPhrase(s: string, trace: TraceStep[], stages: { name: string; form: string }[]): string {
    this.sylMode = 'none';
    this.sylPatterns = [];
    let t: Tok[];
    if (this.derom) {
      const lit = this.derom.literal;
      t = this.tidy(this.parsePhrase(s, lit), false);
      const before = this.d.render(t);
      t = this.applyRule(this.derom, t);
      if (lit) t = this.parsePhrase(this.d.render(t), false);
      const after = this.d.render(t);
      if (after !== before) trace.push({ rule: 'deromanizer', before, after });
    } else t = this.tidy(this.parsePhrase(s, false), false);
    const cleanups: Rule[] = [];
    let normed = false;
    const runRule = (rule: Rule) => {
      if (!normed) { this.normSyl(t); normed = true; }
      const before = this.d.render(t);
      t = this.applyRule(rule, t);
      const after = this.d.render(t);
      if (after !== before) trace.push({ rule: rule.name, before, after });
    };
    const resyl = () => { if (this.sylMode === 'patterns') t = this.tidy(this.syllabify(t)); };
    for (const step of this.steps) {
      if (step.kind === 'syl') {
        if (step.mode === 'clear') { this.sylMode = 'none'; t = t.filter(x => x.k !== 1).map(x => isSeg(x) ? { ...x, syl: {} } : x); }
        else if (step.mode === 'explicit') { this.sylMode = 'explicit'; this.normSyl(t); }
        else { this.sylMode = 'patterns'; this.sylPatterns = step.patterns; resyl(); }
        normed = true;
        continue;
      }
      const rule = step.rule;
      if (rule.role === 'inter') {
        let w = t;
        if (rule.literal) w = this.parsePhrase(this.d.render(w), true);
        w = this.applyRule(rule, w);
        stages.push({ name: rule.name, form: this.d.render(w) });
        continue;
      }
      if (rule.mods.defer) continue;
      const kw = rule.block.parts.length === 1 && rule.block.parts[0].items.length === 1 && rule.block.parts[0].items[0].kind === 'kw' ? (rule.block.parts[0].items[0] as KwItem).kw : null;
      if (kw === 'off') { const i = cleanups.findIndex(r => r.name === rule.name); if (i >= 0) cleanups.splice(i, 1); continue; }
      const mark = trace.length;
      runRule(rule);
      if (rule.mods.cleanup) { if (!cleanups.includes(rule)) cleanups.push(rule); }
      else for (const cr of cleanups) runRule(cr);
      resyl();
      // show each step's result as the word is after syllables are divided again
      if (trace.length > mark) trace[trace.length - 1].after = this.d.render(t);
    }
    if (!normed) this.normSyl(t);
    this.lastPhonetic = this.d.render(t);
    if (this.rom) {
      let w = t;
      if (this.rom.literal) w = this.parsePhrase(this.d.render(w), true);
      const before = this.d.render(w);
      w = this.applyRule(this.rom, w);
      const after = this.d.render(w);
      if (after !== before) trace.push({ rule: 'romanizer', before, after });
      return after;
    }
    return this.d.render(t);
  }
}

function overlaps(claims: Claim[], s: number, e: number) {
  for (const c of claims) {
    if (s < c.e && c.s < e) return true;
    if (s === e && c.s < s && s < c.e) return true;
    if (c.s === c.e && s < c.s && c.s < e) return true;
    if (s === e && c.s === c.e && s === c.s) return true;
  }
  return false;
}
function build(t: Tok[], claims: Claim[]): Tok[] {
  const cs = [...claims].sort((a, b) => a.s - b.s || (a.e - a.s) - (b.e - b.s));
  const out: Tok[] = [];
  let pos = 0;
  for (const c of cs) { out.push(...t.slice(pos, c.s)); out.push(...c.rep); pos = Math.max(pos, c.e); }
  out.push(...t.slice(pos));
  return out;
}
function rangeIdx(t: Tok[], s: number, e: number, k: number) { const o: number[] = []; for (let q = s; q < e; q++) if (t[q].k === k) o.push(q); return o; }
function splitWords(t: Tok[]): Tok[][] { const w: Tok[][] = [[]]; for (const x of t) { if (x.k === 2) w.push([]); else w[w.length - 1].push(x); } return w; }
function joinWords(ws: Tok[][]): Tok[] { const o: Tok[] = []; ws.forEach((w, i) => { if (i) o.push(WB); o.push(...w); }); return o; }

/* ───────── file parser ───────── */
const KW_MODS = new Set(['propagate', 'ltr', 'rtl', 'defer', 'cleanup']);
const isDecl = (s: string) => !/=>/.test(s) && (/^(feature|symbol|diacritic|class|element)\s/i.test(s) || /^syllables\s*:/i.test(s) || /^deromanizer(\s+literal)?\s*:\s*$/i.test(s) || /^romanizer(-[A-Za-z0-9-]+)?(\s+literal)?\s*:\s*$/i.test(s));
const HEADER = /^([A-Za-z0-9]+(?:-[A-Za-z0-9]+)*)((?:\s+(?:[A-Za-z]+|@\S+|\[[^\]]*\]))*)\s*:\s*$/;
const BARE = /^([A-Za-z0-9]+(?:-[A-Za-z0-9]+)*)((?:\s+(?:[A-Za-z]+|@\S+|\[[^\]]*\]))*)\s*$/;
const KEYWORDS = new Set(['then', 'else', 'unchanged', 'off', 'explicit', 'clear']);

export interface CompileResult { sc: SoundChanger | null; errors: { line: number; msg: string }[] }

export function compileLsc(text: string): CompileResult {
  const sc = new SoundChanger();
  const d = sc.d;
  const errors: { line: number; msg: string }[] = [];
  // logical lines: strip comments, join continuations
  const raw = text.normalize('NFC').split(/\r?\n/);
  const lines: { n: number; s: string }[] = [];
  for (let i = 0; i < raw.length; i++) {
    let s = raw[i].replace(/(^|[^\\])#.*$/, '$1');
    const n = i + 1;
    const open = (x: string) => (x.match(/\{/g)?.length ?? 0) - (x.match(/\}/g)?.length ?? 0);
    while (i + 1 < raw.length && (open(s) > 0 || /(=>|\/|,)\s*$/.test(s))) { i++; s += ' ' + raw[i].replace(/(^|[^\\])#.*$/, '$1').trim(); }
    lines.push({ n, s: s.replace(/\s+$/, '') });
  }
  d.hasSyl = lines.some(l => /^\s*syllables\s*:/i.test(l.s));

  // pass 1: declarations
  const isStart = (s: string, k: number) => {
    const t = s.trim();
    if (!t) return false;
    if (isDecl(t)) return true;
    if (/=>/.test(t) || t.startsWith(':') || t === '(' || t === ')') return false;
    const m = HEADER.exec(t);
    if (m && !KEYWORDS.has(m[1].toLowerCase())) return true;
    const b = BARE.exec(t);
    if (b && !KEYWORDS.has(b[1].toLowerCase())) {
      const nx = lines.slice(k + 1).find(l => l.s.trim());
      return !!nx && !isDecl(nx.s.trim()) && !HEADER.test(nx.s.trim());
    }
    return false;
  };
  type Stmt = { head: { n: number; s: string }; body: { n: number; s: string }[] };
  const stmts: Stmt[] = [];
  for (let k = 0; k < lines.length; k++) {
    const l = lines[k];
    if (!l.s.trim()) continue;
    if (isStart(l.s, k) || !stmts.length || (/=>/.test(l.s) && stmts.length && /^(feature|symbol|diacritic|class|element)\s/i.test(stmts[stmts.length - 1].head.s.trim()))) stmts.push({ head: l, body: [] });
    else stmts[stmts.length - 1].body.push(l);
  }
  const lsc = (fn: () => void) => { try { fn(); } catch (e: any) { errors.push({ line: e.line ?? 0, msg: e.message }); } };

  let diaIdx = 0;
  for (const st of stmts) {
    const h = st.head.s.trim(), n = st.head.n;
    lsc(() => {
      let m;
      if ((m = /^feature\s+(.*)$/i.exec(h))) {
        let rest = m[1].trim();
        let syllable = false;
        const multi = /^(\(syllable\)\s+)?([A-Za-z0-9]+)\s*\((.*)\)\s*$/i.exec(rest);
        if (multi) {
          syllable = !!multi[1];
          const vals = multi[3].split(',').map(x => x.trim()).filter(Boolean);
          let def: string | null = null;
          const values = vals.map(v => { if (v.startsWith('*')) { def = v.slice(1); return def; } return v; });
          d.feature(multi[2], values, def, syllable, n);
        } else {
          for (let part of rest.split(',')) {
            part = part.trim();
            let syl = false;
            const sm = /^\(syllable\)\s+(.*)$/i.exec(part);
            if (sm) { syl = true; part = sm[1]; }
            const plus = part.startsWith('+');
            const name = part.replace(/^\+/, '');
            if (!/^[A-Za-z0-9]+$/.test(name)) throw new LscError(`Bad feature name "${part}"`, n);
            d.feature(name, ['+' + name, '-' + name], plus ? '-' + name : null, syl, n);
          }
          rest = '';
        }
      } else if ((m = /^symbol\s+(.*)$/i.exec(h))) {
        const body = m[1];
        const mm = /^(.*?)\s*\[([^\]]*)\]\s*$/.exec(body);
        const names = (mm ? mm[1] : body).split(',').map(x => unesc(x.trim())).filter(Boolean);
        const mat = mm ? d.matOf(mm[2].trim().split(/\s+/).filter(Boolean), n) : {};
        for (const nm of names) { if (!d.syms.has(nm)) d.symOrder.push(nm); d.syms.set(nm, mat); }
        d.invalidate();
      } else if ((m = /^diacritic\s+(\S+)\s+(.*)$/i.exec(h))) {
        const str = unesc(m[1]);
        let rest = m[2];
        const flag = (f: string) => { const re = new RegExp(`\\(${f}\\)`, 'i'); const has = re.test(rest); rest = rest.replace(re, ''); return has; };
        const before = flag('before'), first = flag('first'), floating = flag('floating');
        const mm = /\[([^\]]*)\]/.exec(rest);
        if (!mm) throw new LscError('A diacritic needs a feature matrix', n);
        const mat = d.matOf(mm[1].trim().split(/\s+/).filter(Boolean), n);
        const keys = Object.keys(mat);
        const syllable = keys.length > 0 && keys.every(k => d.feats.get(k)!.syllable);
        d.dias.push({ str, mat, before, first, floating, syllable, idx: diaIdx++ });
        d.invalidate();
      }
    });
  }
  // classes and elements (in order, after features/symbols so text is tokenized correctly)
  for (const st of stmts) {
    const h = st.head.s.trim(), n = st.head.n;
    lsc(() => {
      let m;
      if ((m = /^class\s+([A-Za-z0-9]+)\s*\{(.*)\}\s*$/i.exec(h))) {
        const p = new P(lex('{' + m[2].replace(/,\s*$/, '') + '}', n), d, n);
        const el = p.simple();
        d.classes.set(m[1], el);
      } else if ((m = /^element\s+([A-Za-z0-9]+)\s+(.*)$/i.exec(h))) {
        const p = new P(lex(m[2], n), d, n);
        const el = p.ruleElement(); p.end();
        sc.elements.set(m[1], el);
      }
    });
  }
  // rules
  const parseMods = (s: string, n: number): Mods => {
    const mods = noMods();
    const tk = lex(s.trim(), n);
    const p = new P(tk, d, n);
    while (!p.is('EOF')) {
      if (p.is('WS')) { p.next(); continue; }
      if (p.is('AT') || p.is('LK')) { mods.filters.push(p.simple()); continue; }
      const t = p.next();
      const w = t.v.toLowerCase();
      if (t.t !== 'TEXT' || !KW_MODS.has(w)) throw new LscError(`Unknown rule modifier "${t.v}"`, n);
      if (w === 'propagate') mods.propagate = true;
      else if (w === 'ltr') mods.dir = 'ltr';
      else if (w === 'rtl') mods.dir = 'rtl';
      else if (w === 'defer') mods.defer = true;
      else if (w === 'cleanup') mods.cleanup = true;
    }
    return mods;
  };
  const parseExpr = (s: string, n: number, literal: boolean): Expr => {
    const p = new P(lex(s.trim(), n), d, n, literal);
    const from = p.uncond();
    p.expect('CHANGE', '"=>"');
    const to = p.uncond();
    const { envs, excls } = p.compoundEnv();
    p.end();
    const flat = (el: El, top = true): El[] => {
      if (el.t === 'seq' && top) return el.els.flatMap(x => flat(x, false));
      if (el.t === 'ref') { const r = sc.elements.get(el.name); if (r && (r.t === 'seq' || r.t === 'ref')) return flat(r, true); }
      return [el];
    };
    const fromTop = flat(from), toTop = flat(to);
    const lift = new Map<El, number>();
    const unwrap = (el: El): El => {
      for (;;) {
        if (el.t === 'cap' || el.t === 'env') el = el.el;
        else if (el.t === 'ref') el = sc.resolve(el.name);
        else if (el.t === 'and') el = el.a;
        else return el;
      }
    };
    const consider = (i: number, target: El[]) => {
      const x = unwrap(fromTop[i]);
      const hasAlt = target.some(e => e.t === 'alt' || (e.t === 'ref' && sc.resolve(e.name).t === 'alt'));
      if (x.t === 'seq' && target.length > 1 && x.els.length === target.length) lift.set(x, i);
      else if (x.t === 'alt' && x.opts.length > 1 && target.length > 1 && x.opts.some(o => o.t === 'seq' && o.els.length === target.length)) lift.set(x, i);
      else if (x.t === 'rep') {
        const inner = x.el.t === 'seq' ? x.el.els : [x.el];
        if (inner.length === target.length && (target.length > 1 || hasAlt)) lift.set(x, i);
      }
    };
    if (fromTop.length === toTop.length) fromTop.forEach((_, i) => { const t0 = toTop[i]; consider(i, t0.t === 'seq' ? t0.els : [t0]); });
    else if (fromTop.length === 1) consider(0, toTop);
    return { kind: 'expr', from, to, envs, excls, fromTop, toTop, lift, line: n, src: s.trim() };
  };
  const parseBlock = (body0: { n: number; s: string }[], literal: boolean): Block => {
    const bal = (x: string) => (x.match(/\(/g)?.length ?? 0) - (x.match(/\)/g)?.length ?? 0);
    const body: { n: number; s: string }[] = [];
    for (const l of body0) {
      let t = l.s.trim();
      const te = /^(then|else)\b([^:]*):\s*(.*)$/i.exec(t);
      if (te) { body.push({ n: l.n, s: `${te[1]}${te[2]}:` }); t = te[3].trim(); }
      while (t.startsWith('(') && bal(t) > 0) { body.push({ n: l.n, s: '(' }); t = t.slice(1).trim(); }
      let close = 0;
      while (t.endsWith(')') && bal(t) < 0) { t = t.slice(0, -1).trim(); close++; }
      if (t) body.push({ n: l.n, s: t });
      for (let c = 0; c < close; c++) body.push({ n: l.n, s: ')' });
    }
    let k = 0;
    const blk = (): Block => {
      const parts: Part[] = [{ type: 'first', mods: null, items: [] }];
      while (k < body.length) {
        const { n, s } = body[k];
        const t = s.trim();
        if (t === ')') return { kind: 'block', parts };
        k++;
        if (!t) continue;
        const te = /^(then|else)\b([^:]*):\s*(.*)$/i.exec(t);
        const cur = () => parts[parts.length - 1];
        let content = t;
        if (te) {
          const mods = te[2].trim() ? parseMods(te[2], n) : null;
          parts.push({ type: te[1].toLowerCase() as 'then' | 'else', mods, items: [] });
          content = te[3].trim();
          if (!content) continue;
        }
        lsc(() => {
          if (content === '(') { const inner = blk(); k++; cur().items.push(inner); }
          else if (/^:[A-Za-z0-9-]+$/.test(content)) cur().items.push({ kind: 'ref', name: content.slice(1), line: n });
          else if (/^(unchanged|off)$/i.test(content)) cur().items.push({ kind: 'kw', kw: content.toLowerCase() as 'unchanged' | 'off' });
          else cur().items.push(parseExpr(content, n, literal));
        });
      }
      return { kind: 'block', parts };
    };
    const b = blk();
    b.parts = b.parts.filter((p, i) => i === 0 || p.items.length);
    return b;
  };
  const usesWB = (st: Stmt) => [st.head, ...st.body].some(l => l.s.includes('$$'));

  for (const st of stmts) {
    const h = st.head.s.trim(), n = st.head.n;
    lsc(() => {
      let m;
      if (/^(feature|symbol|diacritic|class|element)\s/i.test(h)) {
        if (st.body.length) throw new LscError('Unexpected line after a declaration', st.body[0].n);
        return;
      }
      if (/^syllables\s*:/i.test(h)) {
        const ls = st.body.map(l => ({ n: l.n, s: l.s.trim() })).filter(l => l.s);
        if (ls.length === 1 && /^(explicit|clear)$/i.test(ls[0].s)) { sc.steps.push({ kind: 'syl', mode: ls[0].s.toLowerCase() as 'explicit' | 'clear', patterns: [] }); return; }
        const patterns: SylPattern[] = [];
        for (const l of ls) lsc(() => patterns.push(parseSyl(l.s, l.n, d)));
        sc.steps.push({ kind: 'syl', mode: 'patterns', patterns });
        return;
      }
      if ((m = /^deromanizer(\s+literal)?\s*:\s*$/i.exec(h))) {
        const lit = !!m[1];
        sc.derom = { name: 'deromanizer', mods: noMods(), block: parseBlock(st.body, lit), line: n, usesWB: usesWB(st), literal: lit, role: 'derom' };
        return;
      }
      if ((m = /^romanizer-([A-Za-z0-9-]+)(\s+literal)?\s*:\s*$/i.exec(h))) {
        const lit = !!m[2];
        const rule: Rule = { name: m[1], mods: noMods(), block: parseBlock(st.body, lit), line: n, usesWB: usesWB(st), literal: lit, role: 'inter' };
        sc.steps.push({ kind: 'rule', rule });
        return;
      }
      if ((m = /^romanizer(\s+literal)?\s*:\s*$/i.exec(h))) {
        const lit = !!m[1];
        sc.rom = { name: 'romanizer', mods: noMods(), block: parseBlock(st.body, lit), line: n, usesWB: usesWB(st), literal: lit, role: 'rom' };
        return;
      }
      if (/=>/.test(h) && !HEADER.test(h)) {
        const rule: Rule = { name: `line-${n}`, mods: noMods(), block: parseBlock([st.head, ...st.body], false), line: n, usesWB: usesWB(st), literal: false, role: 'rule' };
        sc.steps.push({ kind: 'rule', rule });
        return;
      }
      m = HEADER.exec(h) ?? BARE.exec(h);
      if (!m) throw new LscError(`Can't read this line: "${h}"`, n);
      const name = m[1];
      const mods = parseMods(m[2] ?? '', n);
      const block = parseBlock(st.body, false);
      const rule: Rule = { name, mods, block, line: n, usesWB: usesWB(st), literal: false, role: 'rule' };
      const isOff = block.parts.length === 1 && block.parts[0].items.length === 1 && block.parts[0].items[0].kind === 'kw' && (block.parts[0].items[0] as KwItem).kw === 'off';
      if (!isOff) sc.rules.set(name, rule);
      sc.steps.push({ kind: 'rule', rule });
    });
  }
  errors.sort((a, b) => a.line - b.line);
  return { sc: errors.length ? null : sc, errors };
}

function unesc(s: string) { return s.replace(/\\(.)/gu, '$1'); }

function parseSyl(s: string, n: number, d: Decl): SylPattern {
  const p = new P(lex(s, n), d, n);
  let mat: MV[] | null = null;
  const tryMat = () => { if (p.is('CHANGE')) { p.next(); const m = p.matrix(); if (m.t === 'mat') mat = m.vals; } };
  let a = p.uncond();
  let rel: El | undefined, onset: El | undefined, nucleus: El | undefined, coda: El | undefined;
  let structured = false;
  if (p.is('QCOLON')) { p.next(); rel = a; a = p.uncond(); }
  if (p.is('DCOLON')) {
    structured = true; onset = a; p.next(); nucleus = p.uncond();
    if (p.is('DCOLON')) { p.next(); coda = p.uncond(); }
  }
  tryMat();
  const { envs, excls } = p.compoundEnv();
  tryMat();
  p.end();
  return structured ? { rel, onset, nucleus, coda, mat, envs, excls, structured } : { el: a, mat, envs, excls, structured };
}

/* ── convenience for the app ── */
export function runLsc(text: string, words: string[]) {
  const { sc, errors } = compileLsc(text);
  if (!sc) return { errors, results: [] as RunResult[] };
  return { errors, results: words.map(w => sc.runWord(w)) };
}
