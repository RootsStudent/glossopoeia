# Inflection tables

Inflection tables are declensions and conjugations: every form a word can take, such as a noun’s cases in singular and plural, or a verb’s persons in each tense. You define a table once on the **Morphology** page; every entry of that part of speech then shows its full table, filled in from its headword.

## Creating a table

1. On **Morphology**, under **Inflection tables**, type a name (*Noun declension*, *Verb conjugation*) and choose a part of speech, or *Any part of speech*. **Add table**.
2. Set the **dimensions**: each has a name and its values, separated by commas. A new table starts with *Number: singular, plural*. Add up to four, for example *Case: nominative, accusative, genitive, dative*.
3. Add **rules** (below), check the **preview**, and **Save**.

The table has one cell for every combination of values: two numbers × four cases is eight cells. With two dimensions, the first runs down the side and the second across the top; with more, the last runs across and the others down.

## Rules

Each form starts as the **headword**. Every rule that applies to a cell, **from top to bottom**, then changes it: what **Find** matches is replaced with **Replace with**.

| Column | Meaning |
|---|---|
| Applies to | *Every form*, every form with a given value (*every plural*), or one cell (*plural genitive*) |
| If the headword matches | Optional pattern: the rule only applies to headwords that match it, e.g. `[aeiou]$` for words ending in a vowel |
| Word class | Optional: only entries of that word class (word classes are set in each entry) |
| Find | A pattern to find in the form |
| Replace with | What to put instead; `$1`, `$2` repeat groups in parentheses |

### Writing Find and Replace

| Find | Replace with | Effect |
|---|---|---|
| `$` | `en` | add the suffix *-en* (`$` is the end of the word) |
| `^` | `ge` | add the prefix *ge-* (`^` is the start) |
| `a$` | `e` | change a final *a* to *e* |
| `us$` | `i` | *-us* becomes *-i* |
| `(.)$` | `$1$1` | double the last letter |
| `([aeiou])` | `$1$1` | lengthen every vowel by doubling it |

Find is a regular expression and replaces every match in the form, so `a` alone would change every *a*. Anchor patterns with `$` or `^` when you mean one place.

### An example

A noun declension where vowel-final nouns take *-r* in the plural and others *-ar*, and the genitive adds *-is* (after the plural ending):

| Applies to | If the headword matches | Find | Replace with |
|---|---|---|---|
| plural | `[aeiou]$` | `$` | `r` |
| plural | `[^aeiou]$` | `$` | `ar` |
| genitive | | `$` | `is` |

| | nominative | genitive |
|---|---|---|
| **singular** | tala | talais |
| **plural** | talar | talaris |

For *kem*: kem, kemis, kemar, kemaris.

> **Tip:** put specific rules before general ones, and give the general ones a condition that leaves the specific cases out. Use the preview with a few tricky words to check.

### Class-based paradigms

For languages where declension depends on noun class or gender, give rules a **word class**: a *feminine* rule and a *masculine* rule for the same cells, each applying only to its class.

## In entries

Every entry whose part of speech matches shows its tables in its **Morphology** section, filled in from its headword.

- **Correct any form** by typing in its cell, for irregular words. The corrected form is shown in colour, saved with the entry (in its forms list, labelled *Table: cell*), and **↺** returns to the rule’s form.
- Forms from the rules are not stored, so changing a rule updates every entry at once. Corrected forms stay as you wrote them.

## Search and publishing

- The dictionary **search finds every form** the tables make, so searching a plural finds its singular entry.
- [Published dictionaries](sharing-and-publishing#publishing-a-dictionary) show **All forms** under each entry, with corrections.
- The tables are part of the language’s settings, so they are included in a JSON export.

## Limits

A table can have up to four dimensions and 400 cells. Split larger paradigms into several tables (for example, one per tense).
