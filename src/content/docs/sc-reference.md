# Notation reference

Every feature, symbol, diacritic and built-in class the sound changer knows, listed from the sound changer itself. For how to use them, see [Features and natural classes](sc-features) and [IPA, diacritics and Unicode](sc-ipa).

## Statements

| Statement | Meaning |
|---|---|
| `target > change / environment` | A rule: the target becomes the change in the given environment. The environment is optional. |
| `… unless environment` | An exception: the rule does not apply there. |
| `… @ltr` `@rtl` `@repeat` | Application options, at the end of a rule. |
| `== Name ==` or `section Name` | A section. Its result is kept as an earlier form. |
| `class Name = …` | A natural class: features, sounds, lists or other classes. |
| `let NAME = …` | A variable: any value (a sound, a sequence, a matrix, a list). |
| `func name(%a, %b):` | A function. Its rules are indented on the lines below. |
| `name(x, y)` | A call: runs the function’s rules with `%a` = x and `%b` = y. |
| `feature name` | A binary feature of your own; every sound starts as `[-name]`. |
| `symbol x = …` | A sound of your own, or a digraph treated as one sound. |
| `diacritic ◌̄ = [+long]` | What a diacritic or modifier letter means. |
| `stress penult` | Puts primary stress on every word: `first`, `second`, `last`, `penult`, `antepenult`, or `clear`; add `unless stressed` to keep marked stress. See [Stress and syllable weight](#stress-and-syllable-weight). |
| `stress penult if heavy else antepenult` | Stress that depends on syllable weight. `first heavy` and `last heavy` pick the first or last heavy syllable. |
| `stress secondary alternate` | Secondary stress: `alternate` (every second syllable from the main stress; add `left` or `right` for one side), `first`, `last`, `heavy`, or `clear`. |
| `weight coda` | Which syllables are heavy (two moras): `weight long` (long vowels and diphthongs, the default) or `weight coda` (closed syllables too). |
| `read x > y` · `write x > y` | Spelling read before the rules, and written after them. |
| `// comment` · `# comment` | Comments: `//` anywhere, `#` at the start of a line. |

## Inside rules

| Notation | Meaning | Where |
|---|---|---|
| `p` `t͡s` `aː` | IPA sounds, with their diacritics | anywhere |
| `[+voice, -sonorant]` | A feature matrix: sounds with all these values; after the arrow, a change of these features | anywhere |
| `[=voice]` `[!voice]` | Agreement: the same (=) or the opposite (!) value as the sound matched by `=voice` elsewhere in the rule | anywhere |
| `[x=back, x!front]` | A named variable: a lowercase letter before `=` or `!` links different features, here backness to the opposite frontness | anywhere |
| `[=place]` `[=manner]` `[=laryngeal]` | Agreement in a whole group of features at once: `N > [=place] / _[=place, -syllabic]` | anywhere |
| `V` `STOP` `Name` | A class or variable (names start with a capital letter) | anywhere |
| `V[+high]` | A class restricted by features | anywhere |
| `{p t k}` `{a, ei, 0}` | A list: any one of the items; lists before and after the arrow pair up in order | anywhere |
| `0` `∅` | Nothing: `0` alone before the arrow inserts, after it deletes | target, change |
| `1` `2[+long]` | The first, second … part of the target (metathesis, copying, lengthening) | change |
| `V1` `[+syllabic]1` | An index: the same sound wherever the same number appears; after the arrow, that sound | anywhere |
| `_` | Where the target is | environment |
| `#` | A word edge | environment |
| `(C)` | Optional | environment |
| `…` `...` | Anything in between (within the word) | environment |
| `C*` | Any number, including none | environment |
| `!V` | Any one sound that is not a V | environment |
| `,` | Separates environments: `/ #_, V_V` | environment |
| `%x` | A parameter, inside a function | function bodies |
| `+` `.` `ˈ` `ˌ` | A morpheme boundary, syllable break or stress mark written in the word. Rules look through them unless they mention one, which then requires it there: `t > d / _+V` | environment |

## Features

Values are `+`, `-`, or not specified (consonants have no value for [tense]; non-coronals none for [anterior] and [distributed]). Abbreviations work anywhere a feature name does.

Every place and manner of articulation also has a name you can use as a feature: `[+bilabial]`, `[+velar]`, `[+plosive]`, `[+fricative]`, `[+obstruent]`. So b is `[+voice, +bilabial, +plosive]`. Before the arrow, `[+velar]` matches every velar consonant and `[-velar]` every other sound. After the arrow, `[+velar]` moves the sound to the velar place and keeps its manner and voicing (`[+velar] > [+palatal] / _[+front]` turns k into c and g into ɟ); `[+fricative]` keeps place and voicing (`[+plosive, +voice] > [+fricative] / V_V` turns b d g into β ð ɣ). A name with − can’t be used after the arrow, because it doesn’t say what the sound becomes. Opposites such as `obstruent` and `voiceless` are the same as `[-sonorant]` and `[-voice]`.

| Feature | Abbreviations | Group | Meaning |
|---|---|---|---|
| `syllabic` | `syl` `syll` | Major class | Forms the peak of a syllable: vowels, and syllabic consonants such as n̩. |
| `consonantal` | `cons` | Major class | Made with a major constriction in the vocal tract: every consonant except glides (j w) and laryngeals (h ʔ). |
| `sonorant` | `son` | Major class | Air flows freely enough for spontaneous voicing: vowels, glides, liquids and nasals. |
| `approximant` | `approx` | Major class | Articulators approach without friction: vowels, glides, liquids. |
| `continuant` | `cont` | Manner | Air keeps flowing through the mouth: fricatives, approximants, trills, vowels. Stops, nasals and affricates are [-continuant]. |
| `nasal` | `nas` | Manner | The velum is lowered: nasal stops (m n ŋ) and nasalized vowels (ã). |
| `lateral` | `lat` | Manner | Air flows along the sides of the tongue: l ɬ ʎ ʟ. |
| `strident` | `strid` | Manner | Noisy fricatives and affricates: f v s z ʃ ʒ ʂ ʐ ɕ ʑ χ ʁ. |
| `delayed` | `delrel` `dr` | Manner | Delayed release: affricates such as t͡s t͡ʃ. |
| `tap` |  | Manner | A single quick contact: ɾ ɽ ⱱ ɺ. |
| `trill` |  | Manner | Repeated vibration: r ʀ ʙ. |
| `click` |  | Manner | Velaric ingressive airstream: ʘ ǀ ǃ ǂ ǁ. |
| `voice` | `voi` `voiced` | Laryngeal | The vocal folds vibrate. |
| `spread` | `sg` `spreadglottis` `aspirated` | Laryngeal | Spread glottis: aspiration (pʰ), breathy voice (b̤) and h ɦ. |
| `constricted` | `cg` `constrictedglottis` `glottalized` | Laryngeal | Constricted glottis: ʔ, ejectives (pʼ), implosives (ɓ), creaky voice and glottalization (ˀ). |
| `labial` | `lab` | Place | The lips are involved: p b m f v w, and rounded vowels. |
| `round` | `rnd` `rounded` | Place | Lip rounding: rounded vowels, w, and labialized consonants (kʷ). |
| `labiodental` | `ld` | Place | Lower lip against upper teeth: f v ɱ ʋ. |
| `coronal` | `cor` | Place | The tongue front: dentals, alveolars, postalveolars, retroflexes. |
| `anterior` | `ant` | Place | Coronals at or before the alveolar ridge (t s θ); [-anterior] behind it (ʃ ʈ ɕ). Not specified for non-coronals. |
| `distributed` | `dist` | Place | A long constriction along the tongue: laminal and dental sounds (θ ʃ ɕ t̪); [-distributed] are apical (s ʈ). |
| `dorsal` | `dor` | Place | The tongue body: palatals, velars, uvulars, and vowels. |
| `high` | `hi` | Place | Tongue body raised: i u, palatals and velars, palatalized (tʲ) and velarized (tˠ) consonants. |
| `low` | `lo` | Place | Tongue body lowered: a ɑ æ, and pharyngeals. |
| `front` | `fr` | Place | Tongue body forward: front vowels, palatals, palatalized consonants. |
| `back` | `bk` | Place | Tongue body back: back vowels, velars, uvulars, velarized consonants. Central vowels are [-front, -back]. |
| `tense` | `atr` | Place | Tense or advanced tongue root (i e o u against ɪ ɛ ɔ ʊ). Not specified for consonants or ə. |
| `pharyngeal` | `phar` | Place | Constriction in the pharynx: ħ ʕ, and pharyngealized sounds (tˤ). |
| `long` |  | Length and stress | Long: aː, tː. Written with ː. A long vowel has two moras. |
| `stress` | `stressed` `primary` | Length and stress | Primary stress: the vowel after a ˈ mark. Consonants have no value. Changing it moves the ˈ mark; the word’s other primary stress goes. |
| `secondary` | `secondarystress` `sec` | Length and stress | Secondary stress: the vowel after a ˌ mark. Changing it adds or removes the ˌ mark. |
| `coda` | `syllablefinal` | Length and stress | A consonant at the end of its syllable (s in pas.ta, the final t of pat). [-coda] is a consonant in an onset. Vowels have no value. It follows from the word. |
| `closed` | `checked` | Length and stress | A vowel in a closed syllable: one that ends in a consonant (pas in pas.ta). [-closed] is an open syllable. It follows from the word: add or remove consonants to change it. |
| `heavy` | `bimoraic` | Length and stress | A vowel in a heavy (two-mora) syllable: a long vowel or a diphthong, and, after  weight coda , any closed syllable. It follows from the word: change [long] or the consonants instead. |
| `hightone` | `h` `hi-tone` | Tone | High tone: á. Consonants have no value. |
| `midtone` | `m` `mid-tone` | Tone | Mid tone: ā. |
| `lowtone` | `l` `lo-tone` | Tone | Low tone: à. |
| `rising` | `risingtone` `lh` | Tone | Rising tone: ǎ. |
| `falling` | `fallingtone` `hl` | Tone | Falling tone: â. |
| `bilabial` |  | Places | Both lips: p b m ɸ β ʙ. |
| `dental` |  | Places | Tongue tip or blade on the teeth: θ ð t̪. |
| `alveolar` |  | Places | Tongue tip on the alveolar ridge: t d n s z r l. |
| `postalveolar` | `palatoalveolar` | Places | Behind the alveolar ridge: ʃ ʒ t͡ʃ d͡ʒ. |
| `retroflex` |  | Places | Tongue tip curled back: ʈ ɖ ɳ ʂ ʐ ɻ ɭ. |
| `alveolopalatal` |  | Places | ɕ ʑ t͡ɕ d͡ʑ. |
| `palatal` |  | Places | Tongue body on the hard palate: c ɟ ɲ ç ʝ j ʎ. |
| `velar` |  | Places | Tongue body on the soft palate: k g ŋ x ɣ ɰ ʟ. |
| `uvular` |  | Places | Tongue body at the uvula: q ɢ ɴ χ ʁ ʀ. |
| `labiovelar` | `labialvelar` | Places | Lips and soft palate together: w ʍ k͡p. |
| `glottal` |  | Places | At the glottis: ʔ h ɦ. |
| `plosive` | `stop` `occlusive` | Manners | Stops: p b t d k g ʔ. |
| `fricative` |  | Manners | Friction: f v s z ʃ x h. |
| `affricate` |  | Manners | A stop released into a fricative: t͡s t͡ʃ p͡f. |
| `sibilant` |  | Manners | Hissing and hushing sounds: s z ʃ ʒ ɕ ʂ and their affricates. |
| `liquid` |  | Manners | l and r sounds: l ɾ r ɹ ʎ. |
| `glide` | `semivowel` | Manners | Semivowels: j w ɥ ɰ. |
| `place` |  | Agreement | Only for agreement: [=place] agrees in every place feature, so a nasal takes the place of the next consonant with  N > [=place] / _[=place, -syllabic] . |
| `manner` |  | Agreement | Only for agreement: [=manner] agrees in every manner feature (sonorant, continuant, nasal, lateral, strident, delayed release, tap, trill, approximant). |
| `laryngeal` |  | Agreement | Only for agreement: [=laryngeal] agrees in voicing, aspiration and glottalization. |
| `obstruent` | `obs` | Opposites | The same as [-sonorant]: stops, fricatives, affricates. |
| `voiceless` | `unvoiced` | Opposites | The same as [-voice]. |
| `unrounded` |  | Opposites | The same as [-round]. |
| `short` |  | Opposites | The same as [-long]. |
| `oral` |  | Opposites | The same as [-nasal]. |
| `unstressed` |  | Opposites | The same as [-stress]. |
| `light` | `monomoraic` | Opposites | The same as [-heavy]: a one-mora syllable. |

## Built-in classes

| Class | Definition | Contains |
|---|---|---|
| `V` | `[+syllabic]` | vowels (and syllabic consonants) |
| `C` | `[-syllabic]` | consonants (everything that is not a syllable peak, glides included) |
| `N` | `[+nasal, +consonantal]` | nasal consonants |
| `O` | `[-sonorant]` | obstruents: stops, fricatives, affricates |
| `S` | `[+sonorant, -syllabic]` | sonorant consonants: nasals, liquids, glides |
| `F` | `[+continuant, -sonorant]` | fricatives |
| `STOP` | `[-continuant, -sonorant, -delayed]` | stops (plosives) |
| `AFF` | `[+delayed]` | affricates |
| `L` | `[+consonantal, +sonorant, +approximant]` | liquids: l r ɾ ɹ ʎ … |
| `G` | `[-syllabic, -consonantal, +sonorant]` | glides: j w ɥ ɰ |
| `STRESSED` | `[+syllabic, +stress]` | vowels with primary stress |
| `SECONDARY` | `[+syllabic, +secondary]` | vowels with secondary stress |
| `UNSTRESSED` | `[+syllabic, -stress, -secondary]` | vowels with no stress |
| `HEAVY` | `[+syllabic, +heavy]` | vowels of heavy (two-mora) syllables |
| `LIGHT` | `[+syllabic, -heavy]` | vowels of light (one-mora) syllables |
| `CODA` | `[-syllabic, +coda]` | consonants at the end of a syllable |
| `ONSET` | `[-syllabic, -coda]` | consonants at the start of a syllable |
| `CLOSED` | `[+syllabic, +closed]` | vowels of closed syllables (ending in a consonant) |
| `OPEN` | `[+syllabic, -closed]` | vowels of open syllables |

Define a class with the same name to replace a built-in one in your rules.

## Consonants

| Symbol | Unicode | Description | Features (+) |
|---|---|---|---|
| p | U+0070 | voiceless bilabial plosive | consonantal, labial |
| b | U+0062 | voiced bilabial plosive | consonantal, voice, labial |
| t | U+0074 | voiceless alveolar plosive | consonantal, coronal, anterior |
| d | U+0064 | voiced alveolar plosive | consonantal, voice, coronal, anterior |
| ʈ | U+0288 | voiceless retroflex plosive | consonantal, coronal |
| ɖ | U+0256 | voiced retroflex plosive | consonantal, voice, coronal |
| c | U+0063 | voiceless palatal plosive | consonantal, dorsal, high, front |
| ɟ | U+025F | voiced palatal plosive | consonantal, voice, dorsal, high, front |
| k | U+006B | voiceless velar plosive | consonantal, dorsal, high, back |
| g | U+0067 | voiced velar plosive | consonantal, voice, dorsal, high, back |
| ɡ | U+0261 | voiced velar plosive (IPA script g) | consonantal, voice, dorsal, high, back |
| q | U+0071 | voiceless uvular plosive | consonantal, dorsal, back |
| ɢ | U+0262 | voiced uvular plosive | consonantal, voice, dorsal, back |
| ʡ | U+02A1 | voiceless pharyngeal plosive | consonantal, low, pharyngeal |
| ʔ | U+0294 | voiceless glottal plosive | constricted |
| m | U+006D | bilabial nasal | consonantal, sonorant, nasal, voice, labial |
| ɱ | U+0271 | labiodental nasal | consonantal, sonorant, nasal, voice, labial, labiodental |
| n | U+006E | alveolar nasal | consonantal, sonorant, nasal, voice, coronal, anterior |
| ɳ | U+0273 | retroflex nasal | consonantal, sonorant, nasal, voice, coronal |
| ɲ | U+0272 | palatal nasal | consonantal, sonorant, nasal, voice, dorsal, high, front |
| ŋ | U+014B | velar nasal | consonantal, sonorant, nasal, voice, dorsal, high, back |
| ɴ | U+0274 | uvular nasal | consonantal, sonorant, nasal, voice, dorsal, back |
| ʙ | U+0299 | bilabial trill | consonantal, sonorant, approximant, continuant, trill, voice, labial |
| r | U+0072 | alveolar trill | consonantal, sonorant, approximant, continuant, trill, voice, coronal, anterior |
| ʀ | U+0280 | uvular trill | consonantal, sonorant, approximant, continuant, trill, voice, dorsal, back |
| ⱱ | U+2C71 | labiodental tap | consonantal, sonorant, approximant, tap, voice, labial, labiodental |
| ɾ | U+027E | alveolar tap | consonantal, sonorant, approximant, tap, voice, coronal, anterior |
| ɽ | U+027D | retroflex tap | consonantal, sonorant, approximant, tap, voice, coronal |
| ɺ | U+027A | alveolar lateral tap | consonantal, sonorant, approximant, lateral, tap, voice, coronal, anterior |
| ɸ | U+0278 | voiceless bilabial fricative | consonantal, continuant, labial |
| β | U+03B2 | voiced bilabial fricative | consonantal, continuant, voice, labial |
| f | U+0066 | voiceless labiodental fricative | consonantal, continuant, strident, labial, labiodental |
| v | U+0076 | voiced labiodental fricative | consonantal, continuant, strident, voice, labial, labiodental |
| θ | U+03B8 | voiceless dental fricative | consonantal, continuant, coronal, anterior, distributed |
| ð | U+00F0 | voiced dental fricative | consonantal, continuant, voice, coronal, anterior, distributed |
| s | U+0073 | voiceless alveolar fricative | consonantal, continuant, strident, coronal, anterior |
| z | U+007A | voiced alveolar fricative | consonantal, continuant, strident, voice, coronal, anterior |
| ʃ | U+0283 | voiceless postalveolar fricative | consonantal, continuant, strident, coronal, distributed |
| ʒ | U+0292 | voiced postalveolar fricative | consonantal, continuant, strident, voice, coronal, distributed |
| ʂ | U+0282 | voiceless retroflex fricative | consonantal, continuant, strident, coronal |
| ʐ | U+0290 | voiced retroflex fricative | consonantal, continuant, strident, voice, coronal |
| ɕ | U+0255 | voiceless alveolopalatal fricative | consonantal, continuant, strident, coronal, distributed, dorsal, high, front |
| ʑ | U+0291 | voiced alveolopalatal fricative | consonantal, continuant, strident, voice, coronal, distributed, dorsal, high, front |
| ç | U+00E7 | voiceless palatal fricative | consonantal, continuant, dorsal, high, front |
| ʝ | U+029D | voiced palatal fricative | consonantal, continuant, voice, dorsal, high, front |
| x | U+0078 | voiceless velar fricative | consonantal, continuant, dorsal, high, back |
| ɣ | U+0263 | voiced velar fricative | consonantal, continuant, voice, dorsal, high, back |
| χ | U+03C7 | voiceless uvular fricative | consonantal, continuant, strident, dorsal, back |
| ʁ | U+0281 | voiced uvular fricative | consonantal, continuant, strident, voice, dorsal, back |
| ħ | U+0127 | voiceless pharyngeal fricative | consonantal, continuant, low, pharyngeal |
| ʕ | U+0295 | voiced pharyngeal fricative | consonantal, continuant, voice, low, pharyngeal |
| ʜ | U+029C | voiceless epiglottal fricative (trilled) | consonantal, continuant, trill, low, pharyngeal |
| ʢ | U+02A2 | voiced epiglottal fricative (trilled) | consonantal, continuant, trill, voice, low, pharyngeal |
| h | U+0068 | voiceless glottal fricative | continuant, spread |
| ɦ | U+0266 | voiced glottal fricative | continuant, voice, spread |
| ɬ | U+026C | voiceless alveolar lateral fricative | consonantal, continuant, lateral, coronal, anterior |
| ɮ | U+026E | voiced alveolar lateral fricative | consonantal, continuant, lateral, voice, coronal, anterior |
| ʋ | U+028B | labiodental approximant | consonantal, sonorant, approximant, continuant, voice, labial, labiodental |
| ɹ | U+0279 | alveolar approximant | consonantal, sonorant, approximant, continuant, voice, coronal, anterior |
| ɻ | U+027B | retroflex approximant | consonantal, sonorant, approximant, continuant, voice, coronal |
| j | U+006A | palatal approximant | sonorant, approximant, continuant, voice, dorsal, high, front |
| ɰ | U+0270 | velar approximant | sonorant, approximant, continuant, voice, dorsal, high, back |
| w | U+0077 | labiovelar approximant | sonorant, approximant, continuant, voice, labial, round, dorsal, high, back |
| ʍ | U+028D | labiovelar approximant | sonorant, approximant, continuant, labial, round, dorsal, high, back |
| ɥ | U+0265 | labiopalatal approximant | sonorant, approximant, continuant, voice, labial, round, dorsal, high, front |
| l | U+006C | alveolar lateral approximant | consonantal, sonorant, approximant, continuant, lateral, voice, coronal, anterior |
| ɭ | U+026D | retroflex lateral approximant | consonantal, sonorant, approximant, continuant, lateral, voice, coronal |
| ʎ | U+028E | palatal lateral approximant | consonantal, sonorant, approximant, continuant, lateral, voice, dorsal, high, front |
| ʟ | U+029F | velar lateral approximant | consonantal, sonorant, approximant, continuant, lateral, voice, dorsal, high, back |
| t͡s | U+0074 U+0361 U+0073 | voiceless alveolar affricate | consonantal, strident, delayed, coronal, anterior |
| d͡z | U+0064 U+0361 U+007A | voiced alveolar affricate | consonantal, strident, delayed, voice, coronal, anterior |
| t͡ʃ | U+0074 U+0361 U+0283 | voiceless postalveolar affricate | consonantal, strident, delayed, coronal, distributed |
| d͡ʒ | U+0064 U+0361 U+0292 | voiced postalveolar affricate | consonantal, strident, delayed, voice, coronal, distributed |
| ʈ͡ʂ | U+0288 U+0361 U+0282 | voiceless retroflex affricate | consonantal, strident, delayed, coronal |
| ɖ͡ʐ | U+0256 U+0361 U+0290 | voiced retroflex affricate | consonantal, strident, delayed, voice, coronal |
| t͡ɕ | U+0074 U+0361 U+0255 | voiceless alveolopalatal affricate | consonantal, strident, delayed, coronal, distributed, dorsal, high, front |
| d͡ʑ | U+0064 U+0361 U+0291 | voiced alveolopalatal affricate | consonantal, strident, delayed, voice, coronal, distributed, dorsal, high, front |
| p͡f | U+0070 U+0361 U+0066 | voiceless labiodental affricate | consonantal, strident, delayed, labial, labiodental |
| b͡v | U+0062 U+0361 U+0076 | voiced labiodental affricate | consonantal, strident, delayed, voice, labial, labiodental |
| t͡θ | U+0074 U+0361 U+03B8 | voiceless dental affricate | consonantal, delayed, coronal, anterior, distributed |
| d͡ð | U+0064 U+0361 U+00F0 | voiced dental affricate | consonantal, delayed, voice, coronal, anterior, distributed |
| c͡ç | U+0063 U+0361 U+00E7 | voiceless palatal affricate | consonantal, delayed, dorsal, high, front |
| ɟ͡ʝ | U+025F U+0361 U+029D | voiced palatal affricate | consonantal, delayed, voice, dorsal, high, front |
| k͡x | U+006B U+0361 U+0078 | voiceless velar affricate | consonantal, delayed, dorsal, high, back |
| g͡ɣ | U+0067 U+0361 U+0263 | voiced velar affricate | consonantal, delayed, voice, dorsal, high, back |
| q͡χ | U+0071 U+0361 U+03C7 | voiceless uvular affricate | consonantal, strident, delayed, dorsal, back |
| ɢ͡ʁ | U+0262 U+0361 U+0281 | voiced uvular affricate | consonantal, strident, delayed, voice, dorsal, back |
| p͡ɸ | U+0070 U+0361 U+0278 | voiceless bilabial affricate | consonantal, delayed, labial |
| b͡β | U+0062 U+0361 U+03B2 | voiced bilabial affricate | consonantal, delayed, voice, labial |
| ɓ | U+0253 | bilabial implosive | consonantal, voice, constricted, labial |
| ɗ | U+0257 | alveolar implosive | consonantal, voice, constricted, coronal, anterior |
| ʄ | U+0284 | palatal implosive | consonantal, voice, constricted, dorsal, high, front |
| ɠ | U+0260 | velar implosive | consonantal, voice, constricted, dorsal, high, back |
| ʛ | U+029B | uvular implosive | consonantal, voice, constricted, dorsal, back |
| ʘ | U+0298 | voiceless bilabial click | consonantal, click, labial |
| ǀ | U+01C0 | voiceless dental click | consonantal, click, coronal, anterior, distributed |
| ǃ | U+01C3 | voiceless postalveolar click | consonantal, click, coronal, distributed |
| ǂ | U+01C2 | voiceless alveolopalatal click | consonantal, click, coronal, distributed, dorsal, high, front |
| ǁ | U+01C1 | alveolar lateral click | consonantal, lateral, click, coronal, anterior |
| k͡p | U+006B U+0361 U+0070 | voiceless labial-velar plosive | consonantal, labial, dorsal, high, back |
| g͡b | U+0067 U+0361 U+0062 | voiced labial-velar plosive | consonantal, voice, labial, dorsal, high, back |
| ŋ͡m | U+014B U+0361 U+006D | labial-velar nasal | consonantal, sonorant, nasal, voice, labial, dorsal, high, back |
| t͡ɬ | U+0074 U+0361 U+026C | voiceless alveolar lateral affricate | consonantal, lateral, delayed, coronal, anterior |
| d͡ɮ | U+0064 U+0361 U+026E | voiced alveolar lateral affricate | consonantal, lateral, delayed, voice, coronal, anterior |
| ɫ | U+026B | velarized alveolar lateral approximant | consonantal, sonorant, approximant, continuant, lateral, voice, coronal, anterior, high, back |

## Vowels

| Symbol | Unicode | Description | Features (+) |
|---|---|---|---|
| i | U+0069 | close front unrounded vowel | syllabic, sonorant, approximant, continuant, voice, dorsal, high, front, tense |
| y | U+0079 | close front rounded vowel | syllabic, sonorant, approximant, continuant, voice, labial, round, dorsal, high, front, tense |
| ɨ | U+0268 | close central unrounded vowel | syllabic, sonorant, approximant, continuant, voice, dorsal, high, tense |
| ʉ | U+0289 | close central rounded vowel | syllabic, sonorant, approximant, continuant, voice, labial, round, dorsal, high, tense |
| ɯ | U+026F | close back unrounded vowel | syllabic, sonorant, approximant, continuant, voice, dorsal, high, back, tense |
| u | U+0075 | close back rounded vowel | syllabic, sonorant, approximant, continuant, voice, labial, round, dorsal, high, back, tense |
| ɪ | U+026A | near-close front unrounded vowel | syllabic, sonorant, approximant, continuant, voice, dorsal, high, front |
| ʏ | U+028F | near-close front rounded vowel | syllabic, sonorant, approximant, continuant, voice, labial, round, dorsal, high, front |
| ʊ | U+028A | near-close back rounded vowel | syllabic, sonorant, approximant, continuant, voice, labial, round, dorsal, high, back |
| e | U+0065 | close-mid front unrounded vowel | syllabic, sonorant, approximant, continuant, voice, dorsal, front, tense |
| ø | U+00F8 | close-mid front rounded vowel | syllabic, sonorant, approximant, continuant, voice, labial, round, dorsal, front, tense |
| ɘ | U+0258 | close-mid central unrounded vowel | syllabic, sonorant, approximant, continuant, voice, dorsal, tense |
| ɵ | U+0275 | close-mid central rounded vowel | syllabic, sonorant, approximant, continuant, voice, labial, round, dorsal, tense |
| ɤ | U+0264 | close-mid back unrounded vowel | syllabic, sonorant, approximant, continuant, voice, dorsal, back, tense |
| o | U+006F | close-mid back rounded vowel | syllabic, sonorant, approximant, continuant, voice, labial, round, dorsal, back, tense |
| ə | U+0259 | mid central unrounded vowel | syllabic, sonorant, approximant, continuant, voice, dorsal |
| ɛ | U+025B | open-mid front unrounded vowel | syllabic, sonorant, approximant, continuant, voice, dorsal, front |
| œ | U+0153 | open-mid front rounded vowel | syllabic, sonorant, approximant, continuant, voice, labial, round, dorsal, front |
| ɜ | U+025C | open-mid central unrounded vowel | syllabic, sonorant, approximant, continuant, voice, dorsal |
| ɞ | U+025E | open-mid central rounded vowel | syllabic, sonorant, approximant, continuant, voice, labial, round, dorsal |
| ʌ | U+028C | open-mid back unrounded vowel | syllabic, sonorant, approximant, continuant, voice, dorsal, back |
| ɔ | U+0254 | open-mid back rounded vowel | syllabic, sonorant, approximant, continuant, voice, labial, round, dorsal, back |
| a | U+0061 | open central unrounded vowel (IPA’s open front a, used as central as in most languages’ transcriptions; the open front vowel is æ) | syllabic, sonorant, approximant, continuant, voice, dorsal, low |
| æ | U+00E6 | near-open front unrounded vowel | syllabic, sonorant, approximant, continuant, voice, dorsal, low, front, tense |
| ɶ | U+0276 | open front rounded vowel | syllabic, sonorant, approximant, continuant, voice, labial, round, dorsal, low, front |
| ɐ | U+0250 | near-open central unrounded vowel | syllabic, sonorant, approximant, continuant, voice, dorsal, low |
| ɑ | U+0251 | open back unrounded vowel | syllabic, sonorant, approximant, continuant, voice, dorsal, low, back |
| ɒ | U+0252 | open back rounded vowel | syllabic, sonorant, approximant, continuant, voice, labial, round, dorsal, low, back |

## Diacritics and modifier letters

Marks with features change the sound’s features; the others are kept with the sound, matched as written, and carried through every change.

| Mark | Unicode | Name | Feature effect |
|---|---|---|---|
| ◌̥ | U+0325 | voiceless | `-voice` |
| ◌̊ | U+030A | voiceless (above) (used on letters with descenders: ŋ̊) | `-voice` |
| ◌̬ | U+032C | voiced | `+voice` |
| ʰ | U+02B0 | aspirated | `+spread` |
| ◌̤ | U+0324 | breathy voiced | `+spread` `+voice` |
| ◌̰ | U+0330 | creaky voiced | `+constricted` `+voice` |
| ʼ | U+02BC | ejective | `+constricted` `-voice` |
| ˀ | U+02C0 | glottalized | `+constricted` |
| ◌̃ | U+0303 | nasalized | `+nasal` |
| ʷ | U+02B7 | labialized | `+labial` `+round` |
| ʲ | U+02B2 | palatalized | `+high` `+front` `-back` |
| ˠ | U+02E0 | velarized | `+high` `+back` `-front` |
| ˤ | U+02E4 | pharyngealized | `+pharyngeal` |
| ː | U+02D0 | long | `+long` |
| ◌̩ | U+0329 | syllabic | `+syllabic` |
| ◌̍ | U+030D | syllabic (above) | `+syllabic` |
| ◌̯ | U+032F | non-syllabic | `-syllabic` |
| ◌̑ | U+0311 | non-syllabic (above) | `-syllabic` |
| ◌̪ | U+032A | dental | `+distributed` `+anterior` |
| ◌̺ | U+033A | apical | `-distributed` |
| ◌̻ | U+033B | laminal | `+distributed` |
| ◌̘ | U+0318 | advanced tongue root | `+tense` |
| ◌̙ | U+0319 | retracted tongue root | `-tense` |
| ˑ | U+02D1 | half-long | kept as written |
| ◌̆ | U+0306 | extra-short | kept as written |
| ⁿ | U+207F | nasal release | kept as written |
| ˡ | U+02E1 | lateral release | kept as written |
| ◌̚ | U+031A | no audible release | kept as written |
| ◌̠ | U+0320 | retracted (on a coronal: postalveolar) (on vowels and other sounds it is kept as a mark without features) | `-anterior` `+distributed` (on coronals) |
| ◌̟ | U+031F | advanced | kept as written |
| ◌̈ | U+0308 | centralized | kept as written |
| ◌̽ | U+033D | mid-centralized | kept as written |
| ◌̝ | U+031D | raised | kept as written |
| ◌̞ | U+031E | lowered | kept as written |
| ◌̹ | U+0339 | more rounded | kept as written |
| ◌̜ | U+031C | less rounded | kept as written |
| ˞ | U+02DE | rhoticity | kept as written |
| ◌̼ | U+033C | linguolabial | kept as written |
| ◌̴ | U+0334 | velarized or pharyngealized | kept as written |
| ◌́ | U+0301 | high tone (some spellings use it for stress: write ˈ, or  read á > ˈa ) | `+hightone` |
| ◌̄ | U+0304 | mid tone (declare  diacritic ◌̄ = [+long]  to use it for length) | `+midtone` |
| ◌̀ | U+0300 | low tone | `+lowtone` |
| ◌̌ | U+030C | rising tone | `+rising` |
| ◌̂ | U+0302 | falling tone | `+falling` |
| ◌̋ | U+030B | extra-high tone | kept as written |
| ◌̏ | U+030F | extra-low tone | kept as written |
| ◌᷄ | U+1DC4 | high rising tone | kept as written |
| ◌᷅ | U+1DC5 | low rising tone | kept as written |
| ◌᷈ | U+1DC8 | rising-falling tone | kept as written |
| ˥ | U+02E5 | extra-high tone letter | kept as written |
| ˦ | U+02E6 | high tone letter | kept as written |
| ˧ | U+02E7 | mid tone letter | kept as written |
| ˨ | U+02E8 | low tone letter | kept as written |
| ˩ | U+02E9 | extra-low tone letter | kept as written |
| ꜛ | U+A71B | upstep | kept as written |
| ꜜ | U+A71C | downstep | kept as written |

## Stress and syllable weight

Stress is written in the word with ˈ (primary) and ˌ (secondary) before the syllable, and read as features of its vowel:

| Feature or class | Meaning |
|---|---|
| `[+stress]`, `STRESSED` | Primary stress. `V > [+stress]` moves the ˈ mark to that vowel; the word’s other primary stress goes. |
| `[+secondary]`, `SECONDARY` | Secondary stress. `V > [+secondary]` puts a ˌ mark before the syllable; `[-secondary]` removes it. |
| `[-stress, -secondary]`, `UNSTRESSED` | No stress. |
| `[+heavy]`, `HEAVY` | A heavy syllable: two moras. A long vowel (aː) or a diphthong (ai, au, ai̯) is always heavy; after `weight coda`, so is any closed syllable (one ending in a consonant). Weight follows from the word, so it is matched but not changed: change [+long] or the consonants instead. |
| `[-heavy]`, `[+light]`, `LIGHT` | A light syllable: one mora. |
| `[+closed]`, `CLOSED` | A closed syllable: one that ends in a consonant. `[-closed]` and `OPEN` are open syllables. Like weight, it follows from the word. |

Syllables are found from the vowels: each consonant cluster between vowels gives its last consonant (or an obstruent and a liquid or glide) to the next syllable and the rest to the one before.

Statements that place stress on every word:

| Statement | What it does |
|---|---|
| `stress penult` | Primary stress on the second-last syllable. Also `first`, `second`, `last`, `antepenult`. A word too short for the place takes the nearest syllable. |
| `weight coda` then `stress penult if heavy else antepenult` | Latin: the penult if it is heavy, otherwise the antepenult. Choices are tried in order. |
| `stress last heavy else first` | The last heavy syllable; in a word with none, the first syllable. |
| `stress first heavy else last` | The first heavy syllable, or else the last. |
| `stress penult unless stressed` | Leaves words that already have a primary stress alone. |
| `stress secondary alternate` | Secondary stress on every second syllable counting away from the primary stress, on both sides. `alternate left` and `alternate right` do one side only. |
| `stress secondary first` / `last` | Secondary stress on the first (or last) syllable, unless that is next to the primary stress. |
| `stress secondary heavy` | Secondary stress on every heavy syllable without primary stress. |
| `stress clear` · `stress secondary clear` | Remove all primary (or secondary) stress marks. |

Rules then use stress and weight like any other feature: `[+stress, -heavy] > [+long]` lengthens stressed vowels in light syllables, `UNSTRESSED > ə / _#` reduces unstressed final vowels, and `[+secondary] > [+stress]` turns secondary stress into primary.


## Tone

Tone marks on a vowel are features. A vowel has one tone: giving it a new one replaces the old.

| Mark | Feature |
|---|---|
| á | `[+hightone]` |
| ā | `[+midtone]` |
| à | `[+lowtone]` |
| ǎ | `[+rising]` |
| â | `[+falling]` |

Extra-high and extra-low marks (ő ȁ), other contours and tone letters (˥ ˦ ˧ ˨ ˩) are kept with the vowel and matched as written. Write `diacritic ◌̄ = [+long]` to use the macron for length instead of mid tone.


## Stress and boundaries

| Mark | Unicode | Name |
|---|---|---|
| ˈ | U+02C8 | primary stress |
| ˌ | U+02CC | secondary stress |
| . | U+002E | syllable break |
| ‿ | U+203F | linking |
| \| | U+007C | minor group |
| ‖ | U+2016 | major group |
| + | U+002B | morpheme boundary |

These are transparent to rules: `p > b / V_V` matches across a stress mark or syllable break, which stays in place. Mention one in an environment to require it, e.g. `ˈC*_` for the vowel of a stressed syllable.
