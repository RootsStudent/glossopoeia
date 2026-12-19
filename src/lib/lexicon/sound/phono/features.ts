/* The phonological core of Glossopoeia's sound change notation: distinctive features, IPA symbols
   with their feature bundles, diacritics and what they do, splitting Unicode IPA into segments,
   and building the IPA for a feature bundle again.

   Feature values are '+', '-' or '0' (not specified: a consonant is neither tense nor lax).
   The system follows the usual SPE / Hayes (2009) features, with place written as binary features
   ([+labial], [+coronal], [+dorsal]) so that every value can be matched, changed and agreed on. */

export type Val = '+' | '-' | '0';
export type Bundle = Record<string, Val>;

export interface FeatureDef {
  name: string; group: string; desc: string; aliases?: string[];
  /** a name for a place or manner: matches sounds with all of `match`; [+name] in a change sets `set` */
  match?: Partial<Bundle>; set?: Partial<Bundle>;
  /** the opposite of another feature: [+obstruent] is [-sonorant] */
  inverse?: string;
}

export const FEATURES: FeatureDef[] = [
  // major class
  { name: 'syllabic', group: 'Major class', desc: 'Forms the peak of a syllable: vowels, and syllabic consonants such as n̩.', aliases: ['syl', 'syll'] },
  { name: 'consonantal', group: 'Major class', desc: 'Made with a major constriction in the vocal tract: every consonant except glides (j w) and laryngeals (h ʔ).', aliases: ['cons'] },
  { name: 'sonorant', group: 'Major class', desc: 'Air flows freely enough for spontaneous voicing: vowels, glides, liquids and nasals.', aliases: ['son'] },
  { name: 'approximant', group: 'Major class', desc: 'Articulators approach without friction: vowels, glides, liquids.', aliases: ['approx'] },
  // manner
  { name: 'continuant', group: 'Manner', desc: 'Air keeps flowing through the mouth: fricatives, approximants, trills, vowels. Stops, nasals and affricates are [-continuant].', aliases: ['cont'] },
  { name: 'nasal', group: 'Manner', desc: 'The velum is lowered: nasal stops (m n ŋ) and nasalized vowels (ã).', aliases: ['nas'] },
  { name: 'lateral', group: 'Manner', desc: 'Air flows along the sides of the tongue: l ɬ ʎ ʟ.', aliases: ['lat'] },
  { name: 'strident', group: 'Manner', desc: 'Noisy fricatives and affricates: f v s z ʃ ʒ ʂ ʐ ɕ ʑ χ ʁ.', aliases: ['strid'] },
  { name: 'delayed', group: 'Manner', desc: 'Delayed release: affricates such as t͡s t͡ʃ.', aliases: ['delrel', 'dr'] },
  { name: 'tap', group: 'Manner', desc: 'A single quick contact: ɾ ɽ ⱱ ɺ.' },
  { name: 'trill', group: 'Manner', desc: 'Repeated vibration: r ʀ ʙ.' },
  { name: 'click', group: 'Manner', desc: 'Velaric ingressive airstream: ʘ ǀ ǃ ǂ ǁ.' },
  // laryngeal
  { name: 'voice', group: 'Laryngeal', desc: 'The vocal folds vibrate.', aliases: ['voi', 'voiced'] },
  { name: 'spread', group: 'Laryngeal', desc: 'Spread glottis: aspiration (pʰ), breathy voice (b̤) and h ɦ.', aliases: ['sg', 'spreadglottis', 'aspirated'] },
  { name: 'constricted', group: 'Laryngeal', desc: 'Constricted glottis: ʔ, ejectives (pʼ), implosives (ɓ), creaky voice and glottalization (ˀ).', aliases: ['cg', 'constrictedglottis', 'glottalized'] },
  // place
  { name: 'labial', group: 'Place', desc: 'The lips are involved: p b m f v w, and rounded vowels.', aliases: ['lab'] },
  { name: 'round', group: 'Place', desc: 'Lip rounding: rounded vowels, w, and labialized consonants (kʷ).', aliases: ['rnd', 'rounded'] },
  { name: 'labiodental', group: 'Place', desc: 'Lower lip against upper teeth: f v ɱ ʋ.', aliases: ['ld'] },
  { name: 'coronal', group: 'Place', desc: 'The tongue front: dentals, alveolars, postalveolars, retroflexes.', aliases: ['cor'] },
  { name: 'anterior', group: 'Place', desc: 'Coronals at or before the alveolar ridge (t s θ); [-anterior] behind it (ʃ ʈ ɕ). Not specified for non-coronals.', aliases: ['ant'] },
  { name: 'distributed', group: 'Place', desc: 'A long constriction along the tongue: laminal and dental sounds (θ ʃ ɕ t̪); [-distributed] are apical (s ʈ).', aliases: ['dist'] },
  { name: 'dorsal', group: 'Place', desc: 'The tongue body: palatals, velars, uvulars, and vowels.', aliases: ['dor'] },
  { name: 'high', group: 'Place', desc: 'Tongue body raised: i u, palatals and velars, palatalized (tʲ) and velarized (tˠ) consonants.', aliases: ['hi'] },
  { name: 'low', group: 'Place', desc: 'Tongue body lowered: a ɑ æ, and pharyngeals.', aliases: ['lo'] },
  { name: 'front', group: 'Place', desc: 'Tongue body forward: front vowels, palatals, palatalized consonants.', aliases: ['fr'] },
  { name: 'back', group: 'Place', desc: 'Tongue body back: back vowels, velars, uvulars, velarized consonants. Central vowels are [-front, -back].', aliases: ['bk'] },
  { name: 'tense', group: 'Place', desc: 'Tense or advanced tongue root (i e o u against ɪ ɛ ɔ ʊ). Not specified for consonants or ə.', aliases: ['atr'] },
  { name: 'pharyngeal', group: 'Place', desc: 'Constriction in the pharynx: ħ ʕ, and pharyngealized sounds (tˤ).', aliases: ['phar'] },
  // prosody
  { name: 'long', group: 'Length and stress', desc: 'Long: aː, tː. Written with ː. A long vowel has two moras.' },
  { name: 'stress', group: 'Length and stress', desc: 'Primary stress: the vowel after a ˈ mark. Consonants have no value. Changing it moves the ˈ mark; the word’s other primary stress goes.', aliases: ['stressed', 'primary'] },
  { name: 'secondary', group: 'Length and stress', desc: 'Secondary stress: the vowel after a ˌ mark. Changing it adds or removes the ˌ mark.', aliases: ['secondarystress', 'sec'] },
  { name: 'coda', group: 'Length and stress', desc: 'A consonant at the end of its syllable (s in pas.ta, the final t of pat). [-coda] is a consonant in an onset. Vowels have no value. It follows from the word.', aliases: ['syllablefinal'] },
  { name: 'closed', group: 'Length and stress', desc: 'A vowel in a closed syllable: one that ends in a consonant (pas in pas.ta). [-closed] is an open syllable. It follows from the word: add or remove consonants to change it.', aliases: ['checked'] },
  { name: 'heavy', group: 'Length and stress', desc: 'A vowel in a heavy (two-mora) syllable: a long vowel or a diphthong, and, after  weight coda , any closed syllable. It follows from the word: change [long] or the consonants instead.', aliases: ['bimoraic'] },
  // tone: one tone per vowel; setting one takes the others away
  { name: 'hightone', group: 'Tone', desc: 'High tone: á. Consonants have no value.', aliases: ['h', 'hi-tone'] },
  { name: 'midtone', group: 'Tone', desc: 'Mid tone: ā.', aliases: ['m', 'mid-tone'] },
  { name: 'lowtone', group: 'Tone', desc: 'Low tone: à.', aliases: ['l', 'lo-tone'] },
  { name: 'rising', group: 'Tone', desc: 'Rising tone: ǎ.', aliases: ['risingtone', 'lh'] },
  { name: 'falling', group: 'Tone', desc: 'Falling tone: â.', aliases: ['fallingtone', 'hl'] },
];
/** the features [=place], [=manner] and [=laryngeal] agree on */
export const FEATURE_GROUPS: Record<string, string[]> = {
  place: ['labial', 'round', 'labiodental', 'coronal', 'anterior', 'distributed', 'dorsal', 'high', 'low', 'front', 'back', 'pharyngeal'],
  manner: ['sonorant', 'approximant', 'continuant', 'nasal', 'lateral', 'strident', 'delayed', 'tap', 'trill'],
  laryngeal: ['voice', 'spread', 'constricted'],
};
export const TONES = ['hightone', 'midtone', 'lowtone', 'rising', 'falling'];

