# 10. Vowel harmony

In a language with **vowel harmony**, the vowels within a word (or within a stem and its affixes) must agree in one or more features. Turkish *ev-ler-de* ‘in the houses’ and *okul-lar-da* ‘in the schools’ contain the same two suffixes, the plural and the locative, each appearing with a front vowel after a front-vowel root and with a back vowel after a back-vowel root.

Vowel harmony is a **system**, not a single rule. Describing one requires decisions about which feature spreads, over what domain, in which direction, from which vowels, and how vowels that have no partner behave. This chapter introduces those decisions one by one and ends with complete implementations of Turkish and Finnish harmony.

## Harmony and assimilation

Harmony is a form of distant assimilation, but it differs from ordinary assimilation in three respects:

- **Domain.** Harmony holds over a defined domain, usually the phonological word, across any number of syllables.
- **Iteration.** It applies through the whole domain: each vowel agrees with its neighbour, so that a value introduced at one end reaches the other.
- **Morphological role.** In most harmony languages, affixes have no fixed vowel; harmony determines which of their forms (**allomorphs**) appears. Synchronically, harmony is therefore a morphophonological process as well as a phonological one.

Historically, harmony arises when vowel-to-vowel coarticulation across intervening consonants becomes categorical and is extended through the word.

## The components of a harmony system

| Component | Definition | Examples |
|---|---|---|
| **harmonic feature** | the property in which vowels agree | backness (Turkish, Finnish, Hungarian); rounding (Turkish high vowels, Kyrgyz); height (Bantu); ATR (Akan, Igbo) |
| **domain** | the stretch within which vowels must agree | the word; a root and its suffixes |
| **trigger** | the vowel whose value spreads | the last root vowel in Turkish |
| **target** | a vowel whose value is determined by harmony | suffix vowels |
| **direction** | **progressive** (left to right) or **regressive** (right to left) | Turkish: progressive; dominant ATR systems: often regressive |
| **control** | **root-controlled**: the root determines the value and affixes follow; **dominant**: one value, wherever it occurs, spreads to the whole word | Turkish (root-controlled); Kalenjin (dominant) |
| **neutral vowel** | a vowel without a harmonic counterpart, which does not alternate | Finnish i, e |
| **transparent** | a neutral vowel through which harmony passes unaffected | Finnish *koti-ssa*: back o spreads across i |
| **opaque** | a neutral vowel that stops harmony and imposes its own value on what follows | |
| **blocker** | a non-vowel (usually a consonant) that interrupts harmony | |

### Two vowel systems

Turkish has eight vowels, arranged by backness and rounding:

| | front unrounded | front rounded | back unrounded | back rounded |
|---|---|---|---|---|
| high | i | y | ɯ | u |
| non-high | e | ø | a | o |

Suffix vowels alternate in backness (two-way: *-ler*/*-lar*) and, if high, in rounding as well (four-way: *-i*/*-y*/*-ɯ*/*-u*).

Finnish has three harmonic pairs and two neutral vowels:

| | back | front |
|---|---|---|
| harmonic | a o u | æ ø y |
| neutral | | i e |

## How harmony is expressed

A harmony rule makes a target vowel agree with the nearest vowel before it, across any consonants:

```
target > change / TRIGGER C* _ @ltr
```

`C*` matches any number of consonants, including none, so the trigger is the nearest preceding vowel. `@ltr` applies the rule from left to right, with each change visible to the next match: the first suffix vowel takes the value of the root, the second takes the new value of the first, and so on. This is what makes harmony **iterate** through the word.

Without `@ltr`, every match is identified in the word as it was before the rule, and a vowel two syllables from the root still sees an unharmonized vowel before it:

```
class FRONT = {i e y ø}
class BACK = {ɯ a u o}
FRONT > BACK / BACK C* _
```

| Input | Output | |
|---|---|---|
| *okul+ler+de* | *okul+lar+de* | the first suffix follows back u; the second follows e, which was still front when the rule applied |

```
class FRONT = {i e y ø}
class BACK = {ɯ a u o}
FRONT > BACK / BACK C* _ @ltr
```

| Input | Output | |
|---|---|---|
| *okul+ler+de* | *okul+lar+da* | the newly back a of *-lar* triggers the next suffix |

The `+` signs in these examples mark morpheme boundaries. Rules apply across them as if they were absent; they are written here for readability and become essential for root control.

## Pairing vowels: features or lists

There are two ways to state what a target vowel becomes.

**With features**, the change copies the trigger’s value: `[x=back, x!front]` makes the target back if the trigger is back and front if it is front. The result is the **phonetic** counterpart of each vowel: i ↔ ɯ, e ↔ ɤ, y ↔ u, ø ↔ o.

```
V > [x=back, x!front] / [+syllabic, x=back] C* _ @ltr
```

