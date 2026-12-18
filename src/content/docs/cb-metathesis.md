# 12. Metathesis

**Metathesis** is the reversal of the order of two sounds. It is often sporadic, affecting individual words (English *ask*, dialectal *aks*), but it can also be regular, typically when it repairs a sequence that the language’s phonotactics do not permit or when it resolves a perceptually ambiguous cluster.

## Target references

Metathesis is expressed with **target references**. When a target consists of several parts, the numerals `1`, `2`, `3`… after the arrow refer to those parts in order, as they were matched. Writing them in a different order rearranges the sounds:

```
s k > 2 1
```

The target has two parts, *s* and *k*; the change writes the second, then the first. The parts of the target are separated by spaces, which is required when they could otherwise be read as one sound.

## Adjacent metathesis

**Overview.** Two adjacent sounds exchange places.

**Linguistic explanation.** Sibilant–stop sequences are particularly prone to metathesis, because the noise of the sibilant obscures the release of an adjacent stop and listeners may misperceive the order.

**Example.** Old English *āscian* and *ācsian* ‘ask’ coexisted, as did *wæsp* and *wæps* ‘wasp’; dialectal English *aks* continues the second variant.

**Implementation.**

```
s k > 2 1
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *aska* | *aksa* | s and k exchange places |
| *waps* | *waps* | the sequence *sk* does not occur |

## Metathesis in clusters

**Overview.** The two members of a consonant cluster exchange places in a specific position.

**Implementation.** Each part of the target can be a class or a feature matrix, so a single rule covers a set of clusters:

```
[+sibilant] [+plosive] > 2 1 / _#
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *wasp* | *waps* | the final cluster *sp* becomes *ps* |
| *task* | *taks* | *sk* becomes *ks* |
| *aska* | *aska* | the cluster is not word-final |

## Liquid metathesis

**Overview.** A vowel and an adjacent liquid exchange places.

**Linguistic explanation.** Sequences of vowel and liquid are frequently reordered, often in a way that changes the syllable structure: a closed syllable (*CVrC*) becomes an open one with a complex onset (*CrVC*), or the reverse.

**Example.** Old English *bridd*, *þridda* > *bird*, *third*. In Slavic, Proto-Slavic *\*gordъ* ‘town’ became Polish *gród* and Czech *hrad*, while Russian *gorod* shows a different repair of the same sequence.

**Implementation.** A vowel and r between consonants, reversed:

```
V r > 2 1 / C_C
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *kerta* | *kreta* | e and r exchange places between k and t |
| *bird* | *brid* | i and r exchange places |
| *kera* | *kera* | r is followed by a vowel |

The reverse direction, as in *bridd* > *bird*:

```
[+liquid] V > 2 1 / #C_C
```

| Input | Output | |
|---|---|---|
| *brid* | *bird* | r and i exchange places |
| *kroft* | *korft* | r and o exchange places |

## Long-distance metathesis

**Overview.** Two non-adjacent sounds exchange places.

**Example.** Latin *parabola* > Spanish *palabra* ‘word’; *miraculum* > *milagro* ‘miracle’: r and l exchanged places across a syllable.

**Limitations.** A target cannot contain `…`, so a single target spanning both sounds cannot be written.

**Implementation.** The same result is obtained by changing each sound in its own environment within one list rule. Because a rule identifies all its matches before applying any change, the two replacements do not interfere:

```
{r, l} > {l, r} / _…l, r…_
```

The list pairs r with l and l with r. An r with an l anywhere after it satisfies `_…l` and becomes l; an l with an r anywhere before it satisfies `r…_` and becomes r.

**Worked example.**

| Input | Output | |
|---|---|---|
| *parabola* | *palabora* | r and l exchange places (compare Spanish *palabra*) |
| *mirakulo* | *milakuro* | the same (compare *milagro*) |
| *rata* | *rata* | no l is present |

In words containing more than two liquids, every r before some l and every l after some r is affected. Narrow the environments, for example `_V C* l` (“with l in the next syllable”), when that is too broad.

## Conditioned metathesis

**Overview.** Metathesis restricted to a particular morphological or phonological context.

**Example.** In Hebrew, the *t* of the reflexive prefix *hit-* exchanges places with a stem-initial sibilant: *hit-sader* > *histader* ‘arranged himself’, but *hit-palel* ‘prayed’.

**Implementation.**

```
t [+sibilant] > 2 1 / #hi_
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *hitsader* | *histader* | t and s exchange places after the prefix *hi-* |
| *hitpalel* | *hitpalel* | p is not a sibilant |

**Variations.** Exchanging two vowels across a consonant uses indices: `V1 C V2 > V2 C V1` ([Indices](cb-complex-environments#identical-sounds-indices)).
