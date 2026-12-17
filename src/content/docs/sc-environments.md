# Environments

The environment, after `/`, says where a change happens. It is a pattern of sounds around the target, with `_` marking the target’s place, exactly as in phonological rule notation.

```
p > b / V_V           between vowels (intervocalic)
s > h / #_            at the start of a word
e > 0 / _#            at the end of a word
k > t͡ʃ / _[+front]    before a front sound
n > ŋ / _k            before k
```

Without an environment, a rule applies wherever its target occurs.

## The parts of an environment

| Notation | Meaning | Example |
|---|---|---|
| `_` | the target’s position (exactly one per environment) | `V_V` |
| sounds | those sounds | `s_t` |
| classes and variables | any member | `C_#` |
| `[…]` | any sound with these features | `_[+nasal]` |
| `{…}` | any one of the items | `_{i e}` |
| `#` | the edge of a word | `#_`, `_#` |
| `(…)` | optional | `_(C)i` |
| `…` or `...` | anything in between, within the word | `i…_` |
| `X*` | any number of X, including none | `ˈC*_` |
| `!X` | any one sound that is not X | `_!V` |

Spaces are optional: `V_V`, `V _ V` and `V_ V` are the same.

### Word edges

`#` stands for the edge of a word: the start in `#_`, the end in `_#`. It belongs at the outer end of the environment; `V#_` is an error. A space inside a test line counts as a word edge too, so `s > h / #_` applies to each word in *sa sa*.

```
[-sonorant, +voice] > [-voice] / _#      final devoicing
0 > e / #_sC                             prothesis before s + consonant
V > 0 / C_#                              apocope
```

### Sequences and longer contexts

An environment can be as long as needed on either side:

```
V > 0 / VC_CV            syncope: the middle vowel of VCVCV
a > e / _Ci              a before a consonant and i
ŋ > n / #V_              after a word-initial vowel
```

### Optional parts

Parentheses mark a part that may or may not be there:

```
a > e / _(C)i            before i, or before a consonant and i
```

changes *tai* to *tei* and *tapi* to *tepi*, but not *tappi*, where two consonants intervene. Parentheses can hold several sounds: `_(CC)i`.

### Anything in between

`…` (or three full stops) matches any stretch of sounds within the word, including none. It expresses long-distance conditioning such as umlaut and harmony:

```
a > e / _…i              a before an i later in the word
```

changes *tapali* to *tepeli*: both a’s have an i somewhere after them. *tapalu* has no i, so it stays.

### Repetition

`*` after an element means any number of it, including none, which is the phonologist’s C₀:

```
e > ie / ˈC*_            e in a stressed syllable, after any onset
a > e / _C*i             a before i with only consonants between
```

### Negation

`!` before a sound, class or matrix matches any single sound that is not it:

```
k > x / _!V              k before something that is not a vowel
```

`!` consumes one sound, so it doesn’t match at the end of a word: write `_!V, _#` to include that position.

## Several environments

Separate environments with commas; the rule applies in any of them. This is the notation’s version of braces in rule notation:

```
s > h / #_, V_V          initially, or between vowels
t > d / V_V, V_r
```

## Exceptions

`unless` introduces environments where the rule does not apply, even if the main environment matches:

```
s > h / V_V unless _i         between vowels, but not before i
s > h unless _#               everywhere except at the end
k > t͡ʃ / _V unless _a, _o    before vowels other than a and o
```

An exception is checked against the same occurrence of the target: *asa* becomes *aha*, *asi* stays.

## Features and α-variables in environments

Environments use the same feature matrices and classes as targets:

```
[+syllabic] > [+nasal] / _[+nasal, +consonantal]
[-sonorant] > [αvoice] / _[-sonorant, αvoice]
```

An α-variable in the environment can carry a value to the change, as in assimilation; see [α-variables](sc-features#variables-agreement).

## Stress marks and syllable breaks

Stress marks and syllable breaks are skipped when matching, so `V_V` matches across them: *aˈpa* has p between vowels. To require one, write it: `ˈC*_` is the vowel of a stressed syllable, `._` the start of a syllable.

## What isn’t an environment

- `_` must appear exactly once. To change two sounds at once, put both in the target: `V C > …` (see [Several parts](sc-rules#several-parts-metathesis-and-references)).
- `(…)`, `…`, `*`, `!` and `#` belong in the environment; in the target or change they are errors.
- Environments are separated by commas; a second `/` is an error.
