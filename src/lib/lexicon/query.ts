import { alphabetCompare, inflect, paradigmsFor, type Paradigm } from './polyglot';
import type { Dict, FieldDef, Row } from './types';
import { STATUSES } from './types';

/* Search, filters, sorting and columns for the dictionary, all in the browser so that typing in the
   search box and changing filters is instant even with tens of thousands of entries. */

/* ── text matching: case-insensitive, and optionally ignoring accents (é = e, ŋ ≠ n) ── */
const MARKS = /[̀-ͯ]/g;
export const fold = (s: string, accents: boolean) => (accents ? s.toLowerCase() : s.normalize('NFD').replace(MARKS, '').toLowerCase());

/* ── columns ── */
export type ColType = 'text' | 'longtext' | 'enum' | 'tags' | 'number' | 'bool' | 'date' | 'list';
export interface Col {
  key: string; label: string; width: number; type: ColType;
  get: (r: Row) => unknown;             // the value for sorting and filtering
  text: (r: Row) => string;             // the value as shown and exported
  edit?: 'text' | 'pos' | 'cls' | 'status' | 'field';
  options?: { value: string; label: string }[];
  field?: FieldDef;
}

export function columns(d: Dict): Col[] {
  const pos = new Map(d.pos.map(p => [p.id, p])), cls = new Map(d.classes.map(c => [c.id, c])), tags = new Map(d.tags.map(t => [t.id, t]));
  const day = (iso: string) => iso.slice(0, 10);
  const mor = new Map((d.morphemes ?? []).map(m => [m.id, m]));
  const coll = new Map((d.collections ?? []).map(c => [c.id, c]));
  const inColl = new Map<string, string[]>();
  for (const c of d.collections ?? []) if (c.kind === 'manual') for (const e of c.entries) inColl.set(e, [...(inColl.get(e) ?? []), c.id]);
  const cols: Col[] = [
    { key: 'h', label: 'Headword', width: 180, type: 'text', get: r => r.h, text: r => r.h, edit: 'text' },
    { key: 'i', label: 'IPA', width: 130, type: 'text', get: r => r.i ?? '', text: r => r.i ?? '', edit: 'text' },
    { key: 'p', label: 'Part of speech', width: 120, type: 'enum', get: r => r.p ?? '', text: r => (r.p ? pos.get(r.p)?.name ?? '' : ''), edit: 'pos',
      options: d.pos.map(p => ({ value: p.id, label: p.name + (p.abbr ? ` (${p.abbr})` : '') })) },
    { key: 'd', label: 'Definition', width: 300, type: 'list', get: r => r.d.join('; '), text: r => r.d.map((x, i) => (r.d.length > 1 ? `${i + 1}. ` : '') + x).join('  '), edit: 'text' },
    { key: 'c', label: 'Word class', width: 130, type: 'enum', get: r => r.c ?? '', text: r => (r.c ? cls.get(r.c)?.name ?? '' : ''), edit: 'cls',
      options: d.classes.map(c => ({ value: c.id, label: c.name })) },
    { key: 'tg', label: 'Tags', width: 170, type: 'tags', get: r => r.tg, text: r => r.tg.map(t => tags.get(t)?.name).filter(Boolean).join(', '),
      options: d.tags.map(t => ({ value: t.id, label: t.name })) },
    { key: 'ua', label: 'Last modified', width: 120, type: 'date', get: r => r.ua, text: r => day(r.ua) },
    { key: 'tr', label: 'Translation', width: 200, type: 'list', get: r => r.tr.join('; '), text: r => r.tr.join('; '), edit: 'text' },
    { key: 'g', label: 'Gloss', width: 120, type: 'list', get: r => r.g.join('; '), text: r => r.g.join('; ') },
    { key: 'a', label: 'Alternate spellings', width: 160, type: 'list', get: r => r.a.join(', '), text: r => r.a.join(', ') },
    { key: 't', label: 'Transliteration', width: 140, type: 'text', get: r => r.t ?? '', text: r => r.t ?? '', edit: 'text' },
    { key: 's', label: 'Status', width: 100, type: 'enum', get: r => r.s, text: r => STATUSES.find(s => s.value === r.s)?.label ?? r.s, edit: 'status', options: STATUSES },
    { key: 'n', label: 'Notes', width: 220, type: 'longtext', get: r => r.n ?? '', text: r => r.n ?? '', edit: 'text' },
    { key: 'x', label: 'Examples', width: 240, type: 'longtext', get: r => r.x ?? '', text: r => r.x ?? '' },
    { key: 'e', label: 'Etymology', width: 220, type: 'longtext', get: r => r.e ?? '', text: r => r.e ?? '' },
    { key: 'r', label: 'Related words', width: 180, type: 'longtext', get: r => r.r ?? '', text: r => r.r ?? '' },
    { key: 'ca', label: 'Created', width: 110, type: 'date', get: r => r.ca, text: r => day(r.ca) },
    { key: 'fm', label: 'Inflected forms', width: 200, type: 'longtext', get: r => r.fm ?? '', text: r => r.fm ?? '' },
    { key: 'mo', label: 'Morphemes', width: 170, type: 'tags', get: r => r.mo ?? [], text: r => (r.mo ?? []).map(m => mor.get(m)?.form).filter(Boolean).join(' + '),
      options: (d.morphemes ?? []).map(m => ({ value: m.id, label: m.form + (m.gloss ? ` ‘${m.gloss}’` : '') })) },
    { key: 'cl', label: 'Collections', width: 170, type: 'tags', get: r => inColl.get(r.id) ?? [], text: r => (inColl.get(r.id) ?? []).map(c => coll.get(c)?.name).filter(Boolean).join(', '),
      options: (d.collections ?? []).filter(c => c.kind === 'manual').map(c => ({ value: c.id, label: c.name })) },
  ];
  for (const f of d.fields) {
    const v = (r: Row) => r.f[f.id];
    cols.push({
      key: 'f:' + f.id, label: f.name, width: f.kind === 'longtext' ? 220 : 130, field: f, edit: 'field',
      type: f.kind === 'number' ? 'number' : f.kind === 'boolean' ? 'bool' : f.kind === 'choice' ? 'enum' : f.kind === 'multichoice' ? 'tags' : f.kind === 'date' ? 'date' : f.kind === 'longtext' ? 'longtext' : 'text',
      options: f.options.map(o => ({ value: o, label: o })),
      get: r => v(r) ?? (f.kind === 'multichoice' ? [] : ''),
      text: r => { const x = v(r); return x == null ? '' : Array.isArray(x) ? x.join(', ') : typeof x === 'boolean' ? (x ? 'Yes' : 'No') : String(x); },
    });
  }
  return cols;
}
export const DEFAULT_COLS = ['h', 'i', 'p', 'd', 'c', 'tg', 'ua'];

