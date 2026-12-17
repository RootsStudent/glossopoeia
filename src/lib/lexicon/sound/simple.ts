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
   Feature long: a e > ā ē       your own feature: a e are [-long], ā ē are [+long]
   Feature long: ː               or a mark: [+long] adds ː (or macron, tilde, ◌̃ …) to any sound
   V > [+long] / w _             [+long] after the arrow changes each sound to its partner;
                                 [+long] or V[-long] before it (or in a place) matches those sounds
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
/* marks for features of your own: a spacing mark such as ː or ʰ, a combining one such as ̄ (written alone or on ◌), or its name */
const MARK_NAMES: Record<string, string> = {
  macron: '\u0304', tilde: '\u0303', acute: '\u0301', grave: '\u0300', breve: '\u0306', circumflex: '\u0302', caron: '\u030C',
  diaeresis: '\u0308', umlaut: '\u0308', ring: '\u030A', dot: '\u0307', 'dot-below': '\u0323', cedilla: '\u0327', ogonek: '\u0328',
  length: 'ː', long: 'ː', 'half-long': 'ˑ', aspirated: 'ʰ', aspiration: 'ʰ', labialized: 'ʷ', palatalized: 'ʲ', velarized: 'ˠ', nasalized: '\u0303',
};
export function markOf(s: string): string | null {
  const t = s.replace(/^["“”']|["“”']$/g, '').replace(/◌/g, '').normalize('NFD');
  if (MARK_NAMES[t.toLowerCase()]) return MARK_NAMES[t.toLowerCase()];
  if (!t || /\s/.test(t) || [...t].length > 2) return null;
  return /^[A-Za-z]+$/.test(t) ? null : t;
}
const combining = (m: string) => /^\p{M}+$/u.test(m);
const hasMark = (snd: string, mark: string) => snd.normalize('NFD').includes(mark);
/** a combining mark goes on the sound's first letter (ā, t̪s), a spacing one after it (aː, tʰ) */
const addMark = (snd: string, mark: string) => {
  if (hasMark(snd, mark)) return snd;
  const d = [...snd.normalize('NFD')];
  if (!combining(mark)) return (d.join('') + mark).normalize('NFC');
  let k = 1; while (k < d.length && /\p{M}/u.test(d[k])) k++;
  return (d.slice(0, k).join('') + mark + d.slice(k).join('')).normalize('NFC');
};
const dropMark = (snd: string, mark: string) => snd.normalize('NFD').split(mark).join('').normalize('NFC');

/** the features of your own declared in a rule text, for listing on the page */
export function ownFeatures(text: string): { name: string; detail: string }[] {
  const out = new Map<string, string>();
  for (const l of text.normalize('NFC').split(/\r?\n/)) {
    const m = /^\s*feature\s+([A-Za-z][\w-]*)\s*:\s*(.*)$/i.exec(l);
    if (!m) continue;
    const body = m[2].replace(/\s+#.*$/, '').trim();
    const sides = body.split(ARROW);
    let detail = body;
    if (sides.length === 1) { const k = markOf(body); detail = k ? `adds ${combining(k) ? '◌' + k : k}` : body; }
    else if (sides.length === 3) detail = sides[2].trim();
    const name = m[1].toLowerCase();
    out.set(name, out.has(name) ? `${out.get(name)} ${detail}` : detail);
  }
  return [...out].map(([name, detail]) => ({ name, detail }));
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

  // the sounds of simple classes (V = a e i), for V[+long]
  const classItems = new Map<string, string[]>();
  for (const l of src) {
    const m = /^\s*([A-Za-z][A-Za-z0-9]*)\s*=(?!>)\s*(.*)$/.exec(l);
    if (m) classItems.set(m[1], (m[2].includes(',') ? m[2].split(',') : m[2].split(/\s+/)).map(x => x.trim()).filter(Boolean));
  }
  // your own features:  Feature long: a e i > ā ē ī   (the left sounds are [-long], their partners [+long])
  const FEAT_LINE = /^\s*feature\s+([A-Za-z][\w-]*)\s*:\s*(.*)$/i;
  const feats = new Map<string, { plus: Map<string, string>; minus: Map<string, string>; mark?: string }>();
  src.forEach((l, i) => {
    const m = FEAT_LINE.exec(l);
    if (!m) return;
    const name = m[1].toLowerCase();
    const sides = m[2].replace(/\s+#.*$/, '').split(ARROW);
    const list = (x: string) => (x.includes(',') ? x.split(',') : x.split(/\s+/)).map(y => y.trim()).filter(Boolean);
    if (sides.length === 1) {
      // a mark:  Feature long: ː   ·   Feature nasal: ̃ (or tilde)   — [+long] adds it to a sound, [-long] takes it off
      const mark = markOf(sides[0].trim());
      if (!mark) { errors.push({ line: i + 1, msg: `Feature ${name}: give a mark such as ː, macron or tilde, or pairs of sounds: Feature ${name}: a e i > ā ē ī` }); return; }
      const f: { plus: Map<string, string>; minus: Map<string, string>; mark?: string } = feats.get(name) ?? { plus: new Map(), minus: new Map() };
      f.mark = mark; feats.set(name, f); return;
    }
    if (sides.length !== 3) { errors.push({ line: i + 1, msg: `Write the sounds without and with ${name}, in pairs: Feature ${name}: a e i > ā ē ī` }); return; }
    const without = list(sides[0]), withF = list(sides[2]);
    if (!without.length || without.length !== withF.length) { errors.push({ line: i + 1, msg: `Feature ${name}: give as many sounds after the arrow as before it (${without.length} and ${withF.length})` }); return; }
    const f: { plus: Map<string, string>; minus: Map<string, string>; mark?: string } = feats.get(name) ?? { plus: new Map(), minus: new Map() };
    without.forEach((a, k) => { f.plus.set(a, withF[k]); f.minus.set(withF[k], a); });
    feats.set(name, f);
  });
  // every sound named in a class, for matching marks: [+long] is each of them that has the mark
  const inventory = [...new Set([...classItems.values()].flat())];
  /** a matrix of your own features, as [sign, feature] pairs; null when it is not one */
  const ownMatrix = (inner: string): [boolean, string][] | null => {
    const vals = inner.split(/[\s,]+/).filter(Boolean);
    if (!vals.length || !feats.size) return null;
    const out: [boolean, string][] = [];
    for (const v of vals) {
      const m = /^([+-]?)([A-Za-z][\w-]*)$/.exec(v);
      if (!m || !feats.has(m[2].toLowerCase())) return null;
      out.push([m[1] !== '-', m[2].toLowerCase()]);
    }
    return out;
  };
  /** the sounds that have every value of a matrix */
  const soundsWith = (mx: [boolean, string][]): string[] => {
    let set: string[] | null = null;
    for (const [plus, name] of mx) {
      const f = feats.get(name)!;
      const these = [...(plus ? f.minus.keys() : f.plus.keys())];
      if (f.mark) {
        // the class sounds, with and without the mark (ā counts even if only a is in a class)
        const cands = new Set(inventory.flatMap(x => [x, addMark(x, f.mark!), dropMark(x, f.mark!)]));
        for (const x of cands) if (hasMark(x, f.mark) === plus && !f.plus.has(x) && !f.minus.has(x)) these.push(x);
      }
      set = set ? set.filter(x => these.includes(x)) : these;
    }
    return [...new Set(set ?? [])];
  };
  /** a sound with the matrix's values; null when the sound has no such partner */
  const shiftSound = (snd: string, mx: [boolean, string][]): string | null => {
    // apply the values in whatever order works: ã [+long -nasal] is ã > a > ā
    let cur = snd, left = [...mx];
    while (left.length) {
      const next = left.filter(([plus, name]) => {
        const f = feats.get(name)!;
        if (f.mark && !f.plus.has(cur) && !f.minus.has(cur)) { cur = plus ? addMark(cur, f.mark) : dropMark(cur, f.mark); return false; }
        if (plus ? f.minus.has(cur) : !f.minus.has(cur)) return false;   // already has it (a sound not in the feature is never [+feature])
        const t = (plus ? f.plus : f.minus).get(cur);
        if (t == null) return true;
        cur = t; return false;
      });
      if (next.length === left.length) return null;
      left = next;
    }
    return cur;
  };
  /** in a class: listed there, or a listed sound with marks of your own features (ā is in V = a e i) */
  const inClass = (x: string, items: string[]) => {
    if (items.includes(x)) return true;
    let bare = x;
    for (const f of feats.values()) if (f.mark) bare = dropMark(bare, f.mark);
    return items.includes(bare);
  };
  const asList = (xs: string[]) => (xs.length === 1 ? xs[0] : `{${xs.join(' ')}}`);
  const NO_SUCH = (what: string) => `No sound is ${what}: check the Feature lines`;
  /** before translating: V[+long], [+long] and {…}[+long] written with your own features become the sounds they mean */
  const expandOwn = (s: string): string => {
    if (!feats.size || !s.includes('[')) return s;
    let o = '';
    for (let i = 0; i < s.length;) {
      if (s[i] === '\\') { o += s.slice(i, i + 2); i += 2; continue; }
      if (s[i] !== '[') { o += s[i++]; continue; }
      const j = matching(s, i, '[', ']');
      if (j < 0) throw new Error('A [ has no closing ]');
      const mx = ownMatrix(s.slice(i + 1, j));
      if (!mx) { o += s.slice(i, j + 1); i = j + 1; continue; }
      let set = soundsWith(mx);
      const label = s.slice(i, j + 1);
      // directly after a class name: only that class's sounds
      const run = /([A-Za-z][A-Za-z0-9]*)$/.exec(o)?.[1] ?? '';
      // the longest class name ending the text before it (wV[+long] is w, then V[+long])
      let cls = '';
      for (let k = run.length; k > 0 && !cls; k--) if (classes.has(run.slice(-k)) && (k === run.length || k === 1)) cls = run.slice(-k);
      const prev = cls ? [cls, cls] as const : null;
      if (prev && classItems.has(prev[1])) {
        const items = classItems.get(prev[1])!;
        set = set.filter(x => inClass(x, items));
        o = o.slice(0, o.length - prev[1].length);
        if (!set.length) throw new Error(NO_SUCH(`both ${prev[1]} and ${label}`));
      } else if (prev && classes.has(prev[1])) throw new Error(`${prev[1]}${label}: write the class with “=” (${prev[1]} = a e i) to combine it with your own features`);
      if (!set.length) throw new Error(NO_SUCH(label));
      o += asList(set);
      i = j + 1;
    }
    return o;
  };
  /** the sounds a single-sound pattern stands for: a sound, a class, a {list} or a matrix of your own features */
  const soundsOf = (pat: string): string[] | null => {
    const p = pat.trim();
    if (classItems.has(p)) return classItems.get(p)!;
    let m = /^([A-Za-z][A-Za-z0-9]*)?\[([^\]]*)\]$/.exec(p);
    if (m) {
      const mx = ownMatrix(m[2]); if (!mx) return null;
      let set = soundsWith(mx);
      if (m[1]) { const items = classItems.get(m[1]); if (!items) return null; set = set.filter(x => inClass(x, items)); }
      return set;
    }
    if ((m = /^\{([^{}]*)\}$/.exec(p))) return (m[1].includes(',') ? m[1].split(',') : m[1].split(/\s+/)).map(x => x.trim()).filter(Boolean);
    if (/^[^\s\[\]{}()#_,;/=>@$*+?!&~.:…]+$/.test(p) && ![...p].some(ch => single.has(ch))) return [p];
    return null;
  };
  /** "V > [+long]": each sound of the pattern becomes its partner with those values */
  const featureChange = (from: string, to: string): { from: string; to: string } | null => {
    const m = /^\s*([A-Za-z][A-Za-z0-9]*)?\[([^\]]*)\]\s*$/.exec(to);
    if (!m) return null;
    const mx = ownMatrix(m[2]);
    if (!mx) return null;
    const label = `[${m[2].trim()}]`;
    const sounds = soundsOf(from);
    if (!sounds) throw new Error(`${label} after the arrow changes one sound at a time: write the sound, a class or [values] before the arrow, e.g. V > ${label}`);
    if (m[1] && from.trim() !== m[1] && !from.trim().startsWith(m[1] + '[')) throw new Error(`Write just ${label} after the arrow: the sounds come from before it`);
    const pairs = sounds.map(x => [x, shiftSound(x, mx)] as const).filter((p): p is readonly [string, string] => p[1] != null && p[1] !== p[0]);
    if (!pairs.length) throw new Error(`None of these sounds has a ${label} partner: add them to the Feature line`);
    return { from: asList(pairs.map(p => p[0])), to: asList(pairs.map(p => p[1])) };
  };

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
      let fromS = from, toS = toPart;
      const fc = featureChange(fromS, toS);
      if (fc) { fromS = fc.from; toS = fc.to; }
      cond = expandOwn(cond); excl = expandOwn(excl);
      const f = tx(expandOwn(fromS)), tt = tx(expandOwn(toS));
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
  const userStress = src.some(l => /^\s*feature\b.*\bstress\b/i.test(l) && !FEAT_LINE.test(l));

  for (let i = 0; i < src.length; i++) {
    const n = i + 1;
    const raw = src[i];
    const t = raw.trim();
    if (!t || t.startsWith('#')) continue;
    let m: RegExpExecArray | null;
    if (FEAT_LINE.test(t)) continue;   // your own features, read above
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
