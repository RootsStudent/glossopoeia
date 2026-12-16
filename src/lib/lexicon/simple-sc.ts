/* Glossopoeia's simple sound-change notation, translated to the Lexurgy-style engine (lexurgy.ts).

   V = a e i o u                 a class; use it as V (single letters work inside words: VCV)
   p > b / V _ V                 a change (also ->, →, =>); # is a word edge, 0 or ∅ is nothing
   {p t k} > {b d g} / V _ V     lists pair up item by item
   a > e / _ (C) i               (x) is optional, … or ... is anything in between
   a > e / _ i, _ e              several places: separated by commas
   s > h / V _ V unless _ i      exceptions after "unless" (or //)
   a > e; e > i                  changes joined by ; happen at the same time
   Lenition: p > b / V _ V       a name, shown when tracing words
   Harmony (repeat):             a rule of several steps, one per indented line, in order;
       e > i / i … _                 "otherwise" runs only if nothing before it changed
   == Old Kel ==                 a stage: the form at this point is kept as an earlier form
   Syllables: (C) V (C)          automatic syllables; Stress: first | last | penult | antepenult
   Read: ph > f                  how source spellings are read; Write: tʃ > ch how results are spelled
   Feature, Symbol, Diacritic, Element and Class {…} lines are the advanced notation, used as they are. */

export interface SimpleResult { lsc: string; lines: number[]; labels: Record<string, string>; errors: { line: number; msg: string }[] }

const ARROW = /\s*(=>|->|→|>)\s*/;
const isSpace = (c: string) => /\s/.test(c);
const SPECIAL = new Set([...'[]{}()#_,;/=>@$*+?!&~.:…\u0001']);
const SYL = '\u0001';

function matching(s: string, i: number, open: string, close: string) {
  let d = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === '\\') { j++; continue; }
    if (s[j] === open) d++;
    else if (s[j] === close) { d--; if (!d) return j; }
  }
  return -1;
}
/** split at a separator outside brackets */
export function splitTop(s: string, sep: string): string[] {
  const out: string[] = [];
  let d = 0, cur = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '\\') { cur += c + (s[i + 1] ?? ''); i++; continue; }
    if ('[{('.includes(c)) d++;
    else if (']})'.includes(c)) d--;
    if (d === 0 && s.startsWith(sep, i)) { out.push(cur); cur = ''; i += sep.length - 1; continue; }
    cur += c;
  }
  out.push(cur);
  return out;
}
export const slug = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

