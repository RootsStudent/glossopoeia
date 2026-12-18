# 15. Syllabification and phonotactics

**Phonotactics** are the restrictions a language places on combinations of sounds: which clusters are permitted, which consonants may end a word, how complex a syllable may be. Sound changes both create phonotactic patterns and repair violations of them. This chapter shows how to refer to positions within the syllable and how to express repairs.

## Referring to syllable positions

The sound changer divides every word into syllables after each rule, as described in [chapter 7](cb-syllables#syllable-structure), and assigns each sound its position:

| Position | Class | Feature |
|---|---|---|
| consonant in a coda | `CODA` | `[+coda]` |
| consonant in an onset | `ONSET` | `[-coda]` |
| vowel in a closed syllable | `CLOSED` | `[+closed]` |
| vowel in an open syllable | `OPEN` | `[-closed]` |
| vowel in a heavy syllable | `HEAVY` | `[+heavy]` |
| word-initial, word-final | | `#_`, `_#` in an environment |

These features are determined by the word’s structure: rules can test them but cannot assign them. A syllable’s shape changes when sounds are inserted or deleted, and the features are updated accordingly.

Position is a property of the target, so it is written on the target, not in the environment:

```
CODA > [+long] / V_
```

| Input | Output | |
|---|---|---|
| *pasta* | *pasːta* | s closes the first syllable (*pas.ta*) |
| *pata* | *pata* | t begins the second syllable (*pa.ta*) |

## Position-dependent changes

**Overview.** Consonants change in the coda but not in the onset.

**Linguistic explanation.** Codas are prosodically weak: consonants there are shorter, less forcefully articulated and less perceptually salient. Lenition, debuccalization, devoicing and velarization of laterals all apply preferentially in the coda.

**Example.** Andalusian Spanish aspirates /s/ in the coda (*pasta* [ˈpahta]) but not in the onset (*casa* [ˈkasa]). English /l/ is velarized in the coda (*feel* [fiːɫ]) and clear in the onset (*leaf* [liːf]).

**Implementation.** A matrix written directly after a sound restricts it: `s[+coda]` is s in a coda.

```
s[+coda] > h
[+lateral, +coda] > ɫ
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *pasta* | *pahta* | s is in the coda |
| *kasa* | *kasa* | s is in the onset |
| *fiːl* | *fiːɫ* | l is in the coda |
| *liːf* | *liːf* | l is in the onset |

## Sonority and legal clusters

**Overview.** Clusters that violate the sonority sequencing principle are repaired.

**Linguistic explanation.** Speech sounds can be ranked by **sonority**: obstruents < nasals < liquids < glides < vowels. Syllables typically rise in sonority from the onset to the nucleus and fall toward the coda (the **sonority sequencing principle**). Onsets such as *pl* and *tr* rise; *lp* and *rt* fall and are avoided at the beginning of a word. Languages repair such sequences by inserting a vowel or deleting a consonant.

**Implementation.** A schwa is inserted between an initial sonorant consonant and a following obstruent:

```
0 > ə / #[+sonorant, -syllabic]_[+obstruent]
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *rta* | *rəta* | the onset *rt* falls in sonority |
| *lpa* | *ləpa* | the onset *lp* falls in sonority |
| *tra* | *tra* | the onset *tr* rises in sonority |

**Variations.** Deletion of the sonorant: `[+sonorant, -syllabic] > 0 / #_[+obstruent]` gives *ta*. Prothesis: `0 > ə / #_[+sonorant, -syllabic] [+obstruent]` gives *ərta*. Two matrices that refer to consecutive sounds are separated by a space; written together, they would be combined into one matrix.

## Restrictions on word-final consonants

**Overview.** Only certain consonants may end a word; others are lost or followed by an epenthetic vowel.

**Example.** Japanese permits only a nasal word-finally; Italian native words end in vowels or sonorants; Mandarin permits only *n* and *ŋ*.

**Implementation.** Loss of every final obstruent:

```
[+obstruent] > 0 / _#
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *patak* | *pata* | final k is an obstruent |
| *kamp* | *kam* | final p is lost; m remains |
| *kan* | *kan* | n is a sonorant |

The rule applies once: in a word ending in two obstruents, only the last is final when the rule applies, so *kamps* becomes *kamp*. To remove every final obstruent, the rule is repeated until the word no longer changes:

```
[+obstruent] > 0 / _# @repeat
```

| Input | Output | |
|---|---|---|
| *kamps* | *kam* | s is lost, then p, which has become final |

**Variations.** Retention with an epenthetic vowel (as in Japanese loanword adaptation): `0 > u / [+obstruent]_#` gives *pataku*. Neutralization of final nasals: `[+nasal, -syllabic] > ŋ / _#`.

## Repairing illegal sequences

A sequence that a language does not permit can be repaired in several ways, and the choice is a fact about the language’s history. For a cluster of two stops:

| Repair | Rule | *akta* becomes |
|---|---|---|
| epenthesis | `0 > ə / C_C` | *akəta* |
| deletion of the first consonant | `C > 0 / _C` | *ata* |
| complete assimilation | `[+plosive] [+plosive] > 2 2` | *atta* |
| debuccalization of the first | `[+plosive] > [+glottal] / _C` | *aʔta* |
| spirantization of the first | `[+plosive] > [+fricative] / _[+plosive]` | *axta* |

Each of these is attested. Latin *-ct-* became *-tt-* in Italian (*octo* > *otto*), passed through a fricative or glide stage in Western Romance (*nocte* > Portuguese *noite*, Spanish *noche*), and was broken up by epenthesis in many loanword adaptations.

```
[+plosive] > [+fricative] / _[+plosive]
```

| Input | Output | |
|---|---|---|
| *akta* | *axta* | k becomes a fricative before t |
| *apta* | *aɸta* | p becomes a fricative before t |

**Limitations.** The sound changer applies changes; it does not state constraints and search for repairs. Each phonotactic restriction is expressed by the rule that repairs its violations. To generate new words that already conform to a language’s phonotactics, use the [word generator](word-generator).
