# 19. Creating a proto-language

A **proto-language** is the common ancestor of a group of related languages. In historical linguistics it is reconstructed by comparing its descendants; in language construction it is usually designed first, and its descendants are derived from it by sound change. This chapter describes how to prepare a proto-language so that sound changes apply to it cleanly.

## The phoneme inventory

A proto-language’s inventory determines which changes are plausible. Asymmetries drive change: a voiced series lacking one member (/b d/ without /g/), crowded vowel space, or a rare sound in an unstable position all invite later development.

In Glossopoeia, the inventory belongs to the language’s **Pronunciation** page, which arranges the consonants and vowels on IPA charts with their spellings and allophones ([Sounds, spelling and IPA](pronunciation)). For sound changes, four decisions affect how rules apply:

| Decision | Recommendation |
|---|---|
| one symbol per phoneme | choose a single symbol and use it consistently, for instance *a* or *ɑ*, not both |
| length | write long vowels with ː (*aː*), not as double vowels, which are two syllables |
| affricates | write them with a tie bar (*t͡s*), or declare a digraph with `symbol ts = t͡s` |
| diphthongs | write a vowel and a glide (*aj*, *aw*) or a non-syllabic vowel (*ai̯*), so that each counts as one syllable |

Natural classes of the inventory used by many rules can be declared once:

```
class STOP-VL = {p t k}
class STOP-VD = {b d g}
STOP-VL > [+voice] / V_V
```

| Input | Output | |
|---|---|---|
| *apata* | *abada* | both voiceless stops are intervocalic |

## The lexicon

The proto-language’s words are entries in its **dictionary**, created by hand, imported from a word list ([Import and export](import-export)), or generated in conformity with its phonotactics by the [word generator](word-generator).

For testing sound changes, a representative sample matters more than size. It should contain:

- every phoneme in every position: initial, intervocalic, final, and in each permitted cluster;
- words of every length, so that stress and syncope can be observed;
- **minimal pairs**, words differing in a single sound, whose fate under later changes shows which contrasts survive.

## Phonotactics

The proto-language’s **phonotactics** (permitted syllable shapes, clusters and word-final sounds) determine which environments later rules will encounter. They belong in the Pronunciation page and in the word generator’s syllable patterns.

| Parameter | Typical specification |
|---|---|
| syllable template | (C)V(C) |
| permitted codas | nasals and /s/ |
| word-final segments | vowels and sonorants |
| stress | fixed, or weight-sensitive |
| vowel sequences | none (no hiatus) |

## Preparing words for derivation

Derivation applies the daughter’s rules to each **headword** of the proto-language. Before deriving:

1. **Transcription.** If headwords are written in IPA, nothing further is needed. If they use a practical orthography, place `read` lines at the top of the daughter’s rules to convert spelling to IPA, so that every rule operates on sounds.
2. **Stress.** Where later changes depend on stress, either mark it in the headwords (ˈ) or assign it with a `stress` statement before those changes.
3. **Morpheme boundaries.** Headwords do not contain `+`. Changes that depend on morphological structure apply only to forms written with boundaries ([chapter 16](cb-morphophonology)).
4. **Test words.** Copy a representative set of headwords into Test words, with expected outputs once they are known.

```
read c > k
read y > j
stress first
k > t͡ʃ / _i
```

| Input | Output | |
|---|---|---|
| *cira* | *ˈt͡ʃira* | *c* is read as k, stress is assigned, and k palatalizes before i |
| *yaca* | *ˈjaka* | *y* is read as j; k precedes a and is unchanged |

[Chapter 20](cb-daughter) derives a daughter language from the proto-language.