/* ───────────── names for places and manners ─────────────
   [+velar] matches every velar consonant; in a change it moves the sound to the velar place, keeping its manner and voicing.
   [-velar] matches every sound that is not velar; in a change it says nothing about where the sound goes, so it is not allowed there. */
const RESET: Partial<Bundle> = { labial: '-', labiodental: '-', coronal: '-', anterior: '0', distributed: '0', dorsal: '-', high: '-', low: '-', front: '-', back: '-', pharyngeal: '-' };
const place = (name: string, desc: string, match: Partial<Bundle>, set?: Partial<Bundle>, aliases?: string[]): FeatureDef =>
  ({ name, group: 'Places', desc, aliases, match: { syllabic: '-', ...match }, set: { ...RESET, ...(set ?? match) } });
const manner = (name: string, desc: string, match: Partial<Bundle>, set: Partial<Bundle>, aliases?: string[]): FeatureDef =>
  ({ name, group: 'Manners', desc, aliases, match: { syllabic: '-', ...match }, set });
const NO_MANNER: Partial<Bundle> = { nasal: '-', approximant: '-', trill: '-', tap: '-', delayed: '-', click: '-' };
export const NAMED_FEATURES: FeatureDef[] = [
  place('bilabial', 'Both lips: p b m ɸ β ʙ.', { labial: '+', labiodental: '-', coronal: '-', dorsal: '-' }),
  place('dental', 'Tongue tip or blade on the teeth: θ ð t̪.', { coronal: '+', anterior: '+', distributed: '+', dorsal: '-' }),
  place('alveolar', 'Tongue tip on the alveolar ridge: t d n s z r l.', { coronal: '+', anterior: '+', distributed: '-', dorsal: '-' }),
  place('postalveolar', 'Behind the alveolar ridge: ʃ ʒ t͡ʃ d͡ʒ.', { coronal: '+', anterior: '-', distributed: '+', dorsal: '-' }, undefined, ['palatoalveolar']),
  place('retroflex', 'Tongue tip curled back: ʈ ɖ ɳ ʂ ʐ ɻ ɭ.', { coronal: '+', anterior: '-', distributed: '-' }),
  place('alveolopalatal', 'ɕ ʑ t͡ɕ d͡ʑ.', { coronal: '+', anterior: '-', dorsal: '+' }, { coronal: '+', anterior: '-', distributed: '+', dorsal: '+', high: '+', front: '+' }),
  place('palatal', 'Tongue body on the hard palate: c ɟ ɲ ç ʝ j ʎ.', { dorsal: '+', high: '+', front: '+', coronal: '-', labial: '-' }),
  place('velar', 'Tongue body on the soft palate: k g ŋ x ɣ ɰ ʟ.', { dorsal: '+', high: '+', back: '+', coronal: '-', labial: '-' }),
  place('uvular', 'Tongue body at the uvula: q ɢ ɴ χ ʁ ʀ.', { dorsal: '+', back: '+', high: '-', low: '-' }, { dorsal: '+', back: '+' }),
  place('labiovelar', 'Lips and soft palate together: w ʍ k͡p.', { labial: '+', dorsal: '+', high: '+', back: '+' }, { labial: '+', round: '+', dorsal: '+', high: '+', back: '+' }, ['labialvelar']),
  place('glottal', 'At the glottis: ʔ h ɦ.', { consonantal: '-', sonorant: '-', labial: '-', coronal: '-', dorsal: '-', pharyngeal: '-' }, { consonantal: '-' }),
  manner('plosive', 'Stops: p b t d k g ʔ.', { sonorant: '-', continuant: '-', delayed: '-', click: '-' }, { ...NO_MANNER, sonorant: '-', continuant: '-', strident: '-', lateral: '-' }, ['stop', 'occlusive']),
  manner('fricative', 'Friction: f v s z ʃ x h.', { sonorant: '-', continuant: '+' }, { ...NO_MANNER, sonorant: '-', continuant: '+' }),
  manner('affricate', 'A stop released into a fricative: t͡s t͡ʃ p͡f.', { delayed: '+' }, { ...NO_MANNER, sonorant: '-', continuant: '-', delayed: '+' }),
  manner('sibilant', 'Hissing and hushing sounds: s z ʃ ʒ ɕ ʂ and their affricates.', { strident: '+', coronal: '+' }, { strident: '+' }),
  manner('liquid', 'l and r sounds: l ɾ r ɹ ʎ.', { consonantal: '+', sonorant: '+', approximant: '+', nasal: '-' }, { consonantal: '+', sonorant: '+', approximant: '+', continuant: '+', nasal: '-', delayed: '-' }),
  manner('glide', 'Semivowels: j w ɥ ɰ.', { consonantal: '-', sonorant: '+' }, { consonantal: '-', sonorant: '+', approximant: '+', continuant: '+', nasal: '-', lateral: '-', trill: '-', tap: '-' }, ['semivowel']),
  { name: 'place', group: 'Agreement', desc: 'Only for agreement: [=place] agrees in every place feature, so a nasal takes the place of the next consonant with  N > [=place] / _[=place, -syllabic] .' },
  { name: 'manner', group: 'Agreement', desc: 'Only for agreement: [=manner] agrees in every manner feature (sonorant, continuant, nasal, lateral, strident, delayed release, tap, trill, approximant).' },
  { name: 'laryngeal', group: 'Agreement', desc: 'Only for agreement: [=laryngeal] agrees in voicing, aspiration and glottalization.' },
  { name: 'obstruent', group: 'Opposites', desc: 'The same as [-sonorant]: stops, fricatives, affricates.', inverse: 'sonorant', aliases: ['obs'] },
  { name: 'voiceless', group: 'Opposites', desc: 'The same as [-voice].', inverse: 'voice', aliases: ['unvoiced'] },
  { name: 'unrounded', group: 'Opposites', desc: 'The same as [-round].', inverse: 'round' },
  { name: 'short', group: 'Opposites', desc: 'The same as [-long].', inverse: 'long' },
  { name: 'oral', group: 'Opposites', desc: 'The same as [-nasal].', inverse: 'nasal' },
  { name: 'unstressed', group: 'Opposites', desc: 'The same as [-stress].', inverse: 'stress' },
  { name: 'light', group: 'Opposites', desc: 'The same as [-heavy]: a one-mora syllable.', inverse: 'heavy', aliases: ['monomoraic'] },
];
const NAMED = new Map(NAMED_FEATURES.map(f => [f.name, f]));
/** a place or manner name ([+velar]): what it matches and what it sets */
export const namedFeature = (name: string) => { const f = NAMED.get(name); return f?.match ? f : null; };
/** the feature an opposite stands for ([obstruent] → sonorant) */
export const inverseOf = (name: string) => NAMED.get(name)?.inverse ?? null;
/** features of the word rather than the sound: kept out of symbols */
export const PROSODIC = new Set(['stress', 'secondary', 'heavy', 'closed', 'coda']);

