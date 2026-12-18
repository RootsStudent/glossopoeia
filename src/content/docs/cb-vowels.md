# 6. Vowel changes

Recipes for changing vowels in height, backness, rounding and length; deleting, inserting and reducing them; and making and undoing diphthongs.

Vowel features work along the dimensions of the IPA vowel chart:

| Dimension | Features | Values |
|---|---|---|
| Height | `high` `low` | close [+high, −low], mid [−high, −low], open [−high, +low] |
| Backness | `front` `back` | front [+front, −back], central [−front, −back], back [−front, +back] |
| Rounding | `round` | rounded [+round] |
| Tenseness | `tense` | i e o u [+tense]; ɪ ɛ ɔ ʊ [−tense]; also used for ATR |
| Length | `long` | aː [+long] |
| Nasality | `nasal` | ã [+nasal] |

A feature change keeps everything you don’t mention, so `[+high]` on e gives i (front, unrounded, now high) and on o gives u.

## Vowel raising and lowering

**Goal.** Raise mid vowels to high at the end of a word.

**Background.** Final raising is common in Romance dialects and in Slavic: Latin *-e*, *-o* > Sicilian *-i*, *-u* (*cane* > *cani*, *lupo* > *lupu*).

**Rule.**

```
[+syllabic, -high, -low] > [+high] / _#
```

| Input | Output |
|---|---|
| kane | kani |
| lupo | lupu |
| rosa | rosa |

**How it works.** `[-high, -low]` is the mid vowels. `[+high]` raises them and keeps backness and rounding: e > i, o > u. a is [+low], so it doesn’t match.

**Mistakes.** `V > [+high]` on a low vowel gives a vowel that is both high and low, which doesn’t exist: when `high` becomes `+`, `low` is set to `−` automatically, so a becomes the central high ɨ. Say which vowels you mean.

**Variations.** **Lowering**, the reverse: `[+syllabic, +high] > [-high] / _r` turns *ir*, *ur* into *er*, *or* (common before r and uvulars). Raising of tense vowels only: `[+syllabic, +tense, -high] > [+high]`.

## Vowel fronting and backing

**Goal.** Front back vowels before i in the next syllable (umlaut).

