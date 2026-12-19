# 16. Morphophonology

**Morphophonology** studies the interaction of phonology with word structure: how the form of a morpheme varies with its phonological and morphological context. A **morpheme** may have several forms, its **allomorphs** (English plural /-s/, /-z/, /-əz/), and a stem may **alternate** between forms in its paradigm (*knife*, *knives*).

Two kinds of variation must be distinguished:

| | Phonologically conditioned | Morphologically conditioned |
|---|---|---|
| determined by | the surrounding sounds | particular morphemes or grammatical categories |
| example | English plural *-s* after voiceless sounds, *-z* after voiced ones | English *-en* in *oxen*, only with certain nouns |
| expressed by | an ordinary phonological rule | a rule restricted to named morphemes, or a lexical listing |

Most alternations originate as regular sound changes. A sound change applies to words in all their forms; when it affects some forms of a paradigm and not others, the result is an alternation. German final devoicing applied to every word-final obstruent, and thereby created the alternation of [t] in *Rad* with [d] in *Rades*.

## Morpheme boundaries

The sound changer has no knowledge of morphological categories, but it recognizes **morpheme boundaries**, written `+` inside a word: *kat+i*, *in+possibilis*, *ev+ler+de*.

- Rules apply across `+` as if it were absent, unless they mention it. Historical sound change is largely blind to morphological structure, and this behaviour reflects that.
- A rule that mentions `+` requires a boundary at that position, which restricts it to morpheme junctions.
- The boundary is preserved in the output. `write + > 0` omits it from the spelled form.

```
t > d / _+V
```

| Input | Output | |
|---|---|---|
| *kat+a* | *kad+a* | t is followed by a boundary and a vowel |
| *kata* | *kata* | there is no boundary after t |

Writing words with boundaries corresponds to working with **underlying forms**: the stem and affixes in a constant shape, from which the rules derive the surface form.

## Changes at morpheme boundaries

**Overview.** Vowel hiatus at a stem–suffix junction is resolved by elision of the stem-final vowel.

**Linguistic explanation.** Vowel sequences arise chiefly when a vowel-final stem is followed by a vowel-initial suffix, and repairs are often confined to that position.

**Example.** Spanish *casa* + *-ita* > *casita* ‘little house’.

**Implementation.**

```
V > 0 / _+V
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *kasa+ita* | *kas+ita* | the stem-final a precedes a vowel-initial suffix |
| *kasa+s* | *kasa+s* | the suffix begins with a consonant |

**Variations.** Insertion of a glide instead: `0 > j / V+_V` gives *kasa+jita*.

## Prefix-conditioned changes

**Overview.** The final consonant of a prefix assimilates to the initial consonant of the stem.

**Example.** The Latin negative prefix *in-* appears as *im-* before labials (*impossibilis*), as [iŋ-] before velars, and with complete assimilation before liquids (*illegalis*, *irregularis*).

**Implementation.** One rule for place assimilation across the boundary, and one each for complete assimilation before l and r:

```
[+nasal, -syllabic] > [=place] / _+[-syllabic, =place]
n > l / _+l
n > r / _+r
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *in+possibilis* | *im+possibilis* | n becomes bilabial before p |
| *in+kapabilis* | *iŋ+kapabilis* | n becomes velar before k |
| *in+legalis* | *il+legalis* | n becomes l before l |
| *in+regularis* | *ir+regularis* | n becomes r before r |
| *in+ers* | *in+ers* | the stem begins with a vowel |

**Variations.** Voicing of a stem-initial obstruent after a nasal prefix, as in many Bantu languages:

```
[+obstruent] > [+voice] / N+_
```

| Input | Output | |
|---|---|---|
| *n+tala* | *n+dala* | t follows the nasal prefix |
| *m+pasa* | *m+basa* | p follows the nasal prefix |

## Suffix-conditioned changes

**Overview.** A stem-final consonant changes before a particular suffix.

**Example.** Italian *amico* ‘friend’, plural *amici* [aˈmit͡ʃi]: the velar is palatalized before the plural suffix *-i*. The Slavic first palatalization produced similar alternations (Russian *ruka* ‘hand’, *ručka* ‘little hand’).

**Implementation.** Requiring the boundary restricts palatalization to the stem–suffix junction:

