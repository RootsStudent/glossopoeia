# 20. Developing a daughter language

A daughter language is the proto-language’s words after a history of regular sound changes. This chapter shows how to set one up, and how the changes you write create correspondences, new phonemes, mergers, splits and alternations.

## Setting up the daughter

1. Create the daughter language and, in **Language settings → Details**, choose the proto-language as its **parent**.
2. Open **Sound changes** in the daughter. The parent is already the **source language**.
3. Write the changes, test them on words of the parent, and **Save**.
4. Below the workspace, **Derive** runs the saved rules on every headword of the parent: **Create new entries** makes the daughter’s words, each linked to its source word, with its meanings and part of speech copied, and its development (the form at each section and every change) recorded in its etymology.

When you change the rules later, **Derive** shows which entries **would change**; **Update changed** brings them up to date, and each update is in the entry’s history.

## Applying regular sound changes

**Regularity** is what makes a daughter language feel real: a change applies to every word that meets its conditions. Write each change once, and it applies across the whole lexicon:

```
{p t k} > {f θ x}
[+obstruent, +voice] > [-voice] / _#
V > 0 / VC_#
```

| Input | Output |
|---|---|
| pater | faθer |
| kaba | xab |
| tegu | θeg |
| bad | bat |

## Creating historical sound correspondences

A **sound correspondence** is a regular match between sounds in related languages: Latin *p* : English *f* (*pater* : *father*, *piscis* : *fish*, *pes* : *foot*). Correspondences are the consequence of regular change, and they are what lets a linguist (or a reader of your language) recognize related words.

With the rules above, the parent and daughter correspond:

| Parent | Daughter | Where |
|---|---|---|
| p t k | f θ x | everywhere |
| b d g | p t k | at the end of the parent word (*bad* > *bat*) |
| b d g | b d g | elsewhere, including where apocope later made them final (*kaba* > *xab*) |
| final V | ∅ | after a single consonant |

The second and third lines show order at work: devoicing came before apocope, so it only affected consonants that were final in the parent. A b that became final later, when its vowel was lost, stayed voiced. In the daughter, final p and final b now both occur: the history shows through as an apparent irregularity.

Compare the parent’s and daughter’s dictionaries side by side with [Compare languages](statistics-and-analysis), or open any derived entry to see its source and the changes it went through.

## Developing new phonemes

**Goal.** Turn an allophone into a phoneme.

**Background.** A conditioned change first creates an **allophone**: t͡ʃ appears only before i, so it is predictable. If the conditioning sound is later lost or changed, the allophone is no longer predictable: it **contrasts** with the original sound and has become a phoneme. This is **phonemicization**, or **secondary split**.

**Rule.**

```
k > t͡ʃ / _i
i > e
```

| Input | Output |
|---|---|
| ki | t͡ʃe |
| ke | ke |
| kika | t͡ʃeka |

**How it works.** After the first rule, t͡ʃ occurs only before i, as a variant of k. The second rule merges i into e, so *t͡ʃe* and *ke* now differ only in their consonant: t͡ʃ is a new phoneme.

## Creating phonemic mergers

**Goal.** Make two phonemes into one.

**Background.** A **merger** removes a contrast. **Unconditioned** mergers merge two sounds everywhere (most English speakers have merged *ʍ* and *w*); **conditioned** mergers only in some positions (final devoicing merges *d* and *t* at the end of a word, German *Rad* = *Rat*).

**Rule.**

```
{e ɛ} > e
[+obstruent] > [-voice] / _#
```

| Input | Output |
|---|---|
| pɛta | peta |
| peta | peta |
| rad | rat |
| rat | rat |

**How it works.** The first rule merges ɛ into e everywhere: *pɛta* and *peta* are now the same word. The second merges voiced and voiceless obstruents at the end of a word only.

**Merger by loss.** Two sounds also merge when both disappear in the same context:

```
s > h / V_V
h > 0 / V_V
```

| Input | Output |
|---|---|
| asa | aa |
| aha | aa |

Old s and old h are both lost between vowels.

## Creating phonemic splits

**Goal.** Make one phoneme into two.

**Background.** In a **primary split**, part of a phoneme merges with another phoneme: in Latin, s between vowels became r, merging with original r, while s elsewhere stayed s. In a **secondary split**, an allophone becomes a new phoneme (see [Developing new phonemes](#developing-new-phonemes)).

**Rule.**

```
s > r / V_V
```

| Input | Output |
|---|---|
| flosis | floris |
| flos | flos |
| rosa | rora |

**How it works.** The old phoneme s is split: between vowels it is now r (merged with old r, as in *rora*), elsewhere it is still s. Words that had s now show s ~ r alternations (*flos*, *floris*).

## Developing irregular-looking alternations from regular changes

**Goal.** Create alternations that look irregular to a speaker of the daughter, from changes that were completely regular.

**Background.** English *foot*/*feet*, *mouse*/*mice*: the plural once had a suffix *-i* that fronted the root vowel (umlaut). The suffix was later lost, leaving the vowel change as the only mark of the plural.

**Rule.**

```
[+syllabic, +back] > [-back, +front] / _C*i
V > 0 / _#
```

| Input | Output |
|---|---|
| foːt | foːt |
| foːti | føːt |
| muːs | muːs |
| muːsi | myːs |

**How it works.** Umlaut fronts the root vowel before the plural *-i*; apocope then removes the *-i*. The singular and plural now differ only in their vowel. Run singular and plural (and other forms) as separate test words to see the alternations your changes create.

**See also.** [Stem alternations](cb-morphophonology#stem-alternations) and [Opaque rules](cb-rule-ordering#opaque-rules).
