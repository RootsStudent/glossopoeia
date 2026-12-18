# 24. Intermediate recipes

Six projects that combine several rules into a system. They use features, α-variables, functions and rule order.

## Create a five-vowel system from a larger inventory

**Goal.** Reduce a twelve-vowel system with length (i ɪ e ɛ a ɑ o ɔ u ʊ y ø, short and long) to five short vowels: i e a o u.

**Background.** Vowel systems shrink through mergers: Greek went from a rich system to five vowels; Spanish has five vowels from Latin’s ten. The result depends on which vowels merge with which.

**Sounds.**

| Before | After |
|---|---|
| i ɪ y | i |
| e ɛ ø | e |
| a ɑ | a |
| o ɔ | o |
| u ʊ | u |
| any long vowel | short |

**Steps.** Write the length rule first: the list in the second rule names short vowels, so long ones must be shortened before it runs.

**Rule.**

```
[+syllabic, +long] > [-long]
{ɪ ɛ ɑ ɔ ʊ y ø} > {i e a o u i e}
```

| Input | Output |
|---|---|
| pɪt | pit |
| mɛːra | mera |
| bɔt | bot |
| kyːn | kin |
| sø | se |
| ɑla | ala |
| tʊk | tuk |

**How it works.** Rule 1 removes length from every vowel. Rule 2 maps each vowel that has to go onto its target: ɪ > i, ɛ > e, ɑ > a, ɔ > o, ʊ > u, y > i, ø > e. Vowels already in the five-vowel set (i e a o u) aren’t in the list, so they don’t change.

**Mistakes.** In the other order, *mɛːra* keeps ɛ: the list says ɛ, and ɛː is a different sound. A list matches sounds exactly as written, diacritics included.

**Variations.** Keep length as a contrast: leave out rule 1 and add the long vowels to the list. Merge front rounded vowels into back ones instead (y > u, ø > o), as happened in some Germanic dialects.

## Develop nasal assimilation

**Goal.** Every nasal takes the place of the consonant after it.

**Rule.**

```
[+nasal, -syllabic] > [αplace] / _[-syllabic, αplace]
```

| Input | Output |
|---|---|
| anba | amba |
| imka | iŋka |
| unfa | uɱfa |
| amdo | ando |

**How it works.** `[αplace]` copies every place feature from the following consonant. Before b, a nasal is bilabial (m); before k, velar (ŋ); before f, labiodental (ɱ); before d, alveolar (n).

**Steps.** Include a test word for every place of articulation in your language, and one with a nasal before a vowel (*ana*) to check nothing happens there.

**Variations.** Only before stops: `_[+plosive, αplace]`. Across morpheme boundaries: [Prefix-conditioned changes](cb-morphophonology#prefix-conditioned-changes).

**See also.** [Nasal assimilation](cb-assimilation#nasal-assimilation).

## Create progressive front-vowel harmony

**Goal.** Suffix vowels agree in backness with the root, Turkish-style, without changing roots.

**Sounds.** Front i e y ø, back ɯ a u o. Suffixes are written with front vowels.

**Rule.**

```
class FRONT = {i e y ø}
class BACK = {ɯ a u o}
FRONT > BACK / BACK C* + C* _, +…BACK C* _ @ltr
```

| Input | Output |
|---|---|
| kul+lerin+de | kul+larɯn+da |
| sel+lerin+de | sel+lerin+de |
| tapa+ki+ler | tapa+kɯ+lar |

**How it works.** Each front vowel after a back vowel becomes the back vowel in the same list position, but only after a `+` (root control). `@ltr` passes the value from suffix to suffix.

**Steps.** Write every test word with `+` between the root and each suffix. Check a root with front vowels (*sel*) and one with back vowels (*kul*), and several suffixes in a row.

**Mistakes.** Forgetting `@ltr`: only the first suffix harmonizes. Forgetting `+` in a word: nothing harmonizes.

**See also.** [Vowel harmony](cb-vowel-harmony), which builds complete Turkish and Finnish systems.

## Create a system of intervocalic lenition

**Goal.** Four steps of weakening between vowels, each sound moving exactly one step.

**Background.** In lenition chains, every series weakens at once: voiceless stops voice, voiced stops spirantize, voiced fricatives are lost, voiceless fricatives debuccalize. Western Romance and Celtic show such chains.

**Sounds.**

| Before | After |
|---|---|
| p t k | b d g |
| b d g | β ð ɣ |
| v z ɣ (voiced fricatives) | ∅ |
| f s x (voiceless fricatives) | h |

**Rule.**

```
func lenite(%from, %to):
    %from > %to / V_V

lenite({[+fricative, +voice], [+plosive, +voice], [+plosive, -voice], [+fricative, -voice]}, {0, [+fricative], [+voice], h})
```

| Input | Output |
|---|---|
| apaka | abaga |
| abada | aβaða |
| asa | aha |
| aza | aa |

**How it works.** The function holds the rule once. Called with two lists, it runs once for each pair, in order: voiced fricatives are deleted, then voiced stops become fricatives, then voiceless stops voice, then voiceless fricatives become h. Because the weakest step runs first, a sound that moves one step isn’t moved again by a later call (a counterfeeding order).

**Mistakes.** Ordering the steps from the strongest: p would become b, then β, then ∅, in one history.

**Variations.** A language that took only the first two steps: `lenite({[+plosive, +voice], [+plosive, -voice]}, {[+fricative], [+voice]})`.

## Develop word-final devoicing

**Goal.** Final obstruents devoice, and clusters agree in voicing.

**Rule.**

```
[+obstruent] > [-voice] / _#
[+obstruent] > [αvoice] / _[+obstruent, αvoice]
```

| Input | Output |
|---|---|
| bad | bat |
| gazd | gast |
| bad+a | bad+a |
| abtak | aptak |

**How it works.** Rule 1 devoices the final consonant. Rule 2 makes each obstruent agree in voicing with the obstruent after it, so in *gazd*, z agrees with the now voiceless t. With a suffix (*bad+a*), d isn’t final, and the stem alternates: *bat* ~ *bad+a*.

**Steps.** Order matters: devoicing first, then assimilation, so the new voiceless final consonant spreads its voicelessness leftward.

**Variations.** Syllable-final instead of word-final: `[+obstruent, +coda] > [-voice]`.

## Create a consonant cluster simplification system

**Goal.** Allow at most two consonants anywhere, and no final cluster ending in a stop after a stop.

**Rule.**

```
C > 0 / C_C#
[+plosive] > [αplace] / _[+plosive, αplace]
0 > ə / C_CC
```

| Input | Output |
|---|---|
| kanst | kant |
| akpa | appa |
| ankla | anəkla |
| astra | asətra |

**How it works.** Three repairs, in order. A final three-consonant cluster loses its middle member. Two adjacent plosives become identical (a geminate). Any remaining three-consonant cluster is broken by ə.

**Mistakes.** *astra* gets a vowel too, because *str* is three consonants. If your language allows obstruent + liquid onsets, exempt them: `0 > ə / C_CC unless C_[+obstruent]L`.

**Variations.** Replace the epenthesis with deletion (`C > 0 / C_C`) for a language that loses consonants rather than gaining vowels.
