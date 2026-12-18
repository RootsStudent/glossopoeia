# 5. Consonant changes

This chapter covers changes to individual consonants: substitution, loss and insertion, and changes of voicing, place and manner of articulation. Processes in which a consonant changes under the influence of a neighbour are introduced here and developed in [chapter 8](cb-assimilation).

## Substitution

**Overview.** One consonant, or a series of consonants, is replaced by another.

**Linguistic explanation.** Unconditioned substitutions typically affect a whole series of sounds that share a feature, so that the system of contrasts is preserved while its phonetic realization shifts.

**Example.** In Proto-Germanic, the Proto-Indo-European voiceless stops *\*p \*t \*k* became the fricatives *f θ x* (written *h*): compare Latin *pater*, *tres*, *cornu* with English *father*, *three*, *horn*. Stops preceded by *s* were not affected (*stand*, *fisk*).

**Implementation.** A list before the arrow is paired item by item with the list after it, and the exception excludes stops after *s*:

```
{p t k} > {f θ x} unless s_
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *pater* | *faθer* | both stops become fricatives |
| *spata* | *spaθa* | p follows s and is excepted; t does not |

**Variations.** The same change stated with features, without listing the sounds: `[+plosive, -voice] > [+fricative] unless s_`. A list is preferable when the correspondences are irregular (for instance *k > h*), features when they follow a single phonetic dimension.

## Loss

**Overview.** A consonant disappears.

**Linguistic explanation.** Consonants are lost most often in weak positions: word-finally, in syllable codas, and between vowels. Laryngeals (/h/, /ʔ/) are lost readily in any position because they have no oral articulation.

**Example.** Latin lost final *-m* early (*rosam* > *rosa*) and *h* in all positions (*habere* > Italian *avere*).

**Implementation.** `0` after the arrow denotes deletion.

```
m > 0 / _#
h > 0
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *rosam* | *rosa* | final m is lost |
| *habere* | *abere* | h is lost in every position |
| *amare* | *amare* | m is not final |