export const FEATURE_NAMES = FEATURES.map(f => f.name);
export const ALL_FEATURES: FeatureDef[] = [...FEATURES, ...NAMED_FEATURES];
const ALIAS = new Map<string, string>();
for (const f of ALL_FEATURES) { ALIAS.set(f.name, f.name); for (const a of f.aliases ?? []) ALIAS.set(a, f.name); }
/** a feature's full name from its name or abbreviation (case-insensitive), or null */
export const featureName = (s: string, custom?: Set<string>): string | null => {
  const k = s.toLowerCase().replace(/[\s_-]/g, '');
  if (custom?.has(s.toLowerCase())) return s.toLowerCase();
  return ALIAS.get(k) ?? null;
};

/* ───────────── consonants ───────────── */

type Place = 'bilabial' | 'labiodental' | 'dental' | 'alveolar' | 'postalveolar' | 'retroflex' | 'alveolopalatal' | 'palatal' | 'velar' | 'uvular' | 'pharyngeal' | 'epiglottal' | 'glottal' | 'labiovelar' | 'labiopalatal';
type Manner = 'stop' | 'nasal' | 'trill' | 'tap' | 'fricative' | 'latfric' | 'approximant' | 'latapprox' | 'lattap' | 'affricate' | 'implosive' | 'click' | 'latclick';

