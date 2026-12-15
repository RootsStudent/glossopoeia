/* The IPA charts the Pronunciation page picks an inventory from: pulmonic and other consonants by place
   and manner (voiceless first), and vowels by height and backness (unrounded first). */

export const PLACES = ['Bilabial', 'Labiodental', 'Dental', 'Alveolar', 'Postalveolar', 'Retroflex', 'Palatal', 'Velar', 'Uvular', 'Pharyngeal', 'Glottal'] as const;
export const MANNERS = ['Plosive', 'Nasal', 'Trill', 'Tap or flap', 'Fricative', 'Lateral fricative', 'Affricate', 'Approximant', 'Lateral approximant'] as const;

/* [voiceless, voiced] per manner and place; '' where the cell is empty */
export const CONSONANTS: Record<string, Partial<Record<string, [string, string]>>> = {
  'Plosive': { Bilabial: ['p', 'b'], Dental: ['t̪', 'd̪'], Alveolar: ['t', 'd'], Retroflex: ['ʈ', 'ɖ'], Palatal: ['c', 'ɟ'], Velar: ['k', 'ɡ'], Uvular: ['q', 'ɢ'], Glottal: ['ʔ', ''] },
  'Nasal': { Bilabial: ['', 'm'], Labiodental: ['', 'ɱ'], Alveolar: ['', 'n'], Retroflex: ['', 'ɳ'], Palatal: ['', 'ɲ'], Velar: ['', 'ŋ'], Uvular: ['', 'ɴ'] },
  'Trill': { Bilabial: ['', 'ʙ'], Alveolar: ['', 'r'], Uvular: ['', 'ʀ'] },
  'Tap or flap': { Labiodental: ['', 'ⱱ'], Alveolar: ['', 'ɾ'], Retroflex: ['', 'ɽ'] },
  'Fricative': { Bilabial: ['ɸ', 'β'], Labiodental: ['f', 'v'], Dental: ['θ', 'ð'], Alveolar: ['s', 'z'], Postalveolar: ['ʃ', 'ʒ'], Retroflex: ['ʂ', 'ʐ'], Palatal: ['ç', 'ʝ'], Velar: ['x', 'ɣ'], Uvular: ['χ', 'ʁ'], Pharyngeal: ['ħ', 'ʕ'], Glottal: ['h', 'ɦ'] },
  'Lateral fricative': { Alveolar: ['ɬ', 'ɮ'] },
  'Affricate': { Alveolar: ['ts', 'dz'], Postalveolar: ['tʃ', 'dʒ'], Retroflex: ['ʈʂ', 'ɖʐ'], Palatal: ['cç', 'ɟʝ'], Labiodental: ['pf', ''] },
  'Approximant': { Labiodental: ['', 'ʋ'], Alveolar: ['', 'ɹ'], Retroflex: ['', 'ɻ'], Palatal: ['', 'j'], Velar: ['', 'ɰ'] },
  'Lateral approximant': { Alveolar: ['', 'l'], Retroflex: ['', 'ɭ'], Palatal: ['', 'ʎ'], Velar: ['', 'ʟ'] },
};
/* sounds outside the main chart, with where they sit */
export const OTHER_CONSONANTS: { symbol: string; place: string; manner: string; voiced: boolean; label: string }[] = [
  { symbol: 'w', place: 'Labial-velar', manner: 'Approximant', voiced: true, label: 'labial-velar approximant' },
  { symbol: 'ʍ', place: 'Labial-velar', manner: 'Fricative', voiced: false, label: 'voiceless labial-velar fricative' },
  { symbol: 'ɥ', place: 'Labial-palatal', manner: 'Approximant', voiced: true, label: 'labial-palatal approximant' },
  { symbol: 'ɕ', place: 'Alveolo-palatal', manner: 'Fricative', voiced: false, label: 'voiceless alveolo-palatal fricative' },
  { symbol: 'ʑ', place: 'Alveolo-palatal', manner: 'Fricative', voiced: true, label: 'voiced alveolo-palatal fricative' },
  { symbol: 'ɺ', place: 'Alveolar', manner: 'Lateral flap', voiced: true, label: 'alveolar lateral flap' },
  { symbol: 'ɧ', place: 'Postalveolar-velar', manner: 'Fricative', voiced: false, label: 'sj-sound' },
  { symbol: 'ʘ', place: 'Bilabial', manner: 'Click', voiced: false, label: 'bilabial click' },
  { symbol: 'ǀ', place: 'Dental', manner: 'Click', voiced: false, label: 'dental click' },
  { symbol: 'ǃ', place: 'Alveolar', manner: 'Click', voiced: false, label: 'alveolar click' },
  { symbol: 'ǂ', place: 'Palatal', manner: 'Click', voiced: false, label: 'palatoalveolar click' },
  { symbol: 'ǁ', place: 'Alveolar', manner: 'Lateral click', voiced: false, label: 'alveolar lateral click' },
  { symbol: 'ɓ', place: 'Bilabial', manner: 'Implosive', voiced: true, label: 'bilabial implosive' },
  { symbol: 'ɗ', place: 'Alveolar', manner: 'Implosive', voiced: true, label: 'alveolar implosive' },
  { symbol: 'ɠ', place: 'Velar', manner: 'Implosive', voiced: true, label: 'velar implosive' },
  { symbol: 'pʼ', place: 'Bilabial', manner: 'Ejective', voiced: false, label: 'bilabial ejective' },
  { symbol: 'tʼ', place: 'Alveolar', manner: 'Ejective', voiced: false, label: 'alveolar ejective' },
  { symbol: 'kʼ', place: 'Velar', manner: 'Ejective', voiced: false, label: 'velar ejective' },
  { symbol: 'kʷ', place: 'Velar', manner: 'Plosive', voiced: false, label: 'labialised velar plosive' },
  { symbol: 'ɡʷ', place: 'Velar', manner: 'Plosive', voiced: true, label: 'labialised voiced velar plosive' },
  { symbol: 'pʰ', place: 'Bilabial', manner: 'Plosive', voiced: false, label: 'aspirated bilabial plosive' },
  { symbol: 'tʰ', place: 'Alveolar', manner: 'Plosive', voiced: false, label: 'aspirated alveolar plosive' },
  { symbol: 'kʰ', place: 'Velar', manner: 'Plosive', voiced: false, label: 'aspirated velar plosive' },
];

