# 19. Creating a proto-language

A **proto-language** is the ancestor whose words your sound changes start from. This chapter covers how to set one up so that sound changes work well on it: its sound inventory, its first words, its phonotactics, and how to write its words for the sound changer.

## Establishing a phoneme inventory

Decide which sounds the language has before writing words. In Glossopoeia, a language’s inventory lives in **Pronunciation**: its consonants and vowels on IPA charts, with spelling, allophones and syllable structure (see [Sounds, spelling and IPA](pronunciation)).

A few choices make later sound changes easier:

- **Use IPA consistently.** Pick one symbol per phoneme and keep to it: if the language has a single open vowel, write it a everywhere, not sometimes ɑ.
- **Decide on length.** Long vowels as *aː*, never as *aa* (which is two vowels, two syllables).
- **Decide on affricates.** *t͡s*, *t͡ʃ* with the tie bar. If you prefer to type *ts*, declare `symbol ts = t͡s` in your rules.
- **Leave room.** Asymmetric systems drive change: a gap in a series (a /p/ with no /b/) or crowded vowels make later shifts natural.

In the sound changer you can name the inventory’s natural classes once and use them in every rule:

```
class STOP-VL = {p t k}
class STOP-VD = {b d g}
class FRONT = {i e}
STOP-VL > [+voice] / V_V
```

| Input | Output |
|---|---|
| apata | abada |

## Creating a starting lexicon

The proto-language’s words are its **dictionary**: create entries in it by hand, import a list (see [Import and export](import-export)), or generate words that fit its phonotactics with the [word generator](word-generator).

How many words you need depends on what you want to see. For sound changes, include:

- every phoneme in every position (initial, between vowels, final, in clusters);
- words of different lengths, for stress and syncope;
- **minimal pairs** you want to track: words that differ in one sound, to see whether later changes merge them.

## Establishing phonotactics

The proto-language’s **phonotactics** (allowed syllables, clusters, word shapes) decide which environments your rules will meet. Record them in **Pronunciation** (syllable structure) and in the word generator’s patterns, so generated words follow them.

Typical choices to make:

| Question | Example answer |
|---|---|
| syllable shape | (C)V(C), no clusters at the start |
| allowed codas | nasals and s only |
| word-final sounds | vowels and sonorants |
| stress | fixed on the first syllable, or weight-sensitive |
| vowel sequences | none (hiatus not allowed) |

Then write test words that respect them, and check your sound changes on every shape.

## Preparing a language for sound changes

Before writing the daughter’s changes, make sure the parent’s words will be read correctly:

1. **Headwords.** Derivation reads each source entry’s **headword**. If the proto-language’s headwords are written in IPA, nothing more is needed. If they are in a spelling, write `read` lines at the top of the rules that turn the spelling into IPA, so every rule sees sounds.
2. **Stress.** If stress matters to your changes, either mark it in the words (ˈ) or place it with a `stress` line as the first rule.
3. **Morpheme boundaries.** Dictionary headwords have no `+`. Changes that depend on morphology apply only to forms you write with boundaries (see [chapter 16](cb-morphophonology)).
4. **Test words.** Copy a representative set of the proto-language’s words into Test words, each with the result you expect once you know it.

```
read c > k
read y > j
stress first
k > t͡ʃ / _i
```

| Input | Output |
|---|---|
| cira | ˈt͡ʃira |
| yaca | ˈjaka |

Here the proto-language is spelled with *c* and *y*; the `read` lines turn them into IPA, and stress is placed before any rule that needs it.

**Next.** [Chapter 20](cb-daughter) derives a daughter language from the proto-language.
