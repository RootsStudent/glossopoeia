# 13. Other phonological processes

This chapter covers processes that involve glides, vowel sequences and the redistribution of length: glide formation and loss, hiatus resolution, coalescence, compensatory lengthening, breaking and debuccalization.

## Glide formation

**Overview.** A high vowel before another vowel becomes the corresponding glide.

**Linguistic explanation.** Two adjacent vowels in separate syllables (**hiatus**) are commonly avoided. A high vowel before another vowel is easily reduced to a glide, which joins the following syllable: i becomes j, u becomes w, and the number of syllables decreases by one.

**Example.** Latin *pietātem* > Spanish *piedad* [pjeˈðað]; French *lier* [lje] ‘to tie’.

**Implementation.**

```
{i u} > {j w} / _V
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *pia* | *pja* | i precedes a vowel |
| *kuat* | *kwat* | u precedes a vowel |
| *iu* | *ju* | i precedes u; final u is unaffected |
| *pita* | *pita* | i precedes a consonant |

**Variations.** A non-syllabic vowel instead of a glide, preserving the vowel’s exact quality: `[+syllabic, +high] > [-syllabic] / _V` gives *pi̯a*. Glide formation frequently feeds palatalization (`t > t͡ʃ / _j`).

## Glide loss

**Overview.** A glide is lost next to a vowel articulated at the same place.

**Linguistic explanation.** A glide adjacent to a vowel with the same tongue position (j next to i, w next to u) contributes little perceptible transition and is readily lost. Glides are also lost between vowels.

**Implementation.**

```
G > 0 / _[+syllabic, +high]
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *kwu* | *ku* | w precedes the high vowel u |
| *ji* | *i* | j precedes i |
| *wa* | *wa* | a is not high |

`G` is the built-in class of glides. This rule also deletes w before i and j before u; to limit loss to homorganic pairs, write `w > 0 / _u` and `j > 0 / _i`.

**Variations.** Intervocalic glide loss: `j > 0 / V_V` turns *maja* into *maa*, often followed by hiatus resolution.

## Hiatus resolution

**Overview.** A sequence of two vowels is eliminated.

**Linguistic explanation.** Languages resolve hiatus in four principal ways: **elision** (deletion of one vowel), **consonant epenthesis** (insertion of a consonant between them), **glide formation** (above) and **coalescence** (below). Which vowel elision removes varies: Greek and Romance usually delete the first.

**Implementation.** Elision of the first vowel:

```
V > 0 / _V
```

| Input | Output | |
|---|---|---|
| *mea* | *ma* | e precedes a vowel and is lost |
| *kae* | *ke* | a is lost |

Epenthesis of a glottal stop:

```
0 > ʔ / V_V
```

| Input | Output | |
|---|---|---|
| *kaa* | *kaʔa* | ʔ separates the vowels |
| *mea* | *meʔa* | the same |

**Variations.** Elision of the second vowel: `V > 0 / V_`. In a sequence of three vowels, both of the first two satisfy `_V` and both are deleted (*kaoa* > *ka*); restrict the target, or apply the rule with `@ltr`, if that is not intended.

## Coalescence

**Overview.** Two adjacent vowels merge into one vowel combining features of both.

**Linguistic explanation.** In **coalescence**, a low vowel followed by a high one yields a mid vowel, which shares the height of neither but the backness and rounding of the second: a + i > e, a + u > o. The result often retains both moras and is long.

**Example.** Sanskrit sandhi *a* + *i* > *e*, *a* + *u* > *o* (*na* + *iti* > *neti*); Latin *ae*, *au* > Romance *e*, *o*.

**Implementation.** A two-part target is replaced by a single vowel:

```
a i > e
a u > oː
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *kait* | *ket* | a and i coalesce to e |
| *kaut* | *koːt* | a and u coalesce to long oː |
| *kat* | *kat* | no vowel sequence |

**Variations.** Coalescence of a consonant and a glide: [Reciprocal assimilation](cb-assimilation#reciprocal-assimilation-and-coalescence).

## Compensatory lengthening

**Overview.** A vowel lengthens when a following consonant is lost.

**Linguistic explanation.** A coda consonant contributes a mora to its syllable. When it is lost, its mora may be transferred to the preceding vowel, which lengthens: the syllable keeps its weight. This is **compensatory lengthening**.

**Example.** Proto-Indo-European *\*nisdos* > Latin *nīdus* ‘nest’; Proto-Germanic *\*gans* > Old English *gōs* ‘goose’ (through *\*gãːs*).

**Implementation.** The target is a vowel and an obstruent in the coda before another consonant. The change writes only the vowel (part 1), lengthened; the consonant is omitted:

```
V [+coda, -sonorant] > 1[+long] / _C
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *nisdos* | *niːdos* | s closes the first syllable and is lost; i lengthens |
| *akta* | *aːta* | k is lost; a lengthens |
| *asa* | *asa* | s begins the second syllable and is not a coda |

**Variations.** Loss of a nasal before a fricative, as in Germanic: `V n > 1[+long] / _[+fricative]` turns *gans* into *gaːs*.

## Breaking

**Overview.** A front vowel develops into a diphthong before certain consonants.

**Linguistic explanation.** **Breaking** inserts a transitional back or central element between a front vowel and a following consonant with a retracted tongue body, such as a velarized liquid or [x]. The transition becomes the second element of a diphthong.

**Example.** Old English *æ* became *ea* before *r* or *l* followed by a consonant, and before *h*: *\*ærm* > *earm* ‘arm’, *\*ald* > *eald* ‘old’.

**Implementation.** The environment is a list of three sequences, separated by commas:

```
æ > æɑ / _{r C, l C, h}
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *ærm* | *æɑrm* | æ precedes r and a consonant |
| *tæh* | *tæɑh* | æ precedes h |
| *kæra* | *kæra* | r is followed by a vowel |

**Variations.** Breaking of several front vowels: `{æ e i} > {æɑ eo io} / _{r C, l C, h}`.

## Debuccalization

**Overview.** A consonant loses its oral articulation and becomes [h] or [ʔ].

**Linguistic explanation.** **Debuccalization** (from Latin *bucca* ‘mouth’) removes the oral constriction of a consonant while keeping its laryngeal component: a fricative becomes [h], a stop [ʔ]. It is typical of weak positions such as codas and word-final position.

**Example.** Andalusian and Caribbean Spanish *mismo* [ˈmihmo]; Proto-Greek *\*septm̥* > *heptá* ‘seven’; English *cat* [kʰæʔ] in many varieties.

**Implementation.**

```
s > h / _C, #_V
[+plosive, -voice] > [+glottal] / _#
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *mismo* | *mihmo* | s precedes a consonant |
| *septa* | *hepta* | s is word-initial before a vowel |
| *kat* | *kaʔ* | final t becomes ʔ: `[+glottal]` preserves its manner |

**Variations.** Debuccalization of all voiceless fricatives: `[+fricative, -voice] > [+glottal]`. Subsequent loss of h: `h > 0 / _C`.

## Stress-conditioned processes

Many of the processes above are conditioned by stress: unstressed vowels undergo syncope, apocope and reduction; stressed vowels lengthen and diphthongize. These are covered in [chapter 7](cb-syllables) and [chapter 14](cb-stress).
