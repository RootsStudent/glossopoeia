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
    id: 'intermediate', title: 'Intermediate', about: 'Feature-based rules, natural classes of your own, several environments, nasal assimilation by features, palatalization, lenition, vowel reduction, deletion, insertion, rule order, variables, compensatory lengthening, metathesis, diacritics and stress.',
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
        title: 'Nasal place assimilation by agreement',
        about: 'A nasal copies the place of the following consonant. = before a feature means “the same value as the other sound”: [=labial] after the arrow takes the value of [labial] from the consonant matched by [=labial] in the environment.',
        code: '[+nasal, -syllabic] > [=labial, =coronal, =dorsal, =anterior, =distributed] / _[-syllabic, -sonorant, =labial, =coronal, =dorsal, =anterior, =distributed]',
        words: [['anpa', 'ampa'], ['amka', 'aŋka'], ['amta', 'anta'], ['anʃa', 'an̠ʃa']],
        why: 'Each =feature takes its value from the following obstruent and copies it onto the nasal; a value the obstruent leaves unspecified (p has no [anterior]) is left unspecified on the nasal too. [=place] is a shorter way to agree in every place feature at once. Before ʃ the nasal becomes postalveolar; IPA has no letter for that, so it is written n̠, n with the retraction mark.',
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
        title: 'Stress and vowel reduction',
        about: 'Stress is placed on the next-to-last syllable of every word; then unstressed vowels weaken, as in many Romance and Slavic varieties, while stressed ones lengthen.',
        code: 'stress penult\nUNSTRESSED > ə / _#\nSTRESSED > [+long] / _C*V',
        words: [['pataka', 'paˈtaːkə'], ['kasa', 'ˈkaːsə'], ['mirelo', 'miˈreːlə']],
        why: 'stress penult writes ˈ before the next-to-last syllable of each word. UNSTRESSED and STRESSED are built-in classes of vowels in unstressed and stressed syllables. The first change weakens a final unstressed vowel to ə; the second lengthens a stressed vowel followed by another syllable.',
      },
      {
        title: 'Weight-sensitive stress',
        about: 'Latin stresses the next-to-last syllable if it is heavy (a long vowel, a diphthong, or a closed syllable) and the one before it otherwise. Long words also get secondary stress on every second syllable before the main one.',
        code: 'weight coda\nstress penult if heavy else antepenult\nstress secondary alternate left',
        words: [['amiːkus', 'aˈmiːkus'], ['dominus', 'ˈdominus'], ['fenestra', 'feˈnestra'], ['kantaːbamus', 'kanˈtaːbamus'], ['imperaːtoːrem', 'imˌperaːˈtoːrem']],
        why: 'weight coda makes closed syllables heavy as well as long vowels, so the nes of fenestra counts. The stress line tries the penult if heavy, and otherwise takes the antepenult. The last line puts ˌ on every second syllable counting leftward from the main stress.',
      },
    ],
  },
  {
    id: 'advanced', title: 'Advanced', about: 'Whole historical processes: ordered rule interactions conditioned by stress, chain shifts, functions called with lists, place assimilation by agreement, nasal vowels from lost nasals, and two-feature vowel harmony.',
    examples: [
      {
        title: 'Grimm’s and Verner’s laws',
        about: 'The consonant shifts from Proto-Indo-European to Proto-Germanic. Grimm’s law is a chain of three shifts (voiceless stops to fricatives, voiced stops to voiceless, breathy-voiced stops to voiced fricatives). Verner’s law then voices the new fricatives unless the vowel before them was stressed, which is why English has *father* but *brother*. Only afterwards does Germanic move stress to the first syllable, erasing the conditioning stress.',
        code: '== Grimm’s law ==\n// voiceless stops become fricatives, except after s\n[-sonorant, -continuant, -delayed, -voice] > [+continuant] unless s_\n// plain voiced stops become voiceless\n[-sonorant, -continuant, +voice, -spread] > [-voice]\n// breathy-voiced stops become voiced fricatives\n[-sonorant, -continuant, +voice, +spread] > [+continuant, -spread]\n\n== Verner’s law ==\n// voiceless fricatives voice after an unstressed vowel\n[-sonorant, +continuant, -voice] > [+voice] / UNSTRESSED_\n\n== Stress shift ==\nstress first',
        words: [['pəˈteːr', 'ˈɸəðeːr'], ['ˈbʰraːteːr', 'ˈβraːθeːr'], ['ˈspekjoː', 'ˈspexjoː'], ['ˈdekm̩', 'ˈtexm̩'], ['ˈgʰostis', 'ˈɣostiz']],
        why: 'Order is everything. The three Grimm rules run in sequence, so p becomes ɸ before b becomes p, and the new p is not turned into a fricative (counterfeeding). Verner’s law reads the old stress: in pəˈteːr the t, now θ, follows unstressed ə and voices to ð; in ˈbʰraːteːr it follows stressed aː and stays θ. The final line moves stress to the first syllable only after Verner’s law has used it. unless s_ keeps sp st sk intact, and the s of ˈgʰostis voices to z under Verner’s law.',
      },
      {
        title: 'Latin vowels to Old Spanish',
        about: 'Classical Latin length becomes vowel quality; the new open-mid vowels break into diphthongs in stressed syllables (petra > piedra, focus > fuego) and close up elsewhere; then stops voice between vowels, and final -m is lost.',
        code: '== Latin stress ==\n// the penult if heavy, else the antepenult\nweight coda\nstress penult if heavy else antepenult\n\n== Vowel quality ==\n// length becomes quality, all at once\n{iː i eː e aː o oː u uː} > {i e e ɛ a ɔ o o u}\n\n== Diphthongization ==\n// open-mid vowels break when stressed, and close up elsewhere\n{ɛ ɔ} > {je we} / ˈC*_\n{ɛ ɔ} > {e o}\n\n== Consonants ==\n[-voice, -continuant, -sonorant] > [+voice] / V_(L)V\nm > 0 / _#\nu > o / _#\nw > b / #_',
        words: [['petram', 'ˈpjedra'], ['fokum', 'ˈfwego'], ['portam', 'ˈpwerta'], ['muːrum', 'ˈmuro'], ['wiːtam', 'ˈbida'], ['lakum', 'ˈlago'], ['amiːkum', 'aˈmigo'], ['mariːtum', 'maˈrido']],
        why: 'Stress is placed first, while vowel length still decides it: amiːkum is stressed on its long penult, petram on its first syllable. The vowel-quality rule is one simultaneous mapping, so short e becomes ɛ while long eː becomes e without the two colliding. ˈC*_ finds the vowel of the stressed syllable. (L) lets the stop voice before a liquid too: petram > pjedra. Final u lowers to o only after -m has gone, so -um ends as -o.',
      },
      {
        title: 'A lenition chain from one function call',
        about: 'A function called with lists runs once per item. Listing the steps of a lenition hierarchy from the weakest end makes a drag chain: each class moves into the place the one before it has just left.',
        code: 'func weaken(%sounds, %change):\n    %sounds > %change / V_V\n\n// weakest first: voiced fricatives are lost, voiced stops become fricatives, voiceless stops voice\nweaken({[+voice, +continuant, -sonorant], [+voice, -continuant, -sonorant], [-voice, -continuant, -sonorant]}, {0, [+continuant], [+voice]})',
        words: [['aβa', 'aa'], ['aða', 'aa'], ['aba', 'aβa'], ['apa', 'aba'], ['ata', 'ada']],
        why: 'The call runs weaken three times, pairing the two lists item by item: first fricatives between vowels are deleted, then voiced stops spirantize, then voiceless stops voice. Each sound moves one step. Listed the other way round, apa would go all the way from p to b to β to nothing.',
      },
      {
        title: 'Nasal vowels',
        about: 'How French-like nasal vowels arise: a nasal assimilates in place to the following stop, the vowel before a nasal that is not followed by a vowel is nasalized, the nasal consonant is lost, and nasal vowels lower.',
        code: '== Assimilation ==\n[+nasal, -syllabic] > [=labial, =coronal, =dorsal] / _[-syllabic, -sonorant, =labial, =coronal, =dorsal]\n\n== Nasal vowels ==\nV > [+nasal] / _N!V, _N#\nN > 0 / V[+nasal]_\n\n== Lowering ==\n[+syllabic, +nasal, -low] > [-high, -tense]',
        words: [['bon', 'bɔ̃'], ['bona', 'bona'], ['vin', 'vɛ̃'], ['kampo', 'kãpo'], ['unda', 'ɔ̃da']],
        why: 'The nasalization rule has two environments: before a nasal and a non-vowel (!V), and before a final nasal; in bona the nasal is followed by a vowel, so nothing happens. The deletion rule only removes a nasal after a nasal vowel, so the two rules must apply in this order. Lowering changes only height and tenseness, keeping backness, rounding and nasality: õ > ɔ̃, ĩ > ɛ̃, ũ > ɔ̃.',
      },
      {
        title: 'Vowel harmony in backness and rounding',
        about: 'Turkish-style harmony: high suffix vowels copy both the backness and the rounding of the vowel before them, across any consonants, and the change spreads from left to right through every suffix.',
        code: '[+syllabic, +high] > [x=back, x!front, =round] / [+syllabic, x=back, =round] C* _ @ltr',
        words: [['evlir', 'evlir'], ['kɯzlir', 'kɯzlɯr'], ['kuzlir', 'kuzlur'], ['gøzlir', 'gøzlyr'], ['kuzlirdir', 'kuzlurdur']],
        why: 'Two independent agreements: =round copies rounding, and the named variable x links backness to frontness: x=back copies the trigger’s backness, and x!front gives front the opposite value. C* skips the consonants between vowels. @ltr applies the rule one vowel at a time from the left, so in kuzlirdir the first suffix vowel becomes u and then conditions the second.',
      },
      {
        title: 'The Great Vowel Shift',
        about: 'English long vowels each rose one step between Middle and Early Modern English, and the high vowels became diphthongs. Written as a drag chain, the order of the rules is the history of the shift.',
        code: '== Middle English ==\n// high vowels diphthongize first, making room\n{iː uː} > {əi əu}\n{eː oː} > {iː uː}\n{ɛː ɔː} > {eː oː}\naː > ɛː\n\n== Early Modern English ==\n{əi əu} > {ai au}\nɛː > eː',
        words: [['biːtə', 'baitə'], ['huːs', 'haus'], ['meːt', 'miːt'], ['mɛːt', 'meːt'], ['naːmə', 'neːmə'], ['bɔːt', 'boːt']],
        why: 'Each rule moves vowels into a place the previous rule has just emptied, so nothing merges until the second section, where the two front mid vowels do merge (meat and mate both reach eː), as they did in many dialects. The section boundary keeps the Middle English stage as an earlier form.',
      },
      {
        title: 'Functions calling functions',
        about: 'Larger processes are built from smaller ones. lenite calls voice and spirantize in order, so the order of the steps is written once.',
        code: 'func voice(%c):\n    %c[-voice] > [+voice] / V_V\n\nfunc spirantize(%c):\n    %c[+voice] > [+continuant] / V_V\n\nfunc lenite(%c):\n    voice(%c)\n    spirantize(%c)\n\nlenite(STOP)',
        words: [['apa', 'aβa'], ['aka', 'aɣa'], ['pata', 'paða']],
        why: 'STOP is a built-in class (plosives). lenite passes its argument on to the two smaller functions, which run in the order written.',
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
    // in a set, each example is one section: its own section lines become comments
    out.push(ex.code.split('\n').map(l => { const m = /^==+\s*(.*?)\s*=*$/.exec(l.trim()); return m ? `// ${m[1]}` : l; }).join('\n'), '');
  }
  return out.join('\n');
}
