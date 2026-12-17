# Rules and rule order

A sound change rule has the shape of a phonological rewrite rule:

```
target > change / environment
```

- The **target** (the structural description’s focus) is what changes: a sound, a sequence, a class, or a feature matrix.
- The **change** (the structural change) is what it becomes.
- The **environment** (the conditioning context) says where, with `_` standing for the target. It is optional: without it, the rule applies everywhere.

The arrow can be written `>`, `->` or `→`. Spaces are optional except where they separate things: `p>b/V_V` and `p > b / V _ V` are the same rule.

```
p > f                     p becomes f everywhere
p > b / V_V               between vowels
p > b / V_V unless _i     between vowels, except before i
```

## Kinds of change

### Substitution

One sound or sequence replaces another.

```
θ > f
sk > ʃ
k > t͡ʃ / _i
```

A sequence target (`sk`) matches only that sequence, and is replaced as a whole.

### Feature change

A feature matrix after the arrow changes only those features of the target and keeps all the others, so one rule covers a whole natural class:

```
[-voice, -sonorant] > [+voice] / V_V      p t k s f > b d g z v
[+syllabic] > [+nasal] / _[+nasal]        a e o > ã ẽ õ before a nasal
V > [+long] / _#                          a final vowel lengthens
```

The new sound is found from its features: p with [+voice] is b; pʰ with [+voice] is bʰ (the aspiration is kept); ã with [+long] is ãː. When no IPA letter has the features, diacritics are added (t with [+high, +front] is tʲ). See [Features and natural classes](sc-features#changing-features).

### Deletion

`0` (or `∅`) after the arrow deletes the target.

```
V > 0 / C_#             apocope: a final vowel after a consonant is lost
h > 0                   h is lost everywhere
```

### Insertion

`0` before the arrow inserts the change at the position of `_`. An insertion needs an environment.

```
0 > e / #_sC            prothesis: scola > escola
0 > ə / C_C#            epenthesis: film > filəm
```

### Lists

Curly braces hold a list. Before the arrow, a list matches any one of its items; after the arrow, a list pairs with the list in the same place, item by item:

```
{p t k} > {b d g} / V_V
{a e i} > {e i aj}
```

Items are separated by spaces, or by commas when an item is longer than one sound: `{a, ei, ou}`. An item can be `0`: `{h ʔ} > {0 0}`. The two lists must have the same number of items.

All changes in one rule happen at once, so `{a e i} > {e i aj}` turns *tapeti* into *tepitaj*: each vowel moves one step and none moves twice. This is how chain shifts are written in a single rule.

A [class](sc-features#natural-classes) written as a list of sounds pairs the same way: with `class Stops = p t k` and `class Voiced = b d g`, the rule `Stops > Voiced / V_V` voices each stop to its partner. A class defined by features has no order, so it can’t pair; use a feature change instead.

### Several parts, metathesis and references

A target can have several parts. When the change has the same number of parts, each changes into the one in the same place:

```
V C > [+long] 0 / _#          (the vowel lengthens, the consonant goes)
```

After the arrow, a number stands for that part of the target as it was matched, so parts can be reordered, copied or modified:

```
r V > 2 1 / C_C               metathesis: brid > bird
C > 1 1 / V_V                 gemination: ata > atta
V s > 1[+long] / _C           compensatory lengthening: nisdos > niːdos
```

When the change has a different number of parts from the target, it is written out in full: numbers, sounds, and numbers with features (`1[+long]`). A feature matrix on its own then has no part to apply to, and is reported as an error.


### The same sound: indices

A number written right after a class or feature matrix, with no space, is an **index**: every element with the same index must be the same sound. This is the usual subscript notation of phonology (V₁ … V₁).

```
V1 V1 > V1[+long]                 two identical vowels merge into a long one: taa > taː
V1 V1 V1 > V1[+long]              three identical vowels: taaa > taː (taea is left alone)
C1 C1 > C1 / V_V                  degemination: atta > ata, but atka stays
V1 > 0 / _C V1                    a vowel is lost before a consonant and the same vowel
V1 C V2 > V2 C V1                 two vowels swap places: tapo > topa
```

Indices work on classes (`V1`, `C2`, `Stops1`) and on matrices (`[+syllabic]1`), in the target and in the environment. After the arrow, `V1` is the sound that index 1 matched, and `V1[+long]` is that sound with the change. An index used after the arrow must appear before it, in the target or the environment.

A class or variable whose name itself ends in a number (`class V1 = …`) is used by its name, not as an index.

## Comments and sections

```
// a comment, to the end of the line
# a comment, when # starts the line

== Old Period ==
p > f
== Middle Period ==
f > h / #_
```

A **section** starts with a line `== Name ==` (or `section Name`) and runs to the next section. Sections organize long rule sets, can be run on their own (from the Outline, or the **Run** menu), and act as **stages**: when words are derived, the form at the end of each section is kept as an earlier form of the word, shown in its etymology.

## Rule order

Rules apply **in the order they are written**, each to the output of the one before. Rule ordering is where historical phonology gets its explanatory power, and the editor makes it easy to experiment: move a line and the results update.

```
p > b / V_V
b > β / V_V
```

*apa* becomes *aba*, then *aβa*: the first rule **feeds** the second. In the opposite order, *apa* stops at *aba*, because by the time p becomes b, the rule turning b into β has already run: the order **counterfeeds**.

```
e > i / _#
k > t͡ʃ / _i
```

Here raising **feeds** palatalization: *ke* becomes *ki*, then *t͡ʃi*. Swap the two lines and *ke* ends as *ki*: palatalization has already run when the new i appears. The same two changes give different languages depending on their order. The **Trace** tab shows each step for any word, and the **Rules** tab shows which rules changed which words, which makes bleeding and feeding relations easy to see.

## Stress

Stress is written in words with ˈ before the stressed syllable (*paˈtaka*), and there are three ways to work with it.

### Placing stress

A `stress` line puts stress on every word, wherever it is in the rules:

```
stress penult
```

| Line | Stresses |
|---|---|
| `stress first` | the first syllable |
| `stress second` | the second syllable |
| `stress last` | the last syllable |
| `stress penult` | the next-to-last syllable |
| `stress antepenult` | the third syllable from the end |
| `stress clear` | nothing: removes primary stress marks |

Add `unless stressed` to leave words that already have a stress mark alone: `stress penult unless stressed` gives a default to unmarked words only.

Syllables are counted by their vowels (and syllabic consonants), and a word too short for the position is stressed on its nearest syllable: with `stress antepenult`, a two-syllable word is stressed on its first. Monosyllables are stressed too, so every word has exactly one primary stress after a `stress` line.

The mark goes before the syllable’s onset: the whole cluster at the start of a word (*ˈastra*, *ˈpatra*), otherwise one consonant, or an obstruent followed by a liquid or glide (*paˈtra*, *pakˈta*). In a word with syllable breaks written in it, the mark replaces the break (*pa.ta.ka* becomes *paˈta.ka*).

### Matching stress

Every vowel has the feature **[stress]**: `+` for the first vowel after a ˈ mark, `-` for the others. Consonants have no value.

```
STRESSED > [+long] / _C*V          stressed vowels lengthen in open syllables
UNSTRESSED > ə / _#                unstressed final vowels reduce
V[-stress] > 0 / VC_CV             syncope of unstressed vowels
[-sonorant, +continuant, -voice] > [+voice] / UNSTRESSED_     Verner’s law
```

`STRESSED` and `UNSTRESSED` are built-in classes (`[+syllabic, +stress]` and `[+syllabic, -stress]`). The stress mark itself can also be written in an environment: `e > ie / ˈC*_` is “e in a stressed syllable”.

### Moving stress

Changing [stress] moves the mark:

```
V > [+stress] / _#                 stress moves to a final vowel
V[+stress] > [-stress]             all stress is removed
```

`[+stress]` puts the primary stress on that vowel and takes it off the word’s other syllable; `[-stress]` removes the vowel’s stress. A consonant can’t carry stress; a rule that tries leaves it unchanged, with a warning.

Stress is recalculated after every rule, so a rule that deletes or inserts vowels keeps the marks where they belong.

## How a rule applies to a word

By default a rule is **simultaneous**: every place where it applies is found in the word as it was before the rule, and all of them change together. Matches don’t overlap and are found from left to right.

```
e > i / i_
```

turns *ieee* into *iiee*: only the e directly after the original i changes, because the newly made i was not there when the rule looked.

Three options at the end of a rule change this:

| Option | Effect |
|---|---|
| `@ltr` | Left to right, one place at a time: each change is visible to the next. `e > i / i_ @ltr` turns *ieee* into *iiii*. Used for harmony and spreading. |
| `@rtl` | The same from right to left. `e > i / _i @rtl` turns *eeei* into *iiii*. |
| `@repeat` | Apply the rule again and again until the word stops changing (at most 100 times). `aa > a @repeat` reduces *aaaa* to *a*. |

`@repeat` can be combined with `@ltr` or `@rtl`.
