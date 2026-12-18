# 23. Beginner projects

Five complete projects, each implementing one change and testing it thoroughly. They use only the notation introduced in chapters 2 to 4. Each project follows the same procedure:

1. Enter the rule in the editor.
2. Enter the test words under **Test words**, each with its expected output: `bada = pata`.
3. Confirm that every word shows ✓, and open **Trace** for any that does not.
4. Add a word of your own on which the rule should *not* apply, and confirm that it is unchanged.

## Unconditioned devoicing of stops

**Overview.** Every voiced plosive becomes voiceless, in all positions.

**Linguistic explanation.** An unconditioned devoicing merges the voiced plosives with the voiceless ones. It occurred in Proto-Germanic as part of Grimm’s law (Latin *decem*, English *ten*), where it formed one step of a chain shift that prevented the merger ([chapter 22](cb-chains#consonant-shifts-grimm-s-law)).

**Implementation.**

```
[+plosive, +voice] > [-voice]
```

`[+plosive, +voice]` selects the voiced plosives; `[-voice]` changes only their voicing.

**Worked example.**

| Input | Output | |
|---|---|---|
| *bada* | *pata* | b and d become p and t |
| *gaba* | *kapa* | g and b become k and p |
| *mana* | *mana* | m and n are nasals, not plosives |

**Variations.** The same change as a list: `{b d g} > {p t k}`. Restricted to initial position: `/ #_`.

A target of `[+voice]` alone would also devoice vowels and sonorants (*bada* > *pḁtḁ*); the class affected must always be stated precisely.

## Loss of final vowels

**Overview.** Every word-final vowel is lost.

**Linguistic explanation.** **Apocope** affects final vowels, which are typically unstressed and weakly articulated. It occurred in the history of French, Catalan and English (Old English *sunu* > *son*).

**Implementation.**

```
V > 0 / _#
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *kasa* | *kas* | final a is lost |
| *tawro* | *tawr* | final o is lost; the diphthong aw is one syllable |
| *mur* | *mur* | the word ends in a consonant |

**Variations.** Only after a consonant, protecting words consisting of a single vowel: `V > 0 / C_#`. Only unstressed vowels: `stress penult` followed by `UNSTRESSED > 0 / _#` ([Apocope](cb-syllables#apocope)).

## Palatalization of s before front vowels

**Overview.** /s/ becomes /ʃ/ before front vowels.

**Linguistic explanation.** Before a front vowel, the tongue body is raised and fronted in anticipation, retracting the place of a preceding sibilant from alveolar to postalveolar. Japanese [ɕi] for historical *si* is a comparable development.

**Implementation.**

```
s > ʃ / _[+syllabic, +front]
```

`[+syllabic, +front]` is every front vowel. Without `+syllabic`, the environment would include the palatal glide j as well.

**Worked example.**

| Input | Output | |
|---|---|---|
| *si* | *ʃi* | s precedes front i |
| *sela* | *ʃela* | s precedes front e |
| *asi* | *aʃi* | the position in the word does not matter |
| *sa* | *sa* | a is not front |

**Variations.** Voiced z as well, preserving voicing: `[+sibilant, +alveolar] > [+postalveolar] / _[+syllabic, +front]` (z > ʒ).

## Intervocalic voicing

**Overview.** /p t k/ become /b d g/ between vowels.

**Linguistic explanation.** See [chapter 2](cb-first-change#the-process-intervocalic-voicing). Latin *sapere*, *vitam*, *lacum* > Spanish *saber*, *vida*, *lago*.

**Implementation.**

```
{p t k} > {b d g} / V_V
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *apa* | *aba* | p is between vowels |
| *atak* | *adak* | t is between vowels; final k is not |
| *kapta* | *kapta* | p and t are adjacent to each other, not to vowels on both sides |

**Variations.** Every voiceless obstruent, including fricatives: `[+obstruent, -voice] > [+voice] / V_V`.

## Epenthesis in clusters

**Overview.** The language permits no word-final clusters and no clusters of three consonants; schwa is inserted to break them.

**Linguistic explanation.** **Epenthesis** inserts a vowel to bring words into conformity with a language’s phonotactics ([Epenthesis](cb-syllables#epenthesis)).

**Implementation.** Two rules, one for each restriction:

```
0 > ə / C_C#
0 > ə / C_CC
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *kast* | *kasət* | the final cluster *st* is broken |
| *ankta* | *anəkta* | the cluster *nkt* is broken after its first member |
| *pata* | *pata* | no cluster |

The two rules interact. In *kampst*, the first rule breaks *st*, producing *kampsət*; the second then breaks *mps*, giving *kaməpsət*. Test words with long clusters reveal such interactions.

**Variations.** Prothesis instead of epenthesis: `0 > e / #_sC`. Deletion instead of insertion: [Cluster simplification](cb-syllables#cluster-simplification).
