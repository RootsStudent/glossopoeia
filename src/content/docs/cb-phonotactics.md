# 15. Syllabification and phonotactics

**Phonotactics** are the rules about which sounds can combine: which clusters a language allows, which consonants can end a word, how many consonants a syllable can have. Sound changes create and repair phonotactic patterns. This chapter shows how to refer to syllable positions and how to write the repairs that keep a language’s words well-formed.

## Working with syllable boundaries

The sound changer divides every word into syllables after each rule (the method is described in [chapter 7](cb-syllables#how-the-sound-changer-sees-syllables)) and gives every sound its position:

| You want | Write |
|---|---|
| a consonant at the end of a syllable | `CODA` or `[+coda]` |
| a consonant at the start of a syllable | `ONSET` or `[-coda]` |
| a vowel in a closed syllable | `CLOSED` or `[+closed]` |
| a vowel in an open syllable | `OPEN` or `[-closed]` |
| a vowel in a heavy syllable | `HEAVY` or `[+heavy]` |
| the start or end of a word | `#_`, `_#` |
| a syllable break written in a word | `.` in the environment |

Positions follow from the word: they are matched, never changed directly. To change a syllable’s shape, add, delete or move sounds; the positions update by themselves.

```
CODA > [+long] / V_
```

| Input | Output |
|---|---|
| pasta | pasːta |
| pata | pata |

*pas.ta* has s in the coda, so it lengthens; in *pa.ta* t is an onset.

**Written breaks.** If your words have syllable breaks written in them (*a.kta*), rules can require one: `k > g / _.` changes k only before a written break. Written breaks don’t change the positions the features report, which always follow the onset rule.

## Changing sounds based on syllable position

**Goal.** Weaken consonants in codas, keep them in onsets.

**Background.** Codas are weak positions: Spanish *s* aspirates in the coda (*pasta* [ˈpahta]) but not in the onset (*casa*); English *l* is velarized in the coda (*feel* [fiːɫ]) and clear in the onset (*leaf*).

**Rule.**

```
s[+coda] > h
[+lateral, +coda] > ɫ
```

| Input | Output |
|---|---|
| pasta | pahta |
| kasa | kasa |
| fiːl | fiːɫ |
| liːf | liːf |

**How it works.** The position goes on the target itself. `s[+coda]` is s narrowed to s at the end of a syllable; `[+lateral, +coda]` is any lateral in a coda. In *kasa* and *liːf* the s and l begin syllables, so they stay.

**Mistakes.** Writing the position as an environment (`s > h / [+coda]`) is an error: an environment always needs `_`, and describes the target’s neighbours, not the target.

## Creating legal consonant clusters

**Goal.** Make clusters obey the sonority hierarchy.

**Background.** Syllables tend to rise in **sonority** toward the vowel and fall after it (the **sonority sequencing principle**): obstruents < nasals < liquids < glides < vowels. Onsets like *pl*, *tr* rise; *lp*, *rt* fall, and are avoided at the start of a word. Languages repair bad onsets by inserting a vowel or deleting a consonant.

**Rule.**

```
0 > ə / #[+sonorant, -syllabic]_[+obstruent]
```

| Input | Output |
|---|---|
| rta | rəta |
| lpa | ləpa |
| tra | tra |

**How it works.** At the start of the word, a sonorant consonant followed by an obstruent is a falling-sonority onset; a schwa is inserted between them. *tra* rises in sonority and is left alone.

**Variations.** Delete the sonorant instead: `[+sonorant, -syllabic] > 0 / #_[+obstruent]`. Prothesis instead: `0 > ə / #_[+sonorant, -syllabic] [+obstruent]` gives *ərta* (note the space: two matrices written together, `[…][…]`, merge into one).

## Restricting word-final consonants

**Goal.** Allow only nasals and liquids at the end of a word.

**Background.** Many languages restrict final consonants: Japanese allows only the nasal (*n*), Italian only sonorants in native words, Mandarin only *n* and *ŋ*. Historically, other final consonants are lost or followed by a vowel.

**Rule.**

```
[+obstruent] > 0 / _#
```

| Input | Output |
|---|---|
| patak | pata |
| kamp | kam |
| kan | kan |

**How it works.** Every final obstruent is deleted. In *kamp*, p goes and m is final.

**Variations.** Keep the consonant and add a vowel (Japanese loanword adaptation): `0 > u / [+obstruent]_#` gives *pataku*. Merge every final nasal into one: `[+nasal, -syllabic] > ŋ / _#`.

**Mistakes.** The rule applies once: in *kamps*, only s is final when the rule looks, so p remains (*kamp*). To strip every final obstruent, add `@repeat` (apply until nothing changes): `[+obstruent] > 0 / _# @repeat` turns *kamps* into *kam*.

```
[+obstruent] > 0 / _# @repeat
```

| Input | Output |
|---|---|
| kamps | kam |

## Repairing illegal sound sequences

A sequence that the language doesn’t allow can be repaired in several ways. Choose the one your language used: each is a different history.

| Repair | Rule | *akta* becomes |
|---|---|---|
| **Epenthesis**: insert a vowel | `0 > ə / C_C` | *akəta* |
| **Deletion** of the first consonant | `C > 0 / _C` | *ata* |
| **Assimilation**: make them identical | `[+plosive] [+plosive] > 2 2` | *atta* |
| **Debuccalization** of the first | `[+plosive] > [+glottal] / _C` | *aʔta* |
| **Spirantization** of the first | `[+plosive] > [+fricative] / _C` | *axta* |

```
0 > ə / C_C
```

| Input | Output |
|---|---|
| akta | akəta |

```
[+plosive] > [+fricative] / _[+plosive]
```

| Input | Output |
|---|---|
| akta | axta |
| apta | aɸta |

The second is the history of Latin *-ct-*, *-pt-* in some Romance varieties (*nocte* > Portuguese *noite* passes through a fricative stage).

**Limits.** The sound changer applies changes, not constraints. There is no statement that says “no word may contain *kt*” and finds the repair by itself: you write the repair, which is how phonotactic restrictions arise in history anyway. For generating new words that already obey your phonotactics, use the [word generator](word-generator).