/* ── search across every text field ── */
export function searchBlob(r: Row, d: Dict, accents: boolean): string {
  const tags = r.tg.map(t => d.tags.find(x => x.id === t)?.name ?? '');
  const fields = Object.values(r.f).map(v => (Array.isArray(v) ? v.join(' ') : String(v ?? '')));
  // forms made by the inflection tables are found too, not only the ones corrected by hand
  const gen: string[] = [];
  for (const p of paradigmsFor(d.language.settings?.paradigms as Paradigm[] | undefined, r.p)) { try { gen.push(...inflect(p, r.h, r.c).values()); } catch { /* a bad rule shows on the Morphology page */ } }
  return fold([r.h, ...r.a, r.t, r.i, ...r.d, ...r.tr, ...r.g, ...tags, r.x, r.e, r.r, r.n, r.fm, ...gen, ...fields].filter(Boolean).join('\u0001'), accents);
}

/* ── filters: conditions joined by AND or OR ── */
export type Op = 'contains' | 'not_contains' | 'is' | 'is_not' | 'starts' | 'ends' | 'empty' | 'not_empty' | 'regex' | 'lt' | 'gt' | 'before' | 'after' | 'within' | 'true' | 'false' | 'has' | 'has_not';
export interface Cond { col: string; op: Op; value: string }
export interface Filter { join: 'and' | 'or'; conds: Cond[] }

