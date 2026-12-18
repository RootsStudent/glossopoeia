# 14. Stress, weight and tone

Prosody governs much of a language’s segmental history: stressed vowels lengthen and diphthongize, unstressed vowels reduce and disappear, and the position of stress depends in many languages on syllable weight. This chapter explains how stress, weight and tone are represented and gives recipes for placing stress and for changes that depend on it.

## Representation

Stress is written in words with ˈ (primary) and ˌ (secondary) before the stressed syllable: *ˌpataˈkama*. Every vowel carries the corresponding features, which rules can match and change like any other features:

| Feature | Class | Meaning |
|---|---|---|
| `[+stress]` | `STRESSED` | primary stress |
| `[+secondary]` | `SECONDARY` | secondary stress |
| `[-stress, -secondary]` | `UNSTRESSED` | no stress |
| `[+heavy]` | `HEAVY` | the vowel’s syllable is heavy (two moras) |
| `[-heavy]` | `LIGHT` | the vowel’s syllable is light (one mora) |

Consonants carry no stress values. Stress marks are ignored when rules are matched (`t > d / V_V` applies to *aˈta*) unless a rule refers to them explicitly.

## Syllable weight and the mora

The **mora** is the unit of syllable weight. A short vowel contributes one mora, and a long vowel or diphthong two; a syllable with two moras is **heavy**. Whether a coda consonant contributes a mora differs between languages: in Latin and Arabic it does, so a closed syllable is heavy; in other languages only vowel length counts.

The `weight` statement sets this parameter for the rules that follow it:

| Statement | Heavy syllables |
|---|---|
| `weight long` (default) | syllables with a long vowel or a diphthong |
| `weight coda` | those, and every closed syllable |

## Fixed stress

**Overview.** Stress falls on a fixed syllable, counted from the beginning or end of the word.

**Example.** Finnish and Czech stress the first syllable, Polish the penultimate, French the last.

**Implementation.** A `stress` statement assigns primary stress to every word:

```
stress penult
```

| Statement | Stressed syllable |
|---|---|
| `stress first` | the first |
| `stress second` | the second |
| `stress last` | the last |
| `stress penult` | the penultimate |
| `stress antepenult` | the antepenultimate |
| `stress penult unless stressed` | the penultimate, except in words already carrying primary stress |
| `stress clear` | none: existing primary stress is removed |

**Worked example.**

| Input | Output | |
|---|---|---|
| *pataka* | *paˈtaka* | three syllables; the second is the penult |
| *kasa* | *ˈkasa* | two syllables; the first is the penult |
| *ka* | *ˈka* | a monosyllable is stressed on its only syllable |

A word with fewer syllables than the position requires is stressed on the nearest syllable. The stress mark is placed before the onset of the stressed syllable.

## Weight-sensitive stress

**Overview.** The position of stress depends on the weight of particular syllables.

**Linguistic explanation.** In **quantity-sensitive** stress systems, heavy syllables attract stress. The Latin rule is the classic case: stress falls on the penult if it is heavy, and otherwise on the antepenult.

**Example.** Latin *aˈmīcus* ‘friend’ (penult with a long vowel), *ˈdominus* ‘lord’ (light penult), *feˈnestra* ‘window’ (penult closed by s).

**Implementation.** Choices separated by `else` are tried in order:

```
weight coda
stress penult if heavy else antepenult
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *amiːkus* | *aˈmiːkus* | the penult has a long vowel |
| *dominus* | *ˈdominus* | the penult *mi* is light: the antepenult is stressed |
| *fenestra* | *feˈnestra* | the penult *nes* is closed, and heavy under `weight coda` |
| *kanis* | *ˈkanis* | in a two-syllable word the penult is the first syllable |

**Variations.**

| Statement | Stressed syllable |
|---|---|
| `stress last if heavy else penult` | the last syllable if heavy, otherwise the penult |
| `stress last heavy else first` | the rightmost heavy syllable; the first if there is none |
| `stress first heavy else last` | the leftmost heavy syllable; the last if there is none |

`if heavy` tests the syllable in the named position; `heavy` alone (with `first` or `last`) searches the word for a heavy syllable.

## Secondary stress

**Overview.** Syllables other than the main stressed one receive a weaker, secondary stress.

**Linguistic explanation.** In long words, many languages place secondary stresses rhythmically, on alternate syllables counted from the main stress, producing a regular alternation of strong and weak syllables (feet).

**Implementation.** Secondary stress is placed relative to the primary stress, so it follows a `stress` statement:

```
stress penult
stress secondary alternate
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *patakamanila* | *ˌpataˌkamaˈnila* | every second syllable to the left of the primary stress |
| *patakamanilaso* | *paˌtakaˌmaniˈlaso* | the same, counting from *la* |

| Statement | Secondary stress |
|---|---|
| `stress secondary alternate` | every second syllable from the primary stress, in both directions |
| `stress secondary alternate left` / `right` | the same, on one side only |
| `stress secondary first` | the first syllable, unless it is adjacent to the primary stress |
| `stress secondary last` | the last syllable, unless it is adjacent to the primary stress |
| `stress secondary heavy` | every heavy syllable without primary stress |
| `stress secondary clear` | none |

## Changes in stressed syllables

**Overview.** A change applies only to stressed vowels.

**Example.** Spanish diphthongization affected only stressed *ĕ* and *ŏ*: *ˈpetra* > *ˈpiedra*, but unstressed *e* in *petrīna* remained.