**Background.** **i-umlaut** fronted Germanic back vowels when an i or j followed in the next syllable: Proto-Germanic *fōti* > Old English *fēt*, the source of *foot*/*feet*.

**Rule.**

```
{a o u} > {e ø y} / _C*i
```

| Input | Output |
|---|---|
| foːti | foːti |
| kosi | køsi |
| kuti | kyti |
| kata | kata |

**How it works.** `_C*i`: before any number of consonants and an i. The list pairs each back vowel with its front counterpart, keeping rounding: o > ø, u > y. *foːti* has a long oː, which is a different sound from o, so this rule leaves it.

**Variations.** With features, so that long vowels are included too:

```
[+syllabic, +back] > [-back, +front] / _C*i
```

| Input | Output |
|---|---|
| foːti | føːti |
| kuti | kyti |

**Backing** is the mirror image: `[+syllabic, +front] > [-front, +back] / _C*[+back, +syllabic]`.

## Vowel rounding and unrounding

**Goal.** Round vowels next to labial consonants.

```
ə > ʊ / [+labial, -syllabic]_
```

| Input | Output |
|---|---|
| pət | pʊt |
| kət | kət |

**How it works.** `[+labial, -syllabic]` is any labial consonant: p b m f v w. Labial rounding of a neighbouring vowel is common (Turkic, Ancient Greek dialects).

**Variations.** **Unrounding**: `[+syllabic, +front, +round] > [-round]` turns y ø into i e (the history of Middle English *fyr* > *fire*). Rounding harmony across the word is in [chapter 10](cb-vowel-harmony#rounding-harmony).

## Vowel lengthening and shortening

**Goal.** Lengthen stressed vowels in open syllables; shorten vowels in closed ones.

**Background.** **Open syllable lengthening** affected Middle English (*nama* > *nāme*), and **closed syllable shortening** is its mirror: a heavy syllable stays within two moras.

**Rule.**

```
stress penult
OPEN[+stress] > [+long]
CLOSED > [-long]
```

| Input | Output |
|---|---|
| nama | ˈnaːma |
| kaːsta | ˈkasta |
| pasta | ˈpasta |

**How it works.** `OPEN` is the built-in class of vowels in open syllables (not followed by a consonant in the same syllable), `CLOSED` of vowels in closed ones. `stress penult` places the stress first, so `[+stress]` can pick out the stressed vowel.

**Variations.** Lengthening at the end of a word: `V > [+long] / _#`. Compensatory lengthening, where a vowel lengthens because a following consonant is lost: [chapter 13](cb-other-processes#compensatory-lengthening).

## Vowel deletion

**Goal.** Delete vowels in weak positions.

```
V > 0 / _#
```

| Input | Output |
|---|---|
| muru | mur |
| kasa | kas |

**How it works.** Every final vowel is lost. For loss of unstressed vowels only, and for deleting vowels inside the word (syncope) or at the start (aphaeresis), see [chapter 7](cb-syllables).

## Vowel insertion

**Goal.** Insert a vowel to break up a cluster.

```
0 > ə / C_C#
```

| Input | Output |
|---|---|
| kamp | kaməp |

**How it works.** `0` before the arrow inserts; the environment says where. More recipes (prothesis, epenthesis, paragoge) are in [chapter 7](cb-syllables).

## Vowel reduction

**Goal.** Reduce unstressed vowels to schwa.

**Background.** Unstressed vowels are shorter and less carefully articulated, and in many languages they merge into a central vowel: English *photograph* [ˈfoʊtəɡɹæf] against *photography* [fəˈtɒɡɹəfi].

**Rule.**

```
stress penult
UNSTRESSED > ə
```

| Input | Output |
|---|---|
| patika | pəˈtikə |
| kasa | ˈkasə |

**How it works.** `stress penult` places the stress; `UNSTRESSED` is every vowel without primary or secondary stress.

**Variations.** Only final vowels: `UNSTRESSED > ə / _#`. A partial reduction that keeps height: see centralization below.

## Vowel centralization

**Goal.** Move unstressed vowels toward the centre while keeping their height.

```
stress first
UNSTRESSED > [-front, -back]
```

| Input | Output |
|---|---|
| pitepu | ˈpitɘpʉ |

**How it works.** Central vowels are [−front, −back]. Each vowel keeps its height and rounding: e becomes ɘ, u becomes ʉ.

## Nasalization of vowels

**Goal.** Make vowels nasal before a nasal consonant that is lost.

**Background.** French nasal vowels arose this way: a vowel nasalized before a nasal in the same syllable, and the nasal consonant was then lost (*bon* [bɔ̃], *vent* [vɑ̃]).

**Rule.**

```
V > [+nasal] / _N!V, _N#
N > 0 / V[+nasal]_
```

| Input | Output |
|---|---|
| bon | bõ |
| kanta | kãta |
| bona | bona |

**How it works.** The first rule nasalizes a vowel before a nasal consonant that is followed by a non-vowel or by the end of the word (a nasal in the same syllable). The second deletes a nasal consonant after a nasal vowel. In *bona* the n begins the next syllable, so nothing happens.

**Variations.** With syllable features, the first rule can say exactly “before a nasal in the same syllable”: `V > [+nasal] / _[+nasal, +coda]`.

## Diphthongization

**Goal.** Break stressed mid vowels into diphthongs.

**Background.** In Spanish, Latin short *e* and *o* became *ie* and *ue* in stressed syllables: *petra* > *piedra*, *porta* > *puerta*, but unstressed *petrosus* kept *e*.

**Rule.**

```
{e o} > {je we} / ˈC*_
```

| Input | Output |
|---|---|
| ˈpetra | ˈpjetra |
| ˈporta | ˈpwerta |
| peˈtrina | peˈtrina |

**How it works.** `ˈC*_`: after a stress mark and any consonants, which is the vowel of the stressed syllable. The list pairs e with je and o with we. Writing the diphthongs with glides (j, w) keeps them one syllable; `ie` would be two vowels, two syllables.

**Mistakes.** Without `C*`, `ˈ_` matches only a stressed vowel with no onset.

**Variations.** If stress is not marked in your words, place it first with a `stress` line (chapter 14).

## Monophthongization

**Goal.** Turn diphthongs into single vowels.

**Background.** Latin *ae* and *au* became *e* and *o* in most Romance languages (*caelum* > Italian *cielo*, *aurum* > *oro*).

**Rule.**

```
{ai au} > {eː oː}
```

| Input | Output |
|---|---|
| kailum | keːlum |
| aurum | oːrum |

**How it works.** A two-sound target (a, then i) is replaced by one long vowel: a diphthong has two moras, so the result is long. Write `{ai au} > {e o}` for a short result.

**Variations.** If your diphthongs are written with non-syllabic marks (*ai̯*), write the target the same way: `a i̯ > eː`.
