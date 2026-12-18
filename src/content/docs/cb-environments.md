# 4. Rule environments

Most sound changes are **conditioned**: they affect a sound only in a particular phonological context. Intervocalic voicing affects consonants between vowels; palatalization affects consonants before front vowels; final devoicing affects consonants at the end of a word. The **environment** of a rule states this context.

An environment is written after `/`. The underscore `_` stands for the target; what is written to its left must immediately precede the target, and what is written to its right must immediately follow it.

## Conditioning by a following sound

Most conditioned changes are triggered by the following sound, because speakers anticipate the articulation of the next segment. Such changes are **anticipatory** (or **regressive**: the influence runs backwards, from right to left). Palatalization of velars before front vowels is the classic example: Latin *centum* [k] > Italian *cento* [t͡ʃ].

```
k > t͡ʃ / _i
```

| Input | Output | |
|---|---|---|
| *kiki* | *t͡ʃit͡ʃi* | both k’s precede i |
| *kaki* | *kat͡ʃi* | only the second k precedes i |
| *ik* | *ik* | k is final; nothing follows it |

## Conditioning by a preceding sound

A change triggered by the preceding sound is **perseverative** (or **progressive**: the influence runs forwards). In several Slavic languages, *a* was fronted after palatal consonants; the constructed rule below shows the pattern.

```
a > e / j_
```

| Input | Output | |
|---|---|---|
| *jat* | *jet* | a follows j |
| *aja* | *aje* | only the second a follows j |

## Conditioning on both sides

An environment can specify both neighbours. Both must be present:

```
s > z / V_V
```

| Input | Output | |
|---|---|---|
| *asa* | *aza* | s has a vowel on each side |
| *asta* | *asta* | s is followed by t |
| *sa* | *sa* | s is word-initial |

## Word boundaries

`#` represents a word boundary: `#_` is word-initial position, `_#` word-final position. Word edges are prominent conditioning environments. Initial position favours strengthening and preservation; final position favours weakening, devoicing and loss.

```
h > 0 / #_
[+obstruent] > [-voice] / _#
```

| Input | Output | |
|---|---|---|
| *hund* | *unt* | initial h is lost; final d is devoiced |
| *aha* | *aha* | h is medial, so it remains |

The first rule describes the loss of initial /h/ found in many Romance varieties; the second, final devoicing as in German (*Hund* ‘dog’ [hʊnt]).

## Syllable positions

Many changes depend on a sound’s position in the syllable rather than its neighbours. Consonants at the end of a syllable (the **coda**) are weaker than those at its start (the **onset**), and undergo devoicing, lenition and loss more readily.

Every consonant carries the feature [coda]: + in a coda, − in an onset. The classes `CODA` and `ONSET` name them, and a matrix on the target restricts a rule to one position:

```
[+obstruent, +coda] > [-voice]
```

| Input | Output | |
|---|---|---|
| *badga* | *batga* | d closes the first syllable (*bad.ga*) |
| *bad* | *bat* | d closes the only syllable |
| *abra* | *abra* | b begins the syllable *bra*: obstruent and liquid form an onset |

Syllable boundaries are determined from the vowels: between two vowels, the last consonant, or an obstruent followed by a liquid or glide, begins the next syllable, and any consonants before it close the preceding one. Vowels carry the corresponding features [closed] (their syllable has a coda) and [heavy] (it has two moras). [Chapter 7](cb-syllables#syllable-structure) describes the division in detail.

## Natural classes in environments

An environment may contain any class or feature matrix, which matches any one sound of that class:

```
a > ə / _N#
e > i / _[+palatal]
```

| Input | Output | |
|---|---|---|
| *kan* | *kən* | a precedes a final nasal |
| *kej* | *kij* | e precedes the palatal glide j |
| *kaj* | *kaj* | a precedes j, but the first rule requires a nasal |

## Optional elements, repetition, distance and negation

Four further devices describe longer or less fixed contexts.

**Optional elements** are written in parentheses. `_(C)#` is “before the end of the word, with or without one consonant in between”:

```
a > e / _(C)#
```

| Input | Output | |
|---|---|---|
| *ta* | *te* | a is final |
| *tak* | *tek* | one consonant follows |
| *takt* | *takt* | two consonants follow |

**Repetition**: an element followed by `*` matches any number of occurrences, including none. `_C*#` is “followed only by consonants up to the end of the word”, which identifies the last vowel:

```
V > [+long] / _C*#
```

| Input | Output | |
|---|---|---|
| *ta* | *taː* | a is the last vowel |
| *takt* | *taːkt* | only consonants follow a |

**Distance**: `…` (or `...`) matches any material within the word. `r…_` is “with an r anywhere earlier in the word”, the typical context of dissimilation ([chapter 9](cb-dissimilation)):

```
r > l / r…_
```

| Input | Output | |
|---|---|---|
| *rara* | *rala* | the second r has an r earlier in the word |
| *rata* | *rata* | there is only one r |

**Negation**: `!` followed by a sound, class or matrix matches any single sound that is not a member of it. `_!V` is “before a sound that is not a vowel”. Since it requires a sound, it does not match at the end of a word:

```
a > e / _!V
```

| Input | Output | |
|---|---|---|
| *kak* | *kek* | a precedes a consonant |
| *kai* | *kai* | a precedes a vowel |
| *ka* | *ka* | nothing follows a; add `_#` as a second environment to include this case |

## Alternative environments and exceptions

Environments separated by commas are alternatives: the rule applies if any of them is satisfied. `unless` introduces **exceptions**, contexts in which the rule does not apply even if an environment is satisfied:

```
s > h / #_, V_V unless _i
```

| Input | Output | |
|---|---|---|
| *sasa* | *haha* | initial and intervocalic s both change |
| *asi* | *asi* | intervocalic, but excepted before i |
| *sis* | *sis* | initial, but excepted before i; the final s matches neither environment |

The formal definition of every environment element is in the [notation reference](cb-syntax#environments). [Part II](cb-consonants) begins the cookbook proper.
