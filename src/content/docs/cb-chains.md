# 22. Chain shifts and consonant shifts

In a **chain shift**, a series of sounds moves along a phonetic scale, each occupying the position vacated by another, so that every sound changes but the contrasts between them are preserved. This chapter shows how to express chain shifts, works through the Great Vowel Shift of English and the Germanic consonant shifts, and closes with principles for constructing a plausible history.

## Push chains and drag chains

Two mechanisms are traditionally distinguished:

- In a **drag chain**, one sound moves away from its position, and a neighbouring sound moves into the vacated space.
- In a **push chain**, one sound encroaches on the position of its neighbour, which moves on to avoid merger.

The two differ in which change is thought to initiate the shift. In the sound changer, the distinction appears only in the order in which separate rules are written; if no merger occurs, the result is the same.

## Expressing a chain shift

**Overview.** A series of long front vowels each rises one step, and the highest diphthongizes.

**Implementation as a single rule.** A list applies every step simultaneously. No vowel can move twice, because the rule identifies all its targets before changing any:

```
{iː eː ɛː aː} > {əi iː eː ɛː}
```

**Worked example (constructed forms).**

| Input | Output | |
|---|---|---|
| *tiːm* | *təim* | iː diphthongizes |
| *feːt* | *fiːt* | eː rises to iː and is not then diphthongized |
| *mɛːt* | *meːt* | ɛː rises to eː |
| *naːm* | *nɛːm* | aː rises to ɛː |

**Implementation as ordered rules.** Written as separate rules, a chain shift must begin at the end of the chain that moves first, the top of a drag chain:

```
iː > əi
eː > iː
ɛː > eː
aː > ɛː
```

| Input | Output | |
|---|---|---|
| *tiːm* | *təim* | iː moves first |
| *feːt* | *fiːt* | the new iː arrives after iː > əi has applied |
| *mɛːt* | *meːt* | |
| *naːm* | *nɛːm* | |

Each rule follows the rule that would feed it, so no vowel moves more than one step: the order is **counterfeeding** ([chapter 18](cb-rule-ordering#counterfeeding)). Written in the reverse order, starting with `aː > ɛː`, each vowel would continue up the chain and every vowel would end as *əi*: a feeding order that merges the whole series.

The single list rule is the clearest statement of a chain shift. Separate rules allow other changes to intervene between the steps, or the steps to be assigned to different periods.

## The Great Vowel Shift

Between roughly 1400 and 1700, the long vowels of English rose by one degree of height, and the two high vowels became diphthongs. English spelling, largely fixed before the shift, records the earlier values, which is why the vowel letters of *time*, *house*, *feet*, *goose*, *meat*, *name* and *boat* have values unlike those of other European languages.

```
== Middle English ==
// the high vowels diphthongize, and each lower vowel rises
{iː uː} > {əi əu}
{eː oː} > {iː uː}
{ɛː ɔː} > {eː oː}
aː > ɛː

== Early Modern English ==
{əi əu} > {ai au}
ɛː > eː
```

| Input | Output | |
|---|---|---|
| *tiːm* | *taim* | *time*: iː > əi > ai |
| *huːs* | *haus* | *house*: uː > əu > au |
| *feːt* | *fiːt* | *feet*: eː > iː |
| *goːs* | *guːs* | *goose*: oː > uː |
| *mɛːt* | *meːt* | *meat*: ɛː > eː |
| *naːm* | *neːm* | *name*: aː > ɛː > eː |
| *bɔːt* | *boːt* | *boat*: ɔː > oː |

The first section states the shift as a drag chain from the top: front and back vowels move in parallel at each height. The second section contains two later developments: the first element of the new diphthongs is lowered, and the ɛː of *name* rises to eː.

At the end of these rules, *meat* and *name* share the vowel eː. In the subsequent history of standard English, *meat* rose to [iː] (merging with *meet*) and *name* became [eɪ]; in a minority of dialects, *meat* and *name* remained together. Once two vowels have merged, no regular change can separate them again, so modelling the standard outcome requires the *meat* vowel to rise before the *name* vowel reaches it. This is the kind of chronological problem that working through intermediate stages makes visible.

## Consonant shifts: Grimm’s law

**Overview.** Three series of Proto-Indo-European stops shift together in Proto-Germanic.

**Linguistic explanation.** Voiceless stops became fricatives, voiced stops became voiceless, and breathy-voiced stops became voiced fricatives (later stops in most positions). Each series took the place of the one before, preserving three distinct series.

**Example.** Latin *pater*, *decem*, Sanskrit *bhrātar-* beside English *father*, *ten*, *brother*.

**Implementation.**

```
{p t k} > {f θ x} unless s_
{b d g} > {p t k}
{bʰ dʰ gʰ} > {β ð ɣ}
```

The order is that of a drag chain: the voiceless stops move first, so that the new voiceless stops produced from *b d g* are not themselves spirantized. The exception preserves stops after *s* (*stand*, *fisk* ‘fish’).

**Worked example (simplified reconstructions).**

| Input | Output | |
|---|---|---|
| *pater* | *faθer* | p and t become fricatives |
| *dekm̩* | *texm̩* | d becomes t (not spirantized further); k becomes x |
| *bʰrater* | *βraθer* | bʰ becomes β; t becomes θ |
| *stoja* | *stoja* | t follows s and is excepted |

In the reverse order, the two series would merge:

```
{b d g} > {p t k}
{p t k} > {f θ x}
```

| Input | Output | |
|---|---|---|
| *bat* | *faθ* | b becomes p, which is then spirantized together with original t |

### Verner’s law

The fricatives produced by Grimm’s law were voiced when the immediately preceding syllable was unstressed in the Proto-Indo-European accent, which was still in place: *\*pəˈtēr* > Proto-Germanic *\*faˈðēr*, whereas *\*ˈbʰrātēr* retained θ (Gothic *brōþar*). The Germanic shift of stress to the first syllable came afterwards, obscuring the conditioning.

```
{p t k} > {f θ x}
[+fricative, -voice] > [+voice] / UNSTRESSED_
```

| Input | Output | |
|---|---|---|
| *paˈter* | *faˈðer* | θ follows the unstressed a and is voiced |
| *ˈbroːθer* | *ˈbroːθer* | θ follows the stressed oː |

A subsequent `stress first` statement, placed after Verner’s law, models the Germanic stress shift. Placed before it, it would remove the conditioning and the law would not apply as attested.

## Constructing a plausible history

1. **Prefer common changes.** Intervocalic lenition, palatalization before front vowels, final devoicing, nasal place assimilation, unstressed vowel reduction, cluster simplification and monophthongization are frequent across languages. Intervocalic devoicing or fortition are rare.
2. **Let changes interact.** Realistic histories contain feeding, bleeding and opacity: a vowel loss that creates a cluster, a cluster that undergoes assimilation, an assimilation whose trigger is later lost.
3. **Assign stress early.** Most vowel changes depend on it.
4. **Respect the irreversibility of merger.** Later regular changes cannot restore a lost contrast.
5. **Introduce limited irregularity.** Analogy, borrowing and sporadic dissimilation or metathesis make a language plausible. Represent them as exceptions or word-specific environments ([Changing a single word](cb-complex-environments#changing-a-single-word)), not as broad rules.
6. **Examine the inventory at each stage.** Gaps and asymmetries are the starting points of further change.
7. **Divide the history into periods**, so that each stage is a coherent language in its own right ([chapter 21](cb-stages)).

[Chapter 26](cb-walkthrough) applies these principles to the complete history of a constructed language.
