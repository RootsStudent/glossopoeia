# 12. Metathesis

**Metathesis** is the swapping of two sounds. It is usually sporadic (English *ask* ~ dialectal *aks*, from Old English *ascian* ~ *acsian*), but in some languages it is regular, for example to repair a sequence the language doesn’t allow.

Metathesis uses **target references**: when the target has several parts, `1`, `2`, `3`… after the arrow refer to them in order, and writing them in a new order rearranges them.

## Adjacent sound metathesis

**Goal.** Swap two neighbouring sounds.

**Background.** Old English *wæps*, *ascian* and Modern English *wasp*, *ask* (with dialectal *aks*) show s and a stop changing places in both directions.

**Rule.**

```
s k > 2 1
```

| Input | Output |
|---|---|
| aska | aksa |
| waps | waps |

**How it works.** The target is two parts, s then k. The change writes part 2, then part 1: k s. *waps* has no *sk*.

**Mistakes.** The parts must be separated by spaces (or be single symbols that can’t be read as one sound): `s k`, `[+sibilant] [+plosive]`, `V r`. Numbers after the arrow refer to target parts, so the target needs as many parts as the highest number.

## Metathesis in consonant clusters

**Goal.** Reverse a final sibilant-stop cluster.

**Rule.**

```
[+sibilant] [+plosive] > 2 1 / _#
```

| Input | Output |
|---|---|
| wasp | waps |
| task | taks |
| aska | aska |

**How it works.** Each part can be a class or a feature matrix, so one rule handles every sibilant + stop cluster. The environment limits it to the end of the word: *aska* keeps its medial cluster.

**Variations.** Liquid metathesis in clusters, l r > r l (Spanish *parabla* > *palabra* has the long-distance type, below): `l r > 2 1`.

## Consonant-vowel metathesis

**Goal.** Swap a vowel and a liquid.

**Background.** **Liquid metathesis** is common: Old English *bridd*, *þridda* > *bird*, *third*; Proto-Slavic *\*gordъ* > Russian *gorod* but Polish *gród*, Czech *hrad* (where -or- became -ro-).

**Rule.**

```
V r > 2 1 / C_C
```

| Input | Output |
|---|---|
| kerta | kreta |
| bird | brid |

The opposite direction, liquid before vowel > vowel before liquid:

```
[+liquid] V > 2 1 / #C_C
```

| Input | Output |
|---|---|
| brid | bird |
| kroft | korft |

**How it works.** The target is a vowel and r (or a liquid and a vowel), between consonants; the change writes them in the opposite order.

## Long-distance metathesis

**Goal.** Swap two sounds that are not adjacent.

**Background.** Latin *parabola* > Spanish *palabra*; *miraculum* > *milagro*: r and l exchanged places across a syllable.

**Limits.** A target can’t contain `…`, so the sound changer can’t write “r, anything, l > l, anything, r” as one target. 

**Workaround.** A list rule changes both sounds at once, each in its own environment:

```
{r, l} > {l, r} / _…l, r…_
```

| Input | Output |
|---|---|
| parabola | palabora |
| mirakulo | milakuro |
| rata | rata |

**How it works.** The list pairs r with l and l with r. Each sound changes if its environment matches: an r with an l somewhere after it (`_…l`) becomes l, and an l with an r somewhere before it (`r…_`) becomes r. All matches are found before anything changes, so the two swaps don’t interfere.

**Mistakes.** In a word with several r’s and l’s, every r before an l and every l after an r changes. Test words with more than two liquids, and narrow the environments (`_V C* l` for “in the next syllable”) if needed.

## Creating conditioned metathesis

**Goal.** Metathesis only in a particular context.

**Background.** Regular metathesis is usually conditioned by syllable structure: a cluster that would be illegal is repaired by reordering. In Hebrew, a prefix *t-* and a stem-initial sibilant swap (*hit-sader* > *histader*).

**Rule.**

```
t [+sibilant] > 2 1 / #hi_
```

| Input | Output |
|---|---|
| hitsader | histader |
| hitpalel | hitpalel |

**How it works.** The environment restricts the swap to the prefix position: after initial *hi*. Before other consonants, t stays.

**See also.** [Swapping vowels with indices](cb-complex-environments#the-same-sound-twice-indices) for metathesis of non-adjacent vowels across a consonant (`V1 C V2 > V2 C V1`).
