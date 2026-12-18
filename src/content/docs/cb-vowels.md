# 6. Vowel changes

Vowels change along the dimensions of the vowel space (height, backness and rounding) and in length, nasality and quality. This chapter covers changes to single vowels and to diphthongs. Changes in which vowels agree across a word are treated separately in [chapter 10](cb-vowel-harmony).

## Vowel features

| Dimension | Features | Values |
|---|---|---|
| height | `high`, `low` | close [+high, −low]; mid [−high, −low]; open [−high, +low] |
| backness | `front`, `back` | front [+front, −back]; central [−front, −back]; back [−front, +back] |
| rounding | `round` | rounded [+round] |
| tenseness / ATR | `tense` | i e o u [+tense]; ɪ ɛ ɔ ʊ [−tense] |
| length | `long` | aː [+long] |
| nasality | `nasal` | ã [+nasal] |

A feature change alters only the dimension it names. `[+high]` applied to e gives i (still front and unrounded); applied to o it gives u. In this system *a* is the open **central** vowel; the open back vowel is ɑ.

## Raising and lowering

**Overview.** Vowels move up or down in the vowel space.

**Linguistic explanation.** Raising is common in final syllables, before high vowels and glides, and next to palatal consonants; lowering is common before /r/, uvulars and pharyngeals, whose articulation draws the tongue down and back.

**Example.** Sicilian raised Latin final *-e*, *-o* to *-i*, *-u*: *cane* > *cani* ‘dog’, *lupo* > *lupu* ‘wolf’.

**Implementation.** The mid vowels are [−high, −low]; `[+high]` raises them and preserves backness and rounding:

```
[+syllabic, -high, -low] > [+high] / _#
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *kane* | *kani* | final e is mid; it becomes i |
| *lupo* | *lupu* | final o becomes u |
| *rosa* | *rosa* | final a is low, not mid |

**Variations.** Lowering before /r/: `[+syllabic, +high] > [-high] / _r` (*ir* > *er*, *ur* > *or*). If a low vowel were raised, [−low] would follow automatically, since a vowel cannot be both high and low; the open central *a* would become the close central ɨ.

## Fronting and backing: umlaut

**Overview.** A back vowel is fronted when a front vowel or glide follows in the next syllable.

**Linguistic explanation.** **i-umlaut** is anticipatory: the tongue moves forward in anticipation of a following *i* or *j*. When the conditioning *i* is later lost, the fronted vowel remains as the only trace, often becoming a new phoneme.

**Example.** Proto-Germanic *\*fōtiz* ‘feet’ > Old English *fēt*, the source of *foot*/*feet*; *\*mūsiz* > *mȳs*, *mouse*/*mice*.

**Implementation.** `_C*i` is “before any number of consonants and an *i*”. The feature change fronts the vowel and keeps its height and rounding, so it applies equally to long vowels:

```
[+syllabic, +back] > [-back, +front] / _C*i
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *foːti* | *føːti* | oː becomes front rounded øː |
| *muːsi* | *myːsi* | uː becomes yː |
| *kuti* | *kyti* | short vowels change as well |
| *kata* | *kata* | no i follows |

**Variations.** A list gives explicit pairs, but matches only the vowels written: `{a o u} > {e ø y} / _C*i` leaves long vowels unchanged. **Backing** is the mirror image: `[+syllabic, +front] > [-front, +back] / _C*[+syllabic, +back]`.

## Rounding and unrounding

**Overview.** Vowels acquire or lose lip rounding, usually under the influence of labial consonants or rounded vowels.

**Example.** Early Modern English rounded /a/ after /w/: *swan*, *what*, *wash* have [ɒ] in British English, unlike *can*, *hat*, *cash*. Middle English front rounded vowels were later unrounded (*fyr* > *fire*).

**Implementation.**

```
ə > ʊ / [+labial, -syllabic]_
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *pət* | *pʊt* | ə follows the labial p |
| *kət* | *kət* | k is not labial |

**Variations.** Unrounding of front rounded vowels: `[+syllabic, +front, +round] > [-round]` turns *fyr* into *fir*. Rounding agreement across a word is rounding harmony ([chapter 10](cb-vowel-harmony#rounding-harmony)).

## Lengthening and shortening

**Overview.** Vowels become long or short, typically according to stress and syllable structure.

**Linguistic explanation.** Syllables tend toward a constant weight. A stressed vowel in an open syllable may lengthen (**open syllable lengthening**); a long vowel in a closed syllable may shorten (**closed syllable shortening**), since the coda already contributes a mora.

**Example.** Middle English *nama* > *nāme* ‘name’ (lengthening in an open syllable); Old English *cēpte* > *kepte* ‘kept’ (shortening before a cluster).

**Implementation.** `OPEN` and `CLOSED` are the built-in classes of vowels in open and closed syllables. Stress is placed first, so that `[+stress]` can select the stressed vowel:

```
stress penult
OPEN[+stress] > [+long]
CLOSED > [-long]
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *nama* | *ˈnaːma* | stressed a is in the open syllable *na* |
| *keːpte* | *ˈkepte* | eː is in the closed syllable *kep* |
| *pasta* | *ˈpasta* | stressed a is in a closed syllable and is already short |

