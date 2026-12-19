# 24. Intermediate projects

Six projects that combine several rules into a coherent system. They use feature matrices, agreement (`=`), functions and rule ordering, and assume familiarity with Parts II and III.

## Reducing a vowel system to five vowels

**Overview.** A twelve-vowel system with a length contrast is reduced to five short vowels, /i e a o u/.

**Linguistic explanation.** Vowel systems contract through mergers. Each merger removes a contrast; the resulting system depends on which vowels merge with which. Spanish derives its five vowels from the ten of Classical Latin through the loss of length and the merger of qualities.

| Original vowels | Result |
|---|---|
| i ɪ y | i |
| e ɛ ø | e |
| a ɑ | a |
| o ɔ | o |
| u ʊ | u |
| any long vowel | its short counterpart |

**Implementation.** Length is removed first; the second rule maps every vowel outside the target system onto its replacement. Vowels already in the target system are not listed and remain unchanged.

```
[+syllabic, +long] > [-long]
{ɪ ɛ ɑ ɔ ʊ y ø} > {i e a o u i e}
```

**Worked example (constructed forms).**

| Input | Output | |
|---|---|---|
| *pɪt* | *pit* | ɪ merges with i |
| *mɛːra* | *mera* | ɛː is shortened, then merges with e |
| *bɔt* | *bot* | ɔ merges with o |
| *kyːn* | *kin* | yː is shortened, then merges with i |
| *sø* | *se* | ø merges with e |
| *ɑla* | *ala* | ɑ merges with a |
| *tʊk* | *tuk* | ʊ merges with u |

The order matters. The list names short vowels, and a list matches sounds exactly as written; in the opposite order, *mɛːra* would keep its vowel quality and become only *mɛra*.

**Variations.** To preserve length as a contrast, omit the first rule and add the long vowels to the list. To merge front rounded vowels with back rounded ones instead (y > u, ø > o), change their partners in the second list.

## Nasal place assimilation

**Overview.** Every nasal consonant agrees in place with a following consonant.

**Implementation.**

```
[+nasal, -syllabic] > [=place] / _[-syllabic, =place]
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *anba* | *amba* | bilabial before b |
| *imka* | *iŋka* | velar before k |
| *unfa* | *uɱfa* | labiodental before f |
| *amdo* | *ando* | alveolar before d |
| *ana* | *ana* | n precedes a vowel |

The test words should include one consonant at every place of articulation in the language, and one nasal before a vowel. See [Nasal assimilation](cb-assimilation#nasal-assimilation) for the linguistic background.

## Progressive backness harmony

**Overview.** Suffix vowels agree in backness with the root, which is never altered.

**Implementation.** The Turkish-type system of [chapter 10](cb-vowel-harmony#root-controlled-harmony): suffixes are written with front vowels, morpheme boundaries with `+`.

```
class FRONT = {i e y ø}
class BACK = {ɯ a u o}
FRONT > BACK / BACK C* + C* _, +…BACK C* _ @ltr
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *kul+lerin+de* | *kul+larɯn+da* | every suffix vowel follows a back vowel |
| *sel+lerin+de* | *sel+lerin+de* | the root vowel is front |
| *tapa+ki+ler* | *tapa+kɯ+lar* | the root ends in back a |

The test words should include roots of both classes and several suffixes in sequence. Omitting `@ltr` would harmonize only the first suffix; omitting `+` from a test word would prevent harmony in that word.

## A system of intervocalic lenition

**Overview.** Four series weaken between vowels, each by exactly one step.

**Linguistic explanation.** In a lenition chain, every series weakens simultaneously: voiceless stops voice, voiced stops spirantize, voiced fricatives are lost and voiceless fricatives are debuccalized. Comparable systems occurred in Western Romance and Celtic.

| Series | Result |
|---|---|
| voiceless stops | voiced stops |
| voiced stops | voiced fricatives |
| voiced fricatives | ∅ |
| voiceless fricatives | h |

**Implementation.** A function states the rule once; called with two lists, it is applied once for each pair, in order:

```
func lenite(%from, %to):
    %from > %to / V_V

lenite({[+fricative, +voice], [+plosive, +voice], [+plosive, -voice], [+fricative, -voice]}, {0, [+fricative], [+voice], h})
```

The steps are listed from the weakest series to the strongest, so that each call precedes the call that would feed it. A sound changed by one call is therefore not changed again by a later call: the order is counterfeeding ([chapter 18](cb-rule-ordering#counterfeeding)).

**Worked example.**

| Input | Output | |
|---|---|---|
| *apaka* | *abaga* | p and k voice |
| *abada* | *aβaða* | b and d spirantize |
| *asa* | *aha* | s debuccalizes |
| *aza* | *aa* | z is lost |

**Variations.** A language that underwent only the first two steps: `lenite({[+plosive, +voice], [+plosive, -voice]}, {[+fricative], [+voice]})`.

## Final devoicing with regressive voicing assimilation

**Overview.** Final obstruents devoice, and obstruent clusters agree in voicing with their last member.

**Example.** German and Dutch: Dutch *hand* [ɦɑnt], *zakdoek* ‘handkerchief’ [ˈzɑɡduk].

**Implementation.**

```
[+obstruent] > [-voice] / _#
[+obstruent] > [=voice] / _[+obstruent, =voice]
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *bad* | *bat* | final d devoices |
| *gazd* | *gast* | final d devoices; z then agrees with the voiceless t |
| *bad+a* | *bad+a* | d is not final |
| *abtak* | *aptak* | b agrees with the voiceless t |

The order is significant: devoicing first, then assimilation, so that the newly voiceless final consonant determines the voicing of the cluster. The stem of *bad*, *bad+a* now alternates between [t] and [d] ([Stem alternations](cb-morphophonology#stem-alternations)).

**Variations.** Devoicing in every coda: `[+obstruent, +coda] > [-voice]`.

## Cluster simplification

**Overview.** At most two consonants may occur together, and two adjacent plosives must be identical.

**Implementation.** Three repairs, in order:

```
C > 0 / C_C#
[+plosive] > [=place] / _[+plosive, =place]
0 > ə / C_CC
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *kanst* | *kant* | the middle consonant of the final cluster is lost |
| *akpa* | *appa* | k assimilates in place to p |
| *ankla* | *anəkla* | the three-consonant cluster is broken |
| *astra* | *asətra* | the same, although *tr* would be a permissible onset |

The last line shows that the epenthesis rule ignores syllable structure. In a language that permits obstruent–liquid onsets, those clusters can be exempted: `0 > ə / C_CC unless C_[+obstruent]L`.

**Variations.** Deletion instead of epenthesis: `C > 0 / C_C`.