const PLACE: Record<Place, Partial<Bundle>> = {
  bilabial: { labial: '+' },
  labiodental: { labial: '+', labiodental: '+' },
  dental: { coronal: '+', anterior: '+', distributed: '+' },
  alveolar: { coronal: '+', anterior: '+', distributed: '-' },
  postalveolar: { coronal: '+', anterior: '-', distributed: '+' },
  retroflex: { coronal: '+', anterior: '-', distributed: '-' },
  alveolopalatal: { coronal: '+', anterior: '-', distributed: '+', dorsal: '+', high: '+', front: '+' },
  palatal: { dorsal: '+', high: '+', front: '+' },
  velar: { dorsal: '+', high: '+', back: '+' },
  uvular: { dorsal: '+', back: '+' },
  pharyngeal: { pharyngeal: '+', low: '+' },
  epiglottal: { pharyngeal: '+', low: '+', trill: '+' },
  glottal: {},
  labiovelar: { labial: '+', round: '+', dorsal: '+', high: '+', back: '+' },
  labiopalatal: { labial: '+', round: '+', dorsal: '+', high: '+', front: '+' },
};
const GLIDE_PLACES = new Set<Place>(['palatal', 'velar', 'labiovelar', 'labiopalatal']);
const STRIDENT_PLACES = new Set<Place>(['labiodental', 'alveolar', 'postalveolar', 'retroflex', 'alveolopalatal', 'uvular']);

function consonant(place: Place, manner: Manner, voiced: boolean): Bundle {
  const b: Bundle = {};
  for (const f of FEATURE_NAMES) b[f] = '-';
  b.tense = '0'; b.anterior = '0'; b.distributed = '0'; b.stress = '0'; b.secondary = '0'; b.heavy = '0'; b.closed = '0'; b.coda = '-'; for (const t of TONES) b[t] = '0';
  Object.assign(b, PLACE[place]);
  b.consonantal = '+';
  b.voice = voiced ? '+' : '-';
  switch (manner) {
    case 'stop': break;
    case 'nasal': b.sonorant = '+'; b.nasal = '+'; break;
    case 'trill': b.sonorant = '+'; b.approximant = '+'; b.continuant = '+'; b.trill = '+'; break;
    case 'tap': b.sonorant = '+'; b.approximant = '+'; b.tap = '+'; break;
    case 'lattap': b.sonorant = '+'; b.approximant = '+'; b.tap = '+'; b.lateral = '+'; break;
    case 'fricative': b.continuant = '+'; if (STRIDENT_PLACES.has(place)) b.strident = '+'; break;
    case 'latfric': b.continuant = '+'; b.lateral = '+'; break;
    case 'approximant': b.sonorant = '+'; b.approximant = '+'; b.continuant = '+'; if (GLIDE_PLACES.has(place)) b.consonantal = '-'; break;
    case 'latapprox': b.sonorant = '+'; b.approximant = '+'; b.continuant = '+'; b.lateral = '+'; break;
    case 'affricate': b.delayed = '+'; if (STRIDENT_PLACES.has(place)) b.strident = '+'; break;
    case 'implosive': b.constricted = '+'; break;
    case 'click': b.click = '+'; break;
    case 'latclick': b.click = '+'; b.lateral = '+'; break;
  }
  if (place === 'glottal') { b.consonantal = '-'; if (manner === 'fricative') b.spread = '+'; if (manner === 'stop') b.constricted = '+'; }
  if (place === 'epiglottal' && manner === 'fricative') { b.trill = '+'; }
  return b;
}

/* [symbol, place, manner, voiced]; earlier symbols win when two have the same features */
const C_TABLE: [string, Place, Manner, boolean][] = [
  ['p', 'bilabial', 'stop', false], ['b', 'bilabial', 'stop', true], ['t', 'alveolar', 'stop', false], ['d', 'alveolar', 'stop', true],
  ['ʈ', 'retroflex', 'stop', false], ['ɖ', 'retroflex', 'stop', true], ['c', 'palatal', 'stop', false], ['ɟ', 'palatal', 'stop', true],
  ['k', 'velar', 'stop', false], ['g', 'velar', 'stop', true], ['ɡ', 'velar', 'stop', true], ['q', 'uvular', 'stop', false], ['ɢ', 'uvular', 'stop', true],
  ['ʡ', 'pharyngeal', 'stop', false], ['ʔ', 'glottal', 'stop', false],
  ['m', 'bilabial', 'nasal', true], ['ɱ', 'labiodental', 'nasal', true], ['n', 'alveolar', 'nasal', true], ['ɳ', 'retroflex', 'nasal', true],
  ['ɲ', 'palatal', 'nasal', true], ['ŋ', 'velar', 'nasal', true], ['ɴ', 'uvular', 'nasal', true],
  ['ʙ', 'bilabial', 'trill', true], ['r', 'alveolar', 'trill', true], ['ʀ', 'uvular', 'trill', true],
  ['ⱱ', 'labiodental', 'tap', true], ['ɾ', 'alveolar', 'tap', true], ['ɽ', 'retroflex', 'tap', true], ['ɺ', 'alveolar', 'lattap', true],
  ['ɸ', 'bilabial', 'fricative', false], ['β', 'bilabial', 'fricative', true], ['f', 'labiodental', 'fricative', false], ['v', 'labiodental', 'fricative', true],
  ['θ', 'dental', 'fricative', false], ['ð', 'dental', 'fricative', true], ['s', 'alveolar', 'fricative', false], ['z', 'alveolar', 'fricative', true],
  ['ʃ', 'postalveolar', 'fricative', false], ['ʒ', 'postalveolar', 'fricative', true], ['ʂ', 'retroflex', 'fricative', false], ['ʐ', 'retroflex', 'fricative', true],
  ['ɕ', 'alveolopalatal', 'fricative', false], ['ʑ', 'alveolopalatal', 'fricative', true], ['ç', 'palatal', 'fricative', false], ['ʝ', 'palatal', 'fricative', true],
  ['x', 'velar', 'fricative', false], ['ɣ', 'velar', 'fricative', true], ['χ', 'uvular', 'fricative', false], ['ʁ', 'uvular', 'fricative', true],
  ['ħ', 'pharyngeal', 'fricative', false], ['ʕ', 'pharyngeal', 'fricative', true], ['ʜ', 'epiglottal', 'fricative', false], ['ʢ', 'epiglottal', 'fricative', true],
  ['h', 'glottal', 'fricative', false], ['ɦ', 'glottal', 'fricative', true],
  ['ɬ', 'alveolar', 'latfric', false], ['ɮ', 'alveolar', 'latfric', true],
  ['ʋ', 'labiodental', 'approximant', true], ['ɹ', 'alveolar', 'approximant', true], ['ɻ', 'retroflex', 'approximant', true],
  ['j', 'palatal', 'approximant', true], ['ɰ', 'velar', 'approximant', true], ['w', 'labiovelar', 'approximant', true], ['ʍ', 'labiovelar', 'approximant', false],
  ['ɥ', 'labiopalatal', 'approximant', true],
  ['l', 'alveolar', 'latapprox', true], ['ɭ', 'retroflex', 'latapprox', true], ['ʎ', 'palatal', 'latapprox', true], ['ʟ', 'velar', 'latapprox', true],
  ['t͡s', 'alveolar', 'affricate', false], ['d͡z', 'alveolar', 'affricate', true], ['t͡ʃ', 'postalveolar', 'affricate', false], ['d͡ʒ', 'postalveolar', 'affricate', true],
  ['ʈ͡ʂ', 'retroflex', 'affricate', false], ['ɖ͡ʐ', 'retroflex', 'affricate', true], ['t͡ɕ', 'alveolopalatal', 'affricate', false], ['d͡ʑ', 'alveolopalatal', 'affricate', true],
  ['p͡f', 'labiodental', 'affricate', false], ['b͡v', 'labiodental', 'affricate', true], ['t͡θ', 'dental', 'affricate', false], ['d͡ð', 'dental', 'affricate', true],
  ['c͡ç', 'palatal', 'affricate', false], ['ɟ͡ʝ', 'palatal', 'affricate', true], ['k͡x', 'velar', 'affricate', false], ['g͡ɣ', 'velar', 'affricate', true],
  ['q͡χ', 'uvular', 'affricate', false], ['ɢ͡ʁ', 'uvular', 'affricate', true], ['p͡ɸ', 'bilabial', 'affricate', false], ['b͡β', 'bilabial', 'affricate', true],
  ['ɓ', 'bilabial', 'implosive', true], ['ɗ', 'alveolar', 'implosive', true], ['ʄ', 'palatal', 'implosive', true], ['ɠ', 'velar', 'implosive', true], ['ʛ', 'uvular', 'implosive', true],
  ['ʘ', 'bilabial', 'click', false], ['ǀ', 'dental', 'click', false], ['ǃ', 'postalveolar', 'click', false], ['ǂ', 'alveolopalatal', 'click', false], ['ǁ', 'alveolar', 'latclick', false],
];
// doubly articulated stops and nasals
const DOUBLE: [string, Manner, boolean][] = [['k͡p', 'stop', false], ['g͡b', 'stop', true], ['ŋ͡m', 'nasal', true]];
// t͡ɬ and d͡ɮ: lateral affricates
const LAT_AFF: [string, boolean][] = [['t͡ɬ', false], ['d͡ɮ', true]];

