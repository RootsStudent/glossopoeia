# 20. Developing a daughter language

A daughter language is the proto-language as transformed by a history of regular sound changes. This chapter describes how to set up the derivation in Glossopoeia, and how individual changes alter the phonological system: by creating correspondences, new phonemes, mergers and splits, and alternations.

## Setting up the derivation

1. Create the daughter language and, under **Language settings → Details**, set the proto-language as its **parent**.
2. Open the daughter’s **Sound changes**. The parent is preselected as the **source language**.
3. Write and test the changes, and save them.
4. **Derive**, below the workspace, applies the saved rules to every headword of the source. **Create new entries** adds the results to the daughter’s dictionary. Each new entry is linked to its source word, receives its meanings and part of speech, and records its development (the form at the end of each section and every change applied) in its etymology.

When the rules are later revised, **Derive** lists the entries whose results **would change**, and **Update changed** applies the revision. Every update is recorded in the entry’s history.

## Regular change

**Regularity** means that a change applies to every word that meets its conditions. A single statement of each change suffices for the whole lexicon:

```
{p t k} > {f θ x}
[+obstruent, +voice] > [-voice] / _#
V > 0 / VC_#
```

| Input | Output | |
|---|---|---|
| *pater* | *faθer* | p and t become fricatives |
| *kaba* | *xab* | k becomes x; final a is lost after a single consonant |
| *tegu* | *θeg* | t becomes θ; final u is lost |
| *bad* | *bat* | final d is devoiced |

## Sound correspondences

A **sound correspondence** is a systematic match between sounds of related languages in cognate words: Latin *p* corresponds to English *f* (*pater* : *father*, *piscis* : *fish*, *pēs* : *foot*). Correspondences are the consequence of regular change, and they are the basis of the comparative method.

The rules above establish these correspondences between parent and daughter:

| Parent | Daughter | Condition |
|---|---|---|
| p t k | f θ x | everywhere |
| b d g | p t k | word-final in the parent (*bad* > *bat*) |
| b d g | b d g | elsewhere, including where apocope later made them final (*kaba* > *xab*) |
| final V | ∅ | after a single consonant |

The second and third lines show the effect of order. Devoicing preceded apocope, and so affected only consonants already final in the parent. A consonant that became final through the later loss of a vowel kept its voicing. In the daughter, final *p* and final *b* both occur, and the distribution can only be explained historically.

Parent and daughter can be compared word by word with [Compare languages](statistics-and-analysis), and each derived entry shows its source and the changes it underwent.

## New phonemes: phonemicization

**Overview.** An allophone becomes a phoneme when its conditioning environment is lost.

**Linguistic explanation.** A conditioned change first produces an **allophone**: after palatalization before *i*, [t͡ʃ] occurs only before *i*, and its occurrence is predictable. If the conditioning sound is then changed or lost, [t͡ʃ] occurs in contexts where [k] also occurs, and the two contrast. The allophone has become a phoneme. This is **phonemicization**, or **secondary split**.

**Example.** The front rounded vowels of pre-Old English arose as allophones of back vowels before a following *i* (umlaut), and became phonemes when the conditioning *i* was lost (*\*fōti* > *fēt* ‘feet’, beside *fōt* ‘foot’).

**Implementation.**

```
k > t͡ʃ / _i
i > e
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *ki* | *t͡ʃe* | k palatalizes before i; i then becomes e |
| *ke* | *ke* | k precedes e and does not palatalize |
| *kika* | *t͡ʃeka* | the first k palatalizes; the second precedes a |

After both changes, *t͡ʃe* and *ke* differ only in their initial consonant: /t͡ʃ/ and /k/ contrast.

## Mergers

**Overview.** Two phonemes become one.

**Linguistic explanation.** In an **unconditioned merger**, two phonemes fall together in all positions (most varieties of English have merged /ʍ/ and /w/). In a **conditioned merger**, they fall together only in certain positions: final devoicing merges voiced and voiceless obstruents word-finally only. A merger is irreversible: no later regular change can separate words that have become identical.

**Implementation.**

```
{e ɛ} > e
[+obstruent] > [-voice] / _#
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *pɛta* | *peta* | ɛ merges with e |
| *peta* | *peta* | the two words are now homophones |
| *rad* | *rat* | d merges with t word-finally |
| *rat* | *rat* | homophonous with the previous word |

**Merger by loss.** Two sounds also merge when both are lost in the same context:

```
s > h / V_V
h > 0 / V_V
```

| Input | Output | |
|---|---|---|
| *asa* | *aa* | s becomes h, which is then lost |
| *aha* | *aa* | original h is lost |

## Splits

**Overview.** One phoneme becomes two.

**Linguistic explanation.** In a **primary split**, part of a phoneme merges with another existing phoneme in certain contexts, while the rest remains: Latin intervocalic *s* became *r* and merged with original *r*, while *s* elsewhere remained *s*. In a **secondary split**, an allophone becomes a new phoneme ([above](#new-phonemes-phonemicization)).

**Implementation.**

```
s > r / V_V
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *flosis* | *floris* | intervocalic s becomes r |
| *flos* | *flos* | final s is unchanged |
| *rosa* | *rora* | merges with original r |

The forms *flos* and *floris* show the resulting alternation between *s* and *r* within one paradigm (Latin *flōs*, *flōris* ‘flower’).

## Alternations from regular change

**Overview.** Regular changes produce alternations that appear irregular from the standpoint of the daughter language.

**Example.** English *foot* : *feet*, *mouse* : *mice*. The plural once had a suffix containing *i*, which fronted the root vowel (umlaut). The suffix was subsequently lost, leaving the vowel alternation as the sole mark of the plural.

**Implementation.**

```
[+syllabic, +back] > [-back, +front] / _C*i
V > 0 / _#
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *foːt* | *foːt* | singular: no i follows |
| *foːti* | *føːt* | plural: oː is fronted before i; final i is then lost |
| *muːs* | *muːs* | singular |
| *muːsi* | *myːs* | plural |

Testing singular and plural (and other forms) as separate words shows the alternations a set of changes creates. See also [Stem alternations](cb-morphophonology#stem-alternations) and [Opacity](cb-rule-ordering#opacity).