export function simpleToLsc(text: string): SimpleResult {
  const src = text.normalize('NFC').replace(/<syl>/gi, '\u0001').split(/\r?\n/);
  const out: { s: string; n: number }[] = [];
  const labels: Record<string, string> = {};
  const errors: { line: number; msg: string }[] = [];
  const used = new Set<string>();
  const uniq = (base: string) => { let b = base || 'rule'; if (/^\d/.test(b)) b = 'r' + b; let s = b, k = 2; while (used.has(s)) s = `${b}-${k++}`; used.add(s); return s; };

  // classes first, so they can be used anywhere
  const classes = new Set<string>();
  for (const l of src) {
    const m = /^\s*([A-Za-z][A-Za-z0-9]*)\s*=(?!>)\s*(.*)$/.exec(l) ?? /^\s*class\s+([A-Za-z0-9]+)\s*\{/i.exec(l);
    if (m) classes.add(m[1]);
  }
  const single = new Set([...classes].filter(c => c.length === 1));

  const tx = (s: string): string => {
    let o = '';
    for (let i = 0; i < s.length;) {
      const c = s[i];
      if (c === '\\') { o += s.slice(i, i + 2); i += 2; continue; }
      if (c === '[') { const j = matching(s, i, '[', ']'); if (j < 0) throw new Error('A [ has no closing ]'); o += s.slice(i, j + 1); i = j + 1; continue; }
      if (c === '{') {
        const j = matching(s, i, '{', '}'); if (j < 0) throw new Error('A { has no closing }');
        const inner = s.slice(i + 1, j).trim();
        const items = inner.includes(',') ? splitTop(inner, ',') : inner.split(/\s+/);
        o += '{' + items.map(x => tx(x.trim())).filter(Boolean).join(', ') + '}';
        i = j + 1; continue;
      }
      if (c === '(') { const j = matching(s, i, '(', ')'); if (j < 0) throw new Error('A ( has no closing )'); o += '(' + tx(s.slice(i + 1, j)) + ')?'; i = j + 1; continue; }
      if (c === '#') { o += '$'; i++; continue; }
      if (c === '…') { o += ' []* '; i++; continue; }
      if (s.startsWith('...', i)) { o += ' []* '; i += 3; continue; }
      if (c === '_') { o += ' _ '; i++; continue; }
      if (c === '∅' || c === 'Ø') { o += '*'; i++; continue; }
      if (c === SYL) { o += ' <syl> '; i++; continue; }
      if (isSpace(c) || SPECIAL.has(c)) { o += c; i++; continue; }
      let j = i;
      while (j < s.length && !isSpace(s[j]) && !SPECIAL.has(s[j])) { if (s[j] === '\\') j++; j++; }
      const run = s.slice(i, j);
      const afterAt = o.endsWith('@');
      if (afterAt) o += run;
      else if (run === '0') o += '*';
      else if (classes.has(run)) o += '@' + run;
      else if ([...run].some(ch => single.has(ch))) {
        const parts: string[] = [];
        let txt = '';
        for (const ch of run) {
          if (single.has(ch)) { if (txt) parts.push(txt); txt = ''; parts.push('@' + ch); }
          else txt += ch;
        }
        if (txt) parts.push(txt);
        o += parts.join(' ');
      } else o += run;
      i = j;
    }
    return o.replace(/\s+/g, ' ').trim();
  };
  const env = (s: string) => {
    const list = splitTop(s.trim(), ',').map(x => tx(x)).filter(Boolean);
    return list.length > 1 ? `{${list.join(', ')}}` : list[0] ?? '';
  };
  /** one change: "a > b / env unless env" */
  const change = (raw: string, n: number): string | null => {
    const t = raw.trim();
    if (!t) return null;
    const use = /^use\s+(.+)$/i.exec(t);
    if (use) return ':' + slug(use[1]);
    if (/^(unchanged|nothing)$/i.test(t)) return 'unchanged';
    const top = splitTop(t, '/');
    // find the arrow in the first slash-free part
    const head = top[0];
    const m = ARROW.exec(head);
    if (!m) { errors.push({ line: n, msg: `No arrow: write what changes, ">" and what it becomes (“${t.replace(/\u0001/g, '<syl>')}”)` }); return null; }
    const from = head.slice(0, m.index), to = head.slice(m.index + m[0].length);
    let rest = top.slice(1).join('/');
    let cond = '', excl = '';
    const um = /\bunless\b|\/\//.exec(rest);
    if (rest.startsWith('/')) { excl = rest.slice(1); rest = ''; }
    else if (um) { cond = rest.slice(0, um.index); excl = rest.slice(um.index + um[0].length); }
    else cond = rest;
    // "a > b unless _ c" without a condition
    const um2 = /\s+unless\s+/.exec(to);
    let toPart = to;
    if (um2) { excl = to.slice(um2.index + um2[0].length); toPart = to.slice(0, um2.index); }
    try {
      const f = tx(from), tt = tx(toPart);
      if (!f) { errors.push({ line: n, msg: 'Nothing before the arrow: use 0 to insert a sound' }); return null; }
      if (!tt) { errors.push({ line: n, msg: 'Nothing after the arrow: use 0 to delete' }); return null; }
      let e = `${f} => ${tt}`;
      if (cond.trim()) e += ` / ${env(cond)}`;
      if (excl.trim()) e += ` // ${env(excl)}`;
      return e;
    } catch (x) { errors.push({ line: n, msg: (x as Error).message }); return null; }
  };
  const FLAGS: [RegExp, string][] = [
    [/^(repeat|repeating|propagate|until (it )?stops changing)$/i, 'propagate'],
    [/^(left to right|ltr)$/i, 'ltr'], [/^(right to left|rtl)$/i, 'rtl'],
    [/^(later|defer|deferred|when used|on request)$/i, 'defer'],
    [/^(always|cleanup|after every rule|after each rule)$/i, 'cleanup'],
  ];
  const flags = (s: string | undefined, n: number) => {
    if (!s) return '';
    const o: string[] = [];
    for (const f of s.split(',').map(x => x.trim()).filter(Boolean)) {
      const hit = FLAGS.find(([r]) => r.test(f));
      if (hit) { o.push(hit[1]); continue; }
      const only = /^only\s+(.+)$/i.exec(f);
      if (only) { try { o.push(tx(only[1])); } catch (x) { errors.push({ line: n, msg: (x as Error).message }); } continue; }
      errors.push({ line: n, msg: `Unknown option “${f}”: use repeat, left to right, right to left, later, always or only …` });
    }
    return o.length ? ' ' + o.join(' ') : '';
  };
  type Part = { kind: 'first' | 'then' | 'else'; changes: { s: string; n: number }[] };
  const emitRule = (name: string, label: string, fl: string, parts: Part[], n: number) => {
    const sl = uniq(name);
    labels[sl] = label.replace(/\u0001/g, '<syl>');
    out.push({ s: `${sl}${fl}:`, n });
    parts.filter(p => p.changes.length).forEach((p, i) => {
      if (i > 0) out.push({ s: p.kind === 'else' ? 'Else:' : 'Then:', n: p.changes[0].n });
      for (const c of p.changes) out.push({ s: '    ' + c.s, n: c.n });
    });
  };
  const changesOf = (line: string, n: number) => splitTop(line, ';').map(x => change(x, n)).filter((x): x is string => !!x).map(s => ({ s, n }));

  const dero: Part[] = [], romo: Part[] = [];
  let hasSyl = false, hasStress = false;
  const userStress = /^\s*feature\b.*\bstress\b/im.test(text);

  for (let i = 0; i < src.length; i++) {
    const n = i + 1;
    const raw = src[i];
    const t = raw.trim();
    if (!t || t.startsWith('#')) continue;
    let m: RegExpExecArray | null;
    if (/^(feature|symbol|diacritic|element)\b/i.test(t) || /^class\s+[A-Za-z0-9]+\s*\{/i.test(t)) {
      // advanced declarations, possibly spanning lines until braces close
      let s = t, j = i;
      while ((s.match(/\{/g)?.length ?? 0) > (s.match(/\}/g)?.length ?? 0) && j + 1 < src.length) { j++; s += ' ' + src[j].trim(); }
      out.push({ s, n }); i = j; continue;
    }
    if ((m = /^([A-Za-z][A-Za-z0-9]*)\s*=(?!>)\s*(.*)$/.exec(t))) {
      try {
        const items = (m[2].includes(',') ? m[2].split(',') : m[2].split(/\s+/)).map(x => x.trim()).filter(Boolean).map(x => tx(x));
        if (!items.length) errors.push({ line: n, msg: `The class ${m[1]} has no sounds` });
        else out.push({ s: `Class ${m[1]} {${items.join(', ')}}`, n });
      } catch (x) { errors.push({ line: n, msg: (x as Error).message }); }
      continue;
    }
    if ((m = /^==+\s*(.*?)\s*=*$/.exec(t)) || (m = /^stage\s*:\s*(.+)$/i.exec(t))) {
      const name = m[1].trim() || 'stage';
      const sl = uniq(slug(name) || 'stage');
      labels[sl] = name;
      out.push({ s: `Romanizer-${sl}:`, n }, { s: '    unchanged', n });
      continue;
    }
    if ((m = /^(read|input|spelling in)\s*:\s*(.*)$/i.exec(t))) { dero.push({ kind: dero.length ? 'then' : 'first', changes: changesOf(m[2], n) }); continue; }
    if ((m = /^(write|output|spelling out|spelling)\s*:\s*(.*)$/i.exec(t))) { romo.push({ kind: romo.length ? 'then' : 'first', changes: changesOf(m[2], n) }); continue; }
    if ((m = /^syllables?\s*:\s*(.*)$/i.exec(t))) {
      const v = m[1].trim();
      if (/^(explicit|written|as written)$/i.test(v)) { out.push({ s: 'Syllables:', n }, { s: '    explicit', n }); hasSyl = true; continue; }
      if (/^(none|clear|off)$/i.test(v)) { out.push({ s: 'Syllables:', n }, { s: '    clear', n }); continue; }
      const pats = splitTop(v, '|').flatMap(x => splitTop(x, ';')).map(x => x.trim()).filter(Boolean);
      if (!pats.length) { errors.push({ line: n, msg: 'Give a syllable shape, e.g. Syllables: (C) V (C)' }); continue; }
      out.push({ s: 'Syllables:', n });
      for (const p of pats) {
        try {
          const [pat, mark] = splitTop(p, '=>');
          out.push({ s: '    ' + tx(pat.replace(/\s*::\s*/g, ' :: ')).replace(/\s*:\s*:\s*/g, ' :: ') + (mark ? ' => ' + mark.trim() : ''), n });
        } catch (x) { errors.push({ line: n, msg: (x as Error).message }); }
      }
      hasSyl = true; continue;
    }
    if ((m = /^stress\s*:\s*(.*)$/i.exec(t))) {
      const v = m[1].trim().toLowerCase();
      const where = /^(first|initial)/.test(v) ? '$ _' : /^(last|final)/.test(v) ? '_ $' : /^(penult|second)/.test(v) ? '_ <syl> $' : /^(antepenult|third)/.test(v) ? '_ <syl> <syl> $' : null;
      if (!where) { errors.push({ line: n, msg: 'Stress can be first, last, penult (second to last) or antepenult (third to last)' }); continue; }
      if (!hasSyl) { errors.push({ line: n, msg: 'Stress needs syllables: add a Syllables: line above it' }); continue; }
      if (!userStress && !hasStress) out.push({ s: 'Feature (syllable) +stress', n }, { s: 'Diacritic ˈ (before) [+stress]', n });
      hasStress = true;
      const sl = uniq('stress'); labels[sl] = 'Stress';
      out.push({ s: `${sl}:`, n }, { s: `    <syl> => [+stress] / ${where}`, n });
      continue;
    }
    // a named rule, on one line or with indented steps below
    const named = /^([^:>=→/{}[\]()#]+?)\s*(?:\(([^)]*)\))?\s*:\s*(.*)$/.exec(t);
    if (named && !ARROW.test(named[1])) {
      const name = named[1].trim(), fl = flags(named[2], n);
      const parts: Part[] = [];
      if (named[3].trim()) parts.push({ kind: 'first', changes: changesOf(named[3], n) });
      let j = i + 1;
      while (j < src.length && (!src[j].trim() || /^\s/.test(src[j]))) {
        const s = src[j].trim(), nj = j + 1;
        if (s && !s.startsWith('#')) {
          const te = /^(then|else|otherwise)\b\s*:?\s*(.*)$/i.exec(s);
          if (te) {
            const kind = /^then/i.test(te[1]) ? 'then' : 'else';
            parts.push({ kind, changes: te[2] ? changesOf(te[2], nj) : [] });
          } else if (parts.length && parts[parts.length - 1].changes.length === 0) parts[parts.length - 1].changes.push(...changesOf(s, nj));
          else parts.push({ kind: parts.length ? 'then' : 'first', changes: changesOf(s, nj) });
        }
        j++;
      }
      if (!parts.some(p => p.changes.length)) errors.push({ line: n, msg: `The rule “${name}” has no changes: put them after the colon or on indented lines below` });
      else emitRule(slug(name), name, fl, parts, n);
      i = j - 1;
      continue;
    }
    if (ARROW.test(t)) {
      const ch = changesOf(t, n);
      if (ch.length) emitRule(`r${n}`, t, '', [{ kind: 'first', changes: ch }], n);
      continue;
    }
    errors.push({ line: n, msg: `Can't read this line. A change looks like “p > b / V _ V”; a class like “V = a e i o u”.` });
  }
  // spelling: reading first, writing last (without syllable breaks and stress marks)
  const head: { s: string; n: number }[] = [];
  if (dero.some(p => p.changes.length)) {
    head.push({ s: 'Deromanizer:', n: dero.find(p => p.changes.length)!.changes[0].n });
    dero.filter(p => p.changes.length).forEach((p, k) => { if (k) head.push({ s: 'Then:', n: p.changes[0].n }); for (const c of p.changes) head.push({ s: '    ' + c.s, n: c.n }); });
  }
  const tail: { s: string; n: number }[] = [];
  const rp = romo.filter(p => p.changes.length);
  const clean: string[] = [];
  if (hasStress) clean.push('[+stress] => [-stress]');
  if (hasSyl) clean.push('. => *');
  if (rp.length || clean.length) {
    const n0 = rp[0]?.changes[0].n ?? src.length;
    tail.push({ s: 'Romanizer:', n: n0 });
    rp.forEach((p, k) => { if (k) tail.push({ s: 'Then:', n: p.changes[0].n }); for (const c of p.changes) tail.push({ s: '    ' + c.s, n: c.n }); });
    if (clean.length) { if (rp.length) tail.push({ s: 'Then:', n: n0 }); for (const c of clean) tail.push({ s: '    ' + c, n: n0 }); }
  }
  const all = [...head, ...out, ...tail];
  return { lsc: all.map(x => x.s).join('\n'), lines: all.map(x => x.n), labels, errors };
}

export const SIMPLE_EXAMPLE = `# Sound changes, top to bottom. Lines starting with # are notes.
# Classes: a name, =, and its sounds.
V = a e i o u
C = p t k b d g f θ x ʃ m n s l r

# How source spellings are read
Read: ph > f; th > θ

Syllables: (C) (C) V (C)
Stress: first

# A change: what changes > what it becomes / where it happens
Lenition: {p t k} > {b d g} / V _ V

# Final vowels are lost after a consonant
Apocope: V > 0 / V C _ #

== Middle period ==

Palatalization: k > tʃ / _ {i e}

# How results are spelled
Write: tʃ > ch
`;