/* ───────────── vowels: [symbol, high, low, front, back, round, tense] ───────────── */
const V_TABLE: [string, Val, Val, Val, Val, Val, Val][] = [
  ['i', '+', '-', '+', '-', '-', '+'], ['y', '+', '-', '+', '-', '+', '+'], ['ɨ', '+', '-', '-', '-', '-', '+'], ['ʉ', '+', '-', '-', '-', '+', '+'],
  ['ɯ', '+', '-', '-', '+', '-', '+'], ['u', '+', '-', '-', '+', '+', '+'],
  ['ɪ', '+', '-', '+', '-', '-', '-'], ['ʏ', '+', '-', '+', '-', '+', '-'], ['ʊ', '+', '-', '-', '+', '+', '-'],
  ['e', '-', '-', '+', '-', '-', '+'], ['ø', '-', '-', '+', '-', '+', '+'], ['ɘ', '-', '-', '-', '-', '-', '+'], ['ɵ', '-', '-', '-', '-', '+', '+'],
  ['ɤ', '-', '-', '-', '+', '-', '+'], ['o', '-', '-', '-', '+', '+', '+'],
  ['ə', '-', '-', '-', '-', '-', '0'],
  ['ɛ', '-', '-', '+', '-', '-', '-'], ['œ', '-', '-', '+', '-', '+', '-'], ['ɜ', '-', '-', '-', '-', '-', '-'], ['ɞ', '-', '-', '-', '-', '+', '-'],
  ['ʌ', '-', '-', '-', '+', '-', '-'], ['ɔ', '-', '-', '-', '+', '+', '-'],
  ['a', '-', '+', '-', '-', '-', '0'], ['æ', '-', '+', '+', '-', '-', '+'], ['ɶ', '-', '+', '+', '-', '+', '-'], ['ɐ', '-', '+', '-', '-', '-', '-'],
  ['ɑ', '-', '+', '-', '+', '-', '-'], ['ɒ', '-', '+', '-', '+', '+', '-'],
];
function vowel(h: Val, l: Val, f: Val, bk: Val, r: Val, t: Val): Bundle {
  const b: Bundle = {};
  for (const x of FEATURE_NAMES) b[x] = '-';
  Object.assign(b, { coda: '0', syllabic: '+', sonorant: '+', approximant: '+', continuant: '+', voice: '+', dorsal: '+', anterior: '0', distributed: '0', high: h, low: l, front: f, back: bk, round: r, labial: r, tense: t });
  return b;
}

