# 18. Rule ordering and interaction

The same changes in a different order give a different language. This chapter explains how rules interact, names the four classic relations, and shows how to choose and check an order.

## Why rule ordering matters

Rules apply **in sequence**: the first rule to the input word, the second to the result of the first, and so on to the end. Each rule sees only the word as it stands when its turn comes. Nothing goes back to an earlier rule.

```
s > z / V_V
z > r / V_V
```

| Input | Output |
|---|---|
| asa | ara |
| aza | ara |

```
z > r / V_V
s > z / V_V
```

| Input | Output |
|---|---|
| asa | aza |
| aza | ara |

In the first order, s becomes z and then r: original s and z **merge** as r (Latin rhotacism). In the second, old z becomes r first, and then s becomes z: the two sounds **stay apart**, each shifted one step (a chain shift, chapter 22). The rules are identical; only the order differs.

## Applying rules sequentially

Within one rule, all matches are found first and changed together. Between rules, the order is strictly top to bottom. Three tools show what happened:

- **Trace** (right panel): for one word, every rule that changed it, with the form before and after.
- **Rules** (right panel): each rule and how many test words it changed. A rule that changed nothing is marked.
- **Sections**: `== Name ==` lines keep the form at the end of each stage (chapter 21).

## Feeding relationships

Rule A **feeds** rule B when A creates the context in which B applies.

```
e > i / _#
k > t͡ʃ / _i
```

| Input | Output |
|---|---|
| ke | t͡ʃi |

Raising creates a new i, and palatalization applies to the k before it. If A feeds B and A comes first, B has more inputs.

## Bleeding relationships

Rule A **bleeds** rule B when A destroys the context in which B would apply.

```
V > 0 / _#
k > t͡ʃ / _i
```

| Input | Output |
|---|---|
| aki | ak |

Apocope removes the i before palatalization can see it. If A bleeds B and A comes first, B has fewer inputs.

## Counterfeeding relationships

A **counterfeeds** B when A would feed B, but comes after it: B has already applied when A creates new inputs.

```
k > t͡ʃ / _i
e > i / _#
```

| Input | Output |
|---|---|
| ke | ki |
| ki | t͡ʃi |

The new i of *ki* (from *ke*) came too late for palatalization. The result is a k before i, which the palatalization rule seems to have “missed”.

## Counterbleeding relationships

A **counterbleeds** B when A would bleed B, but comes after it: B applies first, and then A removes its context.

```
k > t͡ʃ / _i
V > 0 / _#
```

| Input | Output |
|---|---|
| aki | at͡ʃ |

Palatalization applies, then the i that caused it is lost. The t͡ʃ remains as the only trace of the vowel.

## Opaque rules

A rule is **opaque** when its effect can’t be seen from the surface form alone:

- **Underapplication** (from counterfeeding): the rule’s context is on the surface, but it didn’t apply (*ki* with k before i).
- **Overapplication** (from counterbleeding): the rule applied, but its context is gone (*at͡ʃ* with t͡ʃ and no i).

Opacity is how historical linguists detect the order of changes, and it is one of the main sources of irregular-looking alternations.

**A classic case: Canadian raising and flapping.** In Canadian and many American Englishes, the diphthong aɪ raises to ʌɪ before voiceless consonants (*write* [ɹʌɪt], *ride* [ɹaɪd]), and t and d between vowels both become the flap ɾ. In *writer* the flap is voiced, yet the vowel is raised:

```
a > ʌ / _ɪ [-voice]
[+alveolar, +plosive] > ɾ / V_V
```

| Input | Output |
|---|---|
| ɹaɪtəɹ | ɹʌɪɾəɹ |
| ɹaɪdəɹ | ɹaɪɾəɹ |

Raising applies first, while the t is still voiceless; flapping then removes the voiceless context. That is counterbleeding, and the raising is opaque: *writer* and *rider* differ only in their vowel. In the other order, flapping bleeds raising, and the two words merge:

```
[+alveolar, +plosive] > ɾ / V_V
a > ʌ / _ɪ [-voice]
```

| Input | Output |
|---|---|
| ɹaɪtəɹ | ɹaɪɾəɹ |
| ɹaɪdəɹ | ɹaɪɾəɹ |

Both orders are found in real dialects.

**Mistakes.** `_ɪ[-voice]` without a space means “before an ɪ that is voiceless”: the matrix narrows the sound written before it. Write `_ɪ [-voice]` for “before ɪ, then a voiceless sound”.

## Ordering interacting sound changes

How to decide the order of your changes:

1. **Follow the chronology.** If you are modelling a real history, the order is the order in which the changes happened. When it is unknown, the relations above are how you find it: an opaque result tells you one change came after another.
2. **For a new language, decide what you want to keep apart.** Write two test words that should end up different (or the same), and try both orders.
3. **Put stress first** if later changes depend on it, and after any change that moves it.
4. **Group by period** with sections, so the order within each period is easy to see.
5. **Check every word you care about** with an expected result (`word = expected`). When a later rule breaks an earlier result, the ✗ shows it at once.

**Lists avoid ordering problems** within one step. `{s z} > {z r} / V_V` is a single rule: both changes happen at once, so neither feeds the other, and the result is the chain shift (s > z, z > r, no merger):

```
{s z} > {z r} / V_V
```

| Input | Output |
|---|---|
| asa | aza |
| aza | ara |

**See also.** [Lenition](cb-consonants#lenition) for a counterfeeding order used deliberately; [chain shifts](cb-chains) for the drag-chain order.
