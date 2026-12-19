# Features and natural classes

Phonological rules rarely affect a single sound: lenition affects every stop, final devoicing every obstruent. **Distinctive features** describe the classes such rules refer to, and **natural classes** give them names.

## The feature system

Every sound has a value for each feature: `+`, `-`, or (for features that don’t apply to it) none. The features follow the standard system of generative phonology (Chomsky and Halle’s *Sound Pattern of English*, as revised in later work such as Hayes’ *Introductory Phonology*), with place of articulation written as binary features so it can be matched, changed and agreed on like any other.

| Group | Features |
|---|---|
| Major class | `syllabic` `consonantal` `sonorant` `approximant` |
| Manner | `continuant` `nasal` `lateral` `strident` `delayed` (delayed release) `tap` `trill` `click` |
| Laryngeal | `voice` `spread` (spread glottis) `constricted` (constricted glottis) |
| Place | `labial` `round` `labiodental` `coronal` `anterior` `distributed` `dorsal` `high` `low` `front` `back` `tense` `pharyngeal` |
| Length and stress | `long` `stress` `secondary` `heavy` `closed` (see [Stress](cb-stress)) |
| Tone | `hightone` `midtone` `lowtone` `rising` `falling` (á ā à ǎ â) |

Some points of interpretation:

- **Vowels** are [+syllabic, -consonantal, +sonorant] and [+dorsal]. Height is [±high, ±low]: close vowels [+high, -low], mid vowels [-high, -low], open vowels [-high, +low]. Backness is [±front, ±back]: central vowels are [-front, -back]. [tense] separates i e o u from ɪ ɛ ɔ ʊ; ə has no value for it. Rounded vowels are [+round, +labial].
- **Consonant place**: bilabials are [+labial]; labiodentals also [+labiodental]; dentals [+coronal, +anterior, +distributed]; alveolars [+coronal, +anterior, -distributed]; postalveolars [+coronal, -anterior, +distributed]; retroflexes [+coronal, -anterior, -distributed]; alveolo-palatals coronal and dorsal; palatals [+dorsal, +high, +front]; velars [+dorsal, +high, +back]; uvulars [+dorsal, -high, +back]; pharyngeals [+pharyngeal, +low]; glottals have no place. [anterior] and [distributed] apply to coronals only.
- **Glides** j w ɥ ɰ and the laryngeals h ɦ ʔ are [-consonantal].
- **Affricates** are [-continuant, +delayed]; strident affricates (t͡s t͡ʃ p͡f) are also [+strident].
- **Secondary articulations** use the same features: labialized kʷ is [+round]; palatalized tʲ [+high, +front]; velarized tˠ [+high, +back]; pharyngealized tˤ [+pharyngeal].

## Places and manners by name

Every place and manner of articulation also works as a feature, so a sound can be described the way a phonetics textbook would: b is a voiced bilabial plosive, `[+voice, +bilabial, +plosive]`.

| Group | Names |
|---|---|
| Places | `bilabial` `labiodental` `dental` `alveolar` `postalveolar` `retroflex` `alveolopalatal` `palatal` `velar` `uvular` `labiovelar` `pharyngeal` `glottal` |
| Manners | `plosive` (or `stop`) `fricative` `affricate` `nasal` `trill` `tap` `lateral` `approximant` `sibilant` `liquid` `glide` |
| Opposites | `obstruent` = `[-sonorant]`, `voiceless` = `[-voice]`, `unrounded` = `[-round]`, `short` = `[-long]`, `oral` = `[-nasal]`, `unstressed` = `[-stress]`, `light` = `[-heavy]` |

Before the arrow and in environments, a name matches every consonant made that way: `[+velar]` is k g ŋ x ɣ ɰ ʟ, and `[-velar]` is every sound that isn’t one. After the arrow, a place name moves the sound to that place and keeps its manner and voicing, and a manner name changes the manner and keeps place and voicing:

```
[+velar] > [+palatal] / _[+front]               k g ŋ x before front vowels: c ɟ ɲ ç
[+plosive, +voice] > [+fricative] / V_V         b d g between vowels: β ð ɣ
[+obstruent] > [+voiceless] / _#                final devoicing
[+plosive, -velar] > [+glottal] / _#            final p t become ʔ
```

A name with − can’t be used after the arrow (`> [-velar]` doesn’t say where the sound goes), and names can’t be used to agree; use `[=place]` or the binary features instead, as below.