export interface SymbolInfo { sym: string; bundle: Bundle; kind: 'consonant' | 'vowel'; desc: string }
export const BASE_SYMBOLS: SymbolInfo[] = [];
{
  const voiceName = (v: boolean) => (v ? 'voiced' : 'voiceless');
  const mannerName: Record<Manner, string> = { stop: 'plosive', nasal: 'nasal', trill: 'trill', tap: 'tap', fricative: 'fricative', latfric: 'lateral fricative', approximant: 'approximant', latapprox: 'lateral approximant', lattap: 'lateral tap', affricate: 'affricate', implosive: 'implosive', click: 'click', latclick: 'lateral click' };
  for (const [s, p, m, v] of C_TABLE) BASE_SYMBOLS.push({ sym: s, bundle: consonant(p, m, v), kind: 'consonant', desc: `${m === 'nasal' || m.startsWith('lat') && m !== 'latfric' || m === 'trill' || m === 'tap' || m === 'approximant' || m === 'implosive' ? '' : voiceName(v) + ' '}${p} ${mannerName[m]}`.replace(/^ /, '') + (p === 'epiglottal' ? ' (trilled)' : '') + (s === 'ɡ' ? ' (IPA script g)' : '') });
  for (const [s, m, v] of DOUBLE) { const b = consonant('velar', m, v); b.labial = '+'; BASE_SYMBOLS.push({ sym: s, bundle: b, kind: 'consonant', desc: `${m === 'nasal' ? '' : voiceName(v) + ' '}labial-velar ${m === 'stop' ? 'plosive' : m}` }); }
  for (const [s, v] of LAT_AFF) { const b = consonant('alveolar', 'affricate', v); b.lateral = '+'; b.strident = '-'; BASE_SYMBOLS.push({ sym: s, bundle: b, kind: 'consonant', desc: `${voiceName(v)} alveolar lateral affricate` }); }
  { const b = consonant('alveolar', 'latapprox', true); b.high = '+'; b.back = '+'; b.dorsal = '-'; BASE_SYMBOLS.push({ sym: 'ɫ', bundle: b, kind: 'consonant', desc: 'velarized alveolar lateral approximant' }); }
  const H: Record<string, string> = { '+-': 'close', '--': 'mid', '-+': 'open' };
  for (const [s, h, l, f, bk, r, t] of V_TABLE) {
    if (s === 'a') { BASE_SYMBOLS.push({ sym: s, bundle: vowel(h, l, f, bk, r, t), kind: 'vowel', desc: 'open central unrounded vowel (IPA’s open front a, used as central as in most languages’ transcriptions; the open front vowel is æ)' }); continue; }
    const height = s === 'ə' ? 'mid' : `${t === '-' && h === '+' ? 'near-close' : t === '+' && h === '-' && l === '-' ? 'close-mid' : t === '-' && h === '-' && l === '-' ? 'open-mid' : t === '+' && l === '+' ? 'near-open' : s === 'ɐ' ? 'near-open' : H[h + l]}`;
    BASE_SYMBOLS.push({ sym: s, bundle: vowel(h, l, f, bk, r, t), kind: 'vowel', desc: `${height} ${f === '+' ? 'front' : bk === '+' ? 'back' : 'central'} ${r === '+' ? 'rounded' : 'unrounded'} vowel` });
  }
}

/* ───────────── diacritics and modifier letters ───────────── */

export interface DiacriticDef { ch: string; name: string; effect: Partial<Bundle>; spacing: boolean; note?: string; coronalOnly?: boolean }
const D = (ch: string, name: string, effect: Partial<Bundle>, note?: string, coronalOnly?: boolean): DiacriticDef => ({ ch, name, effect, spacing: !/^\p{M}+$/u.test(ch), note, coronalOnly });
/* in order of preference when a sound is built from features */
export const DIACRITICS: DiacriticDef[] = [
  D('\u0325', 'voiceless', { voice: '-' }), D('\u030A', 'voiceless (above)', { voice: '-' }, 'used on letters with descenders: ŋ̊'), D('\u032C', 'voiced', { voice: '+' }),
  D('ʰ', 'aspirated', { spread: '+' }), D('\u0324', 'breathy voiced', { spread: '+', voice: '+' }), D('\u0330', 'creaky voiced', { constricted: '+', voice: '+' }),
  D('ʼ', 'ejective', { constricted: '+', voice: '-' }), D('ˀ', 'glottalized', { constricted: '+' }),
  D('\u0303', 'nasalized', { nasal: '+' }),
  D('ʷ', 'labialized', { labial: '+', round: '+' }), D('ʲ', 'palatalized', { high: '+', front: '+', back: '-' }), D('ˠ', 'velarized', { high: '+', back: '+', front: '-' }),
  D('ˤ', 'pharyngealized', { pharyngeal: '+' }),
  D('ː', 'long', { long: '+' }),
  D('\u0329', 'syllabic', { syllabic: '+' }), D('\u030D', 'syllabic (above)', { syllabic: '+' }), D('\u032F', 'non-syllabic', { syllabic: '-' }), D('\u0311', 'non-syllabic (above)', { syllabic: '-' }),
  D('\u032A', 'dental', { distributed: '+', anterior: '+' }), D('\u033A', 'apical', { distributed: '-' }), D('\u033B', 'laminal', { distributed: '+' }),
  D('\u0318', 'advanced tongue root', { tense: '+' }), D('\u0319', 'retracted tongue root', { tense: '-' }),
  // marks kept with the sound but without features of their own
  D('ˑ', 'half-long', {}), D('\u0306', 'extra-short', {}), D('ⁿ', 'nasal release', {}), D('ˡ', 'lateral release', {}), D('\u031A', 'no audible release', {}),
  D('\u0320', 'retracted (on a coronal: postalveolar)', { anterior: '-', distributed: '+' }, 'on vowels and other sounds it is kept as a mark without features', true),
  D('\u031F', 'advanced', {}), D('\u0308', 'centralized', {}), D('\u033D', 'mid-centralized', {}),
  D('\u031D', 'raised', {}), D('\u031E', 'lowered', {}), D('\u0339', 'more rounded', {}), D('\u031C', 'less rounded', {}), D('˞', 'rhoticity', {}),
  D('\u033C', 'linguolabial', {}), D('\u0334', 'velarized or pharyngealized', {}),
  D('\u0301', 'high tone', { hightone: '+' }, 'some spellings use it for stress: write ˈ, or  read á > ˈa '), D('\u0304', 'mid tone', { midtone: '+' }, 'declare  diacritic ◌̄ = [+long]  to use it for length'), D('\u0300', 'low tone', { lowtone: '+' }),
  D('\u030C', 'rising tone', { rising: '+' }), D('\u0302', 'falling tone', { falling: '+' }), D('\u030B', 'extra-high tone', {}),
  D('\u030F', 'extra-low tone', {}), D('\u1DC4', 'high rising tone', {}), D('\u1DC5', 'low rising tone', {}), D('\u1DC8', 'rising-falling tone', {}),
  D('˥', 'extra-high tone letter', {}), D('˦', 'high tone letter', {}), D('˧', 'mid tone letter', {}), D('˨', 'low tone letter', {}), D('˩', 'extra-low tone letter', {}),
  D('ꜛ', 'upstep', {}), D('ꜜ', 'downstep', {}),
];
const SPACING_ORDER = ['ʷ', 'ʲ', 'ˠ', 'ˤ', 'ʰ', 'ʼ', 'ˀ', 'ⁿ', 'ˡ', '˞', 'ː', 'ˑ', '˥', '˦', '˧', '˨', '˩', 'ꜛ', 'ꜜ'];
export const SUPRA = new Set(['ˈ', 'ˌ', '.', '‿', '|', '‖', '+']);
export const SUPRA_NAMES: Record<string, string> = { 'ˈ': 'primary stress', 'ˌ': 'secondary stress', '.': 'syllable break', '‿': 'linking', '|': 'minor group', '‖': 'major group', '+': 'morpheme boundary' };
const TIE = '\u0361';
const SOFT = new Set(['distributed']);
const LIGATURES: Record<string, string> = { 'ʦ': 't͡s', 'ʣ': 'd͡z', 'ʧ': 't͡ʃ', 'ʤ': 'd͡ʒ', 'ʨ': 't͡ɕ', 'ʥ': 'd͡ʑ' };