**Implementation.** `ˈC*_` identifies the nucleus of the stressed syllable: the target follows the stress mark and any onset consonants. For vowel targets, the class `STRESSED` or the feature `[+stress]` serves the same purpose.

```
stress penult
{e o} > {je we} / ˈC*_
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *petra* | *ˈpjetra* | e is in the stressed syllable |
| *porta* | *ˈpwerta* | o is stressed |
| *petrina* | *peˈtrina* | e is unstressed |

## Reduction of unstressed vowels

**Overview.** Vowels without stress are reduced to schwa.

```
stress penult
UNSTRESSED > ə
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *patika* | *pəˈtikə* | both unstressed vowels reduce |
| *ˌkalaˈmata* | *ˌkaləˈmatə* | the vowel with secondary stress is not reduced |

`UNSTRESSED` excludes vowels with secondary stress; `[-stress]` would include them.

## Stress-conditioned deletion

**Overview.** Unstressed vowels adjacent to the stressed syllable are lost.

**Linguistic explanation.** The **post-tonic** vowel (immediately after the stress) and the **pretonic** vowel (immediately before it) are the shortest in many languages, and the most frequently syncopated.

**Example.** Latin *ˈcalidus* > *ˈcaldus*; *ˈoculus* > *ˈoclus*.

**Implementation.** The environment `ˈC*VC_CV` identifies the post-tonic vowel: a stress mark, the stressed syllable (onset and vowel), one consonant, the target, then a consonant and a vowel:

```
stress antepenult
UNSTRESSED > 0 / ˈC*VC_CV
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *kalidus* | *ˈkaldus* | i follows the stressed syllable *ka* |
| *okulus* | *ˈoklus* | u follows *o* |
| *amikus* | *ˈamkus* | i follows *a* |

**Variations.** The pretonic vowel: `UNSTRESSED > 0 / VC_ˈCV` (the stress mark stands before the consonant of the stressed syllable). Syncope of any unstressed medial vowel: [Syncope](cb-syllables#syncope).

## Stress-conditioned lengthening

**Overview.** Stressed vowels in open syllables lengthen.

```
stress penult
OPEN[+stress] > [+long]
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *nama* | *ˈnaːma* | the stressed syllable *na* is open |
| *pasta* | *ˈpasta* | the stressed syllable *pas* is closed |

## Stress shift

**Overview.** The position of stress changes, and later changes apply to the new position.

**Example.** Proto-Germanic fixed stress on the first syllable; vowels that had been stressed in later syllables weakened and were eventually lost.

**Implementation.** A `stress` statement replaces the existing primary stress. Changing the feature `[+stress]` on a particular vowel moves the stress to that vowel:

```
stress first
UNSTRESSED > ə / _C*#
```

| Input | Output | |
|---|---|---|
| *paˈtakan* | *ˈpatakən* | stress moves to the first syllable; the final vowel, now unstressed, reduces |

```
V > [+stress] / _C*#
```

| Input | Output | |
|---|---|---|
| *ˈpataka* | *pataˈka* | the last vowel receives primary stress, which is removed elsewhere |

`[+secondary] > [+stress]` promotes secondary stress to primary; `STRESSED > [+secondary]` demotes primary stress.

**Rule order.** A change conditioned by stress sees the stress present when it applies. Changes placed before a stress shift operate on the old stress; changes placed after it, on the new ([chapter 18](cb-rule-ordering)).

## Tone

Tone is represented by diacritics on the vowel, each of which corresponds to a feature:

| Mark | Feature |
|---|---|
| á | `[+hightone]` |
| ā | `[+midtone]` |
| à | `[+lowtone]` |
| ǎ | `[+rising]` |
| â | `[+falling]` |

A vowel carries one tone; assigning a new tone removes the previous one.

### Tonogenesis

**Overview.** Tone contrasts arise from a consonant voicing contrast.

**Linguistic explanation.** Voiced obstruents lower the fundamental frequency of a following vowel; voiceless ones raise it. When the voicing contrast is lost, the pitch difference remains as the only distinction and becomes phonemic tone. This **tonogenesis** produced the tone systems of Vietnamese, the Chinese languages and many other languages of mainland Southeast Asia.

**Implementation.**

```
V > [+lowtone] / [+obstruent, +voice]_
V > [+hightone] / [+obstruent, -voice]_
[+obstruent] > [-voice]
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *ba* | *pà* | low tone after voiced b, then devoicing |
| *pa* | *pá* | high tone after voiceless p |

The two words, formerly distinguished by voicing, are now distinguished by tone.

### Tone spreading

**Overview.** A tone extends to following toneless vowels.

```
V[-hightone, -lowtone, -midtone] > [+hightone] / [+hightone]C*_ @ltr
```

| Input | Output | |
|---|---|---|
| *mákata* | *mákátá* | the high tone of *má* spreads through the word |

### Contour formation

**Overview.** A sequence of tones combines into a contour tone.

```
V[+hightone] > [+rising] / [+lowtone]C_
```

| Input | Output | |
|---|---|---|
| *màná* | *mànǎ* | high tone after low tone becomes rising |

**Limitations.** Tone is a property of the vowel; there is no separate tonal tier, so floating tones, tonal downstep and tone association rules cannot be expressed directly. Extra-high and extra-low marks (ő, ȁ), other contours and tone letters (˥ ˦ ˧ ˨ ˩) are preserved and matched as written, without features.
