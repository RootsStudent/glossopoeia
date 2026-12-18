# 1. Introduction to the sound changer

A sound changer applies sound changes, written as rules, to words. This cookbook teaches you how to write those rules for every kind of change a language can undergo, from a single substitution to a complete vowel harmony system or a thousand-year history.

## What a sound changer is

Languages change their pronunciation over time, and the changes are **regular**: when Latin *t* became *d* between vowels on its way to Spanish, it did so in every word where it stood between vowels (*vita* > *vida*, *rota* > *rueda*). Historical linguists describe such changes as rules:

```
t > d / V_V
```

| Input | Output |
|---|---|
| vita | vida |
| rota | roda |
| tres | tres |

read as “t becomes d between vowels”. A sound changer applies rules like this one to any number of words, in order, and shows you the result. That lets you:

- **derive a daughter language** from a proto-language: write the changes once, and every word of the parent gets its descendant;
- **test a hypothesis** about a real language’s history: do these changes, in this order, turn Latin into Spanish?
- **experiment**: see what a vowel shift, a stress rule or a harmony system does to a whole vocabulary before committing to it;
- **keep a record** of a language’s history that stays consistent as you add words.

## How a sound change is applied

Every rule has the same parts:

| Part | Example | Meaning |
|---|---|---|
| target | `t` | what changes |
| arrow | `>` | “becomes” |
| change | `d` | what it becomes |
| environment | `/ V_V` | where: `_` is the target’s place, `V` is any vowel |

The environment is optional: without one, the change happens everywhere.

Rules run **in order, from the top**, and each rule works on the result of the one before. A word passes through every rule; rules that don’t match it leave it unchanged. Within one rule, all the places where it matches are found first and then changed together.

## Input and output

The sound changer works on **IPA**, the International Phonetic Alphabet. Write words as they are pronounced, one sound per IPA symbol: *ʃip*, not *ship*; *t͡ʃaːs*, not *chās*. The output is IPA too. If your language has its own spelling, `read` and `write` lines convert between the spelling and IPA (see [Spelling](cb-notation#spelling-and-ipa)).

Each sound is matched with its diacritics: *a* and *aː* are different sounds, as are *t* and *tʰ*. Rules can also describe sounds by their **features** (voiced, nasal, front, high…), so one rule can apply to a whole class of sounds at once. Chapter 3 explains the notation.

## The workspace

Open **Sound changes** in the sidebar. Inside a language, it is that language’s sound changes, and can derive its dictionary from its parent’s; outside a language, it is a sound changer of your own, saved with your account.

| Area | What it is for |
|---|---|
| **Editor** | your rules, one per line, with highlighting, errors underlined where they are, and suggestions as you type |
| **Test words** (right) | words to try the rules on, each with its result; write `word = expected` to check a result |
| **Trace** (right) | every rule that changed one word, with the form before and after |
| **Rules** (right) | each rule and how many test words it changed |
| **Problems** (right) | every error and warning |
| **Outline** (below) | your sections, functions, classes and variables; run any section or function alone |
| **Features**, **IPA**, **Diacritics** (below) | every feature, symbol and mark, with what it means; click to insert |
| **Examples** (below) | three sets of worked examples to load |

On a phone, the areas stack: the editor, then the results, then the references.

## How to use a recipe

Every recipe in this cookbook works the same way:

1. **Copy the rule** into the editor (or type it; the editor suggests feature and class names as you go).
2. **Add the test words** under Test words, each with its expected result: `vita = vida`. The table under each rule lists them.
3. **Check the results.** Each word shows a ✓ when it matches, ✗ when it doesn’t. If a result surprises you, open **Trace** for that word.
4. **Adapt it**: change the sounds, the classes and the environment to fit your language.

Every example in this cookbook is run by Glossopoeia’s own tests, so the results shown are exactly what the sound changer produces. A recipe only gives its own steps when there is something more to do: an order to keep, stress to place first, or a section to use.

Recipes follow one format:

| Part | What it tells you |
|---|---|
| **Goal** | what the recipe achieves |
| **Background** | the linguistic process and why it happens |
| **Sounds** | the sounds involved |
| **Rule** | what to write, with test words and their results |
| **How it works** | every part of the rule explained |
| **Mistakes** | what commonly goes wrong |
| **Variations** | other ways to get the same or a related result |
| **Limits** | what the sound changer can’t express, where that matters |
| **See also** | related recipes |

## How this cookbook is organized

| Part | Chapters |
|---|---|
| I. Getting started | 1. this introduction · [2. Your first sound change](cb-first-change) · [3. The notation](cb-notation) · [4. Environments](cb-environments) |
| II. Basic cookbook | [5. Consonants](cb-consonants) · [6. Vowels](cb-vowels) · [7. Syllable structure](cb-syllables) |
| III. Phonological processes | [8. Assimilation](cb-assimilation) · [9. Dissimilation](cb-dissimilation) · [10. Vowel harmony](cb-vowel-harmony) · [11. Consonant harmony](cb-consonant-harmony) · [12. Metathesis](cb-metathesis) · [13. Other processes](cb-other-processes) |
| IV. Advanced | [14. Stress and prosody](cb-stress) · [15. Syllables and phonotactics](cb-phonotactics) · [16. Morphophonology](cb-morphophonology) · [17. Complex environments](cb-complex-environments) · [18. Rule ordering](cb-rule-ordering) |
| V. Building histories | [19. A proto-language](cb-proto-language) · [20. A daughter language](cb-daughter) · [21. Several stages](cb-stages) · [22. Chain shifts](cb-chains) |
| VI. Projects | [23. Beginner](cb-beginner) · [24. Intermediate](cb-intermediate) · [25. Advanced](cb-advanced) · [26. A complete history](cb-walkthrough) |
| VII. Reference | [27. Syntax](cb-syntax) · [28. Debugging](cb-debugging) · [29. Large lexicons](cb-large-lexicons) · [30. Glossary](cb-glossary) |

For variables and functions (writing a rule once and running it on a list of sounds, passing places and changes as arguments, building processes from smaller ones), see [Patterns: ways to use functions](sc-functions#patterns-ways-to-use-functions).

If you know what you want to do, the [glossary](cb-glossary) lists every named process with a link to its recipe. If you are new to the notation, read chapters 2 to 4 in order.
