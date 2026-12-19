# Morphemes and morphology rules

The **Morphology** page holds the language’s building blocks and the ways words are built: **inflection tables** for full paradigms (see [Inflection tables](inflection-tables)), **morphemes** (roots, stems and affixes) and **morphology rules** for single inflections or derivations.

## Morphemes

Each morpheme has a **form** (`ka`, `-en`, `ge-…-t`), a **kind**, a **gloss** (`PL`, `PST`, `water`), and an optional fuller **meaning** or function.

| Kind | Example |
|---|---|
| Root | `suv` ‘water’ |
| Stem | a root with a theme vowel |
| Prefix, Suffix, Infix, Circumfix | `ge-`, `-en`, `-um-`, `ge-…-t` |
| Reduplication | a copied syllable |
| Clitic | a bound word such as an article |
| Other | anything else |

Add morphemes here, or while segmenting an entry. The list shows how many entries use each one; the number opens the dictionary showing just those entries. **Filter morphemes** narrows the list by form or gloss.

### Segmenting entries

In an entry’s **Morphology** section, **Built from** lists its morphemes in order: type a form or gloss to pick an existing morpheme, or create a new one there. The dictionary has a **Morphemes** column and can filter by morpheme (*includes*, *does not include*).

## Morphology rules

A rule describes one inflection or derivation once, with a **pattern**, so the dictionary can fill in the form for every entry it applies to. Each rule has a name (*plural*, *past tense*, *agent noun*), a kind (*inflection*, *derivation*, *compounding*, *reduplication*, *other*), an optional part of speech, the pattern, a description and examples.

### Patterns

A pattern builds a form from the headword (the *stem*):

| Pattern | Means | Example |
|---|---|---|
| `{stem}en` | add a suffix | walk → walken |
| `ge{stem}t` | prefix and suffix | walk → gewalkt |
| `{stem-1}ies` | drop the last letter, then add | berry → berries |
| `{stem-2}…` | drop the last two letters | |
| `{first}{stem}` | copy the first syllable (up to and including the first vowel): reduplication | pata → papata |
| `{stem}s / a>e` | after the pattern, replace the last *a* with *e* | man → mens |

Several patterns can be given, separated by ` | `; the first whose condition fits is used. A condition is `if ends in X:` before a pattern; several endings can be given, separated by commas or *or* (`if ends in s, x or z:`):

```
if ends in y: {stem-1}ies | {stem}s
```

### Filling in forms

In an entry, **Fill from rules** adds the form of every rule for the entry’s part of speech to its forms, labelled with the rule’s name. Forms already filled stay in their entries if a rule changes or is deleted; refill to update them.

## Rules or tables?

| Use | When |
|---|---|
| [Inflection tables](inflection-tables) | Full paradigms (cases × numbers, persons × tenses). Forms are always up to date and searchable, and any cell can be corrected per entry. |
| Morphology rules | Single derivations or forms you want stored in the entry and exported as text. |

Both can be used side by side.
