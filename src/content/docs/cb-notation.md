# 3. Understanding the notation

The sound changer’s notation is the one phonologists use in articles and textbooks: IPA for sounds, square brackets for features, `/` and `_` for environments. This chapter introduces each part; the [syntax reference](cb-syntax) lists every symbol in one place.

## Phonemes, phones and graphemes

Three different things are easily confused:

- A **phone** is a sound as pronounced: [tʰ] in English *top*, [t] in *stop*.
- A **phoneme** is a contrastive unit of a language: English /t/ covers both [tʰ] and [t], because swapping them never changes a word.
- A **grapheme** is a unit of spelling: English *th* is one grapheme for /θ/ or /ð/.

The sound changer works on **IPA strings**. It does not know which sounds are phonemes in your language: a rule `t > tʰ / #_` changes the string whether you think of aspiration as phonetic detail or as a new phoneme. Whether a change is **phonetic** (a new allophone, no new contrast) or **phonemic** (a new contrast, or a lost one) depends on the whole system, and chapter 20 shows how mergers and splits create and remove phonemes.

Spelling is kept apart from the rules. Write words in IPA, or declare how your spelling maps to IPA (see [Spelling and IPA](#spelling-and-ipa) below).

## Consonants and vowels

Every IPA symbol is a sound with a full set of **features**: b is a voiced bilabial plosive, `[+voice, +bilabial, +plosive]`; i is a close front unrounded vowel, `[+syllabic, +high, +front, -round]`. The **IPA** tab below the editor lists every symbol with its description and features; click one to see them.

Vowels are the sounds that are **[+syllabic]**: they form the peak of a syllable. Everything else, including glides like j and w, is a consonant. A syllabic consonant (n̩, l̩) is [+syllabic] too, and counts as a vowel for every rule.

## IPA notation

Write each sound as one IPA symbol with its diacritics:

| Write | For |
|---|---|
| `aː` | a long vowel: ː is a separate character after the vowel |
| `tʰ` `kʷ` `tʲ` | aspiration, labialization, palatalization: modifier letters after the sound |
| `ã` `n̩` `i̯` | nasal vowel, syllabic consonant, non-syllabic vowel: combining marks |
| `t͡s` `d͡ʒ` | affricates: two letters joined by a tie bar (͡) |
| `á` `à` `ǎ` | tone marks on the vowel |
| `ˈ` `ˌ` | primary and secondary stress, before the syllable |

A sound is matched **with** its marks: the rule `a > e` doesn’t change *aː* or *ã*, because those are different sounds. To change all of them, use features (`[+syllabic, +low]`) or a class. The [IPA chapter of the reference](sc-ipa) explains every symbol, diacritic and Unicode detail.

> **Affricates need the tie bar.** `ts` is two sounds, t followed by s. Write `t͡s`, or declare `symbol ts = t͡s` to treat the two letters as one sound.

## Classes

A **class** is a named set of sounds. Names start with a capital letter (capital letters are never IPA, so they can’t be confused with sounds). These are built in:

| Class | Contains |
|---|---|
| `V` | vowels (and syllabic consonants) |
| `C` | consonants, glides included |
| `N` | nasal consonants |
| `O` | obstruents: plosives, fricatives, affricates |
| `S` | sonorant consonants |
| `F` | fricatives |
| `STOP` | plosives |
| `AFF` | affricates |
| `L` | liquids |
| `G` | glides |
| `STRESSED` `SECONDARY` `UNSTRESSED` | vowels by stress |
| `HEAVY` `LIGHT` | vowels by syllable weight |
| `CLOSED` `OPEN` | vowels of closed and open syllables |
| `CODA` `ONSET` | consonants at the end or start of a syllable |

Define your own with `class` (or `let`, which works the same way):

```
class SIBILANT = {s z ʃ ʒ}
SIBILANT > h / #_
```

| Input | Output |
|---|---|
| saʃa | haʃa |
| zama | hama |

## Features

A **feature matrix** in square brackets describes a set of sounds by what they have in common:

```
[+plosive, -voice] > [+voice] / V_V
```

| Input | Output |
|---|---|
| apa | aba |
| aka | aga |
| asa | asa |

Before the arrow, `[+plosive, -voice]` is every voiceless plosive. After the arrow, `[+voice]` changes only voicing: every other feature of the sound stays, so p becomes b and k becomes g.

Features come in groups:

| Group | Features |
|---|---|
| Major class | `syllabic` `consonantal` `sonorant` `approximant` |
| Manner | `continuant` `nasal` `lateral` `strident` `delayed` `tap` `trill` `click` |
| Laryngeal | `voice` `spread` (aspiration) `constricted` (glottalization) |
| Place | `labial` `round` `labiodental` `coronal` `anterior` `distributed` `dorsal` `high` `low` `front` `back` `tense` `pharyngeal` |
| Prosody | `long` `stress` `secondary` `heavy` `closed` `coda` |
| Tone | `hightone` `midtone` `lowtone` `rising` `falling` |
| Places by name | `bilabial` `labiodental` `dental` `alveolar` `postalveolar` `retroflex` `alveolopalatal` `palatal` `velar` `uvular` `labiovelar` `glottal` |
| Manners by name | `plosive` `fricative` `affricate` `sibilant` `liquid` `glide` |
| Opposites | `obstruent` (= −sonorant) `voiceless` `unrounded` `short` `oral` `unstressed` `light` |

`[αvoice]`, with a Greek letter, means “the same value as elsewhere in the rule”, and is how assimilation is written (chapter 8). The **Features** tab lists every feature with its meaning and the sounds that have it; [Features and natural classes](sc-features) explains the system in depth.

A matrix right after a class narrows it: `V[+high]` is the high vowels, `C[-voice]` the voiceless consonants. Leave a space to mean two separate sounds: `C [-voice]` is a consonant followed by a voiceless sound.

## Environments

After `/`, the environment says where the change happens, with `_` for the target:

| Environment | Means |
|---|---|
| `/ V_V` | between vowels |
| `/ _i` | before i |
| `/ s_` | after s |
| `/ #_` | at the start of the word |
| `/ _#` | at the end of the word |
| `/ #_, V_V` | at the start of the word, or between vowels |
| `/ V_V unless _i` | between vowels, but not before i |

[Chapter 4](cb-environments) covers environments in full.

## Boundaries and word positions

| Symbol | Meaning |
|---|---|
| `#` | the edge of a word, in an environment |
| `+` | a morpheme boundary, written in words (*kat+i*) and matched in environments |
| `.` | a syllable break, written in words |
| `ˈ` `ˌ` | stress marks |

Stress marks, syllable breaks and morpheme boundaries are **transparent**: a rule looks through them unless it mentions them. `t > d / V_V` changes *kaˈta* to *kaˈda* and *kat+a* to *kad+a*. Write the mark in an environment to require it: `t > d / _+V` changes t only before a morpheme boundary.

## Special symbols and operators

| Symbol | Meaning | Example |
|---|---|---|
| `>` | becomes | `p > f` |
| `/` | in the environment | `p > f / #_` |
| `_` | the target’s place | `V_V` |
| `,` | or (between environments, or list items) | `/ #_, V_V` |
| `unless` | except in | `/ V_V unless _i` |
| `0` or `∅` | nothing: deletes, or inserts | `V > 0 / _#`, `0 > e / #_sC` |
| `{ }` | a list: any one of the items | `{p t k}` |
| `[ ]` | a feature matrix | `[+voice]` |
| `( )` | optional | `/ _(C)#` |
| `…` or `...` | anything in between | `/ r…_` |
| `*` | any number, including none | `/ _C*#` |
| `!` | any one sound but | `/ _!V` |
| `1` `2` … | the first, second… part of the target | `s k > 2 1` |
| `V1` `C1` | the same sound wherever the number appears | `C1 C1 > 1` |
| `%x` | a function parameter | `%x > [+voice]` |
| `@ltr` `@rtl` `@repeat` | apply left to right, right to left, or repeatedly | `e > i / i_ @ltr` |
| `//` | a comment | `p > f   // Grimm` |
| `== Name ==` | a section (a historical stage) | `== Old Keshi ==` |

## Escaping and literal characters

There is no escape character, because none is needed: the special characters above are not IPA letters, and every IPA letter means itself. A few things follow from that:

- **Capital letters** are always names (classes, variables). To write a sound, use its IPA letter: q, ɢ, ʀ, never Q or R.
- **Digits** after the arrow refer to parts of the target, and after a class they are indices. A sound can’t be a digit.
- **The hash sign**, `#`, inside a rule is a word edge. A comment starts with `//` anywhere, or with `#` only at the very start of a line.
- **Plus and minus**, `+` and `-`, inside square brackets are feature values; outside them, `+` is a morpheme boundary.
- A sound the sound changer doesn’t know (a private-use character, say) is matched exactly as written, with a warning; give it features with `symbol`.

## Spelling and IPA

If your words are spelled rather than written in IPA, `read` lines convert spelling to IPA before the rules run, and `write` lines convert the result back:

```
read sh > ʃ
read y > j
write ʃ > sh
write j > y
s > ʃ / _i
```

| Input | Output |
|---|---|
| sima | ʃima |
| yasa | jasa |

The output column is IPA; the results also show the spelling (*shima*, *yasa*). All `read` lines apply together in one pass, longest spelling first, so `read sh > ʃ` wins over a `read s > …` line whatever their order. Inside a language, derived entries get the IPA as their pronunciation and the spelled form as their headword.

## Next

[Chapter 4](cb-environments) shows every way to say where a change happens.
