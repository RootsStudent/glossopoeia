/* Morphological rule patterns.
   A pattern builds a form from an entry's headword (the stem):
     {stem}        the headword            {stem}en  → walken     ge{stem}t → gewalkt
     {stem-1}      without its last letter  {stem-1}ies on "berry" → berries
     {first}       its first syllable (up to and including the first vowel), for reduplication: {first}{stem}
     a>e           after the pattern, separated by " / ": replace the last a with e: {stem}s / a>e
   Several patterns can be given for one rule, separated by " | ": the first whose condition fits is used,
   a condition being "if ends in X:" before the pattern ("if ends in y: {stem-1}ies | {stem}s"). */

const VOWELS = /[aeiouyæøœɑɒɐɛɜɞəɘɵɤʊɪʏɨʉɯɔāēīōūăĕĭŏŭâêîôûàèìòùáéíóúäëïöüåãõẽĩũ]/i;

export interface PatternResult { form: string | null; error?: string }

function apply1(p: string, stem: string): PatternResult {
  let [body, repl] = p.split(/\s+\/\s+/);
  body = body.trim();
  if (!/\{(stem(-\d+)?|first)\}/.test(body)) return { form: null, error: 'A pattern needs {stem} (or {stem-1}, {first}) to show where the word goes.' };
  const unknown = body.match(/\{(?!stem(-\d+)?\}|first\})[^}]*\}/);
  if (unknown) return { form: null, error: `Unknown part ${unknown[0]}: use {stem}, {stem-1}, {stem-2}… or {first}.` };
  const chars = Array.from(stem);
  let out = body.replace(/\{stem-(\d+)\}/g, (_, n) => chars.slice(0, Math.max(0, chars.length - Number(n))).join(''))
    .replace(/\{stem\}/g, stem)
    .replace(/\{first\}/g, () => { const i = chars.findIndex(c => VOWELS.test(c)); return chars.slice(0, i < 0 ? chars.length : i + 1).join(''); });
  if (repl) {
    const m = repl.trim().match(/^(.+?)>(.*)$/);
    if (!m) return { form: null, error: 'A replacement is written like a>e.' };
    const i = out.lastIndexOf(m[1]);
    if (i >= 0) out = out.slice(0, i) + m[2] + out.slice(i + m[1].length);
  }
  return { form: out };
}

/** The form a pattern makes from a headword, or why it cannot. */
export function applyPattern(pattern: string | null | undefined, stem: string): PatternResult {
  const p = (pattern ?? '').trim();
  if (!p) return { form: null, error: 'No pattern yet.' };
  const w = stem.trim();
  if (!w) return { form: null };
  for (const alt of p.split(/\s*\|\s*/)) {
    const cond = alt.match(/^if\s+ends\s+in\s+([^:]+):\s*(.+)$/i);
    if (cond) {
      const ends = cond[1].split(/\s*,\s*|\s+or\s+/).map(x => x.trim()).filter(Boolean);
      if (!ends.some(e => w.endsWith(e))) continue;
      return apply1(cond[2], w);
    }
    return apply1(alt, w);
  }
  return { form: null, error: 'No alternative of the pattern fits this word.' };
}

/** A morpheme as written in a segmentation: prefixes end in a hyphen, suffixes start with one. */
export function morphLabel(form: string, kind: string) {
  const f = form.trim();
  if (kind === 'prefix' && !f.endsWith('-')) return f + '-';
  if (kind === 'suffix' && !f.startsWith('-')) return '-' + f;
  if (kind === 'infix' && !/^[<-]/.test(f)) return '<' + f + '>';
  return f;
}
/** The segmented word, e.g. un-do-able, and its gloss line, e.g. NEG-do-ABIL. */
export function segmentation(ms: { form: string; kind: string; gloss: string | null }[]) {
  const strip = (s: string) => s.replace(/^-+|-+$/g, '');
  return {
    form: ms.map(m => strip(m.form)).join('-'),
    gloss: ms.map(m => strip(m.gloss || m.form)).join('-'),
  };
}
