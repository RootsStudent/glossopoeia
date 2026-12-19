# 8. Assimilation

**Assimilation** is a change by which a sound becomes more similar to a nearby sound. It is the most frequent type of sound change, because it reduces the articulatory distance between adjacent segments: the articulators do not need to move as far, or as quickly, from one sound to the next.

## Types of assimilation

Assimilation is classified along three independent dimensions.

| Dimension | Types | Example |
|---|---|---|
| **direction** | **regressive** (anticipatory): a sound becomes like the one that follows it | Latin *in-* + *possibilis* > *impossibilis* |
| | **progressive** (perseverative): a sound becomes like the one that precedes it | English *cat-s* [s] but *dog-s* [z] |
| | **reciprocal**: two sounds influence each other, often fusing | English *don’t you* [ˈdoʊnt͡ʃu] |
| **degree** | **partial**: some features are copied | n > m before p (place only) |
| | **complete** (total): the sound becomes identical to its neighbour | Latin *octo* > Italian *otto* |
| **distance** | **contact**: the sounds are adjacent | all examples in this chapter |
| | **distant**: other sounds intervene | vowel and consonant harmony |

**Assimilation and harmony.** Distant assimilation that has become a systematic property of a language, requiring all vowels (or certain consonants) within a word to agree, is called **harmony**. Harmony differs from contact assimilation in its domain (typically the whole word or a stem with its affixes), in its iterative application through every syllable, and in its frequent morphological role in selecting affix forms. It is treated separately in [chapters 10](cb-vowel-harmony) and [11](cb-consonant-harmony).

## Expressing assimilation: agreement

Assimilation copies a feature value from a trigger to a target. In rules this is written with **agreement**: `=` in place of + or − before a feature, standing for whatever value the trigger has. (Textbooks write the same thing with Greek letters, `[αvoice]`; the `=` form can be typed on any keyboard.)

```
[+obstruent] > [=voice] / _[+obstruent, =voice]
```

reads: an obstruent takes the value of [voice] of a following obstruent. If the following obstruent is [+voice], the target becomes voiced; if it is [−voice], the target becomes voiceless. `[!voice]` would assign the opposite value, as in dissimilation. Each feature written with `=` agrees on its own, so `[=voice, =round]` copies voicing and rounding independently. To tie two *different* features together, put the same lowercase letter before the `=` or `!`: `[x=back, x!front]` gives front the opposite of the trigger’s backness.

Three group names cover several features at once:

| Write | Features copied |
|---|---|
| `[=place]` | every place feature: labial, round, labiodental, coronal, anterior, distributed, dorsal, high, low, front, back, pharyngeal |
| `[=manner]` | sonorant, approximant, continuant, nasal, lateral, strident, delayed release, tap, trill |
| `[=laryngeal]` | voice, spread glottis (aspiration), constricted glottis (glottalization) |

## Regressive assimilation

**Overview.** A sound takes on a feature of the following sound.

**Linguistic explanation.** Regressive assimilation is by far the more common direction, because speech planning anticipates upcoming articulations. The features most often assimilated are voicing (in obstruent clusters) and place (in nasal-plus-consonant clusters).

**Example.** Latin *ad* + *ferō* > *afferō*; Russian *lodka* ‘boat’ [ˈlotkə], with d devoiced before k.

**Implementation.**

```
[+obstruent] > [=voice] / _[+obstruent, =voice]
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *lodka* | *lotka* | d takes the voicelessness of k |
| *akda* | *agda* | k takes the voicing of d |
| *asta* | *asta* | s and t already agree |
| *anta* | *anta* | n is a sonorant, so it is not a target |

## Progressive assimilation

**Overview.** A sound takes on a feature of the preceding sound.

**Example.** The English plural suffix is voiceless after voiceless sounds and voiced after voiced ones: *cats* [kæts], *dogs* [dɒɡz].

**Implementation.** The trigger is written before `_`:

```
[+obstruent] > [=voice] / [+obstruent, =voice]_
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *katz* | *kats* | z follows voiceless t |
| *dogz* | *dogz* | z follows voiced g and is unchanged |
| *atda* | *atta* | d follows voiceless t |

## Reciprocal assimilation and coalescence

**Overview.** Two adjacent sounds merge into a single sound that combines properties of both.

**Linguistic explanation.** In **coalescence**, the gestures of two segments overlap completely. A coronal stop followed by *j* yields a postalveolar affricate, which retains the stop closure of the first segment and the palatal tongue position of the second.

**Example.** English *nature* [ˈneɪt͡ʃə] (from earlier [-tjuːr]); *don’t you* [ˈdoʊnt͡ʃu].

**Implementation.** The target has two parts, a coronal plosive and j. In the change, `1` refers to the first part of the target; `1[+postalveolar, +affricate]` is that sound with the new features. The second part is not mentioned in the change, and is therefore removed:

