# 17. Complex rule environments

Chapter 4 introduced the elements of an environment one at a time. Real conditioning is often more intricate: a change may require several properties at once, apply in several unrelated contexts, exclude particular cases, or depend on sounds at a distance. This chapter shows how to combine the elements precisely.

## Alternative environments

**Overview.** A change applies in several unrelated contexts.

**Linguistic explanation.** A single historical change often has a disjunctive environment. Debuccalization of *s*, for example, may occur word-initially and between vowels, two positions that do not form a natural class. Phonological notation writes such disjunctions with braces; the sound changer separates the alternatives with commas.

```
s > h / #_, V_V, _C
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *sasta* | *hahta* | the first s is initial; the second precedes a consonant |
| *asa* | *aha* | s is intervocalic |
| *as* | *as* | final s matches none of the three environments |

## Combining conditions

**Overview.** A change requires several properties of the target and of its neighbours simultaneously.

Conditions combine in three places:

| Location | Meaning | Example |
|---|---|---|
| a matrix on the target | the target must also have these features | `s[+coda]`, `V[+stress]` |
| a matrix in the environment | a neighbour with these features | `_[+front]` |
| a sequence in one environment | all of these, in this order | `#C_[+nasal]V` |

```
[+plosive, -voice, +coda] > [+glottal] / V_[+sonorant]
```

The rule glottalizes a voiceless plosive that closes a syllable, follows a vowel and precedes a sonorant, all at once.

**Worked example.**

| Input | Output | |
|---|---|---|
| *atma* | *aʔma* | t is a coda, follows a and precedes the sonorant m |
| *akla* | *akla* | k and l form the onset of the second syllable, so k is not a coda |
| *atta* | *atta* | the following t is not a sonorant |

## Optional elements

**Overview.** A context that may or may not include a particular sound.

```
e > i / _(C)i
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *ei* | *ii* | i immediately follows |
| *eki* | *iki* | one consonant intervenes |
| *ekti* | *ekti* | two consonants intervene |

Optional elements may be sequences, `_(C L)V`, and several may occur in one environment, `#(C)(C)_`.

## Exceptions

**Overview.** A change applies generally but not in specified contexts.

**Implementation.** `unless` introduces one or more exceptions, separated by commas. A rule applies where an environment is satisfied and no exception is. Exceptions may stand without a positive environment:

```
k > t͡ʃ / _V unless _a, _o
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *ki* | *t͡ʃi* | k precedes i |
| *ke* | *t͡ʃe* | k precedes e |
| *ka* | *ka* | excepted before a |
| *ko* | *ko* | excepted before o |

Exclusion can also be expressed in the environment itself:

| Device | Meaning | Example |
|---|---|---|
| `!` | any single sound that is not this | `_!V`: before a non-vowel |
| a narrower class | state the permitted context directly | `_[+front]` rather than `_V unless _[+back]` |
| a negative feature | a neighbour lacking a property | `_[-nasal]` |

`!` requires a sound to be present, and therefore does not match at a word boundary:

```
a > e / _!V
```

| Input | Output | |
|---|---|---|
| *kak* | *kek* | k is not a vowel |
| *kai* | *kai* | i is a vowel |

## Natural classes

**Overview.** Sets of sounds used by several rules are defined once and named.

```
class FRONT = {i e y ø}
class SIBILANT = [+sibilant]
class LIQUID = {l r}
SIBILANT > ʃ / _FRONT
LIQUID > 0 / _#
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *sir* | *ʃi* | s precedes front i; final r is lost |
| *zel* | *ʃe* | z also becomes ʃ; final l is lost |

When the change is a single sound, every member of the target class becomes exactly that sound: z loses its voicing. To change only the place of articulation and preserve every other property, the change must be stated in features:

```
class SIBILANT = [+sibilant]
class FRONT = {i e y ø}
SIBILANT > [+postalveolar] / _FRONT
```

| Input | Output | |
|---|---|---|
| *sir* | *ʃir* | s becomes ʃ |
| *zel* | *ʒel* | z becomes ʒ, keeping its voicing |

A class defined as a list can also be paired, member by member, with another list of the same length after the arrow ([Pairing vowels](cb-vowel-harmony#pairing-vowels-features-or-lists)).

## Long-distance conditions

**Overview.** A change depends on a sound that is not adjacent to the target.

Three elements reach across intervening material:

| Element | Intervening material allowed |
|---|---|
| `…` | anything within the word |
| `C*` | consonants only |
| `CLASS*` | members of the class only |

```
r > l / r…_
V > [+long] / _C*#
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *rara* | *ralaː* | the second r has an r earlier in the word; the final a is the last vowel and lengthens |
| *rata* | *rataː* | only one r; the last vowel lengthens |

`…` is appropriate for dissimilation and harmony across the word; `C*` and class repetition restrict the distance to what the process actually spans.

## Sequences as targets

**Overview.** A change affects a sequence of sounds as a unit.

**Example.** Old English *sc* [sk] became [ʃ]: *scip* > *ship*, *fisc* > *fish*.

```
s k > ʃ
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *skip* | *ʃip* | the sequence sk is replaced by ʃ |
| *fisk* | *fiʃ* | the same, word-finally |
| *sak* | *sak* | s and k are not adjacent |

## Identical sounds: indices

**Overview.** A condition requires two positions to contain the same sound.

**Linguistic explanation.** Degemination, the reduction of a double consonant to a single one, applies to identical sounds only. Phonological notation marks identity with subscripts (C₁ … C₁); the sound changer writes the index directly after the class.

**Implementation.** `C1` is a consonant labelled 1; every occurrence of `C1` in the rule must be the same sound. After the arrow, `1` refers to the first part of the target:

```
C1 C1 > 1
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *atta* | *ata* | two identical t’s become one |
| *akta* | *akta* | k and t differ |

Indices also allow two vowels to exchange places across a consonant:

```
V1 C V2 > V2 C V1
```

| Input | Output | |
|---|---|---|
| *tapo* | *topa* | a and o exchange places across p |

## Changing a single word

**Overview.** A change, or an exception to a change, is restricted to one word.

**Linguistic explanation.** Sporadic changes (dissimilation in one word, a borrowing that escaped a regular change, an analogical form) affect individual lexical items. They are represented by an environment that spells out the whole word.

**Implementation.** An environment extending from `#` to `#` identifies one word:

```
p > f / #_ater#
k > t͡ʃ / _i unless #_irk#
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *pater* | *fater* | the environment matches the whole word |
| *pata* | *pata* | a different word |
| *kiki* | *t͡ʃit͡ʃi* | the regular change applies |
| *kirk* | *kirk* | the exception names this word |

The word must be spelled as it stands at that point in the history, after the effects of earlier rules.