| Input | Output | |
|---|---|---|
| *okul+ler* | *okul+lɤr* | e becomes its phonetic back counterpart, ɤ |

**With lists**, the pairs are stated explicitly. Two classes defined as lists of the same length pair their members in order. Real harmony systems often pair vowels that are not phonetic counterparts: Turkish *e* alternates with *a*, not with *ɤ*.

```
class FRONT = {i e y ø}
class BACK = {ɯ a u o}
FRONT > BACK / BACK C* _ @ltr
```

| Input | Output | |
|---|---|---|
| *okul+ler* | *okul+lar* | e is paired with a in the class lists |

Features are appropriate when the harmonic pairs are phonetic counterparts (rounding, ATR, and often height); lists, when the language’s own pairing departs from the phonetics, as in most backness systems.

In this feature system *a* is the open **central** vowel [−front, −back], as in most transcriptions of real languages, so a rule that spreads [=back] treats it as non-back. For backness harmony involving *a*, use lists.

## Backness harmony

**Overview.** Vowels within a word agree in backness.

**Linguistic explanation.** Backness harmony is the most widespread type, found throughout Uralic (Finnish, Hungarian) and Turkic (Turkish, Kazakh, Uyghur). Suffix vowels are typically underspecified for backness and receive it from the root.

**Example.** Turkish *ev-ler* ‘houses’, *kitap-lar* ‘books’, *ev-ler-de* ‘in the houses’, *kız-lar-da* ‘in the girls’.

**Implementation.** Suffixes are written in one form, with front vowels; the rule backs them after a back vowel:

```
class FRONT = {i e y ø}
class BACK = {ɯ a u o}
FRONT > BACK / BACK C* _ @ltr
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *ev+ler* | *ev+ler* | the root vowel is front; the suffix keeps its front vowel |
| *kitap+ler* | *kitap+lar* | the last root vowel, a, is back |
| *kɯz+ler+de* | *kɯz+lar+da* | ɯ is back; both suffixes follow |

**Limitations.** This rule also applies within roots. In a disharmonic root (*otel*, a loanword with o followed by e), the front vowel would be backed to *otal*. Turkish roots are not subject to harmony; see [Root-controlled harmony](#root-controlled-harmony).

## Rounding harmony

**Overview.** Vowels agree in lip rounding.

**Linguistic explanation.** Rounding harmony is usually restricted: in Turkish only high suffix vowels alternate in rounding, so that a non-high suffix such as *-ler*/*-lar* is never rounded. Rounding pairs (i/y, ɯ/u) are phonetic counterparts, so features express them directly.

**Example.** Turkish accusative: *ev-i*, *kız-ı*, *göz-ü*, *okul-u*.

**Implementation.**

```
[+syllabic, +high] > [=round] / [+syllabic, =round] C* _ @ltr
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *gøz+i* | *gøz+y* | ø is rounded; i becomes y |
| *kol+ɯ* | *kol+u* | o is rounded; ɯ becomes u |
| *kɯz+ɯ* | *kɯz+ɯ* | ɯ is unrounded |
| *kol+i* | *kol+y* | rounding alone gives a front rounded vowel |

