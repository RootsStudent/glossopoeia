# 22. Creating realistic sound change chains

A **chain shift** is a set of changes in which sounds move along a scale, each taking the place of the next, so that the contrasts survive although every sound has changed. This chapter shows how to write chain shifts, works through the Great Vowel Shift and the Germanic consonant shifts, and ends with advice on building a naturalistic history.

## Building a chain shift

**Goal.** Shift four long vowels up one step each, keeping them distinct.

**Background.** In a **drag chain**, one sound moves away, and the next moves into the space it left. In a **push chain**, a sound moves into the space of the next, which moves on to avoid merging. In a sound changer the difference is only in how you write the rules: the result is the same if no merger happens.

**Rule (all at once).**

```
{iː eː ɛː aː} > {əi iː eː ɛː}
```

| Input | Output |
|---|---|
| tiːm | təim |
| feːt | fiːt |
| mɛːt | meːt |
| naːm | nɛːm |

**How it works.** A list changes every vowel in one step, so no vowel moves twice: eː becomes iː, and that new iː isn’t then diphthongized, because the rule has already run.

**Rule (one change at a time).** As separate rules, the chain must be written **from the end that moves first**, the top of a drag chain:

```
iː > əi
eː > iː
ɛː > eː
aː > ɛː
```

| Input | Output |
|---|---|
| tiːm | təim |
| feːt | fiːt |
| mɛːt | meːt |
| naːm | nɛːm |

**Mistakes.** Written from the bottom (`aː > ɛː` first), each vowel would move into the next slot and then on again: every vowel would end as əi. That is a **feeding** order, and it merges everything (see [chapter 18](cb-rule-ordering#feeding-relationships)).

**Which to use.** The list is the safest way to state a chain shift. Separate rules let you place other changes between the steps, and put the steps in different sections if they happened at different times.

## The Great Vowel Shift: a case study

Between about 1400 and 1700, English long vowels rose one step, and the high vowels became diphthongs. It explains why English spelling (fixed before the shift) gives vowels values unlike any other European language: *time*, *house*, *feet*, *goose*, *meat*, *name*, *boat*.

```
== Middle English ==
// high vowels diphthongize first, making room
{iː uː} > {əi əu}
{eː oː} > {iː uː}
{ɛː ɔː} > {eː oː}
aː > ɛː

== Early Modern English ==
{əi əu} > {ai au}
ɛː > eː
```

| Input | Output |
|---|---|
| tiːm | taim |
| huːs | haus |
| feːt | fiːt |
| goːs | guːs |
| mɛːt | meːt |
| naːm | neːm |
| bɔːt | boːt |

**How it works.** The first section is the shift itself, written as a drag chain from the top: the high vowels leave first, then each lower vowel rises into the space above it. Front and back vowels move together in each list. The second section is the later development: the diphthongs lower their first element (əi > ai, əu > au), and the ɛː of *name* rises to eː. At this point *meat* and *name* have the same vowel, eː.

**Variations.** The story continues after 1700: the eː of *meat* rose to iː, merging with *meet*, while the eː of *name* became the diphthong [eɪ]. Because both words now have eː, a third section must tell them apart, and it can’t: once two vowels have merged, a rule can’t separate them. To model Modern English, raise *meat*’s vowel before *name*’s catches up with it: in the first section, write `ɛː > eː` for *meat* and make `aː > æː` (not ɛː) for *name*, then continue each separately. Finding the right intermediate steps is exactly what the sound changer helps with.

## Developing a series of consonant shifts

**Goal.** Grimm’s law: three series of Proto-Indo-European stops shift together.

**Background.** In Proto-Germanic, voiceless stops became fricatives (*pater* > *father*), voiced stops became voiceless (*decem* > *ten*), and breathy-voiced stops became voiced fricatives (*bʰrā́tēr* > *brother*). The three shifts form a chain: each series takes the place of the one before.

**Rule.**

```
{p t k} > {f θ x} unless s_
{b d g} > {p t k}
{bʰ dʰ gʰ} > {β ð ɣ}
```

| Input | Output |
|---|---|
| pater | faθer |
| dekm̩ | texm̩ |
| bʰrater | βraθer |
| stoja | stoja |

**How it works.** The order is a drag chain again: voiceless stops leave first, so the new voiceless stops from b d g don’t become fricatives. `unless s_` protects stops after s, as in Germanic (*stand*, *fish* < *\*pisk-*).

**Order check.** Reverse the first two rules and the result changes:

```
{b d g} > {p t k}
{p t k} > {f θ x}
```

| Input | Output |
|---|---|
| bat | faθ |

With the voicing loss first, b becomes p and then f: the two series merge. Grimm’s law kept them apart, so the order above is the historical one.

### Verner’s law

Grimm’s fricatives later voiced after an unstressed syllable, in the original Indo-European stress position: *pəter* with stress on the second syllable gave Germanic *faðēr* (English *father* has a later reshaping), while *bʰrā́tēr*, stressed on the first, kept θ (*brother* < *brōþar*).

```
{p t k} > {f θ x}
[+fricative, -voice] > [+voice] / UNSTRESSED_
```

| Input | Output |
|---|---|
| paˈter | faˈðer |
| ˈbroːθer | ˈbroːθer |

**How it works.** The second rule voices a voiceless fricative right after an unstressed vowel. The stress is written in the input words, as it was in Proto-Indo-European; a later section can then move it with `stress first`, the Germanic stress shift, after Verner’s law has applied.

## Creating a naturalistic history of a language

Real histories are not random sets of changes. Some guidelines:

1. **Prefer common changes.** Lenition between vowels, palatalization before front vowels, final devoicing, nasal assimilation, vowel reduction in unstressed syllables, cluster simplification and monophthongization are frequent across the world. Fortition between vowels or devoicing between vowels are rare.
2. **Let changes interact.** A history becomes interesting when changes feed and bleed each other: a vowel loss that leaves a cluster, a cluster that triggers assimilation, an assimilation whose cause later disappears. Chapter 18 shows how.
3. **Let stress drive vowels.** Place stress early; most vowel changes depend on it.
4. **Mergers are permanent.** Once two sounds have merged, no later change can separate them again (except by a new conditioned split). Check that your later rules don’t try.
5. **Keep some irregularity of the right kind.** Analogy, borrowings and sporadic changes (dissimilation, metathesis) make a language feel lived-in. Model them as exceptions in environments (see [Change only one word](cb-complex-environments#change-only-one-word)) rather than as broad rules.
6. **Check the inventory at each stage.** After each section, look at which sounds exist: has a series become asymmetric? Is a vowel system lopsided? Those gaps are where the next changes come from.
7. **Write the history in periods**, with sections, so the result at each stage is a plausible language in its own right (chapter 21).

The [complete walkthrough](cb-walkthrough) puts all of this together in one language’s history.