export function opsFor(t: ColType): { value: Op; label: string }[] {
  switch (t) {
    case 'enum': return [{ value: 'is', label: 'is' }, { value: 'is_not', label: 'is not' }, { value: 'empty', label: 'is empty' }, { value: 'not_empty', label: 'is not empty' }];
    case 'tags': return [{ value: 'has', label: 'includes' }, { value: 'has_not', label: 'does not include' }, { value: 'empty', label: 'is empty' }, { value: 'not_empty', label: 'is not empty' }];
    case 'number': return [{ value: 'is', label: '=' }, { value: 'is_not', label: '≠' }, { value: 'lt', label: '<' }, { value: 'gt', label: '>' }, { value: 'empty', label: 'is empty' }, { value: 'not_empty', label: 'is not empty' }];
    case 'bool': return [{ value: 'true', label: 'is yes' }, { value: 'false', label: 'is not yes' }];
    case 'date': return [{ value: 'within', label: 'in the last … days' }, { value: 'before', label: 'before' }, { value: 'after', label: 'after' }, { value: 'empty', label: 'is empty' }];
    default: return [{ value: 'contains', label: 'contains' }, { value: 'not_contains', label: 'does not contain' }, { value: 'is', label: 'is' }, { value: 'is_not', label: 'is not' },
      { value: 'starts', label: 'starts with' }, { value: 'ends', label: 'ends with' }, { value: 'empty', label: 'is empty' }, { value: 'not_empty', label: 'is not empty' }, { value: 'regex', label: 'matches pattern' }];
  }
}
export const needsValue = (op: Op) => !['empty', 'not_empty', 'true', 'false'].includes(op);

/** Builds one test function per condition, once, so filtering many rows stays fast. */
export function compile(filter: Filter, cols: Col[], accents: boolean): ((r: Row) => boolean) | null {
  const tests: ((r: Row) => boolean)[] = [];
  for (const c of filter.conds) {
    const col = cols.find(x => x.key === c.col);
    if (!col || (needsValue(c.op) && !c.value.trim() && c.op !== 'is' && c.op !== 'is_not')) continue;
    const v = fold(c.value.trim(), accents);
    let re: RegExp | null = null;
    if (c.op === 'regex') { try { re = new RegExp(c.value, accents ? 'u' : 'iu'); } catch { continue; } }
    const days = Number(c.value), cut = Date.now() - days * 864e5, at = Date.parse(c.value);
    tests.push(r => {
      const raw = col.get(r);
      if (col.type === 'tags') {
        const arr = (raw as unknown[]).map(String);
        if (c.op === 'empty') return arr.length === 0;
        if (c.op === 'not_empty') return arr.length > 0;
        return c.op === 'has' ? arr.includes(c.value) : !arr.includes(c.value);
      }
      if (col.type === 'enum') {
        const s = String(raw ?? '');
        if (c.op === 'empty') return !s; if (c.op === 'not_empty') return !!s;
        return c.op === 'is' ? s === c.value : s !== c.value;
      }
      if (col.type === 'bool') return c.op === 'true' ? raw === true : raw !== true;
      if (col.type === 'number') {
        if (c.op === 'empty') return raw === '' || raw == null; if (c.op === 'not_empty') return !(raw === '' || raw == null);
        const n = Number(raw), w = Number(c.value);
        if (raw === '' || raw == null || Number.isNaN(n)) return c.op === 'is_not';
        return c.op === 'is' ? n === w : c.op === 'is_not' ? n !== w : c.op === 'lt' ? n < w : n > w;
      }
      if (col.type === 'date') {
        const s = String(raw ?? '');
        if (c.op === 'empty') return !s;
        const t = Date.parse(s);
        return c.op === 'within' ? t >= cut : c.op === 'before' ? t < at : t >= at;
      }
      const s = fold(String(raw ?? ''), accents);
      switch (c.op) {
        case 'contains': return s.includes(v);
        case 'not_contains': return !s.includes(v);
        case 'is': return s === v;
        case 'is_not': return s !== v;
        case 'starts': return s.startsWith(v);
        case 'ends': return s.endsWith(v);
        case 'empty': return !s.trim();
        case 'not_empty': return !!s.trim();
        case 'regex': return re!.test(String(raw ?? ''));
        default: return true;
      }
    });
  }
  if (!tests.length) return null;
  return filter.join === 'and' ? r => tests.every(t => t(r)) : r => tests.some(t => t(r));
}