/* ───────────── segments ───────────── */

export type StressMark = '+' | '-' | '2+' | '2-';
export interface Segment {
  kind: 'seg' | 'supra' | 'space';
  /** set by a rule that changes [stress] or [secondary]: the mark to add or remove (resolved after the rule) */
  stressMark?: StressMark;
  base: string;          // NFD
  marks: string[];       // NFD, in order
  feats: Bundle | null;  // null: a symbol without known features
}
export const segText = (s: Segment) => (s.base + s.marks.join('')).normalize('NFC');
export const segKey = (s: Segment) => s.base + s.marks.join('');
export const wordText = (segs: Segment[]) => segs.map(segText).join('');

/** an inventory: the built-in symbols and diacritics, plus a document's own */
export class Inventory {
  symbols = new Map<string, Bundle>();         // NFD symbol -> features
  order: string[] = [];                         // preference order for building sounds
  diacritics = new Map<string, DiacriticDef>(); // NFD mark -> definition
  multi: string[] = [];                         // multi-character symbols, longest first
  custom = new Set<string>();                   // the document's own features
  constructor() {
    for (const s of BASE_SYMBOLS) this.addSymbol(s.sym, s.bundle, false);
    for (const d of DIACRITICS) this.diacritics.set(d.ch.normalize('NFD'), d);
    this.addSymbol('ç', this.symbols.get('ç'.normalize('NFD'))!, false);
  }
  addSymbol(sym: string, b: Bundle, first: boolean) {
    const k = sym.normalize('NFD');
    for (const f of this.custom) if (!(f in b)) b[f] = '-';
    const had = this.symbols.has(k);
    this.symbols.set(k, b);
    if (!had) { if (first) this.order.unshift(k); else this.order.push(k); }
    else if (first) { this.order = [k, ...this.order.filter(x => x !== k)]; }
    if ([...k].length > 1) { this.multi = [...new Set([...this.multi, k])].sort((a, b2) => [...b2].length - [...a].length); }
  }
  addFeature(name: string) {
    this.custom.add(name);
    for (const b of this.symbols.values()) if (!(name in b)) b[name] = '-';
  }
  featureNames() { return [...FEATURE_NAMES, ...this.custom]; }
  private possibleCache = new Map<string, boolean>();
  /** can any sound (a symbol, alone or with one diacritic) have all these values? */
  possible(mx: { f: string; v: '+' | '-' }[]): boolean {
    mx = mx.filter(x => x.f !== 'coda' && (!PROSODIC.has(x.f) || mx.some(y => y.f === 'syllabic' && y.v === '-')));   // any vowel can be stressed or heavy; a consonant can't
    const key = mx.map(x => x.v + x.f).join(',');
    const hit = this.possibleCache.get(key); if (hit !== undefined) return hit;
    const ok = (b: Bundle) => mx.every(x => b[x.f] === x.v);
    let res = false;
    for (const sym of this.order) {
      const b = this.symbols.get(sym)!;
      if (ok(b)) { res = true; break; }
      for (const d of this.diacritics.values()) if (Object.keys(d.effect).length && (!d.coronalOnly || b.coronal === '+') && ok({ ...b, ...d.effect } as Bundle)) { res = true; break; }
      if (res) break;
    }
    this.possibleCache.set(key, res);
    return res;
  }
  isMark(ch: string) { return this.diacritics.has(ch) || /^\p{M}$/u.test(ch); }