export const HEIGHTS = ['Close', 'Near-close', 'Close-mid', 'Mid', 'Open-mid', 'Near-open', 'Open'] as const;
export const BACKNESS = ['Front', 'Central', 'Back'] as const;
/* [unrounded, rounded] per height and backness */
export const VOWELS: Record<string, Partial<Record<string, [string, string]>>> = {
  'Close': { Front: ['i', 'y'], Central: ['ɨ', 'ʉ'], Back: ['ɯ', 'u'] },
  'Near-close': { Front: ['ɪ', 'ʏ'], Back: ['', 'ʊ'] },
  'Close-mid': { Front: ['e', 'ø'], Central: ['ɘ', 'ɵ'], Back: ['ɤ', 'o'] },
  'Mid': { Central: ['ə', ''] },
  'Open-mid': { Front: ['ɛ', 'œ'], Central: ['ɜ', 'ɞ'], Back: ['ʌ', 'ɔ'] },
  'Near-open': { Front: ['æ', ''], Central: ['ɐ', ''] },
  'Open': { Front: ['a', 'ɶ'], Central: ['ä', ''], Back: ['ɑ', 'ɒ'] },
};

export interface IpaInfo { kind: 'consonant' | 'vowel'; place?: string; manner?: string; voiced?: boolean; height?: string; backness?: string; rounded?: boolean; label: string }

