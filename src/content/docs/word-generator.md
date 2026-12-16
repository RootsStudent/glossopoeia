# Word generator

The **Word generator** builds new words from the language’s sounds and syllable shapes. Words already in the dictionary are never suggested. Keep the ones you like, give them a meaning, and add them as draft entries.

## Settings

### Sound classes

One class per line: a capital letter, `=`, and its sounds separated by spaces.

```
C = p t k m n s l r
V = a i u e o
N = m n
```

Sounds listed first come up more often when **Frequency drop-off** is above zero, so put common sounds first. **Use the Pronunciation inventory** fills the classes from the language’s [inventory](pronunciation#the-sound-inventory): consonants as C, vowels as V.

### Syllable patterns

Patterns made of class letters and literal sounds, separated by spaces. Parentheses mark optional parts, each included about half the time.

| Pattern | Makes |
|---|---|
| `CV` | ka, mi, su |
| `CVC` | kan, mis |
| `(C)VN` | an, kam, in |
| `CVs` | kas, mis (the s is a literal sound) |

Each syllable picks one pattern; with drop-off, earlier patterns are more likely.

### Length and limits

- **Syllables, at least / at most**: how long words are, in syllables.
- **How many**: suggestions per batch (5 to 200).
- **Never produce**: sequences that must not appear anywhere in a word, separated by spaces, such as `ji wu tt`.
- **Frequency drop-off**: from *all sounds equally likely* through *gentle* to *steep*, where the first sounds of each class and the first patterns dominate. Natural languages are uneven, so a gentle drop-off sounds more natural.

The settings are checked as you type: a pattern that uses an undefined class, or a minimum longer than the maximum, is pointed out.

## Keeping words

- **Suggestions** shows the batch; **New batch** makes another.
- **Tap words to keep them**. Each kept word gets a meaning box.
- Choose the part of speech for the kept words (or *No part of speech*), and **Add N to the dictionary**. They become **draft** entries with the meaning as their definition, ready to fill in.

> **Tip:** add IPA afterwards with the [spelling rules](pronunciation#adding-ipa-to-many-entries), and give nouns their forms with [inflection tables](inflection-tables).
