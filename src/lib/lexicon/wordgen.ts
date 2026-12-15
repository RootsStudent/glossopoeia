/* Vocabulary generation from a language's sounds.
   Patterns are written with sound classes: C (consonant), V (vowel), any other capital letter defined
   by the user ("N = m n ŋ"), optional parts in brackets: "(C)V(N)". A word is 1–N syllables made from
   the patterns. Earlier sounds in a class are more frequent (a gentle Zipf-like drop-off), so put
   common sounds first. Banned sequences ("ji wu") are never produced. */

export interface GenSettings {
  classes: string;          // "C = p t k m n s\nV = a i u\nN = m n"
  patterns: string;         // "CV CVC V"  (one per space or line)
  minSyl: number; maxSyl: number;
  banned: string;           // "ji wu tt"
  dropoff: number;          // 0 = all equally likely … 60 = steep
  count: number;
}

export function parseClasses(text: string) {
  const m: Record<string, string[]> = {};
  for (const line of text.split('\n')) {
    const x = line.match(/^\s*([A-Z])\s*[=:]\s*(.+)$/);
    if (x) m[x[1]] = x[2].trim().split(/\s+/).filter(Boolean);
  }
  return m;
}

type Tok = { cls: string; opt: boolean } | { lit: string; opt: boolean };
export function parsePattern(p: string): Tok[] {
  const out: Tok[] = [];
  let opt = false;
  for (const ch of Array.from(p)) {
    if (ch === '(') { opt = true; continue; }
    if (ch === ')') { opt = false; continue; }
    if (/[A-Z]/.test(ch)) out.push({ cls: ch, opt }); else if (ch.trim()) out.push({ lit: ch, opt });
  }
  return out;
}

/** small seeded generator, so "Generate" with the same seed repeats */
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

function pick<T>(items: T[], drop: number, r: () => number): T {
  if (items.length === 1 || drop <= 0) return items[Math.floor(r() * items.length)];
  const k = drop / 100;
  const w = items.map((_, i) => 1 / Math.pow(i + 1, k * 1.6));
  let t = r() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < items.length; i++) { t -= w[i]; if (t <= 0) return items[i]; }
  return items[items.length - 1];
}

export function problems(s: GenSettings): string[] {
  const cls = parseClasses(s.classes), errs: string[] = [];
  const pats = s.patterns.split(/\s+/).filter(Boolean);
  if (!pats.length) errs.push('Give at least one syllable pattern, such as CV.');
  for (const p of pats) for (const t of parsePattern(p)) if ('cls' in t && !cls[t.cls]) errs.push(`The pattern ${p} uses ${t.cls}, which is not defined.`);
  if (s.minSyl < 1 || s.maxSyl < s.minSyl) errs.push('Syllables: the minimum must be at least 1 and not above the maximum.');
  return [...new Set(errs)];
}

/** Words that do not exist yet in the dictionary (compared case-insensitively). */
export function generate(s: GenSettings, existing: Set<string>, seed: number): string[] {
  if (problems(s).length) return [];
  const cls = parseClasses(s.classes);
  const pats = s.patterns.split(/\s+/).filter(Boolean).map(parsePattern);
  const banned = s.banned.split(/[\s,]+/).filter(Boolean);
  const r = rng(seed);
  const out = new Set<string>();
  let tries = 0;
  while (out.size < s.count && tries < s.count * 60) {
    tries++;
    const n = s.minSyl + Math.floor(r() * (s.maxSyl - s.minSyl + 1));
    let w = '';
    for (let i = 0; i < n; i++) {
      const p = pick(pats, s.dropoff, r);
      for (const t of p) {
        if (t.opt && r() < 0.5) continue;
        w += 'lit' in t ? t.lit : pick(cls[t.cls], s.dropoff, r);
      }
    }
    if (!w || banned.some(b => w.includes(b)) || existing.has(w.toLowerCase()) || out.has(w)) continue;
    out.add(w);
  }
  return [...out];
}
