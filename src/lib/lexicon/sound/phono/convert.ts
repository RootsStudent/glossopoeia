/* Carries sound changes written before the phonological notation into it.
   Earlier rules stay stored with the language; this only writes a starting point for the editor.
   Lines that can't be carried over are kept as comments, marked with "earlier:". */
import type { SoundConfig } from '../../client';

const ARROW = /\s*(=>|->|→|>)\s*/;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/* affricates written without a tie bar were one sound in the earlier notations */
const DIGRAPHS: [string, string][] = [['tʃ', 't͡ʃ'], ['dʒ', 'd͡ʒ'], ['ts', 't͡s'], ['dz', 'd͡z'], ['tɕ', 't͡ɕ'], ['dʑ', 'd͡ʑ'], ['ʈʂ', 'ʈ͡ʂ'], ['ɖʐ', 'ɖ͡ʐ'], ['pf', 'p͡f']];
function digraphs(text: string): string[] {
  const code = text.split('\n').filter(l => !/^\s*(#|\/\/)/.test(l)).join('\n');
  return DIGRAPHS.filter(([d]) => code.includes(d)).map(([d, t]) => `symbol ${d} = ${t}`);
}

/** one change in the earlier simple or classic form: a > b / x _ y // z */
function rule(t: string): string {
  let r = t.replace(ARROW, ' > ');
  // "//" and "unless" were exceptions; "//" is a comment now
  r = r.replace(/\s*\/\/\s*/, ' unless ');
  r = r.replace(/\s+_\s+/g, '_').replace(/\s+_/g, '_').replace(/_\s+/g, '_');
  r = r.replace(/\*/g, '0').replace(/\/_/g, '/ _');
  return r.trim();
}

export function fromSimple(text: string): string {
  const out: string[] = ['// Carried over from this language’s earlier sound changes. Check each rule; lines marked “earlier:” need rewriting by hand.', ''];
  const classNames = new Map<string, string>();
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  for (const l of lines) { const m = /^\s*([A-Za-z][A-Za-z0-9]*)\s*=(?!>)\s*(.*)$/.exec(l); if (m && !/^[A-Z]/.test(m[1])) classNames.set(m[1], cap(m[1])); }
  const rename = (s: string) => { let r = s; for (const [a, b] of classNames) r = r.replace(new RegExp(`(?<![\\p{L}])${a}(?![\\p{L}])`, 'gu'), b); return r; };
  let inSteps = false;
  for (const raw of lines) {
    const t = raw.trim();
    const indented = /^\s+\S/.test(raw);
    if (!t) { out.push(''); inSteps = false; continue; }
    if (t.startsWith('#')) { out.push('// ' + t.replace(/^#+\s*/, '')); continue; }
    if (indented && inSteps) {
      if (/^otherwise\b/i.test(t)) { out.push(`// earlier: ${t}`); continue; }
      out.push(change(t)); continue;
    }
    inSteps = false;
    let m: RegExpExecArray | null;
    if ((m = /^([A-Za-z][A-Za-z0-9]*)\s*=(?!>)\s*(.*)$/.exec(t))) { out.push(`class ${cap(m[1])} = ${m[2].trim()}`); continue; }
    if ((m = /^==+\s*(.*?)\s*=*$/.exec(t)) || (m = /^stage\s*:\s*(.+)$/i.exec(t))) { out.push(`== ${m[1].trim() || 'Stage'} ==`); continue; }
    if ((m = /^(read|input|spelling in)\s*:\s*(.*)$/i.exec(t))) { for (const x of m[2].split(';')) if (x.trim()) out.push('read ' + x.trim().replace(ARROW, ' > ')); continue; }
    if ((m = /^(write|output|spelling out|spelling)\s*:\s*(.*)$/i.exec(t))) { for (const x of m[2].split(';')) if (x.trim()) out.push('write ' + x.trim().replace(ARROW, ' > ')); continue; }
    if (/^(syllables?|stress)\s*:/i.test(t) || /^(feature|symbol|diacritic|element|class)\b/i.test(t)) { out.push(`// earlier: ${t}`); continue; }
    // a named rule, possibly with options and indented steps
    if ((m = /^([^:>]+?)\s*(?:\(([^)]*)\))?\s*:\s*(.*)$/.exec(t)) && !ARROW.test(m[1])) {
      const opts = (m[2] ?? '').toLowerCase();
      const o = [/repeat|propagate|until/.test(opts) ? '@repeat' : '', /left to right|ltr/.test(opts) ? '@ltr' : '', /right to left|rtl/.test(opts) ? '@rtl' : ''].filter(Boolean).join(' ');
      out.push(`// ${m[1].trim()}`);
      if (m[3].trim()) out.push(change(m[3].trim()) + (o ? ' ' + o : ''));
      else { inSteps = true; if (o) out.push(`// (each step: ${o})`); }
      continue;
    }
    if (ARROW.test(t)) { out.push(change(t)); continue; }
    out.push(`// earlier: ${t}`);
  }
  const sy = digraphs(text);
  if (sy.length) out.splice(2, 0, '// affricates written without a tie bar are one sound', ...sy, '');
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';

  function change(t: string): string {
    if (/^use\s/i.test(t)) return `// earlier: ${t}`;
    if (t.includes(';')) return `// earlier (these changed at the same time; write them as one rule with lists): ${t}`;
    return rename(rule(t));
  }
}

export function fromClassic(cfg: Partial<SoundConfig>): string {
  const out: string[] = ['// Carried over from this language’s earlier rule list. Check each rule; lines marked “earlier:” need rewriting by hand.', ''];
  for (const l of String(cfg.classes ?? '').split('\n')) {
    const m = /^\s*([A-Za-z][A-Za-z0-9]*)\s*=\s*(.*)$/.exec(l);
    if (m) out.push(`class ${cap(m[1])} = ${m[2].trim()}`);
  }
  for (const p of String(cfg.input ?? '').split(/\n|;/)) if (ARROW.test(p)) out.push('read ' + p.trim().replace(ARROW, ' > '));
  out.push('');
  for (const it of cfg.items ?? []) {
    if (it.t === 's') { out.push(`== ${it.name || 'Stage'}${it.years ? ` (${it.years})` : ''} ==`); continue; }
    const t = it.text.trim();
    if (!t) continue;
    const prefix = it.on ? '' : '// (switched off) ';
    if (it.note) out.push(`// ${it.note}`);
    if (!ARROW.test(t) || /^re\s/.test(t) || /\b(syncope|apocope|degeminate|final devoicing|stress)\b/i.test(t)) out.push(`// earlier: ${t}`);
    else out.push(prefix + rule(t));
  }
  for (const p of String(cfg.roman ?? '').split(/\n|;/)) if (ARROW.test(p)) out.push('write ' + p.trim().replace(ARROW, ' > '));
  const sy = digraphs(out.join('\n'));
  if (sy.length) out.splice(2, 0, ...sy, '');
  return out.join('\n').trim() + '\n';
}

export function fromAdvanced(lsc: string): string {
  return ['// This language’s earlier sound changes, kept here for reference. They use a different notation:',
    '// rewrite them as rules of the form  target > change / environment  below.', '',
    ...lsc.replace(/\r\n?/g, '\n').split('\n').map(l => (l.trim() ? '// earlier: ' + l : '')), ''].join('\n');
}

/** the earlier rules of a saved configuration, as a starting point in the phonological notation; null if there are none */
export function earlierRules(cfg: Partial<SoundConfig>): { kind: 'simple' | 'advanced' | 'list'; text: string } | null {
  if (cfg.mode === 'lexurgy' && (cfg.lsc ?? '').trim()) return { kind: 'advanced', text: fromAdvanced(cfg.lsc!) };
  if ((cfg.mode === 'studio' || !cfg.mode) && (cfg.items ?? []).length) return { kind: 'list', text: fromClassic(cfg) };
  if ((cfg.simple ?? '').trim() && cfg.mode !== 'lexurgy') return { kind: 'simple', text: fromSimple(cfg.simple!) };
  if ((cfg.lsc ?? '').trim()) return { kind: 'advanced', text: fromAdvanced(cfg.lsc!) };
  if ((cfg.items ?? []).length) return { kind: 'list', text: fromClassic(cfg) };
  return null;
}
