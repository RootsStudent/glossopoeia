# 4. Understanding rule environments

Most sound changes are **conditioned**: they happen only next to certain sounds or in certain positions. The environment, after `/`, says where. `_` stands for the target; what is written to its left must come right before the target, and what is written to its right right after it.

## Changing sounds everywhere

**Goal.** Change a sound in every word, wherever it occurs.

```
ʍ > w
```

| Input | Output |
|---|---|
| ʍat | wat |
| aʍa | awa |

**How it works.** With no environment, the change is **unconditioned**: it applies everywhere. English lost ʍ this way in most accents (*which* sounds like *witch*).

**Mistakes.** An unconditioned change applies to sounds created by earlier rules too. If an earlier rule produced ʍ, this one changes it as well.

## Changing sounds before another sound

**Goal.** Change k to t͡ʃ before i.

```
k > t͡ʃ / _i
```

| Input | Output |
|---|---|
| kiki | t͡ʃit͡ʃi |
| kaki | kat͡ʃi |
| ik | ik |

**How it works.** `_i`: the target, then i. The k of *ik* has nothing after it, so it doesn’t change. A change conditioned by what follows is called **regressive** or **anticipatory**: the speaker anticipates the next sound.

**Variations.** Use a class or features for the following sound: `k > t͡ʃ / _[+front]` before every front vowel.

## Changing sounds after another sound

**Goal.** Change a to e after j.

```
a > e / j_
```

| Input | Output |
|---|---|
| jat | jet |
| tja | tje |
| aja | aje |

**How it works.** `j_`: j, then the target. The first a of *aja* comes before j, not after it, so it stays. A change conditioned by what precedes is **progressive** or **perseverative**.

## Changing sounds between two sounds

**Goal.** Voice s between vowels.

```
s > z / V_V
```

| Input | Output |
|---|---|
| asa | aza |
| sas | sas |
| asta | asta |

**How it works.** Both sides must match: a vowel right before, a vowel right after. In *asta* the s is followed by t, so it stays.

## Word-initial and word-final positions

**Goal.** Change sounds at the edges of words.

```
h > 0 / #_
[+obstruent] > [-voice] / _#
```

| Input | Output |
|---|---|
| hund | unt |
| aha | aha |

**How it works.** `#` is the edge of the word: `#_` is word-initial, `_#` word-final. The h of *aha* is inside the word, so it stays.

**Variations.** `#_V` is “at the start of the word, before a vowel”; `_C#` is “before a final consonant”.

## Syllable-initial and syllable-final positions

**Goal.** Change consonants depending on their place in the syllable.

```
[+obstruent, +coda] > [-voice]
```

| Input | Output |
|---|---|
| badga | batga |
| bad | bat |
| abra | abra |

**Background.** Many languages devoice obstruents at the end of a syllable, not just the end of a word (German *Bad* [baːt], *Erdgeschoss* with [t]).

**How it works.** Every consonant has the feature **[coda]**: `+` when it ends a syllable, `-` when it begins one. The built-in classes `CODA` and `ONSET` name them. Syllables are worked out from the vowels: between two vowels, the last consonant (or an obstruent followed by a liquid or glide) begins the next syllable, and the rest end the syllable before. So *badga* is *bad.ga*, and *abra* is *a.bra*, where b begins a syllable and keeps its voice.

| Word | Syllables | Coda consonants |
|---|---|---|
| badga | bad.ga | d |
| abra | a.bra | none |
| pasta | pas.ta | s |
| patra | pa.tra | none |

Vowels have the matching features **[closed]** (in a syllable ending in a consonant) and **[heavy]** (a two-mora syllable); see [chapter 15](cb-phonotactics).

**Limits.** The syllable division follows this one rule. Languages differ in where they divide clusters (is *akta* *ak.ta* or *a.kta*?); the sound changer always gives one consonant (or an obstruent and a liquid or glide) to the following syllable. Syllable breaks written in a word (*a.kta*) are kept, but don’t change the division the features use.

## Using natural classes in environments

**Goal.** Condition a change on a group of sounds.

```
a > ə / _N#
e > i / _[+palatal]
```

| Input | Output |
|---|---|
| kan | kən |
| kaj | kaj |
| kej | kij |

**How it works.** Any class or feature matrix can stand in an environment, and matches any one sound in it. `N` is the built-in class of nasal consonants; `[+palatal]` is every palatal consonant (j among them).

## Optional parts, repetition and distance

Four more tools describe longer contexts:

```
a > e / _(C)#
```

| Input | Output |
|---|---|
| ta | te |
| tak | tek |
| takt | takt |

`(C)` is optional: the rule applies with or without a consonant there.

```
V > [+long] / _C*#
```

| Input | Output |
|---|---|
| ta | taː |
| takt | taːkt |

`C*` is any number of consonants, including none: “the last vowel of the word”.

```
r > l / r…_
```

| Input | Output |
|---|---|
| rara | rala |
| rata | rata |

`…` (or `...`) is anything in between: “after an r anywhere earlier in the word”.

```
a > e / _!V
```

| Input | Output |
|---|---|
| kak | kek |
| kai | kai |

`!V` is any one sound that is not a vowel. It needs a sound to be there, so it doesn’t match at the end of a word; add `_#` as a second environment to include it.

## Several environments and exceptions

```
s > h / #_, V_V unless _i
```

| Input | Output |
|---|---|
| sasa | haha |
| asi | asi |
| sis | sis |

Commas separate environments: the rule applies if **any** of them matches. `unless` adds **exceptions**: the rule doesn’t apply where any of them matches. Here s becomes h at the start of a word or between vowels, but never before i.

## Next

You now know the whole basic notation. [Part II](cb-consonants) is the cookbook proper, starting with consonant changes. For the formal details of environments, see [Environments](sc-environments) in the reference.
