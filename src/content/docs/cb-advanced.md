# 25. Advanced projects

Six projects that build complete systems: harmony with neutral vowels, interacting assimilations, a chain shift, a staged palatalization, morphologically conditioned alternation, and opaque rule ordering.

## Backness harmony with neutral vowels

**Overview.** A complete Finnish-type harmony system: back *a o u* alternate with front *æ ø y* in suffixes; *i* and *e* are neutral and transparent; roots never change; any number of suffixes harmonize.

**Linguistic explanation.** A suffix vowel is back if the nearest **harmonic** vowel before it is back, and front otherwise. Neutral vowels are skipped when the nearest harmonic vowel is sought. A word containing only neutral vowels therefore takes front suffixes.

**Example.** Finnish *talo-ssa* ‘in the house’, *kylä-ssä* ‘in the village’, *koti-ssa* ‘at home’, *veri-ssä* ‘in the blood’.

| | Back | Front |
|---|---|---|
| harmonic | a o u | æ ø y |
| neutral | | i e |

**Implementation.**

```
class SKIP = {C, i, e}
class BACK = {a o u}
class FRONT = {æ ø y}
func harmonize():
    FRONT > BACK / BACK SKIP* + SKIP* _, +…BACK SKIP* _ @ltr

harmonize()
```

| Element | Function |
|---|---|
| `FRONT > BACK` | the two list classes pair æ > a, ø > o, y > u; i and e appear in neither list and never change |
| `BACK SKIP*` | the trigger is a back vowel followed by any number of consonants and neutral vowels: neutral vowels are **transparent** |
| `+ SKIP* _`, `+…` | the target must follow a morpheme boundary, so roots are not altered (**root control**) |
| `@ltr` | the value is carried from suffix to suffix |
| `func harmonize()` | the rule can be reapplied later in a history and run on its own from the Outline |

**Worked example.**

| Input | Output | |
|---|---|---|
| *talo+ssæ* | *talo+ssa* | the nearest harmonic vowel, o, is back |
| *kylæ+ssæ* | *kylæ+ssæ* | æ is front |
| *koti+ssæ* | *koti+ssa* | i is skipped; o is the nearest harmonic vowel |
| *veri+ssæ* | *veri+ssæ* | no harmonic vowel precedes the suffix |
| *talo+i+ssæ* | *talo+i+ssa* | the plural *-i-* is neutral and transparent |
| *tuoli+llæ+ni* | *tuoli+lla+ni* | back o reaches *-llæ* across i |
| *pøytæ+llæ* | *pøytæ+llæ* | front root |
| *osa+kin+pæ* | *osa+kin+pa* | the back value passes through *-kin*, which contains only a neutral vowel |