The **Features** tab below the editor lists every feature with its description, and shows which symbols have each value. The full table, with every symbol’s features, is in the [Notation reference](sc-reference#features).

## Feature matrices

A feature matrix in square brackets stands for every sound with all of its values:

```
[+nasal]
[-continuant]
[+consonantal, +nasal]
[-voice, +continuant]
[+syllabic, +high]
```

Values are separated by commas or spaces. A bare name means `+`: `[labial]` is `[+labial]`. Common abbreviations work too: `[-voi, -son]`, `[+cons]`, `[+syl]`, `[-cont]`, `[+nas]`, `[+ant]`, `[+rnd]`; the Features tab lists them.

A matrix matches a sound only if the sound has each value. A sound with no value for a feature (a consonant for [tense], p for [anterior]) matches neither `[+f]` nor `[-f]`.

A misspelled feature is an error, shown at the name, with a suggestion:

```
[-voic] > [+voice] / V_V        Unknown feature: voic. Did you mean voice?
```

Contradictory values in one matrix (`[+high, +low]`, `[+front, +back]`) are errors too, and a matrix that no sound can have, even with one diacritic (for example `[+tap, +trill]`), is a warning: the rule is valid but will never match.

## Changing features

After the arrow, a matrix changes only the features it names. Everything else about the sound is kept: place, manner, voicing, length, nasality, secondary articulation, tone and any other diacritics.

```
[-voice] > [+voice] / V_V
```

| Before | After | Why |
|---|---|---|
| p t k | b d g | voicing changes, place and manner stay |
| s f θ ʃ | z v ð ʒ | the same for fricatives |
| pʰ | bʰ | aspiration ([+spread]) is kept |
| kʲ | gʲ | palatalization is kept |

The new sound is built from its features: the sound changer selects the IPA letter with exactly these features, adding diacritics when no letter has them. It prefers to keep the diacritics the sound already had, and to use as few new ones as possible:

| Rule | Result |
|---|---|
| `t > [+high, +front] / _i` | tʲi |
| `n > [-voice] / _#` | n̥ |
| `a > [+nasal] / _n` | ã |
| `[+syllabic, -back] > [+round]` | i → y, e → ø |

**Implied changes** keep the result a possible sound. Changing a feature also changes the values it rules out, unless the rule says otherwise:

- [+high] makes a sound [-low], and [+low] makes it [-high]; [+front] makes it [-back], and [+back] makes it [-front]. So `e > [+back]` gives ɤ, not an impossible front-back vowel.
- On a consonant, [+nasal] makes a nasal stop: [+sonorant, -continuant], and no longer strident, lateral or an affricate. `b > [+nasal]` gives m; `p > [+nasal]` gives m̥, since its voicelessness is kept. Write `[+nasal, +voice]` for m.
- [+continuant] removes delayed release (an affricate becomes a fricative); [+delayed] removes continuancy.
- [+spread] removes [constricted], and the other way round.

**When nothing fits exactly**, the closest sound is used and the result carries a warning naming it, for example for `[+syllabic] > [+click]`. Minor features carried over from the original (such as [distributed]) may give way to avoid odd diacritics: t with [+continuant] is θ, not an apical θ.

## Agreement: = and !

`=` in place of + or − stands for “the same value as the other sound marked with = for this feature”, and `!` for the opposite value. Everything is typed with ordinary keyboard characters. This is the standard notation for assimilation and dissimilation:

```
[-sonorant] > [=voice] / _[-sonorant, =voice]
```

An obstruent takes the voicing of the obstruent after it: *akda* > *agda*, *agta* > *akta*.

```
[+nasal] > [=place] / _[-syllabic, =place]
```

A nasal takes the place of the following consonant: *anpa* > *ampa*, *anka* > *aŋka*, *amta* > *anta*. `[=place]` is shorthand for agreeing in every place feature at once (labial, round, labiodental, coronal, anterior, distributed, dorsal, high, low, front, back, pharyngeal). There are two more groups: `[=manner]` (sonorant, approximant, continuant, nasal, lateral, strident, delayed release, tap, trill) and `[=laryngeal]` (voice, spread and constricted glottis). Each group agrees on its own, so `[=place, =laryngeal]` copies both.

To agree in only some place features, name them: `[=labial, =coronal, =dorsal]` copies the major places but not the exact tongue position.

- Every feature written with `=` agrees separately: `[=voice, =round]` copies voicing and rounding independently.
- To link two different features, put the same lowercase letter (or word) before `=` or `!`: `[x=back, x!front]` makes a vowel front exactly when the trigger is not back.
- An agreement takes its value from the first sound it is checked against (in the target or the environment) and must agree everywhere else. A value can also be “none”: in place assimilation, a nasal before p (which has no [anterior]) ends with no [anterior] either.
- After the arrow, every agreement must have appeared before the arrow or in the environment; otherwise it has no value, which is an error.

## Natural classes

Built-in classes, usable in every rule:

| Class | Definition | Meaning |
|---|---|---|
| `V` | `[+syllabic]` | vowels (and syllabic consonants) |
| `C` | `[-syllabic]` | consonants, glides included |
| `N` | `[+nasal, +consonantal]` | nasal consonants |
| `O` | `[-sonorant]` | obstruents |
| `S` | `[+sonorant, -syllabic]` | sonorant consonants |
| `F` | `[+continuant, -sonorant]` | fricatives |
| `STOP` | `[-continuant, -sonorant, -delayed]` | plosives |
| `AFF` | `[+delayed]` | affricates |
| `L` | `[+consonantal, +sonorant, +approximant]` | liquids |
| `G` | `[-syllabic, -consonantal, +sonorant]` | glides |
| `STRESSED` | `[+syllabic, +stress]` | vowels in stressed syllables |
| `UNSTRESSED` | `[+syllabic, -stress]` | vowels in unstressed syllables |

Define your own with `class`:

```
class Labials = [labial]
class Voiceless = [-voice]
class HighVowels = [+syllabic, +high]
class Sibilants = s z ʃ ʒ
class Front = {i e ɛ y}
class Coronals = [coronal], ɹ
```

A class can contain feature matrices, sounds, lists and other classes; a sound belongs to the class if it matches any of them. Class names start with a capital letter (so they can’t be mistaken for IPA) and may contain letters, digits, hyphens and underscores. A class with the same name as a built-in one replaces it in your rules.

Using classes:

```
Labials > 0 / _#                 any labial is lost at the end of a word
V[+high] > [-high] / _#          a class restricted by features
HighVowels > ə / C_C
Sibilants > h / V_V
```

Writing a class name directly before a matrix (`V[+high]`, `Sibilants[+voice]`) restricts it to the members with those values.

A class written as a **list of sounds** keeps its order and can pair with another, like a list: `class Stops = p t k` and `class Voiced = b d g` let you write `Stops > Voiced`. A class defined by features has no order, so after the arrow use a feature change instead.

Single capital letters written together are read as separate classes, so `VCV` means V C V. A longer name wins when one is defined: with `class VC = …`, `VCV` is VC then V.

## Features of your own

Declare a new binary feature with `feature`:

```
feature glottalic
symbol ɓ = ɓ[+glottalic]
symbol ɗ = ɗ[+glottalic]
[+glottalic] > [-glottalic, -constricted] / _#
```

Every sound starts as [-glottalic]; `symbol` lines give it to the sounds that have it. A description can follow a colon: `feature glottalic: made with glottal airstream`, and is shown in the Features tab.

### Symbols of your own

`symbol` defines a sound and its features. It can copy a known sound, copy one and change some features, or list features in full:

```
symbol ts = t͡s                        ts is one segment, the affricate
symbol ʔʷ = ʔ[+round]                 a labialized glottal stop
symbol ŋ͡ɡ = [+consonantal, +sonorant, +nasal, +voice, +dorsal, +high, +back]
```

A symbol made from a feature list starts with every feature at − and takes the values you give. Declared symbols are preferred when a rule builds a sound, so with `symbol ts = t͡s` a rule that turns s into an affricate writes *ts*.

### Diacritics of your own

`diacritic` sets what a mark means, replacing its built-in meaning if it had one:

```
diacritic ◌̄ = [+long]
diacritic ʱ = [+spread, +voice]
```

See [IPA, diacritics and Unicode](sc-ipa#giving-a-mark-a-meaning).

## Variables or classes?

`class` defines a set of single sounds, used to match. `let` defines a [variable](sc-functions#variables), which can hold anything: a matrix used as a change, a sequence of sounds, a list. Use a class for “the sounds that…”; use a variable to name a value you use in several places.
