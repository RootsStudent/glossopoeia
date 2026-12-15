/* Cross-language comparison: words aligned by meaning, their similarity, and regular sound
   correspondences between likely cognates. */
import type { Row } from './types';
import { segmentIpa } from './ipa';

export const meaningKey = (r: Row) => {
  const g = r.d[0] ?? r.tr[0] ?? r.g[0] ?? '';
  return g.toLowerCase().replace(/^(to|a|an|the)\s+/, '').replace(/\s*[.;,(].*$/, '').trim();
};
/** The sounds of a word: from its IPA when there is one, otherwise its letters. */
export const sounds = (r: Row) => (r.i ? segmentIpa(r.i) : Array.from(r.h.toLowerCase().normalize('NFC')).filter(c => /\p{L}/u.test(c)));

/** Edit distance between two sound sequences, with the alignment it implies. */
export function align(a: string[], b: string[]) {
  const n = a.length, m = b.length;
  const d: number[][] = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  const pairs: [string, string][] = [];
  let i = n, j = m;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && d[i][j] === d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) { pairs.unshift([a[i - 1], b[j - 1]]); i--; j--; }
    else if (i > 0 && d[i][j] === d[i - 1][j] + 1) { pairs.unshift([a[i - 1], '∅']); i--; }
    else { pairs.unshift(['∅', b[j - 1]]); j--; }
  }
  return { distance: d[n][m], pairs };
}
/** 1 = identical, 0 = nothing in common */
export const similarity = (a: string[], b: string[]) => (a.length || b.length ? 1 - align(a, b).distance / Math.max(a.length, b.length) : 0);

export interface Concept { key: string; words: Row[][] }   // words[i] = entries of language i with this meaning

export function concepts(langs: Row[][]): Concept[] {
  const m = new Map<string, Row[][]>();
  langs.forEach((rows, li) => {
    for (const r of rows) {
      const k = meaningKey(r);
      if (!k || k.length > 60) continue;
      if (!m.has(k)) m.set(k, langs.map(() => []));
      const slot = m.get(k)![li];
      if (slot.length < 4) slot.push(r);
    }
  });
  return [...m.entries()].map(([key, words]) => ({ key, words })).sort((a, b) => a.key.localeCompare(b.key));
}

/** For two languages: how similar their shared-meaning words are, and which sounds correspond. */
export function pairStats(cs: Concept[], a: number, b: number, threshold = 0.5) {
  let shared = 0, alike = 0;
  const corr = new Map<string, number>();
  for (const c of cs) {
    const x = c.words[a][0], y = c.words[b][0];
    if (!x || !y) continue;
    shared++;
    const sx = sounds(x), sy = sounds(y);
    if (similarity(sx, sy) < threshold) continue;
    alike++;
    for (const [p, q] of align(sx, sy).pairs) { const k = `${p} : ${q}`; corr.set(k, (corr.get(k) ?? 0) + 1); }
  }
  const correspondences = [...corr.entries()].filter(([k]) => { const [p, q] = k.split(' : '); return p !== q; }).sort((x, y) => y[1] - x[1]).slice(0, 30);
  return { shared, alike, ratio: shared ? alike / shared : 0, correspondences };
}