**Variations.** **Opaque** neutral vowels: remove *i* from `SKIP`, so that it interrupts the search. **Rounding harmony** in addition: a second function applied after `harmonize()`, as in the [Turkish system](cb-vowel-harmony#a-complete-system-turkish).

**Limitations.** Compounds, which in Finnish have a separate harmony domain for each member, must be written as separate words. Root control requires morpheme boundaries, which dictionary headwords do not contain.

## A system of regressive assimilation

**Overview.** Consonant clusters assimilate leftward in voicing, place, nasality and, before *l*, completely.

**Example.** Latin *ad* + *capiō* > *accipiō*, *in* + *legalis* > *illegalis*; Korean nasalization of stops before nasals (*pap* + *mək-* > [pammək-]).

**Implementation.** Four rules, each copying a different property from the following sound:

```
// 1. voicing: an obstruent takes the voicing of a following obstruent
[+obstruent] > [=laryngeal] / _[+obstruent, =laryngeal]
// 2. place: a nasal takes the place of a following consonant
[+nasal, -syllabic] > [=place] / _[-syllabic, =place]
// 3. nasality: a stop before a nasal becomes nasal
[+plosive] > [+nasal, +voice] / _N
// 4. complete assimilation of n before l
n l > 2 2
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *akda* | *agda* | rule 1: k becomes voiced |
| *anba* | *amba* | rule 2: n becomes bilabial |
| *apma* | *amma* | rule 3: p becomes nasal |
| *inla* | *illa* | rule 4: n becomes l |
| *akma* | *aŋma* | rule 3: k becomes the velar nasal |

**Rule interaction.** In *akma*, rule 3 creates a nasal after rule 2 has applied. Here the new nasal already has the place of the stop it replaced, so the order of rules 2 and 3 does not affect the result. With other inventories it may; test every combination of consonant types the language permits.

## A chain shift

**Overview.** Long front vowels rise one step each, and the highest diphthongizes, without merger.

**Implementation.**

```
{iː eː ɛː aː} > {əi iː eː ɛː}
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *tiːm* | *təim* | iː diphthongizes |
| *feːt* | *fiːt* | eː rises and is not diphthongized |
| *mɛːt* | *meːt* | ɛː rises |
| *naːm* | *nɛːm* | aː rises |

[Chapter 22](cb-chains) gives the same shift as ordered rules and develops the complete Great Vowel Shift.

## A historical palatalization

**Overview.** Velars before front vowels pass through three historical stages: palatalized velar, postalveolar affricate and, between vowels, fricative.

**Linguistic explanation.** Palatalization of velars proceeds gradually. The velar is first fronted (*k* > *kʲ*), then **assibilated** to an affricate (*kʲ* > *t͡ʃ*), and may later be **deaffricated** in weak positions (*t͡ʃ* > *ʃ*).

**Example.** Latin *centum* [k] > Italian *cento* [t͡ʃ]; in Tuscan, intervocalic /t͡ʃ/ is realized as [ʃ] (*la cena* [la ˈʃeːna]).

**Implementation.** Each stage is a section, so that every intermediate form is recorded:

```
== Palatalization ==
{k g} > {kʲ gʲ} / _[+syllabic, +front]

== Assibilation ==
{kʲ gʲ} > {t͡ʃ d͡ʒ}

== Deaffrication ==
t͡ʃ > ʃ / V_V
```

The second stage needs no environment, since only front-vowel contexts produced kʲ and gʲ.

**Worked example.**

| Input | Output | |
|---|---|---|
| *kentum* | *t͡ʃentum* | kʲentum, then t͡ʃentum; t͡ʃ is initial and not deaffricated |
| *kiwitate* | *t͡ʃiwitate* | the same development |
| *gente* | *d͡ʒente* | gʲente, then d͡ʒente |
| *dekem* | *deʃem* | dekʲem, det͡ʃem, then deʃem between vowels |
| *pake* | *paʃe* | pakʲe, pat͡ʃe, paʃe |
| *kasa* | *kasa* | k precedes a back vowel |

Each stage can be tested on its own by placing a line such as `== Assibilation ==` above the relevant test words.

**Variations.** French-type deaffrication in all positions: `t͡ʃ > ʃ` (Old French *[t͡ʃ]ánter* > Modern French *chanter* [ʃɑ̃te]).

## A morphologically conditioned alternation

**Overview.** Stem-final velars palatalize before the plural suffix *-i*; the suffix is later lost, leaving the consonant alternation as the sole mark of the plural.

**Example.** Italian *amico* : *amici* [k] : [t͡ʃ]. Slavic stem alternations before front-vowel endings have the same origin.

**Implementation.**

```
k > t͡ʃ / _+i
i > 0 / +_#
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *amik+i* | *amit͡ʃ+* | k palatalizes before the suffix; the suffix is then lost |
| *amik+o* | *amik+o* | the singular suffix does not trigger palatalization |
| *kiko* | *kiko* | k before i within a morpheme is unaffected |

The boundary marker remains in the output; `write + > 0` removes it from the spelled form.

**Limitations.** The sound changer cannot distinguish two affixes of identical form. A change restricted to a particular affix must name its segments in the environment.

## Opaque rule ordering

**Overview.** Vowels are raised before voiceless consonants; intervocalic consonants are then voiced. The raised vowels remain although their conditioning has disappeared.

**Linguistic explanation.** This is a constructed analogue of Canadian raising ([chapter 18](cb-rule-ordering#canadian-raising)), a case of **counterbleeding**: the later rule would have prevented the earlier one, had it applied first.

**Implementation.**

```
a > e / _[-voice, -syllabic]
[+plosive, -voice] > [+voice] / V_V
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *pata* | *peda* | a is raised before voiceless t; t is then voiced |
| *pada* | *pada* | d is voiced; no raising |
| *sakar* | *segar* | a is raised before k; k is then voiced |
| *sagar* | *sagar* | g is voiced; no raising |

*peda* and *pada* now differ only in their vowels, and the reason for the difference, a voiceless consonant, is no longer present: raising has **overapplied**.

In the opposite order, voicing **bleeds** raising and the pairs merge:

```
[+plosive, -voice] > [+voice] / V_V
a > e / _[-voice, -syllabic]
```

| Input | Output | |
|---|---|---|
| *pata* | *pada* | t is voiced before raising applies |
| *pada* | *pada* | identical |

**Variations.** A third rule conditioned by the raised vowel (`[+plosive] > [+affricate] / e_`) shows how opacity accumulates as a history grows.