The last line shows why rounding harmony is usually combined with backness harmony: rounding changes only rounding, and *kol+i* requires backness as well. The [complete Turkish system](#a-complete-system-turkish) applies both.

## Height harmony

**Overview.** Vowels agree in height.

**Linguistic explanation.** Many Bantu languages lower the high vowel of verbal extensions after a mid vowel in the root. The pattern is often asymmetric: front *i* lowers after both *e* and *o*, back *u* only after *o*.

**Example.** In Chichewa, the applicative suffix appears as *-ir-* after roots with *i*, *a* or *u* and as *-er-* after roots with *e* or *o*; similar alternations are found across Bantu.

**Implementation.** The trigger is a mid vowel [−high, −low] in the root; targets are high vowels following a morpheme boundary:

```
{i u} > {e o} / [+syllabic, -high, -low] C* + C* _ @ltr
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *pet+ir+a* | *pet+er+a* | the root vowel e is mid |
| *kol+ul+a* | *kol+ol+a* | the root vowel o is mid |
| *pit+ir+a* | *pit+ir+a* | the root vowel i is high |

The final *-a* is low and neither triggers nor undergoes the change.

**Variations.** The asymmetric Chichewa pattern requires two rules: `i > e / {e o} C* + C* _` and `u > o / o C* + C* _`.

## ATR harmony

**Overview.** Vowels agree in tongue root position.

**Linguistic explanation.** In many languages of West and East Africa, vowels form two sets distinguished by **advanced tongue root** (ATR): +ATR i e o u and −ATR ɪ ɛ ɔ ʊ. The open vowel *a* often lacks a counterpart and is neutral.

**Example.** In Akan, the vowels of prefixes and suffixes take the ATR value of the root, so each affix has a +ATR and a −ATR form.

**Implementation.** ATR is expressed by the feature `[tense]`. The class `T` contains the material harmony passes through: consonants and the neutral vowel *a*:

```
class T = {C, a}
[+syllabic, -low] > [=tense] / [+syllabic, -low, =tense] T* _ @ltr
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *ekɛtɪ* | *eketi* | +ATR e spreads to both following vowels |
| *ɛkate* | *ɛkatɛ* | −ATR ɛ spreads across neutral a to e |

## Progressive and regressive harmony

All the rules so far are **progressive**: the trigger precedes the target and `@ltr` carries the value rightward. **Regressive** harmony is written with the trigger after the target and `@rtl`.

Regressive harmony is characteristic of **dominant** systems, in which one value (typically +ATR) spreads from any position, including a suffix, to every vowel of the word.

**Example.** In Kalenjin, a +ATR suffix makes the root vowels +ATR as well.

**Implementation.** Only the dominant value spreads, so the change is `[+tense]`, not `[=tense]`:

```
class T = {C}
V > [+tense] / _T* [+syllabic, +tense] @rtl
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *ɛkɔ+i* | *eko+i* | +ATR i makes ɔ > o, which then makes ɛ > e |
| *ɛkɔ* | *ɛkɔ* | no +ATR vowel is present |

## Root-controlled harmony

**Overview.** Affix vowels harmonize with the root; root vowels never change.

**Linguistic explanation.** In root-controlled systems, roots are lexically specified and may be **disharmonic**, especially in loanwords (Turkish *otel*, *telefon*, *kitap*). Only affixes alternate. A rule that applies throughout the word would wrongly regularize such roots.

**Implementation.** Morpheme boundaries (`+`) are written in the input, and the rule requires a boundary before the target:

```
class FRONT = {i e y ø}
class BACK = {ɯ a u o}
FRONT > BACK / BACK C* + C* _, +…BACK C* _ @ltr
```

The two environments cover the two positions a target can occupy. `BACK C* + C* _` is the first suffix vowel, preceded by the root’s last vowel and the boundary. `+…BACK C* _` is any later vowel, which has a boundary somewhere before it and a back vowel immediately before it. A root vowel has no boundary before it and satisfies neither environment.

**Worked example.**

| Input | Output | |
|---|---|---|
| *kitap+ler* | *kitap+lar* | the root ends in back a |
| *otel+ler* | *otel+ler* | the root is not altered; its last vowel e is front, so the suffix stays front |
| *telefon+ler+de* | *telefon+lar+da* | the root ends in back o; both suffixes are backed |

**Limitations.** Words written without `+` are not affected, by design. Dictionary headwords do not contain boundaries, so root-controlled rules apply to forms written with them, such as paradigms in test words ([chapter 16](cb-morphophonology)).

## Affix-controlled harmony

When an affix determines the harmony of the root, the trigger follows the target and the rule applies right to left, as in the dominant system above. To restrict the effect to a particular affix, name it in the environment: `V > [+tense] / _T*+i @rtl` spreads +ATR only from a suffix *-i*.

## Neutral vowels: transparency and opacity

A **neutral vowel** has no harmonic counterpart and does not alternate. Neutral vowels behave in one of two ways.

A **transparent** vowel is skipped: harmony passes through it as if it were a consonant. Finnish *i* and *e* are transparent: *koti-ssa* ‘at home’ has a back suffix vowel because of *o*, although *i* intervenes. A word containing only neutral vowels takes front suffixes (*veri-ssä* ‘in the blood’).

An **opaque** vowel interrupts harmony: what follows it agrees with the opaque vowel, not with the vowels before it.

**Implementation (transparent).** The neutral vowels are included, with the consonants, in the class of material harmony may cross:

```
class SKIP = {C, i, e}
{æ ø y} > {a o u} / {a o u} SKIP* _ @ltr
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *talo+ssæ* | *talo+ssa* | the nearest harmonic vowel, o, is back |
| *koti+ssæ* | *koti+ssa* | i is skipped; o determines the suffix |
| *kylæ+ssæ* | *kylæ+ssæ* | æ is front |
| *veri+ssæ* | *veri+ssæ* | only neutral vowels: the suffix keeps its front vowel |

**Implementation (opaque).** The neutral vowel is left out of the class, so it interrupts the environment:

```
class SKIP = {C, e}
{æ ø y} > {a o u} / {a o u} SKIP* _ @ltr
```

| Input | Output | |
|---|---|---|
| *koti+ssæ* | *koti+ssæ* | i is not skippable, so o does not reach the suffix |

An opaque vowel that also imposes its own value can be made a trigger of that value with a second rule.

With list classes, neutral vowels never undergo harmony, because they appear in neither list. With feature rules, they must be excluded explicitly, as *a* is excluded by `-low` in the ATR rule above; otherwise a rule such as `V > [x=back, x!front]` would turn neutral *i* into *ɯ*.

## Blocking

**Overview.** A consonant interrupts the spread of harmony.

**Linguistic explanation.** Some consonants with a strong tongue-body articulation block harmony or impose their own value. In rounding harmony, labial consonants frequently interact with the spreading feature.

**Implementation.** `C*` is replaced by a class that excludes the blocking consonant. The example below makes postalveolar consonants block backness harmony (a constructed pattern):

```
class PASS = [-syllabic, -postalveolar]
class FRONT = {i e y ø}
class BACK = {ɯ a u o}
FRONT > BACK / BACK PASS* _ @ltr
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *okul+ler* | *okul+lar* | only l intervenes |
| *okuʃ+ler* | *okuʃ+ler* | ʃ is not in PASS, so the trigger u is out of reach |

## A complete system: Turkish

Turkish combines two-way backness harmony for all suffix vowels with rounding harmony for high suffix vowels, under root control.

```
class FRONT = {i e y ø}
class BACK = {ɯ a u o}
// 1. backness: every suffix vowel takes the backness of the vowel before it
FRONT > BACK / BACK C* + C* _, +…BACK C* _ @ltr
// 2. rounding: high suffix vowels take the rounding of the vowel before them
[+syllabic, +high] > [=round] / [+syllabic, =round] C* + C* _, +…[+syllabic, =round] C* _ @ltr
```

Suffixes are written in a single underlying form with front unrounded vowels (*-ler*, *-de*, *-i*, *-lik*). Rule 1 backs them; rule 2 then rounds high vowels after rounded ones. The order matters: rounding must see each vowel’s final backness.

| Input | Output | |
|---|---|---|
| *ev+i* | *ev+i* | front unrounded root: no change (Turkish *evi*) |
| *kɯz+i* | *kɯz+ɯ* | backed by rule 1 (*kızı*) |
| *gøz+i* | *gøz+y* | rounded by rule 2 (*gözü*) |
| *okul+i* | *okul+u* | backed, then rounded (*okulu*) |
| *kitap+i* | *kitap+ɯ* | backed; a is unrounded (*kitabı*, with a further change of p > b) |
| *ev+ler+i* | *ev+ler+i* | all front (*evleri*) |
| *okul+ler+i* | *okul+lar+ɯ* | *-lar* is backed but, being non-high, not rounded; *-ɯ* follows unrounded a (*okulları*) |
| *gøz+ler+i* | *gøz+ler+i* | *-ler* is not rounded, so *-i* follows unrounded e (*gözleri*) |
| *kol+lik+ler* | *kol+luk+lar* | *-lik* is backed and rounded; *-ler* is backed only (*kolluklar*) |
| *gyl+lik* | *gyl+lyk* | front rounded root: *-lik* is rounded (*güllük*) |

**Limitations.** A small number of Turkish suffixes do not harmonize (*-yor*, *-ken*), and some roots take irregular harmony (*saat-ler* ‘hours’). Non-harmonizing suffixes can be written with vowels outside the target lists, and irregular roots handled by an exception naming the root.

## A complete system: Finnish

Finnish combines backness harmony with transparent neutral vowels, under root control. Suffixes are written with front vowels and become back if the nearest harmonic vowel before them is back.

```
class SKIP = {C, i, e}
func harmonize():
    {æ ø y} > {a o u} / {a o u} SKIP* + SKIP* _, +…{a o u} SKIP* _ @ltr

harmonize()
```

| Input | Output | |
|---|---|---|
| *talo+ssæ* | *talo+ssa* | ‘in the house’ |
| *kylæ+ssæ* | *kylæ+ssæ* | ‘in the village’ |
| *koti+ssæ* | *koti+ssa* | ‘at home’: back across transparent i |
| *veri+ssæ* | *veri+ssæ* | ‘in the blood’: neutral vowels only |
| *koti+ssæ+kø* | *koti+ssa+ko* | the back value passes through every suffix |
| *tuoli+llæ* | *tuoli+lla* | ‘on the chair’ |

The rule is placed in a **function** so that it can be applied again later in a history, after other changes have created new suffix vowels, and run on its own from the Outline ([Variables and functions](sc-functions)).

## Limitations

- The harmony domain is the word, or the portion after a `+`. Compounds with separate harmony domains (Finnish *kylä-koulu*) must be written as separate words.
- Lexical exceptions can only be identified by spelling out the word in an exception ([Changing a single word](cb-complex-environments#changing-a-single-word)).
- Root-controlled rules require morpheme boundaries, which dictionary headwords do not contain.
- There is no autosegmental representation: harmony is expressed through sequential rules over segments, which is sufficient for the patterns above but does not model floating features.
