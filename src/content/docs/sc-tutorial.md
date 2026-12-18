# Tutorial: a history, step by step

This walk-through builds the history of an invented language, Proto-Kesh, into its daughter, Old Keshi, one idea at a time. By the end you will have used every part of the notation you need day to day: rules, environments, classes, features, lists, rule order, sections, stress, variables, functions and spelling. Every example on this page is run by Glossopoeia’s tests, so each result is exactly what the sound changer produces.

Open **Sound changes** from the sidebar (inside a language, or on its own) and follow along. Type each example into the editor, and its words into **Test words** on the right.

## 1. A first rule

A rule has a **target**, an arrow `>`, and a **change**:

```
p > f
```

| Input | Output |
|---|---|
| pata | fata |
| kapa | kafa |
| tika | tika |

Every p becomes f, wherever it is. Words without a p pass through unchanged.

> **Tip:** the arrow is always `>`. Spaces around it don’t matter: `p>f` is the same rule.

## 2. Checking your results

In **Test words**, write one word per line. To check a result, write the word, `=`, and the form you expect:

```
pata = fata
kapa = kafa
```

Each word gets a ✓ when the result matches and a ✗ when it doesn’t, so you see at once whether a new rule broke an old result. Keep a handful of test words that show each change you add. See [Testing, errors and warnings](sc-testing).

## 3. Where a change happens: environments

Most changes only happen in some places. After the change, a `/` introduces the **environment**, with `_` standing for the target:

```
k > g / a_a
```

| Input | Output |
|---|---|
| kaka | kaga |
| aka | aga |
| iki | iki |

`a_a` means “between two a’s”. The first k of *kaka* is at the start of the word, so it stays.

A `#` is the edge of the word:

```
s > h / #_
n > 0 / _#
```

| Input | Output |
|---|---|
| sasan | hasa |
| asa | asa |

`#_` is the start of the word, `_#` the end. A `0` after the arrow deletes the target. See [Environments](sc-environments) for everything an environment can say.

## 4. Groups of sounds: classes

Writing `k > g / a_a`, `k > g / i_i` and so on for every vowel would be tedious. `V` is a built-in **class**: any vowel.

```
k > g / V_V
```

| Input | Output |
|---|---|
| aka | aga |
| iku | igu |
| akta | akta |

`C` is any consonant. Other built-in classes include `N` (nasals), `O` (obstruents), `L` (liquids), `STOP` and `F` (fricatives); the **Outline** tab lists them all. Make your own with `class`:

```
class FRONT = {i e}
k > t͡ʃ / _FRONT
```

| Input | Output |
|---|---|
| ki | t͡ʃi |
| ke | t͡ʃe |
| ka | ka |

A class name starts with a capital letter. `{i e}` is a **list**: any one of its items.

## 5. Features: describing sounds the way phonologists do

Now voice all three voiceless plosives between vowels. You could write three rules, or one with **features**:

```
[+plosive, -voice] > [+voice] / V_V
```

| Input | Output |
|---|---|
| apa | aba |
| ata | ada |
| aka | aga |
| asa | asa |

`[+plosive, -voice]` is every voiceless plosive. After the arrow, `[+voice]` changes only voicing: p becomes b, t becomes d, k becomes g, and everything else about each sound stays. s is a fricative, so it doesn’t match.

Every place and manner has a name (`[+bilabial]`, `[+velar]`, `[+fricative]`, `[+nasal]`…), and there are binary features underneath (`[+labial]`, `[+continuant]`, `[-sonorant]`…). See [Features and natural classes](sc-features).

## 6. Many changes at once: lists

A list before the arrow pairs with a list after it, item by item:

```
{ai au} > {e o}
```

| Input | Output |
|---|---|
| kai | ke |
| tauta | tota |

This is one rule, applied once: ai becomes e and au becomes o at the same time. Lists are also the safe way to make changes that would otherwise collide, like swapping two sounds:

```
{e o} > {o e}
```

| Input | Output |
|---|---|
| teko | toke |

Written as two rules, `e > o` then `o > e`, every vowel would end as e.

## 7. Rule order

Rules apply one after another, top to bottom, each to the result of the one before. Order matters. Here a raising rule creates new i’s, and palatalization then applies to them:

```
e > i / _#
k > t͡ʃ / _i
```

| Input | Output |
|---|---|
| ke | t͡ʃi |
| ki | t͡ʃi |

Raising **feeds** palatalization. Reverse the two rules and *ke* ends as *ki*, because palatalization has already run when the new i appears: the first rule **counterfeeds** the second.

```
k > t͡ʃ / _i
e > i / _#
```

| Input | Output |
|---|---|
| ke | ki |
| ki | t͡ʃi |

The **Trace** tab on the right shows each step for any word, so you can see exactly which rules changed it and in what order.

## 8. Stages: sections