```
[+coronal, +plosive] j > 1[+postalveolar, +affricate]
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *natja* | *nat͡ʃa* | t and j fuse into voiceless t͡ʃ |
| *adja* | *ad͡ʒa* | d and j fuse into voiced d͡ʒ |
| *naja* | *naja* | no coronal plosive precedes j |

**Variations.** Vowel coalescence with a fixed result: `a i > e`, or `{aj aw} > {eː oː}` for diphthongs (see [Monophthongization](cb-vowels#monophthongization)).

## Voicing assimilation

**Overview.** Obstruent clusters agree in voicing, the last member determining the voicing of the cluster.

**Example.** Russian, Polish and Catalan obstruent clusters agree in voicing with their final member: Russian *vokzal* ‘station’ [vɐɡˈzal].

**Implementation.** `[=laryngeal]` copies voicing together with aspiration and glottalization; use `[=voice]` to copy voicing alone.

```
[+obstruent] > [=laryngeal] / _[+obstruent, =laryngeal]
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *vokzal* | *vogzal* | k takes the voicing of z |
| *abta* | *apta* | b takes the voicelessness of t |
| *akpʰa* | *akʰpʰa* | k takes the aspiration of pʰ |

**Variations.** Restricting the rule to obstruents is essential: with `C` as the target, a nasal before a voiceless stop would also devoice.

## Place assimilation

**Overview.** A consonant takes the place of articulation of the following consonant.

**Implementation.** `[=place]` copies all place features:

```
[+plosive] > [=place] / _[+plosive, =place]
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *akta* | *atta* | k becomes alveolar before t |
| *apka* | *akka* | p becomes velar before k |

Between two plosives, assimilation of place makes them identical: the result is a geminate, so this rule also achieves complete assimilation (see below).

## Nasal assimilation

**Overview.** A nasal takes the place of articulation of the following consonant.

**Linguistic explanation.** Nasal place assimilation is close to universal. A nasal before a stop shares the stop’s oral closure; the velum simply opens for the nasal and closes for the stop, while the oral articulators stay in one position.

**Example.** Latin *in-* + *possibilis* > *impossibilis*; Spanish *un beso* [um ˈbeso]; English *input* [ˈɪmpʊt] in casual speech.

**Implementation.**

```
[+nasal, -syllabic] > [=place] / _[-syllabic, =place]
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *anpa* | *ampa* | n becomes bilabial m before p |
| *amta* | *anta* | m becomes alveolar n before t |
| *anka* | *aŋka* | n becomes velar ŋ before k |
| *anfa* | *aɱfa* | n becomes labiodental ɱ before f |
| *anca* | *aɲca* | n becomes palatal ɲ before c |
| *ana* | *ana* | n precedes a vowel |

**Variations.** Before stops only: `_[+plosive, =place]`. Across a morpheme boundary: [Prefix-conditioned changes](cb-morphophonology#prefix-conditioned-changes).

## Inserting an agreeing consonant

**Overview.** A stop is inserted between a nasal and a following consonant, at the nasal’s place of articulation.

**Linguistic explanation.** In a sequence such as /mr/, the velum closes before the lips open; during that interval the vocal tract is closed at the lips and sealed at the velum, producing a brief [b]. This **excrescent** stop is always homorganic with the nasal.

**Example.** Latin *camera* > French *chambre*; Greek *anēr*, genitive *andros* ‘man’.

**Implementation.** The target is a nasal followed by r. The change writes the nasal (part 1), then the nasal again without nasality, which is the voiced stop at the same place, then r (part 2):

```
N r > 1 1[-nasal] 2
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *kamra* | *kambra* | a bilabial stop appears after m |
| *honra* | *hondra* | an alveolar stop appears after n |
| *hora* | *hora* | no nasal precedes r |

## Complete assimilation

**Overview.** A sound becomes identical to its neighbour.

**Example.** Latin *octo*, *septem* > Italian *otto*, *sette*; Latin *in-* + *legalis* > *illegalis*.

**Implementation.** The target names both sounds; the change writes the second one twice:

```
[+plosive] [+plosive] > 2 2
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *okto* | *otto* | k becomes identical to t |
| *septe* | *sette* | p becomes identical to t |
| *opa* | *opa* | p is not followed by a plosive |

**Variations.** A nasal before a liquid: `n l > 2 2` (*inlegalis* > *illegalis*). Progressive complete assimilation: `l n > 1 1` (Latin *-ln-* > *-ll-*).

## Assimilation across word boundaries

**Overview.** A sound at the end of one word assimilates to the beginning of the next. Assimilation and other changes at word junctures are known as **external sandhi**.

**Example.** Sanskrit *tat* + *ca* > *tac ca*; English *ten pounds* [tem paʊndz].

**Limitations.** The sound changer applies rules to each word separately, and a word boundary is never crossed.

**Implementation.** A phrase can be treated as a single domain by writing it as one string, with `+` at the word junction. Rules apply across `+` as if it were absent unless they mention it:

```
[+nasal, -syllabic] > [=place] / _+[-syllabic, =place]
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *ten+paundz* | *tem+paundz* | n assimilates to p across the boundary |
| *ten+aŋz* | *ten+aŋz* | the next word begins with a vowel |
