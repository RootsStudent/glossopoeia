# 10. Vowel harmony

In a language with **vowel harmony**, the vowels of a word agree in some property: all front or all back, all rounded or all unrounded, all ATR or all non-ATR. Turkish *ev-ler-de* ‘in the houses’ and *okul-lar-da* ‘in the schools’ use the same suffixes, *-ler/-lar* and *-de/-da*, with vowels that match the root.

Harmony is not one rule but a **system**: which vowels take part, which property spreads, in which direction, from where, and which vowels stay out of it. This chapter builds such systems step by step, starting from the mechanism and ending with complete Turkish and Finnish systems.

## Understanding vowel harmony

The vocabulary used throughout this chapter:

| Term | Meaning | Example |
|---|---|---|
| **harmonic feature** | the property vowels agree in | backness in Turkish, rounding in Turkish high vowels, ATR in Akan |
| **trigger** | the vowel whose value spreads | the root vowel in *okul-* |
| **target** | a vowel that takes the value | the suffix vowel in *-lar* |
| **domain** | where vowels must agree | usually the word: root plus suffixes |
| **direction** | progressive (left to right) or regressive (right to left) | Turkish is progressive: suffixes follow the root |
| **root control** | the root decides, suffixes follow | Turkish, Finnish |
| **dominance** | a vowel with one value spreads to the whole word, wherever it is | many ATR systems |
| **neutral vowel** | a vowel that has no harmonic partner, so it doesn’t change | Finnish i, e |
| **transparent** | a neutral vowel that harmony passes through | Finnish *koti-ssa*: back o spreads past i |
| **opaque** | a neutral vowel that stops harmony and starts its own value | |
| **blocking** | a sound (often a consonant) that stops the spread | |

Harmony is **phonological**: suffixes have one underlying form, and harmony chooses the surface form. As a historical change, harmony arises when vowels assimilate across consonants (vowel-to-vowel coarticulation) and the assimilation becomes regular.

## How harmony is written

A harmony rule is a vowel assimilating to the nearest vowel before it, across any consonants:

```
target > change / TRIGGER C* _ @ltr
```

- `C*` is any number of consonants (including none): the trigger is the **nearest** vowel before the target.
- `@ltr` applies the rule **left to right**, and each change is seen by the next match. That makes harmony **iterate**: the first suffix vowel takes the root’s value, the second takes the (new) value of the first, and so on through the word.

Without `@ltr`, every match is found in the word as it was before the rule, so a vowel two syllables away from the root sees an unchanged vowel before it:

```
class FRONT = {i e y ø}
class BACK = {ɯ a u o}
FRONT > BACK / BACK C* _
```

| Input | Output |
|---|---|
| okul+ler+de | okul+lar+de |

```
class FRONT = {i e y ø}
class BACK = {ɯ a u o}
FRONT > BACK / BACK C* _ @ltr
```

| Input | Output |
|---|---|
| okul+ler+de | okul+lar+da |

The `+` marks morpheme boundaries. They are optional, and rules look through them, but they make the words readable and allow root control (below).

## Features or lists: choosing how vowels pair

There are two ways to say what a vowel becomes.

**With features**, the change copies the trigger’s value: `[αback, -αfront]` makes the target back if the trigger is back, front if it is front. This gives the **phonetic** counterpart of each vowel: e and its back counterpart ɤ, i and ɯ, y and u.

```
V > [αback, -αfront] / [+syllabic, αback] C* _ @ltr
```

| Input | Output |
|---|---|
| okul+ler | okul+lɤr |

**With lists**, you pair vowels yourself. Real systems often pair vowels that aren’t phonetic counterparts: Turkish e alternates with a, not with ɤ. Two classes written as lists pair item by item, in order:

```
class FRONT = {i e y ø}
class BACK = {ɯ a u o}
FRONT > BACK / BACK C* _ @ltr
```

| Input | Output |
|---|---|
| okul+ler | okul+lar |

Use features when the harmonic pairs are phonetic counterparts (rounding, ATR, height); use list classes when the language pairs vowels its own way.

> **About a.** In this feature system, a is the **central** open vowel [−front, −back], as in most transcriptions of real languages. It is not [+back], so a feature rule that spreads [αback] treats a as non-back. For backness harmony with a, use list classes, as above, or write the back vowel ɑ.

## Front-back vowel harmony

**Goal.** Suffix vowels agree in backness with the root.

**Background.** Turkish, Hungarian, Finnish and most Uralic and Turkic languages have backness harmony. Turkish suffixes with e/a: *ev-ler* ‘houses’, *kitap-lar* ‘books’; and with two suffixes, *ev-ler-de*, *kitap-lar-da*.

