# 3. The notation

The sound changer uses the notation of phonology textbooks: IPA for sounds, square brackets for features, and `/` and `_` for environments. This chapter introduces each element and the conventions used throughout the cookbook. The [notation reference](cb-syntax) lists every symbol formally.

## Conventions in this documentation

| Notation | Meaning | Example |
|---|---|---|
| *italics* | a word form as the sound changer reads and writes it, in IPA | *kaba* |
| /slashes/ | a phoneme, or a phonemic transcription | /t/ |
| [brackets] | a phone, or a phonetic transcription | [tʰ] |
| *\*asterisk* | a reconstructed form, not directly attested | *\*pəter* |
| ‘quotes’ | a gloss (meaning) | ‘father’ |
| `code` | something to type into the editor | `p > b / V_V` |

Attested forms are always attributed to a language (Latin *vita*); all other forms in worked examples are constructed.

## Phonemes, allophones and transcription

A **phone** is a speech sound as produced; a **phoneme** is a unit that distinguishes words in a particular language. English [tʰ] (in *top*) and [t] (in *stop*) are two phones but one phoneme, /t/: they never distinguish two words, and which one occurs is predictable from the context. Such predictable variants are **allophones** of the phoneme.

A **phonemic transcription** records only phonemes (/stɒp/); a **phonetic transcription** records the phones actually produced, including allophonic detail ([stɒp], [tʰɒp]).

The sound changer operates on strings of IPA symbols and has no knowledge of which sounds are phonemes in your language. A rule such as `t > tʰ / #_` changes the string whether aspiration is an allophonic detail or a contrast. Whether a change is **phonetic** (it creates a new allophone) or **phonemic** (it creates or removes a contrast) depends on the system as a whole; [chapter 20](cb-daughter) shows how mergers and splits change the phoneme inventory. In practice, words are usually written in a broad phonemic transcription, with allophonic detail added by rules only where it matters.

## Writing sounds in IPA

Each sound is written as one IPA symbol, with any diacritics:

| Sound | Written | Notes |
|---|---|---|
| long vowel | *aː* | the length mark ː follows the vowel; *aa* is two vowels |
| aspirated, labialized, palatalized consonant | *tʰ*, *kʷ*, *tʲ* | modifier letters follow the consonant |
| nasal vowel, syllabic consonant, non-syllabic vowel | *ã*, *n̩*, *i̯* | combining diacritics |
| affricate | *t͡s*, *d͡ʒ* | two letters joined by a tie bar; *ts* is a sequence of two sounds |
| tone | *á*, *à*, *ǎ* | diacritics on the vowel |
| stress | *ˈ*, *ˌ* | before the stressed syllable |
| diphthong | *aj*, *ai̯* | a vowel and a glide (or non-syllabic vowel) form one syllable; *ai* is two syllables |

A sound is identified together with its diacritics: *a*, *aː* and *ã* are three different sounds, and a rule whose target is *a* applies to none but the first. To refer to all of them at once, describe them by their features. The [IPA reference](sc-ipa) covers every symbol and diacritic.

## Classes

A **class** is a named set of sounds. Class names begin with a capital letter, which keeps them distinct from IPA symbols. The following are built in:

| Class | Contains |
|---|---|
| `V` | vowels and syllabic consonants |
| `C` | consonants, including glides |
| `N` | nasal consonants |
| `O` | obstruents: plosives, fricatives and affricates |
| `S` | sonorant consonants |
| `F` | fricatives |
| `STOP` | plosives |
| `AFF` | affricates |
| `L` | liquids |
| `G` | glides |
| `STRESSED`, `SECONDARY`, `UNSTRESSED` | vowels by degree of stress |
| `HEAVY`, `LIGHT` | vowels by syllable weight |
| `CLOSED`, `OPEN` | vowels by syllable type |
| `CODA`, `ONSET` | consonants by position in the syllable |

Your own classes are declared with `class`:

```
class SIBILANT = {s z ʃ ʒ}
SIBILANT > h / #_
```

| Input | Output | |
|---|---|---|
| *saʃa* | *haʃa* | s is word-initial; ʃ is medial |
| *zama* | *hama* | z is a sibilant in initial position |
| *lasa* | *lasa* | no sibilant is word-initial |

## Features