/* ── sorting ── */
export interface Sort { key: string; dir: 'asc' | 'desc' }
const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });
export function sorter(sort: Sort, cols: Col[], alphabet?: string | null): (a: Row, b: Row) => number {
  const col = cols.find(c => c.key === sort.key) ?? cols[0];
  const k = sort.dir === 'asc' ? 1 : -1;
  const abc = alphabetCompare(alphabet);
  const words = (x: string, y: string) => (abc ? abc(x, y) : collator.compare(x, y));
  return (a, b) => {
    const x = col.type === 'date' || col.type === 'number' ? col.get(a) : col.text(a), y = col.type === 'date' || col.type === 'number' ? col.get(b) : col.text(b);
    const ex = x === '' || x == null, ey = y === '' || y == null;
    if (ex !== ey) return ex ? 1 : -1;          // empty values last, whichever the direction
    let r = col.type === 'number' ? Number(x) - Number(y) : col.type === 'date' ? String(x).localeCompare(String(y)) : col.key === 'h' ? words(String(x), String(y)) : collator.compare(String(x), String(y));
    if (!r) r = words(a.h, b.h);
    return r * k;
  };
}

/* ── view state, saved per language ── */
export interface ViewState { mode: 'table' | 'cards'; cols: string[]; widths: Record<string, number>; sort: Sort; q: string; accents: boolean; filter: Filter }
export const defaultView = (): ViewState => ({ mode: 'table', cols: [...DEFAULT_COLS], widths: {}, sort: { key: 'h', dir: 'asc' }, q: '', accents: false, filter: { join: 'and', conds: [] } });

/** Runs search, filters and sort: what both views show. */
export function apply(rows: Row[], blobs: Map<string, string>, view: ViewState, cols: Col[], alphabet?: string | null): Row[] {
  const q = fold(view.q.trim(), view.accents);
  const test = compile(view.filter, cols, view.accents);
  const out = rows.filter(r => (!q || (blobs.get(r.id) ?? '').includes(q)) && (!test || test(r)));
  return out.sort(sorter(view.sort, cols, alphabet));
}

/* ── CSV / TSV ── */
export function toDelimited(rows: string[][], sep: string): string {
  const esc = (s: string) => (sep === '\t' ? s.replace(/[\t\r\n]+/g, ' ') : /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  return rows.map(r => r.map(c => esc(c ?? '')).join(sep)).join('\r\n');
}
export function parseDelimited(text: string, sep: string): string[][] {
  const out: string[][] = []; let row: string[] = [], cell = '', q = false;
  const s = text.replace(/^﻿/, '');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) {
      if (ch === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += ch;
    } else if (ch === '"' && cell === '' && sep !== '\t') q = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && s[i + 1] === '\n') i++; row.push(cell); out.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); out.push(row); }
  return out.filter(r => r.some(c => c.trim() !== ''));
}