**Sounds.** Front: i e y ø. Back: ɯ a u o. Suffixes are written with front vowels (*-ler*, *-de*), and harmony backs them after a back vowel.

**Rule.**

```
class FRONT = {i e y ø}
class BACK = {ɯ a u o}
FRONT > BACK / BACK C* _ @ltr
```

| Input | Output |
|---|---|
| ev+ler | ev+ler |
| kitap+ler | kitap+lar |
| kɯz+ler+de | kɯz+lar+da |
| okul+ler+de | okul+lar+da |

**How it works.** A front vowel after a back vowel (with any consonants between) becomes the back vowel in the same list position: i > ɯ, e > a, y > u, ø > o. `@ltr` carries the value through every suffix.

**Mistakes.** This version changes root vowels too: in a disharmonic root (common in loanwords: Turkish *otel*), a front vowel after a back one becomes back, giving *otal*. Use root control (below) to leave roots alone.

**Variations.** If suffixes can be written in either form (whichever you write, harmony should fix it), add the reverse rule; see [Turkish two-way and four-way harmony](#a-complete-system-turkish).

## Rounding harmony

**Goal.** High vowels agree in rounding with the vowel before them.

**Background.** In Turkish, high suffix vowels agree in rounding as well as backness: accusative *ev-i*, *kız-ı*, *göz-ü*, *okul-u*. Mid and low suffix vowels don’t round.

**Rule.**

```
[+syllabic, +high] > [αround] / [+syllabic, αround] C* _ @ltr
```

| Input | Output |
|---|---|
| gøz+i | gøz+y |
| kol+ɯ | kol+u |
| kol+i | kol+y |
| kɯz+ɯ | kɯz+ɯ |

**How it works.** Rounding pairs are phonetic counterparts (i/y, ɯ/u), so features work: the target is a high vowel, and `[αround]` copies the rounding of the vowel before it. Only rounding changes: *kol+i* gives *kol+y*, a front rounded vowel, because backness is a separate harmony. The complete Turkish system below runs backness first, so the suffix is already *-ɯ* when rounding applies.

**Variations.** Rounding harmony for every vowel: remove `+high` (Kyrgyz-type systems). Combine with backness: see the complete Turkish system below.

## Height harmony

**Goal.** High suffix vowels lower after a mid root vowel.

**Background.** Many Bantu languages lower the high vowel of verbal extensions after a mid vowel in the root: Chichewa *pet-ek-a* ‘be bendable’ but *pit-ik-a*; *kol-ol-a* but *put-ul-a*.

**Rule.**

```
{i u} > {e o} / [+syllabic, -high, -low] C* + C* _ @ltr
```

| Input | Output |
|---|---|
| pet+il+a | pet+el+a |
| pit+il+a | pit+il+a |
| kol+ul+a | kol+ol+a |

**How it works.** The trigger is a mid vowel, `[-high, -low]`; the targets are high vowels after a morpheme boundary. a is low, so it neither triggers nor undergoes the change.

**Variations.** Asymmetric systems where only some roots trigger lowering (Chichewa: *u* lowers only after *o*): write one rule per pair, `i > e / {e o} C* + C* _` and `u > o / o C* + C* _`.

## ATR harmony

**Goal.** Vowels agree in tongue-root position.

**Background.** West African languages (Akan, Igbo, Yoruba) divide vowels into two sets by **ATR** (advanced tongue root): +ATR i e o u, −ATR ɪ ɛ ɔ ʊ. Every vowel in a word comes from one set.

**Rule.** ATR is the feature `[tense]`:

```
class T = {C, a}
[+syllabic, -low] > [αtense] / [+syllabic, -low, αtense] T* _ @ltr
```

| Input | Output |
|---|---|
| ekɛtɪ | eketi |
| ɛkate | ɛkatɛ |

**How it works.** `[αtense]` copies ATR from the nearest non-low vowel before the target. a has no ATR partner in these languages, so it is excluded from both target and trigger, and the class T lets harmony pass through it (consonants or a, any number of times). In *ɛkate*, −ATR ɛ spreads past a to e.

## Progressive vowel harmony

Progressive harmony spreads **left to right**: from the start of the word toward the end, from roots to suffixes. It is written with the trigger to the left of the target and `@ltr`, as every rule so far in this chapter.

## Regressive vowel harmony

**Goal.** A vowel spreads its value to the vowels before it.

**Background.** In **dominant** ATR systems (Kalenjin, many Nilotic languages), a +ATR vowel anywhere in the word, often in a suffix, makes every vowel +ATR, including the root vowels before it.

**Rule.**

```
class T = {C}
V > [+tense] / _T* [+syllabic, +tense] @rtl
```

| Input | Output |
|---|---|
| ɛkɔ+i | eko+i |
| ɛkɔ | ɛkɔ |

**How it works.** The trigger is to the **right** of the target (`_T* [+tense]`), and `@rtl` applies the rule right to left, so the value travels toward the start of the word: ɔ becomes o next to i, then ɛ becomes e next to the new o. Only the +ATR value spreads, which is what makes it dominant.

## Root-controlled harmony

**Goal.** Only suffix vowels harmonize; root vowels never change.

**Background.** In Turkish and Finnish the root decides, and roots themselves can be disharmonic (loanwords such as Turkish *otel*, *telefon*). A plain harmony rule would “correct” them; root control leaves them alone.

**Rule.** Use `+` between morphemes, and require it in the environment:

```
class FRONT = {i e y ø}
class BACK = {ɯ a u o}
FRONT > BACK / BACK C* + C* _, +…BACK C* _ @ltr
```

| Input | Output |
|---|---|
| kitap+ler | kitap+lar |
| otel+ler | otel+ler |
| telefon+ler+de | telefon+lar+da |

**How it works.** Two environments:

1. `BACK C* + C* _`: the first suffix vowel, after the root’s last vowel and a boundary;
2. `+…BACK C* _`: any later vowel that comes after some boundary, following a back vowel.

A root vowel has no `+` before it, so neither environment matches it. *otel* keeps its root, and its last vowel e is front, so the suffix stays front. *telefon* ends in back o, so the suffixes are back.

**Mistakes.** Words without `+` don’t harmonize at all with this rule. That is intended: write suffixes with `+`. Inside a dictionary, headwords don’t contain boundaries, so root-controlled harmony is for test words and paradigms (see [chapter 16](cb-morphophonology)).

## Suffix-controlled harmony

**Goal.** A suffix decides the harmony of the root.

This is the regressive, dominant case above: write the trigger after the target and use `@rtl`. To limit it to roots before a particular suffix, mention the suffix in the environment: `V > [+tense] / _T*+i @rtl` spreads only from a suffix *-i*.

## Transparent and opaque vowels

**Goal.** Let harmony pass through some vowels, or stop at them.

**Background.** In Finnish, i and e have no back partners: they are **neutral**. They are also **transparent**: harmony passes through them, so *koti-ssa* ‘at home’ has a back suffix because of o, even though i comes in between. In other languages a neutral vowel is **opaque**: it blocks the spread and imposes its own value on what follows.

**Rule (transparent).** Put the neutral vowels in the class of things harmony can pass:

```
class SKIP = {C, i, e}
{æ ø y} > {a o u} / {a o u} SKIP* _ @ltr
```

| Input | Output |
|---|---|
| talo+ssæ | talo+ssa |
| koti+ssæ | koti+ssa |
| kylæ+ssæ | kylæ+ssæ |
| veri+ssæ | veri+ssæ |

**How it works.** `SKIP*` is any number of consonants, i’s and e’s. In *koti+ssæ* the nearest harmonic vowel before æ is o, so æ becomes a. *veri* has only neutral vowels; with no back trigger, the suffix stays front (as in Finnish).

**Rule (opaque).** Leave the neutral vowel out of the class, so it interrupts the spread:

```
class SKIP = {C, e}
{æ ø y} > {a o u} / {a o u} SKIP* _ @ltr
```

| Input | Output |
|---|---|
| koti+ssæ | koti+ssæ |

Here i stops the back value of o, and the suffix keeps its front vowel. An opaque vowel that should also impose its own value can be made a trigger of that value with a second rule.

## Neutral vowels

**Goal.** Make sure neutral vowels never change.

A neutral vowel has no partner, so it must not be a target. With list classes this is automatic: a vowel that isn’t in the target list never changes (i and e above are in neither list). With features, exclude it explicitly, as a was excluded with `-low` in the ATR rule.

**Mistakes.** A feature rule such as `V > [αback, -αfront]` would turn neutral i into ɯ. Always check what happens to the neutral vowels in your test words.

## Blocking harmony

**Goal.** A particular consonant stops harmony.

**Background.** In some languages certain consonants block spreading (in Turkish, some palatal consonants interact with backness; in rounding harmony, labials often block or trigger).

**Rule.** Replace `C*` with a class that leaves out the blocker:

```
class PASS = [-syllabic, -postalveolar]
class FRONT = {i e y ø}
class BACK = {ɯ a u o}
FRONT > BACK / BACK PASS* _ @ltr
```

| Input | Output |
|---|---|
| okul+ler | okul+lar |
| okuʃ+ler | okuʃ+ler |

**How it works.** `PASS` is every consonant that is not postalveolar. In *okuʃ+ler*, ʃ is not in PASS, so the environment can’t reach u across it, and the suffix stays front.

## Harmony across multiple syllables

`@ltr` is what makes harmony reach every syllable: each vowel passes its new value to the next. With `@rtl` and the trigger on the right, the same happens toward the start of the word. Without either, a rule only changes vowels next to an original trigger (see [How harmony is written](#how-harmony-is-written)).

For a word with many suffixes, check one with three or four in your test words: *okul+ler+de+ki+ler*.

## A complete system: Turkish

Turkish has two-way harmony (e/a) for non-high suffix vowels and four-way harmony (i/ɯ/y/u) for high ones: backness spreads to all suffix vowels, rounding to high ones only. Roots are left alone.

```
class FRONT = {i e y ø}
class BACK = {ɯ a u o}
// 1. backness: every suffix vowel takes the backness of the vowel before it
FRONT > BACK / BACK C* + C* _, +…BACK C* _ @ltr
// 2. rounding: suffix high vowels take the rounding of the vowel before them
[+syllabic, +high] > [αround] / [+syllabic, αround] C* + C* _, +…[+syllabic, αround] C* _ @ltr
```

| Input | Output |
|---|---|
| ev+i | ev+i |
| kɯz+i | kɯz+ɯ |
| gøz+i | gøz+y |
| okul+i | okul+u |
| kitap+i | kitap+ɯ |
| ev+ler+i | ev+ler+i |
| okul+ler+i | okul+lar+ɯ |
| gøz+ler+i | gøz+ler+i |
| kol+lik+ler | kol+luk+lar |
| gyl+lik | gyl+lyk |

**How it works.** Suffixes are written in one underlying form, with front unrounded vowels (*-ler*, *-i*, *-lik*). Rule 1 backs them after a back vowel. Rule 2 then rounds high suffix vowels after a rounded vowel: in *okul+lar+ɯ*, the a of *-lar* is unrounded, so *-ɯ* stays unrounded; in *kol+luk+lar*, o rounds the high vowel of *-luk*, but *-lar* is not high and stays unrounded. These are the attested Turkish forms (*okulları*, *kolluklar*, *güllük*).

**Order.** Backness first, then rounding, so that rounding sees the final backness of each vowel. Both use root control.

**Limits.** Turkish also has suffixes that don’t harmonize (*-yor*, *-ken*) and roots that impose irregular harmony (*saat-ler*). Leave such suffixes out of the target class, or write them after the harmony rules.

## A complete system: Finnish

Finnish has front/back harmony with transparent neutral vowels:

| | Back | Front |
|---|---|---|
| harmonic | a o u | æ ø y |
| neutral | | i e |

Suffixes are written with front vowels; they become back if the nearest harmonic vowel before them is back, and stay front otherwise, including after roots with only neutral vowels.

```
class SKIP = {C, i, e}
func harmonize():
    {æ ø y} > {a o u} / {a o u} SKIP* + SKIP* _, +…{a o u} SKIP* _ @ltr

harmonize()
```

| Input | Output |
|---|---|
| talo+ssæ | talo+ssa |
| kylæ+ssæ | kylæ+ssæ |
| koti+ssæ | koti+ssa |
| veri+ssæ | veri+ssæ |
| koti+ssæ+kø | koti+ssa+ko |
| tuoli+llæ | tuoli+lla |

**How it works.** The function gathers the harmony rule under a name, so it can be called again later in the history (for example after a change creates new suffix vowels), or run alone from the Outline. The class `SKIP` makes i and e transparent, and `+` gives root control.

## Limits

- **Domains** are the word, or the part after a `+`. There is no way to mark other domains (a clitic group, a compound with two harmony domains) except by writing separate words.
- **Exceptional words** (roots that trigger the “wrong” value) can only be singled out by spelling them out in an environment, as in [Change only one word](cb-complex-environments#change-only-one-word).
- **Dictionary words** have no `+`. Root-controlled rules need the boundaries, so they apply to test words and paradigms you write with boundaries; for stems in the dictionary, use the plain (not root-controlled) rule, or accept that harmony applies to the whole stem.
