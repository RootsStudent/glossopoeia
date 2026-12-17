/* Example sound change sets for the Sound changes editor: Basic, Intermediate and Advanced.
   They only demonstrate sound changes. Every example is run by the tests
   (src/lib/__tests__/phono.test.ts), so the expected outputs here are what the engine produces. */

export interface Example { title: string; about: string; code: string; words: [string, string][]; why: string }
export interface ExampleSet { id: 'basic' | 'intermediate' | 'advanced'; title: string; about: string; examples: Example[] }

export const EXAMPLE_SETS: ExampleSet[] = [
  {
    id: 'basic', title: 'Basic', about: 'Single sounds changing into others, voicing and devoicing, vowel changes, changes at the end of a word, and simple assimilation.',
    examples: [
      {
        title: 'Simple substitution',
        about: 'One sound replaces another everywhere it occurs. Historically, Proto-Indo-European *p became f in Germanic (Latin pater, English father).',
        code: 'p > f',
        words: [['pater', 'fater'], ['ped', 'fed']],
        why: 'There is no environment, so every p becomes f.',
      },
      {
        title: 'Intervocalic voicing',
        about: 'Voiceless stops become voiced between vowels, as in Latin to Spanish (lacum > lago, vitam > vida).',
        code: 'p > b / V_V\nt > d / V_V\nk > g / V_V',
        words: [['lakus', 'lagus'], ['vita', 'vida'], ['kapa', 'kaba']],
        why: 'V is the built-in class of vowels. Only stops with a vowel on both sides change: the k of kapa is at the start of the word, so it stays.',
      },
      {
        title: 'Final devoicing',
        about: 'Voiced obstruents lose their voicing at the end of a word, as in German (Rad is pronounced [ʁaːt]) and Russian.',
        code: '[-sonorant, +voice] > [-voice] / _#',
        words: [['rad', 'rat'], ['taɡ', 'tak'], ['hauz', 'haus'], ['rade', 'rade']],
        why: '# is the edge of the word, so _# means “at the end”. [-sonorant, +voice] matches every voiced obstruent; [-voice] changes only the voicing, so d becomes t, g becomes k and z becomes s, keeping their place and manner.',
      },
      {
        title: 'Vowel raising',
        about: 'A mid vowel rises to a high vowel at the end of a word, as in many Romance and Slavic varieties.',
        code: 'e > i / _#\no > u / _#',
        words: [['kane', 'kani'], ['lupo', 'lupu'], ['meso', 'mesu']],
        why: 'Each rule changes one vowel in one place. Vowels inside the word are not at the edge, so the e of meso stays.',
      },
      {
        title: 'Final vowel loss (apocope)',
        about: 'An unstressed vowel at the end of the word is lost, as in Old French (Latin muru > mur).',
        code: 'V > 0 / C_#',
        words: [['muru', 'mur'], ['kasa', 'kas'], ['mia', 'mia']],
        why: '0 after the arrow deletes the target. The rule needs a consonant before the vowel, so mia (vowel after vowel) keeps its a.',
      },
      {
        title: 'Nasal assimilation',
        about: 'A nasal takes the place of articulation of the stop after it: Latin in- + possibilis > impossibilis, and n before k is ŋ in most languages.',
        code: 'n > m / _{p b}\nn > ŋ / _{k g}',
        words: [['inpos', 'impos'], ['anka', 'aŋka'], ['anta', 'anta']],
        why: '{p b} means “p or b”. The second rule handles velars. Before t, n is already in the same place, so nothing changes.',
      },
    ],
  },
  {
    id: 'intermediate', title: 'Intermediate', about: 'Feature-based rules, natural classes of your own, several environments, nasal assimilation by features, palatalization, lenition, vowel reduction, deletion, insertion, rule order and variables.',
    examples: [
      {
        title: 'Voicing by features',
        about: 'One rule voices every voiceless obstruent between vowels, keeping its place and manner.',
        code: 'let VOICELESS = [-voice, -sonorant]\n\nVOICELESS > [+voice] / V_V',
        words: [['apata', 'abada'], ['asa', 'aza'], ['afa', 'ava'], ['aka', 'aga']],
        why: 'VOICELESS is a variable holding the matrix [-voice, -sonorant]. Changing [+voice] keeps everything else, so p → b, t → d, s → z, f → v, k → g.',
      },
      {
        title: 'Lenition chain',
        about: 'Between vowels, voiceless stops become voiced and voiced stops become fricatives, a common two-step weakening (Western Romance, Celtic).',
        code: '// 1. voicing\n[-voice, -continuant, -sonorant] > [+voice] / V_V\n// 2. spirantization\n[+voice, -continuant, -sonorant] > [+continuant] / V_V',
        words: [['apa', 'aβa'], ['aba', 'aβa'], ['ata', 'aða'], ['aka', 'aɣa']],
        why: 'Rule order matters: the first rule turns p into b, then the second turns every b, old and new, into β. Swap the two lines and apa would stop at aba.',
      },
      {
        title: 'Nasal place assimilation with α-variables',
        about: 'A nasal copies the place of the following consonant. Greek letters (α β γ …) stand for “the same value”: the standard phonological notation for agreement.',
        code: 'let PLACE-OF-NEXT = [αlabial, βcoronal, γdorsal, δanterior, εdistributed]\n[+nasal, -syllabic] > [αlabial, βcoronal, γdorsal, δanterior, εdistributed] / _[-syllabic, -sonorant, αlabial, βcoronal, γdorsal, δanterior, εdistributed]',
        words: [['anpa', 'ampa'], ['amka', 'aŋka'], ['amta', 'anta'], ['anʃa', 'an̠ʃa']],
        why: 'α, β, γ, δ and ε take their values from the following obstruent and are copied onto the nasal; a value the obstruent leaves unspecified (p has no [anterior]) is left unspecified on the nasal too. Before ʃ the nasal becomes postalveolar; IPA has no letter for that, so it is written n̠, n with the retraction mark.',
      },
      {
        title: 'Palatalization',
        about: 'Velar stops become postalveolar affricates before front vowels, as in Old English (cīese > cheese) and Italian (cena [t͡ʃena]).',
        code: 'class FrontV = [+syllabic, +front]\n\nk > t͡ʃ / _FrontV\ng > d͡ʒ / _FrontV',
        words: [['kena', 't͡ʃena'], ['gelu', 'd͡ʒelu'], ['kasa', 'kasa'], ['kyr', 't͡ʃyr']],
        why: 'FrontV is a natural class of your own, defined by features, so it includes every front vowel (e, i, y, ø …). Before a (not front) the k stays. Affricates are written with a tie bar (t͡ʃ) so they count as one sound.',
      },
      {
        title: 'Vowel reduction and syncope',
        about: 'Vowels in the middle of a word between single consonants are lost (Latin calidus > caldo), and the remaining final vowels reduce to schwa.',
        code: 'V > 0 / VC_CV\n[+syllabic, -long] > ə / C_#',
        words: [['kalida', 'kaldə'], ['anima', 'anmə'], ['tela', 'telə']],
        why: 'The first rule needs a vowel, consonant, the target vowel, consonant and vowel, so only the middle vowel of three-syllable words goes. The second rule then reduces a short final vowel after a consonant to ə.',
      },
      {
        title: 'Insertion (prothesis and epenthesis)',
        about: 'Spanish adds e before s + consonant at the start of a word (scola > escuela); many languages break up clusters with a vowel.',
        code: '0 > e / #_sC\n0 > ə / C_C#',
        words: [['skola', 'eskola'], ['stella', 'estella'], ['film', 'filəm'], ['sola', 'sola']],
        why: '0 before the arrow means insertion: the new sound goes where _ is. In the second rule, a vowel is inserted between two consonants at the end of a word.',
      },
      {
        title: 'Several environments and an exception',
        about: 'A change that happens in more than one context, except in one.',
        code: 's > h / #_, V_V unless _i',
        words: [['sapa', 'hapa'], ['asa', 'aha'], ['asi', 'asi'], ['kas', 'kas']],
        why: 'Environments after / are separated by commas: s becomes h at the start of a word or between vowels, but not before i. Word-final s is in neither environment.',
      },
    ],
  },
  {
    id: 'advanced', title: 'Advanced', about: 'Functions with parameters, several functions, complex environments, feature changes with several diacritics, conditioned changes, chain shifts and ordered interactions.',
    examples: [
      {
        title: 'Parameterized functions',
        about: 'A function is a reusable rule template. Its parameters (%x, %y) are filled in by each call: here one function describes lenition, and calls apply it to different classes.',
        code: '// voiceless sounds of a class become voiced between two contexts\nfunc voice-between(%sounds, %before, %after):\n    %sounds[-voice] > [+voice] / %before_%after\n\nvoice-between([-sonorant], V, V)\nvoice-between(s, n, V)',
        words: [['apa', 'aba'], ['ansa', 'anza'], ['assa', 'assa']],
        why: 'The first call voices every voiceless obstruent between vowels; the second voices s after n. %sounds[-voice] means “the argument, restricted to voiceless sounds”. In assa, each s has another s beside it, so neither call applies.',
      },
      {
        title: 'Functions calling functions',
        about: 'Larger processes are built from smaller ones. lenite calls voice and spirantize in order, so the order of the steps is written once.',
        code: 'func voice(%c):\n    %c[-voice] > [+voice] / V_V\n\nfunc spirantize(%c):\n    %c[+voice] > [+continuant] / V_V\n\nfunc lenite(%c):\n    voice(%c)\n    spirantize(%c)\n\nlenite(STOP)',
        words: [['apa', 'aβa'], ['aka', 'aɣa'], ['pata', 'paða']],
        why: 'STOP is a built-in class (plosives). lenite passes its argument on to the two smaller functions, which run in the order written.',
      },
      {
        title: 'A chain shift',
        about: 'In a push or drag chain, vowels move one step each without merging, as in the English Great Vowel Shift. A list after the arrow pairs with the list before it, and all changes in one rule happen at once.',
        code: '{iː uː} > {aj aw}\n{eː oː} > {iː uː}\n{aː} > {eː}',
        words: [['miːs', 'majs'], ['geːs', 'giːs'], ['naːm', 'neːm'], ['muːs', 'maws']],
        why: 'The rules run in order: first the high vowels diphthongize, which frees their place; then the mid vowels rise into it; then a rises to e. Written in the opposite order, every vowel would end up as aj or aw.',
      },
      {
        title: 'Compensatory lengthening',
        about: 'A consonant is lost before another and the vowel lengthens to keep the syllable’s weight, as in Latin *nisdos > nīdus.',
        code: 'V s > 1[+long] / _C',
        words: [['nisdos', 'niːdos'], ['kasta', 'kaːta'], ['asa', 'asa']],
        why: 'The target is two parts, a vowel and s. After the arrow, 1 refers to the first part (the vowel) and [+long] adds length, written ː; s, not mentioned, is dropped.',
      },
      {
        title: 'Metathesis',
        about: 'Two neighbouring sounds swap places, as in Old English brid > bird.',
        code: 'r V > 2 1 / C_C',
        words: [['brid', 'bird'], ['kras', 'kars'], ['ara', 'ara']],
        why: 'Numbers after the arrow refer to the target’s parts in order: 2 1 writes them reversed. The environment C_C limits it to r + vowel between consonants.',
      },
      {
        title: 'Several diacritics',
        about: 'Feature changes add and keep diacritics: an aspirated stop that voices stays aspirated (breathy), and a nasalized vowel that lengthens stays nasal.',
        code: '[-voice, -continuant, +spread] > [+voice] / V_V\nV[+nasal] > [+long] / _#',
        words: [['apʰa', 'abʰa'], ['atʰã', 'adʰãː'], ['kʷã', 'kʷãː']],
        why: 'Only the feature named in the change is altered. pʰ keeps its aspiration (ʰ) when it voices; ã keeps its nasality (̃) and gains length (ː). The labialized kʷ is untouched.',
      },
      {
        title: 'Vowel harmony, left to right',
        about: 'Suffix vowels agree in backness with the vowel before them, as in Finnish and Turkish. @ltr applies the rule from left to right, so each change can trigger the next.',
        code: '[+syllabic, -low] > [αback, -αfront] / [+syllabic, αback] C* _ @ltr',
        words: [['kotile', 'kotɯlɤ'], ['kiteta', 'kiteta'], ['putike', 'putɯkɤ']],
        why: 'α copies the backness of the previous vowel, and -αfront gives the opposite value for front. C* allows any number of consonants in between. Because the rule runs left to right, a vowel changed by the rule then conditions the next one.',
      },
      {
        title: 'Conditioned split with stress',
        about: 'A vowel changes only in stressed syllables, and stress marks are kept in place.',
        code: 'e > ie / ˈC*_\no > uo / ˈC*_',
        words: [['ˈpede', 'ˈpiede'], ['ˈboka', 'ˈbuoka'], ['peˈde', 'peˈdie']],
        why: 'Stress marks (ˈ) are skipped by ordinary rules, so V_V still matches across them; here the environment mentions ˈ to require a stressed syllable: ˈ, any consonants, then the vowel. Unstressed e and o stay.',
      },
    ],
  },
];

/** an example set as one document for the editor */
export function exampleDocument(set: ExampleSet): string {
  const out: string[] = [`// ${set.title} examples: ${set.about}`, '// Each section is one example. Run them all, or run one section from the Outline below the editor.', ''];
  for (const ex of set.examples) {
    out.push(`== ${ex.title} ==`);
    out.push(`// ${ex.about}`);
    out.push(`// Try: ${ex.words.map(w => `${w[0]} → ${w[1]}`).join(', ')}`);
    out.push(ex.code, '');
  }
  return out.join('\n');
}