Sounds that undergo the same changes usually share phonetic properties. The voiceless plosives /p t k/ voice together; the front vowels /i e/ trigger palatalization together. Phonology captures this with **distinctive features**: binary properties such as [±voice], [±nasal] or [±high], each with the value + or −. A set of sounds that can be picked out by a combination of features is a **natural class**, and most sound changes affect natural classes.

A **feature matrix**, in square brackets, describes such a class. Before the arrow, it selects every sound with all the listed values; after the arrow, it changes only those values and leaves every other property of the sound intact.

```
[+plosive, -voice] > [+voice] / V_V
```

| Input | Output | |
|---|---|---|
| *apa* | *aba* | p is a voiceless plosive; with [+voice] it becomes b |
| *aka* | *aga* | k becomes g: place and manner are unchanged |
| *asa* | *asa* | s is a fricative, not a plosive |

The features used by the sound changer follow the standard system of generative phonology:

| Group | Features |
|---|---|
| major class | `syllabic` `consonantal` `sonorant` `approximant` |
| manner | `continuant` `nasal` `lateral` `strident` `delayed` (delayed release) `tap` `trill` `click` |
| laryngeal | `voice` `spread` (spread glottis: aspiration) `constricted` (constricted glottis: glottalization) |
| place | `labial` `round` `labiodental` `coronal` `anterior` `distributed` `dorsal` `high` `low` `front` `back` `tense` `pharyngeal` |
| prosody | `long` `stress` `secondary` `heavy` `closed` `coda` |
| tone | `hightone` `midtone` `lowtone` `rising` `falling` |

Places and manners of articulation can also be named directly: `[+bilabial]`, `[+velar]`, `[+plosive]`, `[+fricative]`, `[+sibilant]` and so on. Opposites such as `[+obstruent]` (= [−sonorant]) and `[+voiceless]` (= [−voice]) are available for readability. [Features and natural classes](sc-features) describes the system in full.

A matrix written immediately after a class narrows it: `V[+high]` is the high vowels, `C[-voice]` the voiceless consonants.

## Agreement: = and !

Assimilation, in which a sound takes on a property of its neighbour, is written with `=` in place of + or −. `=` stands for “the same value”: `[=voice]` in the change copies the voicing of the sound marked `[=voice]` in the environment. `!` stands for the opposite value: `[!voice]`.

```
[+obstruent] > [=voice] / _[+obstruent, =voice]
```

| Input | Output | |
|---|---|---|
| *akda* | *agda* | k takes the voicing of the voiced d |
| *abta* | *apta* | b takes the voicelessness of t |
| *anta* | *anta* | n is a sonorant, not an obstruent |

[Chapter 8](cb-assimilation) develops this in detail.

## Environments and boundaries

After `/`, the environment states where the target must occur, with `_` marking its position. `#` marks a word boundary. Several environments may be separated by commas, and `unless` introduces exceptions:

```
s > h / #_, V_V unless _i
```

| Input | Output | |
|---|---|---|
| *sasa* | *haha* | the first s is initial, the second intervocalic |
| *asi* | *asi* | intervocalic, but before i: an exception |

[Chapter 4](cb-environments) covers environments in full.

Three other boundaries can be written inside words: `+` for a morpheme boundary (*kat+i*), `.` for a syllable boundary, and the stress marks ˈ and ˌ. Rules apply across them as if they were absent, unless a rule mentions one explicitly, in which case it is required at that position.

## Spelling and sound

Sound changes apply to sounds, not to letters. A language whose words are written in a practical orthography needs a mapping between spelling and IPA, declared with `read` (spelling to IPA, before the rules) and `write` (IPA to spelling, after them):

```
read sh > ʃ
write ʃ > sh
s > ʃ / _i
```

| Input | Output | |
|---|---|---|
| *sima* | *ʃima* | s becomes ʃ before i; the spelled result is *shima* |
| *shasa* | *ʃasa* | *sh* is read as ʃ; the s before a is unchanged |

These are **orthographic** conventions, not sound changes: a `write` line changes how a result is spelled, not how it is pronounced. A spelling reform in a language’s history (Old English *sc* written *sh* in Middle English) belongs in `write` lines; a change in pronunciation belongs in the rules. Spelling mappings are applied longest-first, so *sh* takes precedence over *s*.

The next chapter, [Environments](cb-environments), shows every way of stating where a change applies.