Long histories fall into periods. A line `== Name ==` starts a **section**: the form at that point is kept as an intermediate stage, and you can run a section on its own from the **Outline**.

```
== Early Kesh ==
{ai au} > {e o}

== Old Keshi ==
[+plosive, -voice] > [+voice] / V_V
```

| Input | Output |
|---|---|
| taupa | toba |

For *taupa* the results show *topa* at the end of Early Kesh, and *toba* at the end. In test words, a line `== Early Kesh ==` runs the words below it with that section only.

## 9. Stress

Stress is written with ˈ before the stressed syllable. A `stress` line places it on every word:

```
stress penult
UNSTRESSED > ə / _#
```

| Input | Output |
|---|---|
| patika | paˈtikə |
| kasa | ˈkasə |

`stress penult` stresses the next-to-last syllable. `UNSTRESSED` is a built-in class: vowels with no stress. Stress then drives other changes. Here unstressed vowels between single consonants are lost (syncope):

```
stress first
UNSTRESSED > 0 / VC_CV
```

| Input | Output |
|---|---|
| kalidus | ˈkaldus |
| patana | ˈpatna |

Stress can depend on syllable weight (as in Latin), and there is secondary stress too; see [Stress](sc-rules#stress) and the [cookbook](sc-cookbook#stress-and-syllables).

## 10. Naming things: variables

A **variable** gives a name to anything you would otherwise repeat: a sound, a sequence, a feature matrix, a list.

```
let VOICELESS = [+obstruent, -voice]
VOICELESS > [+voice] / V_V
```

| Input | Output |
|---|---|
| asa | aza |
| ata | ada |

## 11. Reusing rules: functions

A **function** is a set of rules you can run several times with different inputs. Its rules are indented below a `func` line; `%x` is a **parameter**, filled in by each call:

```
func lenite(%x):
    %x > [+continuant] / V_V

lenite({b, d, g})
```

| Input | Output |
|---|---|
| abadaga | aβaðaɣa |

Calling it with a list runs it once per item: `lenite(b)`, `lenite(d)`, `lenite(g)`. See [Variables and functions](sc-functions) and the [function recipes](sc-cookbook#functions-and-variables) for many more patterns.

## 12. Spelling

Rules work on IPA. If your words are spelled differently, `read` rules turn the spelling into IPA before the rules run, and `write` rules turn the result back into spelling:

```
read sh > ʃ
write ʃ > sh
s > ʃ / _i
```

| Input | Output |
|---|---|
| sima | ʃima |

The output column shows the IPA; the **spelling** (*shima*) appears next to it in the results.

## 13. Putting it together

Here is the whole history from Proto-Kesh to Old Keshi, as it might be written for real: sections, comments (`//`), a variable, a function, stress and a list.

```
// Proto-Kesh to Old Keshi

let VOICELESS = [+plosive, -voice]

func lenite(%x):
    %x > [+continuant] / V_V

== Early Kesh ==
// diphthongs become long vowels
{ai au} > {eː oː}
stress penult
// unstressed final vowels reduce
UNSTRESSED > ə / _#

== Old Keshi ==
// voicing, then the voiced stops become fricatives
VOICELESS > [+voice] / V_V
lenite({b, d, g})
// unstressed final schwa is lost
ə > 0 / _#
```

| Input | Output |
|---|---|
| taupaka | toːˈβaɣ |
| kaitu | ˈkeːð |
| pakata | paˈɣað |

Follow *taupaka* through it (the **Trace** tab shows the same steps for any word):

| Step | Form |
|---|---|
| input | taupaka |
| `{ai au} > {eː oː}` | toːpaka |
| `stress penult` | toːˈpaka |
| `UNSTRESSED > ə / _#` | toːˈpakə |
| `VOICELESS > [+voice] / V_V` | toːˈbagə |
| `lenite({b, d, g})` | toːˈβaɣə |
| `ə > 0 / _#` | toːˈβaɣ |

Three things to notice:

- **Voicing feeds lenition.** p and k only become β and ɣ because voicing made them b and g first. Swap the two lines and they would stay voiced plosives.
- **Stress marks are transparent.** In *toːˈpakə* the p is between oː and a with a ˈ in the way, and `V_V` still matches: rules look through stress marks and syllable breaks unless you mention them.
- **Stress was placed before the final vowel was lost.** *pakata* keeps its stress on the second syllable (*paˈɣað*) even though it now ends the word. A second `stress penult` line after `ə > 0 / _#` would move it to the first, because the word now has two syllables.

## Where next

- [How do I…? (cookbook)](sc-cookbook): look up a change by what it does, with a recipe for each.
- [Rules and rule order](sc-rules): every kind of change in detail.
- [Environments](sc-environments), [Features and natural classes](sc-features), [Variables and functions](sc-functions).
- [Example sets](sc-examples): complete historical processes.
- [Notation reference](sc-reference): every symbol, feature and statement in tables.