**Variations.** Loss of every syllable-final consonant: `CODA > 0` ([Coda deletion](cb-syllables#coda-deletion)). Loss between vowels: `[+fricative, +voice] > 0 / V_V`.

## Insertion

**Overview.** A consonant appears where there was none.

**Linguistic explanation.** The commonest inserted consonants are **excrescent stops**, which arise between a nasal and a following consonant when the velum closes before the oral articulators move: the transition is heard as a stop at the nasal’s place of articulation.

**Example.** Latin *camera* > French *chambre*; Old English *þunor* > *thunder*; Greek *anr-* > *andr-* ‘man’.

**Implementation.** `0` before the arrow denotes insertion. The environment states where the new sound appears, so an insertion always has one.

```
0 > b / m_r
0 > d / n_r
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *kamra* | *kambra* | b is inserted between m and r |
| *honra* | *hondra* | d is inserted between n and r |
| *kanra* | *kandra* | n is followed by r |
| *kara* | *kara* | no nasal precedes r |

**Variations.** A single rule that inserts a stop agreeing with the nasal: [Inserting an agreeing consonant](cb-assimilation#inserting-an-agreeing-consonant).

## Voicing

**Overview.** Voiceless obstruents become voiced between vowels.

**Linguistic explanation.** Vowels are voiced, and maintaining vocal fold vibration through a short consonant between them is easier than interrupting it. Intervocalic voicing is often the first step of lenition (see [Lenition](#lenition)).

**Example.** Western Romance: Latin *lacum*, *vitam*, *sapere* > Spanish *lago*, *vida*, *saber*.

**Implementation.** A feature matrix selects every voiceless obstruent, and `[+voice]` changes only voicing:

```
[+obstruent, -voice] > [+voice] / V_V
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *lakum* | *lagum* | k is intervocalic |
| *vita* | *vida* | t is intervocalic |
| *asa* | *aza* | s, a fricative, is also an obstruent |
| *akta* | *akta* | neither k nor t is between vowels |

**Variations.** Plosives only: `[+plosive, -voice]`. Western Romance also voiced stops before liquids (*petra* > *piedra*): add an optional liquid, `/ V_(L)V`.

## Devoicing

**Overview.** Voiced obstruents become voiceless, typically word-finally.

**Linguistic explanation.** Voicing an obstruent requires air to flow through the glottis while the oral tract is closed or narrowed. At the end of an utterance airflow diminishes, and voicing is lost. **Final devoicing** neutralizes the voicing contrast in final position.

**Example.** German *Rad* ‘wheel’ and *Rat* ‘advice’ are both [ʁaːt]; compare the plural *Räder* with [d]. The same process occurred in Dutch, Russian, Polish, Turkish and Catalan.

**Implementation.**

```
[+obstruent] > [-voice] / _#
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *rad* | *rat* | final d devoices |
| *raz* | *ras* | final z devoices |
| *arm* | *arm* | m is a sonorant |
| *rada* | *rada* | d is not final |

**Variations.** Devoicing at the end of every syllable, as in German: `[+obstruent, +coda] > [-voice]`. Devoicing before any voiceless consonant is assimilation: see [Voicing assimilation](cb-assimilation#voicing-assimilation).

## Change of place of articulation

**Overview.** A consonant moves to a different place of articulation, keeping its manner and voicing.

**Linguistic explanation.** Changes of place are usually conditioned by a neighbouring sound: velars are fronted before front vowels, coronals are retracted next to back vowels or retroflex sounds. Unconditioned shifts of place also occur, such as the change of dental fricatives to alveolar ones.

**Implementation.** Every place of articulation is available as a feature. Before the arrow, `[+velar]` selects all velar consonants; after it, `[+palatal]` moves the target to the palatal place:

```
[+velar] > [+palatal] / _[+front]
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *kiga* | *ciga* | k precedes the front vowel i |
| *ŋe* | *ɲe* | the velar nasal becomes palatal |
| *kaga* | *kaga* | neither velar precedes a front vowel |

The available places are `bilabial`, `labiodental`, `dental`, `alveolar`, `postalveolar`, `retroflex`, `alveolopalatal`, `palatal`, `velar`, `uvular`, `labiovelar`, `pharyngeal` and `glottal`. A negative value (`[-velar]`) can select sounds but cannot be used as a change, since it does not specify a new place.

**Variations.** A change of place leaves every other property intact. The dental fricative θ moved to the alveolar place becomes a non-sibilant alveolar fricative (written θ̺). The change θ > s, common in contact varieties of English, also makes the sound a sibilant, and both features must be stated:

```
θ > [+alveolar, +sibilant]
```

| Input | Output | |
|---|---|---|
| *θa* | *sa* | θ becomes an alveolar sibilant |

## Change of manner of articulation

**Overview.** A consonant changes its manner of articulation (stop, fricative, affricate, approximant), keeping its place and voicing.

**Linguistic explanation.** **Spirantization**, the change of a stop to a fricative, is common between vowels, where the closure of a stop is easily weakened into a narrowing. The reverse, **occlusivization** (fricative to stop), occurs mainly after nasals.

**Example.** Spanish /b d g/ are realized as [β ð ɣ] between vowels: *haba* [ˈaβa], *lado* [ˈlaðo], *lago* [ˈlaɣo].

**Implementation.**

```
[+plosive, +voice] > [+fricative] / V_V
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *aba* | *aβa* | b becomes the bilabial fricative |
| *lado* | *laðo* | d becomes the dental fricative |
| *laɡo* | *laɣo* | ɡ becomes the velar fricative |
| *ama* | *ama* | m is a nasal, not a plosive |

**Variations.** The manners `plosive`, `fricative`, `affricate`, `sibilant`, `liquid` and `glide` can be used as changes; `nasal`, `lateral`, `trill`, `tap` and `approximant` are binary features. Occlusivization after nasals: `[+fricative] > [+plosive] / N_`.

## Nasalization of stops

**Overview.** A stop becomes a nasal before a nasal consonant.

**Linguistic explanation.** When a stop precedes a nasal, the velum may lower early, during the stop. The stop becomes a nasal at its own place of articulation.

**Example.** Korean *pap* ‘rice’ + *mək-* ‘eat’ > [pammək-]; Korean *kuk-mul* ‘soup’ > [kuŋmul].

**Implementation.** `[+nasal]` makes the stop nasal; `[+voice]` is required because nasals are voiced, and a feature change preserves every value it does not mention:

```
[+plosive] > [+nasal, +voice] / _N
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *apma* | *amma* | p before m becomes m |
| *akna* | *aŋna* | k before n becomes ŋ, keeping its velar place |
| *akta* | *akta* | t is not a nasal |

Without `+voice`, the result would be a voiceless nasal (*am̥ma*).

## Palatalization

**Overview.** A consonant moves towards the hard palate before a front vowel or palatal glide.

**Linguistic explanation.** Front vowels and /j/ are articulated with the tongue body raised towards the palate. A preceding consonant anticipates this position. Velars are fronted to palatals and often develop further into postalveolar affricates; coronals may acquire **secondary palatalization** (a palatal off-glide, written ʲ) or become affricates themselves.

**Example.** Latin *centum*, *gentem* [k], [g] > Italian *cento* [t͡ʃ], *gente* [d͡ʒ]; Old English *cirice* > *church*.

**Implementation.** Historically, palatalization of velars proceeds in two steps, which can be written as two rules:

```
[+velar] > [+palatal] / _[+syllabic, +front]
[+palatal, +plosive] > [+affricate, +postalveolar]
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *kentum* | *t͡ʃentum* | k > c before e (rule 1), then c > t͡ʃ (rule 2) |
| *gente* | *d͡ʒente* | g > ɟ > d͡ʒ |
| *kasa* | *kasa* | k precedes a back vowel |

An affricate at a coronal place is a sibilant, so rule 2 yields t͡ʃ rather than a non-sibilant affricate.

**Variations.** In one step: `{k g} > {t͡ʃ d͡ʒ} / _{i e}`. Secondary palatalization of any consonant: `C > [+high, +front] / _i` turns *ti* into *tʲi*. A multi-stage history with intermediate forms is developed in [Advanced recipes](cb-advanced#a-historical-palatalization).

**Limitations.** Rule 2 applies to every palatal plosive, including any that existed before rule 1. In a language with original /c/, restrict rule 2 with an environment, or replace both rules with the list version.

## Labialization

**Overview.** A consonant acquires lip rounding next to a rounded vowel.

**Linguistic explanation.** Rounding of the lips for a following vowel begins during the preceding consonant. When this anticipatory rounding becomes a stable property of the consonant, a labialized consonant (kʷ, gʷ) arises.

**Implementation.** `[+round]` on a consonant adds the modifier ʷ:

```
[+velar] > [+round] / _[+syllabic, +round]
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *ku* | *kʷu* | k precedes rounded u |
| *ko* | *kʷo* | k precedes rounded o |
| *ka* | *ka* | a is unrounded |

**Variations.** **Delabialization**, the loss of rounding, removes ʷ: `[+round, -syllabic] > [-round]` turns *kʷa* into *ka*. Latin delabialized *kʷ* before *u* (*quom* > *cum*): `kʷ > k / _u`.

## Lenition

**Overview.** Consonants weaken, typically between vowels, often in several historical steps.

**Linguistic explanation.** **Lenition** reduces the degree of constriction or the articulatory effort of a consonant. A common trajectory is: voiceless stop > voiced stop > voiced fricative > approximant > zero. Each step is a distinct change, and a language may stop at any point along the path. Lenition is the opposite of **fortition**.

**Example.** Latin *vita* > Spanish *vida* [ˈbiða]: t was voiced, and the resulting d is realized as a fricative between vowels. Celtic and Tuscan show similar chains.

**Implementation.** Each step is a separate rule. To move every consonant exactly one step, the rules are written from the weakest step to the strongest:

```
[+fricative, +voice] > 0 / V_V
[+plosive, +voice] > [+fricative] / V_V
[+plosive, -voice] > [+voice] / V_V
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *apa* | *aba* | p voices (rule 3); the earlier rules have already run |
| *aba* | *aβa* | b spirantizes (rule 2) |
| *aβa* | *aa* | β is lost (rule 1) |

Because each rule precedes the rule that would feed it, no consonant moves more than one step: this is a **counterfeeding** order ([chapter 18](cb-rule-ordering#counterfeeding)). In the opposite order, p would pass through every stage within the same history and disappear.

**Variations.** The chain can be written once as a function applied to a list of steps; see [A system of intervocalic lenition](cb-intermediate#a-system-of-intervocalic-lenition).

## Fortition

**Overview.** A consonant strengthens: a glide becomes an obstruent, or a fricative a stop.

**Linguistic explanation.** **Fortition** increases the degree of constriction. It occurs mainly in strong positions, especially word-initially, where articulation is most forceful.

**Example.** Latin *iam* [j] > Italian *già* [d͡ʒ]; Germanic *\*werra* [w] borrowed into Romance as *guerra* [ɡw].

**Implementation.**

```
j > d͡ʒ / #_
w > ɡʷ / #_
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *jam* | *d͡ʒam* | initial j becomes an affricate |
| *werra* | *ɡʷerra* | initial w becomes a labialized stop |
| *aja* | *aja* | j is medial |

**Variations.** Occlusivization after nasals: `[+fricative] > [+plosive] / N_` turns *anθa* into *anta*.