```
k > t͡ʃ / _+i
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *amik+i* | *amit͡ʃ+i* | k is followed by the boundary and the suffix *-i* |
| *amik+o* | *amik+o* | the suffix vowel is o |
| *kiko* | *kiko* | k before i, but within a morpheme |

As a historical change, palatalization would apply within morphemes as well; requiring `+` models a later stage at which the alternation has become **morphologized**, active only at morpheme boundaries.

## Stem alternations

**Overview.** A regular sound change affects a stem in some forms of its paradigm and not in others, creating an alternation.

**Example.** German *Rad* [ʁaːt] ‘wheel’, genitive *Rades* [ˈʁaːdəs]: final devoicing affects the stem-final consonant only when it is word-final. The stem /ʁaːd/ alternates between [ʁaːt] and [ʁaːd-].

**Implementation.** The rule is purely phonological; the alternation appears when the same stem is tested in different forms:

```
[+obstruent] > [-voice] / _#
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *raːd* | *raːt* | the stem-final d is word-final |
| *raːd+es* | *raːd+es* | d is followed by a suffix |
| *raːt+es* | *raːt+es* | a stem with original t keeps it |

*raːd* and *raːt* are identical in the uninflected form and distinct in the inflected one: final devoicing has **neutralized** the voicing contrast in final position.

**Variations.** English *knife* : *knives* reflects Old English voicing of fricatives between voiced sounds, which applied in the plural (*cnīfas*) but not in the singular (*cnīf*). The rule `f > v / V_V`, applied to *knif* and *knif+as*, reproduces the alternation.

## Allomorphy

**Overview.** The allomorphs of an affix are derived from a single underlying form.

**Example.** The English plural suffix is [z] after voiced sounds (*dogs*), [s] after voiceless sounds (*cats*), and [əz] after sibilants (*buses*, *churches*). All three can be derived from underlying /-z/.

**Implementation.** Two rules, in this order: insertion of schwa between a sibilant and the suffix, then devoicing of the suffix after a voiceless sound:

```
0 > ə / [+sibilant]+_z
z > s / [-voice]+_
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *kæt+z* | *kæt+s* | z follows voiceless t and devoices |
| *dɔg+z* | *dɔg+z* | z follows voiced g |
| *bʌs+z* | *bʌs+əz* | ə is inserted after the sibilant s; z now follows a vowel and stays voiced |
| *t͡ʃɝt͡ʃ+z* | *t͡ʃɝt͡ʃ+əz* | t͡ʃ is a sibilant |

The order is essential. With devoicing first, *bʌs+z* would become *bʌs+s*, and the insertion rule, which requires z, would no longer apply: the insertion **bleeds** the devoicing, and must precede it ([chapter 18](cb-rule-ordering)).

**See also.** Vowel harmony is a major source of allomorphy: Turkish *-ler*/*-lar*, *-i*/*-ɯ*/*-y*/*-u* ([chapter 10](cb-vowel-harmony#a-complete-system-turkish)).

## Morphologically conditioned rules

**Overview.** A change applies only in the presence of a particular affix.

**Implementation.** The affix is named in the environment. Here e is raised in the syllable before the suffix *-n*:

```
e > i / _C*+n#
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *ber+n* | *bir+n* | the suffix is *-n* |
| *ber+s* | *ber+s* | the suffix is *-s* |

**Limitations.** Rules cannot refer to grammatical categories (plural, past tense, noun) or distinguish two affixes with identical form. For paradigms in a dictionary, [inflection tables](inflection-tables) describe the morphology; sound changes derive the stems.

## Analogy and exceptions

Paradigms are often regularized after a sound change by **analogy**: a form is rebuilt on the model of related forms, undoing the effect of the change. English *roofs* (rather than *\*rooves*) is analogical, while *hooves* preserves the regular outcome of fricative voicing.

Analogy is not a sound change and does not apply regularly. It can be represented in three ways:

1. An exception naming the word: `f > v / V_V unless #ruː_` prevents voicing in *ruːf+as* while *huːf+as* becomes *huːv+as* ([Changing a single word](cb-complex-environments#changing-a-single-word)).
2. Separate test words for different forms, compared directly.
3. Editing the derived dictionary entry; the edit is recorded in the entry’s history.

**Limitations.** Dictionary headwords do not contain morpheme boundaries, so rules that require `+` apply only to forms written with boundaries, such as paradigms entered as test words.
