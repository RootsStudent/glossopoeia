# 1. Introduction to the sound changer

Glossopoeia’s sound changer applies phonological rules to words. You describe a sound change in the notation of generative phonology (*p becomes b between vowels*), and the sound changer applies it, in order with your other rules, to as many words as you give it. This cookbook explains how to describe every common kind of sound change, from a single substitution to a vowel harmony system or the history of a language family.

## What a sound change is

Pronunciation changes over time, and it changes **regularly**. When Latin intervocalic *t* became *d* on its way to Spanish, it did so in every word in which it stood between vowels: *vita* > *vida* ‘life’, *rota* > *rueda* ‘wheel’, *mutare* > *mudar* ‘to change’. A *t* elsewhere, as in *tres* > *tres* ‘three’, was unaffected. This regularity is what allows historical linguists to reconstruct unattested languages, and it is what makes a constructed language family convincing.

A regular change can be stated as a rule:

```
t > d / V_V
```

The rule reads “*t* becomes *d* between vowels”. Applied to three Latin words, it produces the change in two of them:

| Input | Output | |
|---|---|---|
| *vita* | *vida* | t stands between i and a |
| *rota* | *roda* | t stands between o and a (Spanish *rueda* also shows a later diphthongization) |
| *tres* | *tres* | t is word-initial, not between vowels |

The same notation also describes **synchronic** phonological processes, the alternations that hold within a language at one point in time: the rule that turns English /t/ into a flap in *water*, or the vowel harmony that selects Turkish *-ler* or *-lar*. The sound changer treats both alike. Whether a rule describes a historical change or a synchronic process is a matter of interpretation: a historical rule turns the words of an earlier stage into those of a later one; a synchronic rule turns underlying forms into surface forms.

## What the sound changer is for

| Task | How the sound changer helps |
|---|---|
| deriving a daughter language | write the daughter’s changes once; every word of the parent receives its descendant, with its intermediate forms recorded |
| testing a historical hypothesis | check whether a proposed set of changes, in a proposed order, turns the attested earlier forms into the attested later ones |
| exploring a phonological process | see what a stress rule, a chain shift or a harmony system does to a vocabulary |
| documenting a language’s history | keep the changes, in order and divided into periods, as part of the language |

## How rules apply

A rule has up to four parts:

| Part | In `t > d / V_V` | Role |
|---|---|---|
| **target** | `t` | the sound or sequence affected |
| **change** | `d` | what the target becomes |
| **environment** | `V_V` | the context the target must occur in; `_` marks the target’s position |
| **exceptions** | (none here) | contexts in which the rule does not apply |

A rule without an environment is **unconditioned** and applies wherever its target occurs. A rule with one is **conditioned**.

Rules apply **in sequence**: each operates on the output of the one before it. The order of rules is therefore part of a language’s history, and the same set of changes in a different order can produce a different language ([chapter 18](cb-rule-ordering)).

## The workspace

**Sound changes** in the sidebar opens the workspace. Inside a language it holds that language’s changes and can derive its dictionary from a parent language; outside a language it is a standalone sound changer saved with your account.

| Area | Contents |
|---|---|
| **Editor** | the rules, one per line, with errors marked where they occur |
| **Test words** | words to run the rules on, each with its result; `word = expected` checks a result |
| **Trace** | every rule that changed a selected word, with the form before and after |
| **Rules** | each rule and the number of test words it changed |
| **Problems** | every error and warning |
| **Outline** | sections, functions, classes and variables; any section or function can be run alone |
| **Features**, **IPA**, **Diacritics** | the feature system, every IPA symbol and every diacritic, with their properties |
| **Examples** | three sets of worked examples |

The [workspace reference](sound-changes) describes each area and the derivation of a dictionary in detail.

## Using this cookbook

Chapters 2 to 4 introduce the notation and should be read in order. The rest of the cookbook is organized by linguistic task, and each recipe can be read on its own. Recipes follow a common sequence:

| Section | Content |
|---|---|
| **Overview** | the process in one or two sentences |
| **Linguistic explanation** | how and why the process occurs |
| **Example** | attested data from a real language |
| **Implementation** | the rule, with each part explained |
| **Worked example** | words before and after, and why each one did or did not change |
| **Variations** | related forms of the process and how to express them |
| **Limitations** | what the sound changer cannot express, where relevant |

Short recipes combine some of these sections. Every rule and every worked example in this cookbook is run by Glossopoeia’s automated tests, so the outputs shown are exactly what the sound changer produces. Words in worked examples are **constructed** to illustrate a rule unless a language is named; attested forms are always attributed.

To try a recipe, copy its rule into the editor and its input words into Test words, each with its expected output (`vita = vida`). A ✓ beside each word confirms the result.

## Contents

| Part | Chapters |
|---|---|
| I. Getting started | 1. Introduction to the sound changer · [2. A first sound change](cb-first-change) · [3. The notation](cb-notation) · [4. Rule environments](cb-environments) |
| II. Basic changes | [5. Consonant changes](cb-consonants) · [6. Vowel changes](cb-vowels) · [7. Syllable structure changes](cb-syllables) |
| III. Phonological processes | [8. Assimilation](cb-assimilation) · [9. Dissimilation](cb-dissimilation) · [10. Vowel harmony](cb-vowel-harmony) · [11. Consonant harmony](cb-consonant-harmony) · [12. Metathesis](cb-metathesis) · [13. Other phonological processes](cb-other-processes) |
| IV. Prosody, structure and interaction | [14. Stress, weight and tone](cb-stress) · [15. Syllabification and phonotactics](cb-phonotactics) · [16. Morphophonology](cb-morphophonology) · [17. Complex rule environments](cb-complex-environments) · [18. Rule ordering and interaction](cb-rule-ordering) |
| V. Language histories | [19. Creating a proto-language](cb-proto-language) · [20. Developing a daughter language](cb-daughter) · [21. Historical stages](cb-stages) · [22. Chain shifts and consonant shifts](cb-chains) |
| VI. Projects | [23. Beginner projects](cb-beginner) · [24. Intermediate projects](cb-intermediate) · [25. Advanced projects](cb-advanced) · [26. A complete language history](cb-walkthrough) |
| VII. Reference | [27. Notation reference](cb-syntax) · [28. Troubleshooting](cb-debugging) · [29. Large lexicons](cb-large-lexicons) |

The [glossary](glossary#names-of-sound-changes) lists every named process with a link to its recipe, along with the terms of phonetics, phonology and historical linguistics. Variables and functions, which let one rule be applied to many sounds or reused across a history, are covered in [Variables and functions](sc-functions).
