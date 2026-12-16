/* Per-language grammar tools kept in lx_languages.settings:
   - inflection tables (declensions, conjugations): dimensions per part of speech, and ordered rules that build each cell;
   - spelling-to-pronunciation rules, which make IPA from a headword;
   - an alphabetical order for sorting the dictionary. */

/* ───────── inflection tables ───────── */
export interface PDim { name: string; values: string[] }
export interface PRule {
  id: string;
  /** what the rule applies to: cell keys ("plural genitive") or single values ("plural": every plural cell); empty: every cell */
  cells: string[];
  /** applies only to headwords matching this regular expression (empty: all) */
  when?: string;
  /** applies only to entries of this word class (empty: all) */
  cls?: string | null;
  /** regular expression to find, and its replacement ($1… for groups) */
  find: string;
  replace: string;
}
export interface Paradigm { id: string; name: string; pos: string | null; dims: PDim[]; rules: PRule[]; notes?: string }
export interface Cell { key: string; values: string[] }

export const newId = () => Math.random().toString(36).slice(2, 10);

export function cells(p: Paradigm): Cell[] {
  const dims = p.dims.filter(d => d.name.trim() && d.values.some(v => v.trim()));
  if (!dims.length) return [{ key: 'form', values: [] }];
  let out: string[][] = [[]];
  for (const d of dims) out = out.flatMap(prev => d.values.filter(v => v.trim()).map(v => [...prev, v.trim()]));
  return out.map(values => ({ key: values.join(' '), values }));
}
/** The label a cell's form carries in an entry's forms list. */
export const formLabel = (p: Paradigm, key: string) => `${p.name}: ${key}`.slice(0, 120);

function re(src: string, what: string): RegExp {
  try { return new RegExp(src, 'u'); } catch { throw new Error(`${what} “${src}” is not a valid pattern`); }
}
export function ruleProblem(r: PRule): string | null {
  try { if (r.when) re(r.when, 'Condition'); if (r.find) re(r.find, 'Pattern'); return null; } catch (e) { return (e as Error).message; }
}
/** Every cell's form for a headword: the headword, changed in order by each rule that applies to the cell. */
export function inflect(p: Paradigm, headword: string, cls: string | null): Map<string, string> {
  const out = new Map<string, string>();
  const w = headword.trim();
  for (const c of cells(p)) {
    let f = w;
    for (const r of p.rules) {
      if (r.cells.length && !r.cells.some(sel => sel === c.key || c.values.includes(sel))) continue;
      if (r.cls && r.cls !== cls) continue;
      if (ruleProblem(r)) continue;
      if (r.when && !re(r.when, 'Condition').test(w)) continue;
      if (!r.find) { f = f + r.replace; continue; }
      f = f.replace(new RegExp(r.find, 'gu'), r.replace);
    }
    out.set(c.key, f);
  }
  return out;
}
export const paradigmsFor = (all: Paradigm[] | undefined, pos: string | null | undefined) => (all ?? []).filter(p => !p.pos || p.pos === pos);

/* ───────── spelling → pronunciation ───────── */
export interface SpellRule { id: string; spelling: string; ipa: string }
/** Reads the word left to right; at each point the first rule (in order) that matches there is used. */
export function spellToIpa(rules: SpellRule[], word: string): { ipa: string; missing: string[] } {
  const w = word.trim().toLowerCase();
  const compiled = rules.filter(r => r.spelling).map(r => {
    const start = r.spelling.startsWith('^');
    const src = start ? r.spelling.slice(1) : r.spelling;
    try { return { start, rx: new RegExp('^(?:' + src + ')', 'u'), ipa: r.ipa }; } catch { return null; }
  }).filter(Boolean) as { start: boolean; rx: RegExp; ipa: string }[];
  let out = '';
  const missing: string[] = [];
  for (let i = 0; i < w.length;) {
    const rest = w.slice(i);
    let done = false;
    for (const r of compiled) {
      if (r.start && i > 0) continue;
      const m = r.rx.exec(rest);
      if (!m || !m[0]) continue;
      out += r.ipa.replace(/\$(&|\d)/g, (_x, g: string) => (g === '&' ? m[0] : m[+g] ?? ''));
      i += m[0].length; done = true; break;
    }
    if (!done) {
      const ch = String.fromCodePoint(w.codePointAt(i)!);
      if (/\s/.test(ch)) out += ch; else { out += ch; if (!missing.includes(ch)) missing.push(ch); }
      i += ch.length;
    }
  }
  return { ipa: out, missing };
}
export function spellProblem(r: SpellRule): string | null {
  if (!r.spelling) return null;
  try { new RegExp(r.spelling.replace(/^\^/, ''), 'u'); return null; } catch { return `“${r.spelling}” is not a valid pattern`; }
}

/* ───────── alphabetical order ───────── */
/** "a b c ch d" → a comparison that sorts by that order; letters not listed come after, in code-point order. */
export function alphabetCompare(order: string | null | undefined): ((a: string, b: string) => number) | null {
  const letters = (order ?? '').split(/[\s,]+/).map(s => s.normalize('NFC').toLowerCase()).filter(Boolean);
  if (!letters.length) return null;
  const rank = new Map<string, number>();
  letters.forEach((l, i) => { if (!rank.has(l)) rank.set(l, i); });
  const byLen = [...rank.keys()].sort((x, y) => y.length - x.length);
  const keyOf = (w: string) => {
    const s = w.normalize('NFC').toLowerCase();
    const k: number[] = [];
    for (let i = 0; i < s.length;) {
      const hit = byLen.find(l => s.startsWith(l, i));
      if (hit) { k.push(rank.get(hit)!); i += hit.length; continue; }
      const cp = s.codePointAt(i)!;
      if (!/[\s\-'’.]/u.test(String.fromCodePoint(cp))) k.push(10000 + cp);
      i += cp > 0xffff ? 2 : 1;
    }
    return k;
  };
  const cache = new Map<string, number[]>();
  const key = (w: string) => { let k = cache.get(w); if (!k) { k = keyOf(w); cache.set(w, k); } return k; };
  return (a, b) => {
    const x = key(a), y = key(b);
    for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) return x[i] - y[i];
    return x.length - y.length || (a < b ? -1 : a > b ? 1 : 0);
  };
}

/* ───────── settings shapes ───────── */
export interface PolyglotSettings { paradigms?: Paradigm[]; spelling?: SpellRule[]; alphabet?: string }