**Variations.** Lengthening of final vowels: `V > [+long] / _#`. Lengthening that compensates for a lost consonant: [Compensatory lengthening](cb-other-processes#compensatory-lengthening).

## Reduction

**Overview.** Unstressed vowels lose their distinctive qualities and merge, often into schwa.

**Linguistic explanation.** Unstressed vowels are shorter and articulated with less precision; their targets move toward the centre of the vowel space. When this becomes categorical, the vowel contrasts of unstressed syllables are neutralized.

**Example.** English *photograph* [ˈfoʊtəɡɹæf] and *photography* [fəˈtɒɡɹəfi]: each vowel is full when stressed and [ə] when unstressed.

**Implementation.** Stress is placed first; `UNSTRESSED` selects vowels with neither primary nor secondary stress:

```
stress penult
UNSTRESSED > ə
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *patika* | *pəˈtikə* | both unstressed vowels reduce |
| *kasa* | *ˈkasə* | the final vowel is unstressed |

**Variations.** Reduction in final syllables only: `UNSTRESSED > ə / _#`. Partial reduction to central vowels of the same height: see the next recipe.

## Centralization

**Overview.** Unstressed vowels move to the centre of the vowel space but keep their height.

**Implementation.** Central vowels are [−front, −back]:

```
stress first
UNSTRESSED > [-front, -back]
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *pitepu* | *ˈpitɘpʉ* | e becomes close-mid central ɘ; u becomes close central rounded ʉ; stressed i is unchanged |

## Nasalization

**Overview.** A vowel becomes nasal before a nasal consonant, and the consonant is then lost.

**Linguistic explanation.** The velum lowers during a vowel in anticipation of a following nasal. When the nasal consonant is lost, nasality survives on the vowel and becomes contrastive: a **phonemicization** of a former allophonic property.

**Example.** French *bon* [bɔ̃] ‘good’, *vent* [vɑ̃] ‘wind’; but *bonne* [bɔn], where the nasal consonant was followed by a vowel and survived.

**Implementation.** The first rule nasalizes a vowel before a nasal consonant in the same syllable (one followed by a consonant or by the end of the word); the second deletes the nasal consonant after a nasal vowel:

```
V > [+nasal] / _N!V, _N#
N > 0 / V[+nasal]_
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *bon* | *bõ* | n is final: o nasalizes and n is lost |
| *kanta* | *kãta* | n precedes a consonant |
| *bona* | *bona* | n begins the next syllable |

**Variations.** The syllable feature states “a nasal in the same syllable” directly: `V > [+nasal] / _[+nasal, +coda]`.

## Diphthongization

**Overview.** A monophthong becomes a diphthong.

**Linguistic explanation.** Long or stressed vowels are prone to **breaking**: the vowel’s onset and offset drift apart, producing a sequence of two qualities. The change often affects only stressed syllables, where vowels are longest.

**Example.** Latin stressed *ĕ* and *ŏ* became Spanish *ie* and *ue*: *petra* > *piedra*, *porta* > *puerta*. Unstressed *e* and *o* were unaffected.

**Implementation.** `ˈC*_` is the vowel of a stressed syllable: after the stress mark and any consonants of the onset. The diphthongs are written with glides, so that each remains a single syllable:

```
{e o} > {je we} / ˈC*_
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *ˈpetra* | *ˈpjetra* | e is in the stressed syllable |
| *ˈporta* | *ˈpwerta* | o is stressed |
| *peˈtrina* | *peˈtrina* | e is unstressed |

If stress is not marked in the input, place it first with a `stress` line ([chapter 14](cb-stress)).

## Monophthongization

**Overview.** A diphthong becomes a single vowel.

**Linguistic explanation.** The two components of a diphthong assimilate to each other and merge into a vowel of intermediate quality. Because a diphthong has two moras, the result is usually long.

**Example.** Latin *ae* and *au* became *e* and *o* in most Romance languages (*caelum* > Italian *cielo*, *aurum* > *oro*); Sanskrit *ai*, *au* > *e*, *o*.

**Implementation.** Diphthongs are written as a vowel and a glide (*aj*, *aw*), or with the non-syllabic diacritic (*ai̯*). A two-segment target is replaced by one long vowel:

```
{aj aw} > {eː oː}
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *kajlum* | *keːlum* | aj becomes eː |
| *awrum* | *oːrum* | aw becomes oː |
| *kala* | *kala* | no diphthong |

**Variations.** A short result: `{aj aw} > {e o}`. Coalescence of two separate vowels (a hiatus): [Coalescence](cb-other-processes#coalescence).
