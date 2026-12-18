# 9. Dissimilation

**Dissimilation** is the opposite of assimilation: a sound becomes *less* like a similar sound nearby. It usually affects sounds that are hard to produce twice in a short span (two r’s, two l’s, two aspirates), and it often happens at a distance, across several syllables. Dissimilation is more sporadic than assimilation in real languages, but where it is regular it is written the same way.

The key tool is `…` (anything in between), which lets the environment reach across the word.

## Consonant dissimilation

**Goal.** Change the second of two liquids.

**Background.** Latin suffix *-alis* became *-aris* after a stem containing l: *lunaris*, *militaris* (not *\*lunalis*), but *natalis*. Spanish *árbol* from Latin *arbor* is the reverse, r…r > r…l.

**Sounds.** l, r.

**Rule.**

```
l > r / l…_
```

| Input | Output |
|---|---|
| lunalis | lunaris |
| militalis | militaris |
| natalis | natalis |

**How it works.** `l…_`: an l anywhere earlier in the word, then the target l. The first l is never a target, because nothing earlier matches. In *natalis* there is only one l.

**Mistakes.** `l > r / l_` only dissimilates adjacent l’s, which almost never occur. Without `…` the rule does nothing.

**Variations.** r…r > r…l: `r > l / r…_` (*arbor* > *arbol*). The first of the two changes instead (anticipatory dissimilation): `r > l / _…r` (Latin *peregrinus* > Italian *pellegrino*).

## Dissimilation of aspiration: Grassmann’s law

**Goal.** Remove the first of two aspirated stops in a word.

**Background.** In Sanskrit and Greek, an aspirated stop lost its aspiration when another aspirate followed in the same root: Greek *thriks* ‘hair’, genitive *trikhos* (from *\*thrikhos*); Sanskrit reduplication *bʰa-bʰūva* > *ba-bʰūva*.

**Rule.**

```
[+obstruent, +spread] > [-spread] / _…[+spread]
```

| Input | Output |
|---|---|
| tʰrikʰos | trikʰos |
| bʰabʰuːva | babʰuːva |
| tʰriks | tʰriks |

**How it works.** `[+spread]` is aspiration. The target is an aspirated obstruent with another aspirated sound anywhere later in the word; it loses its aspiration. The last aspirate has no aspirate after it, so it keeps its.

**Mistakes.** Writing the trigger as `[+obstruent, +spread]` too is more exact if your language has h, which is [+spread]: otherwise *tʰaha* would dissimilate.

## Vowel dissimilation

**Goal.** Lower the first of two identical high vowels.

**Background.** Latin *vīcīnus* ‘neighbour’ > Spanish *vecino*, French *voisin*: the first of two i’s became e.

**Rule.**

```
i > e / _C*i
```

| Input | Output |
|---|---|
| vikinus | vekinus |
| finis | fenis |
| kasa | kasa |

**How it works.** `_C*i`: before any number of consonants and an i, which is “the vowel of the next syllable is also i”.

**Variations.** Any two high vowels with the same backness: `[+syllabic, +high] > [-high] / _C*[+syllabic, +high]`.

## Dissimilation across syllables

**Goal.** Remove nasality from a nasal that follows a nasal in the preceding syllable.

**Background.** **Meinhof’s rule** in several Bantu languages turns a nasal + voiced stop into a plain nasal or an oral stop when the next syllable also contains a nasal. A simplified version: a nasal consonant becomes the oral stop at the same place when the preceding syllable begins with a nasal.

**Rule.** There are two ways to write this, and they give different results.

```
[+nasal, -syllabic] > [-nasal, -sonorant] / N…_
```

| Input | Output |
|---|---|
| manana | madada |
| nima | niba |
| kana | kana |

`N…_`: a nasal consonant with another nasal consonant **anywhere** before it. All matches are found in the word as it was before the rule, so in *manana* both n’s match (each has m before it), and both change.

```
[+nasal, -syllabic] > [-nasal, -sonorant] / N V _ @ltr
```

| Input | Output |
|---|---|
| manana | madana |
| kanamana | kanabana |
| nima | niba |

`N V _`: a nasal in the **immediately preceding syllable** (a nasal, a vowel, then the target). `@ltr` applies the rule from left to right, and each change is visible to the next match. In *manana*, the first n follows *ma* and becomes d; the second n now follows *da*, not a nasal syllable, so it stays. This gives the alternating pattern that distant dissimilation typically shows.

**How it works.** `[-nasal, -sonorant]` turns a nasal into the oral stop at the same place (n > d, m > b): a nasal is a sonorant, so making it a plosive needs `-sonorant` too.

**Mistakes.** Using `…` when the trigger should be local. `…` reaches across the whole word.

**Variations.** The first of the two changes instead: `[+nasal, -syllabic] > [-nasal, -sonorant] / _V N`.

## Avoiding repeated articulatory features

**Goal.** Prevent two labials in the same word.

**Background.** Many languages restrict two consonants with the same place in a root (the **Obligatory Contour Principle**): Arabic roots avoid two labials, Proto-Indo-European roots avoid *\*b…b*. As a historical change, one of the two shifts place.

**Rule.**

```
[+bilabial] > [+alveolar] / [+bilabial]…_
```

| Input | Output |
|---|---|
| paba | pada |
| mapa | mata |
| pata | pata |

**How it works.** A bilabial after another bilabial anywhere earlier moves to the alveolar place, keeping its manner and voicing: b > d, p > t.

**Variations.** As a restriction on new words rather than a change, see [chapter 15](cb-phonotactics#repairing-illegal-sound-sequences).