/** What the charts know about a symbol (also long vowels and nasalised vowels, by their base). */
export function ipaInfo(sym: string): IpaInfo | null {
  const s = sym.trim();
  for (const m of MANNERS) for (const p of PLACES) {
    const c = CONSONANTS[m]?.[p]; if (!c) continue;
    const i = c.indexOf(s);
    if (i >= 0 && s) return { kind: 'consonant', place: p, manner: m, voiced: i === 1 || (m === 'Nasal' || m.includes('pproximant') || m === 'Trill' || m === 'Tap or flap'), label: `${i === 0 ? 'voiceless' : 'voiced'} ${p.toLowerCase()} ${m.toLowerCase()}` };
  }
  const o = OTHER_CONSONANTS.find(x => x.symbol === s);
  if (o) return { kind: 'consonant', place: o.place, manner: o.manner, voiced: o.voiced, label: o.label };
  const base = s.replace(/[ːˑ̃̈̆]/g, '');
  for (const h of HEIGHTS) for (const b of BACKNESS) {
    const v = VOWELS[h]?.[b]; if (!v) continue;
    const i = v.indexOf(base);
    if (i >= 0 && base) return { kind: 'vowel', height: h, backness: b, rounded: i === 1, label: `${h.toLowerCase()} ${b.toLowerCase()} ${i === 1 ? 'rounded' : 'unrounded'} vowel${s.includes('ː') ? ', long' : ''}${s.includes('̃') ? ', nasalised' : ''}` };
  }
  return null;
}

/** IPA symbols used in a transcription: multi-character units (affricates, diacritics, length) kept together. */
export function segmentIpa(ipa: string, known: string[] = []): string[] {
  const s = ipa.normalize('NFD').replace(/[\/\[\]ˈˌ.\s‿|‖()]/g, ' ');
  const units = [...known].map(k => k.normalize('NFD')).filter(k => Array.from(k).length > 1).sort((a, b) => b.length - a.length);
  const out: string[] = [];
  let i = 0;
  const chars = Array.from(s);
  while (i < chars.length) {
    const c = chars[i];
    if (c === ' ') { i++; continue; }
    const rest = chars.slice(i).join('');
    const u = units.find(k => rest.startsWith(k));
    if (u) { out.push(u.normalize('NFC')); i += Array.from(u).length; continue; }
    let seg = c; i++;
    // combining marks, length, aspiration and other modifier letters stay with their sound
    while (i < chars.length && /[̀-ͯːˑʰʷʲˠˤⁿˡʼ]/.test(chars[i])) { seg += chars[i]; i++; }
    out.push(seg.normalize('NFC'));
  }
  return out;
}

/** The studio's sound classes ("C = p t k", "V = a e i") and IPA mapping ("č > tʃ") as phonemes. */
export function studioInventory(cfg: { classes?: string; ipa?: string } | null | undefined): { symbol: string; kind: 'consonant' | 'vowel'; grapheme: string | null }[] {
  if (!cfg?.classes) return [];
  const cls: Record<string, string[]> = {};
  for (const line of String(cfg.classes).split('\n')) {
    const m = line.match(/^\s*([A-Z])\s*[=:]\s*(.+)$/);
    if (m) cls[m[1]] = m[2].trim().split(/\s+/);
  }
  const ipa = new Map<string, string>();
  for (const line of String(cfg.ipa ?? '').split('\n')) {
    const i = line.indexOf('>');
    if (i > 0 && !/\s\/\s/.test(line)) ipa.set(line.slice(0, i).trim(), line.slice(i + 1).trim());
  }
  const lig: Record<string, string> = { 'ʦ': 'ts', 'ʣ': 'dz', 'ʧ': 'tʃ', 'ʤ': 'dʒ' };
  const seen = new Set<string>(), out: { symbol: string; kind: 'consonant' | 'vowel'; grapheme: string | null }[] = [];
  // the engine marks stressed vowels in capitals: those are not separate sounds
  const add = (list: string[] | undefined, kind: 'consonant' | 'vowel') => {
    for (const raw of list ?? []) {
      if (!raw || raw !== raw.toLowerCase()) continue;
      const sym = ipa.get(raw) ?? lig[raw] ?? raw;
      if (seen.has(sym)) continue;
      seen.add(sym);
      out.push({ symbol: sym, kind, grapheme: sym !== raw ? raw : null });
    }
  };
  add(cls.C, 'consonant'); add(cls.V, 'vowel');
  return out;
}