  /** splits IPA text into segments */
  segment(text: string): Segment[] {
    let s = text.normalize('NFD').replace(/\u035C/g, TIE);
    for (const [lig, rep] of Object.entries(LIGATURES)) s = s.split(lig).join(rep.normalize('NFD'));
    const cps = [...s];
    const out: Segment[] = [];
    let i = 0;
    while (i < cps.length) {
      const c = cps[i];
      if (/\s/.test(c)) { out.push({ kind: 'space', base: ' ', marks: [], feats: null }); while (i < cps.length && /\s/.test(cps[i])) i++; continue; }
      if (SUPRA.has(c)) { out.push({ kind: 'supra', base: c, marks: [], feats: null }); i++; continue; }
      let base = '';
      const rest = cps.slice(i).join('');
      for (const m of this.multi) if (rest.startsWith(m)) { base = m; break; }
      if (base) i += [...base].length;
      else {
        base = c; i++;
        while (cps[i] === TIE && i + 1 < cps.length) { base += TIE + cps[i + 1]; i += 2; }
      }
      const marks: string[] = [];
      while (i < cps.length && this.isMark(cps[i]) && cps[i] !== TIE) { marks.push(cps[i]); i++; }
      out.push(this.make(base, marks));
    }
    return out;
  }
  /** a segment from a base symbol and marks, with its features */
  make(base: string, marks: string[]): Segment {
    const b0 = this.symbols.get(base);
    let feats: Bundle | null = b0 ? { ...b0 } : null;
    if (feats) for (const m of marks) { const d = this.diacritics.get(m); if (d && (!d.coronalOnly || feats.coronal === '+')) Object.assign(feats, d.effect); }
    if (feats) for (const f of this.custom) if (!(f in feats)) feats[f] = '-';
    if (!b0 && marks.length === 0 && /^\p{M}/u.test(base)) feats = null;
    return { kind: 'seg', base, marks, feats };
  }

  private cache = new Map<string, Segment | null>();
  /** the segment with these features, built from a base symbol and diacritics; keeps the source's marks where it can */
  build(target: Bundle, source: Segment, changed: Set<string> = new Set()): { seg: Segment; exact: boolean } {
    const key = JSON.stringify(target) + '|' + segKey(source) + '|' + [...changed].join(',');
    const hit = this.cache.get(key);
    if (hit) return { seg: hit, exact: true };
    const names = this.featureNames().filter(f => !PROSODIC.has(f));   // stress and weight belong to the word, not to a symbol
    const featMarks = source.marks.filter(m => { const d = this.diacritics.get(m); return d && Object.keys(d.effect).length; });
    const plainMarks = source.marks.filter(m => !featMarks.includes(m));
    const diaList = [...featMarks.map(m => this.diacritics.get(m)!), ...[...this.diacritics.values()].filter(d => Object.keys(d.effect).length && !featMarks.includes(d.ch.normalize('NFD')))];
    let best: { base: string; dias: DiacriticDef[]; score: number; miss: number } | null = null;
    this.order.forEach((sym, idx) => {
      const b = this.symbols.get(sym)!;
      // a vowel stays a vowel and a consonant a consonant unless the change asks otherwise
      const diff0 = names.filter(f => (target[f] ?? '0') !== '0' && (b[f] ?? '0') !== target[f]);
      // a minor feature carried over from the source (not one the rule changes) may give way rather than add a diacritic: t [+continuant] is θ, not θ̺
      const soft = diff0.filter(f => SOFT.has(f) && !changed.has(f)).length;
      const diff = diff0.filter(f => !(SOFT.has(f) && !changed.has(f)));
      let zeroMiss = 0;
      for (const f of names) if ((target[f] ?? '0') === '0' && (b[f] ?? '0') !== '0') zeroMiss++;
      const dias: DiacriticDef[] = [];
      let left = diff;
      // each step takes the diacritic that settles the most remaining differences (the source's own marks first on ties)
      while (left.length) {
        let pick: DiacriticDef | null = null, pickN = 0;
        for (const d of diaList) {
          if (dias.includes(d) || (d.coronalOnly && b.coronal !== '+')) continue;
          const eff = Object.entries(d.effect) as [string, Val][];
          if (eff.some(([f, v]) => (target[f] ?? '0') !== '0' && target[f] !== v)) continue;
          const n = eff.filter(([f, v]) => left.includes(f) && target[f] === v).length;
          if (n > pickN) { pick = d; pickN = n; }
        }
        if (!pick) break;
        dias.push(pick);
        left = left.filter(f => pick!.effect[f] !== target[f]);
      }
      const kept = dias.filter(d => featMarks.includes(d.ch.normalize('NFD'))).length;
      const score = soft * 0.8 + left.length * 10 + zeroMiss * 0.2 + dias.length - kept * 1.5 + (sym === source.base ? -0.3 : 0) + idx * 0.0001;
      if (!best || score < best.score) best = { base: sym, dias, score, miss: left.length };
    });
    const b = best!;
    const combining = [...b.dias.filter(d => !d.spacing).map(d => d.ch.normalize('NFD')), ...plainMarks.filter(m => /^\p{M}$/u.test(m))];
    const spacing = [...b.dias.filter(d => d.spacing).map(d => d.ch), ...plainMarks.filter(m => !/^\p{M}$/u.test(m))];
    const rank = (x: string) => { const k = SPACING_ORDER.indexOf(x); return k < 0 ? 50 : k; };
    spacing.sort((x, y) => rank(x) - rank(y));
    const marks = [...[...(b.base + combining.join('')).normalize('NFD')].slice([...b.base].length), ...spacing];
    const seg = this.make(b.base, marks);
    if (seg.feats) for (const f of PROSODIC) if (target[f]) seg.feats[f] = target[f];
    if (b.miss === 0) this.cache.set(key, seg);
    return { seg, exact: b.miss === 0 };
  }
}

/** edit distance, for "did you mean" */
export function distance(a: string, b: string): number {
  const m = a.length, n = b.length;
  const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[m][n];
}
export function suggest(word: string, options: Iterable<string>): string | null {
  let best: string | null = null, bd = Infinity;
  for (const o of options) { const x = distance(word.toLowerCase(), o.toLowerCase()); if (x < bd) { bd = x; best = o; } }
  return best && bd <= Math.max(1, Math.floor(word.length / 3)) + (word.length > 5 ? 1 : 0) ? best : null;
}
