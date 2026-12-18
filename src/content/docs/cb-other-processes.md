# 13. Other phonological processes

Recipes for processes that don’t fit neatly under assimilation or harmony: glides, hiatus, coalescence, compensatory lengthening, breaking and debuccalization.

## Glide formation

**Goal.** A high vowel before another vowel becomes a glide.

**Background.** **Glide formation** avoids **hiatus** (two vowels in a row) by turning the first into a consonant: Latin *pietatem* > Spanish *piedad* [pje-]; French *lier* [lje].

**Rule.**

```
{i u} > {j w} / _V
```

| Input | Output |
|---|---|
| pia | pja |
| kuat | kwat |
| iu | ju |

**How it works.** The list pairs i with j and u with w; the environment is “before a vowel”. In *iu*, i is before u and becomes j; u is final and stays.

**Variations.** Keep the vowel’s quality and only make it non-syllabic, written with the non-syllabic mark: `[+syllabic, +high] > [-syllabic] / _V` gives *pi̯a*, *ku̯at*. Glide formation is the source of many palatalizations: once j is there, `t > t͡ʃ / _j` can follow.

## Glide deletion

**Goal.** Delete a glide before a vowel of the same quality, or between vowels.

**Background.** A glide next to a vowel made at the same place is hard to hear and easily lost: *wu* > *u* and *ji* > *i* are among the commonest simplifications (English *woman* < Old English *wīfmann*, where the w before a rounded vowel has disappeared in many dialects, [ˈʊmən]). Glides are also lost between vowels.

**Rule.**

```
G > 0 / _[+syllabic, +high]
```

| Input | Output |
|---|---|
| kwu | ku |
| ji | i |
| wa | wa |

**How it works.** `G` is the built-in class of glides. Before a high vowel, the glide is deleted. A full “same place” rule (w before u only, j before i only) is a list: `{w j} > 0 / _{u i}` deletes either glide before either vowel; to pair them, write two rules: `w > 0 / _u` and `j > 0 / _i`.

**Variations.** Between vowels: `j > 0 / V_V` (*maja* > *maa*), often followed by hiatus resolution.

## Hiatus resolution

**Goal.** Repair two adjacent vowels.

**Background.** Languages resolve hiatus in four ways: delete one vowel (**elision**), insert a consonant (**epenthesis**), turn one into a glide (see above), or merge the two (**coalescence**, below). Which vowel is deleted varies: Greek and Romance usually lose the first.

**Rule (elision).**

```
V > 0 / _V
```

| Input | Output |
|---|---|
| mea | ma |
| kae | ke |

**Rule (consonant epenthesis).**

```
0 > ʔ / V_V
```

| Input | Output |
|---|---|
| kaa | kaʔa |
| mea | meʔa |

**How it works.** Elision deletes a vowel before another vowel, keeping the second. Epenthesis inserts a glottal stop between them. The second vowel can be kept instead with `V > 0 / V_`.

**Mistakes.** In a sequence of three vowels, both of the first two match `_V` and both are deleted at once: *kaoa* > *ka*. If that’s too much, limit the target (`[+high] > 0 / _V`) or use `@ltr`.

## Coalescence

**Goal.** Two adjacent vowels merge into one with features of both.

**Background.** a + i > e, a + u > o: the result is mid like a mixture of low and high, front or back like the second vowel. Latin *ae*, *au* > Romance *e*, *o*; Sanskrit sandhi *a + i* > *e*.

**Rule.**

```
a i > e
a u > oː
```

| Input | Output |
|---|---|
| kait | ket |
| kaut | koːt |

**How it works.** A two-part target (a, then i) is replaced by one sound. The second rule shows a long result, which keeps the two moras of the original sequence.

**See also.** Consonant coalescence (t + j > t͡ʃ): [Reciprocal assimilation and coalescence](cb-assimilation#reciprocal-assimilation-and-coalescence).

## Compensatory lengthening

**Goal.** A vowel lengthens when the consonant after it is lost.

**Background.** When a coda consonant disappears, the vowel before it often lengthens, keeping the syllable heavy: Proto-Indo-European *\*nisdos* > Latin *nīdus*; Old English *gōs* ‘goose’ from Proto-Germanic *\*gans*.

**Rule.**

```
V [+coda, -sonorant] > 1[+long] / _C
```

| Input | Output |
|---|---|
| nisdos | niːdos |
| akta | aːta |
| asa | asa |

**How it works.** The target is a vowel and an obstruent at the end of its syllable (`+coda`), before another consonant. The change writes only part 1, the vowel, lengthened: the consonant is gone and its mora moves to the vowel. In *asa*, s begins the second syllable, so nothing happens.

**Variations.** Only s: `V s > 1[+long] / _C`. The Germanic nasal loss: `V n > 1[+long] / _[+fricative]` turns *gans* into *gaːs*.

## Vowel breaking

**Goal.** A front vowel becomes a diphthong before certain consonants.

**Background.** **Breaking** inserts a glide or vowel between a front vowel and a following “dark” consonant, anticipating its back articulation. Old English *æ* > *ea* before *r* or *l* + consonant and before *h*: *ærm* > *earm* ‘arm’, *ald* > *eald*.

**Rule.**

```
æ > æɑ / _{r C, l C, h}
```

| Input | Output |
|---|---|
| ærm | æɑrm |
| tæh | tæɑh |
| kæra | kæra |

**How it works.** The environment list has three items, separated by commas: r and a consonant, l and a consonant, or h. Items can be sequences, so `r C` is r followed by any consonant. In *kæra*, r is followed by a vowel.

**Variations.** Breaking of several vowels at once: `{æ e i} > {æɑ eo io} / _{r C, l C, h}`.

## Debuccalization

**Goal.** A consonant loses its oral place and becomes h or ʔ.

**Background.** **Debuccalization** (from Latin *bucca* ‘mouth’) is the loss of oral articulation: Spanish dialects *s* > *h* before a consonant (*mismo* [ˈmihmo]); Proto-Greek *\*s-* > *h-* (*\*septm̥* > *hepta*); final stops > ʔ in English *cat* [kʰæʔ].

**Rule.**

```
s > h / _C, #_V
[+plosive, -voice] > [+glottal] / _#
```

| Input | Output |
|---|---|
| mismo | mihmo |
| septa | hepta |
| kat | kaʔ |

**How it works.** The first rule debuccalizes s before a consonant or at the start of the word before a vowel. The second moves final voiceless plosives to the glottal place: `[+glottal]` keeps the manner, so a plosive becomes the glottal stop ʔ.

**Variations.** Lose the h afterwards: `h > 0 / _C`. Glottal replacement of fricatives: `[+fricative, -voice] > [+glottal]` (f, s, x > h).

## Deletion and insertion conditioned by stress

Stress protects vowels and makes unstressed ones vulnerable. Syncope, apocope and aphaeresis of unstressed vowels are in [chapter 7](cb-syllables); placing stress and the full set of stress-conditioned changes are in [chapter 14](cb-stress). The pattern is always the same: place stress first with a `stress` line, then refer to `UNSTRESSED` or `[+stress]`:

```
stress penult
UNSTRESSED > 0 / #_C
```

| Input | Output |
|---|---|
| amenda | ˈmenda |
