# Sound change notation

This is the complete reference for the **Simple** notation used on the Sound changes page. Every line is one of: a note, a class, a change, a named rule, a stage, a syllables or stress setting, a spelling rule, or a feature declaration. Changes apply from top to bottom.

## Notes

A line starting with `#` is a note and is ignored:

```
# Lenition happened before the vowel shift.
```

## Classes

A name, `=`, and its sounds, separated by spaces (or commas):

```
V = a e i o u
C = p t k b d g m n s l r
Stop = p t k
```

Use a class by its name in any change. **One-letter class names** also work inside a run of letters: `VCV` means a vowel, a consonant, a vowel. Longer names must stand alone (`Stop`, not `Stops`). Classes can contain other classes: `Obs = Stop s`.

Sounds can be several letters: `C = p t k ts tʃ`.

## Changes

```
what > becomes / where
```

- The arrow can be `>`, `->`, `→` or `=>`.
- **where** (the *environment*) is optional: without it, the change happens everywhere.
- In the environment, `_` stands for the sound that changes.

| Change | Means |
|---|---|
| `p > b` | every p becomes b |
| `p > b / V _ V` | p becomes b between vowels |
| `s > h / # _` | s becomes h at the start of a word |
| `e > 0 / _ #` | a final e is lost |
| `0 > e / # _ sC` | e is added before s + consonant at the start |

### Special symbols

| Symbol | Means |
|---|---|
| `#` | the edge of a word (start or end, by its side of `_`) |
| `0` or `∅` | nothing: `x > 0` deletes, `0 > x` inserts |
| `_` | where the changing sound is |
| `(x)` | optional: `_ (C) i` is “before i, or before one consonant and i” |
| `…` or `...` | anything in between, any length: `_ … i` is “anywhere before a later i” |
| `.` | a syllable break, when syllables are on |
| `$1` | a copy of a captured sound (see below) |

### Lists

Braces hold alternatives, separated by spaces or commas:

```
{p t k} > {b d g} / V _ V
```

Lists on both sides **pair up in order**: p → b, t → d, k → g. In an environment, a list means any of them: `/ _ {i e}`. Items can be sequences when separated by commas: `{st, sk} > s`.

### Several places

Separate environments with commas; the change happens in any of them:

```
t > d / V _ V, _ #
```

### Exceptions

Write exceptions after `unless` (or `//`):

```
s > h / V _ V unless _ i
k > tʃ unless _ #
```

The change happens in the environment, except where the exception also matches.

### Changes at the same time

Changes on one line separated by `;` happen **simultaneously**, each looking at the word as it was before the line:

```
a > e; e > a
```

swaps a and e (doing one after the other would make every a and e the same). When two simultaneous changes could apply to overlapping sounds, the earlier one wins.

### Features

With features declared (see [Advanced notation](advanced-notation#features)), matrices in square brackets match and change sounds by their features:

```
[stop] > [fricative] / V _ V
V > [+long] / _ #
```

Feature declarations (`Feature`, `Symbol`, `Diacritic`) are written as in the advanced notation and work in the simple notation too.

### Capturing and copying

Put `$1` after a sound to capture it, and use `$1` to copy it:

```
C$1 > $1 $1 / V _ V
```

doubles a consonant between vowels.

### Repeats

After a sound or class: `+` one or more, `*` any number, `?` optional:

```
V > 0 / V C+ _ #
```

### Syllables and stress in rules

With syllables on, `<syl>` matches one whole syllable and `[+stress]` a stressed sound (when stress is on):

```
V > 0 / _ <syl> #
[-stress] > ə / _ #
```

## Named rules

A name and a colon before a change names it. The name is shown when tracing words:

```
Lenition: {p t k} > {b d g} / V _ V
```

### Rules with steps

A name on its own line, followed by **indented** lines, makes one rule of several steps, applied **in order**:

```
Vowel shift:
    a > ɛ
    ɛ > i / _ #
```

Inside a rule with steps:

- an indented line starting with `otherwise` runs only if no earlier step of the rule changed the word;
- `then` can be written before a step, but steps are already in order;
- `use Name` runs another rule there (see *later* below).

```
Final vowels:
    a > ə / _ #
    otherwise e > 0 / _ #
```

### Options

Options go in parentheses after the name:

| Option | Effect |
|---|---|
| `(repeat)` | Apply again and again until nothing changes (for chains and harmony) |
| `(left to right)` | Apply one match at a time from the start, each seeing the last |
| `(right to left)` | The same from the end |
| `(only V)` | Work on vowels only, as if other sounds were not there (any class or `[feature]`) |
| `(later)` | Do not run here; run where another rule says `use Name` |
| `(always)` | Run here, and again after every later rule |

Several options are separated by commas:

```
Harmony (repeat, only V):
    e > i / i _
```

Here `only V` means harmony skips consonants: `i _` matches the previous vowel, whatever consonants lie between.

## Stages

A line between `==` marks a stage. Derived words keep their form at this point as an earlier form, and testing shows it:

```
== Old Kel ==
```

`Stage: Old Kel` does the same.

## Syllables and stress

```
Syllables: (C) V (C)
Stress: first
```

- **Syllables:** gives the syllable shapes, and words are divided into syllables automatically, again after every change. Several shapes are separated by `|`; the shortest division that works is chosen, left to right. Shapes can mark syllables with a feature: `C V C => [heavy]`.
- `Syllables: explicit` keeps syllable breaks written with `.` in the source words instead; `Syllables: none` turns syllables off again.
- **Stress:** `first`, `last`, `penult` (second to last) or `antepenult` (third to last) stresses that syllable of every word. It needs a Syllables line above it. Stress is shown with `ˈ` before the syllable in the IPA.

## Spelling in and out

```
Read: ph > f; th > θ
Write: tʃ > ch; ʃ > sh
```

- **Read:** lines say how source words are spelled: they turn the source spelling into sounds before any change. They run first, wherever they are written.
- **Write:** lines say how results are spelled. They run last. The derived **headword** is the written form, and the **IPA** is the form before writing.
- Syllable breaks and stress marks are removed from the written form automatically; the IPA keeps them.
- Several Read or Write lines apply one after the other.

## Escaping

To use a symbol literally (for example a sound written `#` or a capital letter that is also a class name), put `\` before it: `\V`.

## A complete example

```
# Classes
V = a e i o u
C = p t k b d g f θ x ʃ m n s l r

Read: ph > f; th > θ

Syllables: (C) (C) V (C)
Stress: first

Lenition: {p t k} > {b d g} / V _ V
Apocope: V > 0 / V C _ #

== Middle period ==

Palatalization: k > tʃ / _ {i e}

Write: tʃ > ch
```

*phetoki* → fetoki (reading) → ˈfe.to.ki (syllables, stress) → ˈfe.do.gi (lenition) → ˈfe.dog (apocope; middle period) → written **fedog**, IPA ˈfe.dog.
