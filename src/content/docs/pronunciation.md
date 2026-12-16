# Sounds, spelling and IPA

The **Pronunciation** page describes how the language sounds and how it is written: its sound inventory on IPA charts, spelling and allophones, syllables and stress, rules that turn spelling into IPA, the alphabetical order, and checks against the dictionary.

## The sound inventory

**Consonants** and **Vowels** are shown on the standard IPA charts. Tap a symbol to add it to the language or remove it; sounds not in the language are shown faintly. Consonants outside the main chart (clicks, implosives, co-articulated sounds) are listed under **Other consonants**.

**Other symbols** holds anything the charts lack: long and nasal vowels, diphthongs, affricates or clusters treated as one sound. Type the symbol and **Add symbol**.

### Spelling and allophones

For each sound, give:

- **Written as**: its spelling (grapheme), such as `sh` for `ʃ`. Several spellings can be separated by commas.
- **Allophones**: how it varies, in your own words or IPA.
- **Description**.

### Syllables, phonotactics, stress and tone

Free-text descriptions of the syllable structure, what sound combinations are allowed, where stress falls, and tone. They appear on Statistics and on a published dictionary, and the syllable check below uses the syllable pattern.

## From spelling to pronunciation

Spelling rules turn a headword into IPA, so entries can get their pronunciation automatically.

Each rule is a **spelling** and its **IPA**. A word is read from left to right; at each point, the **first rule in the list that matches there** is used, then reading continues after it. So list longer spellings before shorter ones:

| Spelling | IPA |
|---|---|
| `sh` | `ʃ` |
| `s` | `s` |
| `c(?=[ei])` | `s` |
| `c` | `k` |
| `^h` | (empty: a silent initial h) |
| `[aeiou]` | `$&` (the letter itself) |

Spellings can be patterns (regular expressions):

- `^h` matches only at the start of the word; `e$` only at the end.
- `c(?=[ei])` is c when an e or i follows (the e or i is not used up).
- `[aeiou]` is any one of those letters; `$&` in the IPA repeats what was matched, and `$1` the first group in parentheses.

Letters with no rule are copied as they are and listed under **Letters with no rule yet**, so you can see what is missing.

**Start from the sound inventory** fills the list from the spellings given in the inventory, longest first. **Try a spelling** shows the result as you type.

### Adding IPA to many entries

Once the rules are saved, the page shows how many entries have no IPA and what they would get. **Add IPA to N entries** fills them in. Entries that already have IPA are never changed, and each addition is saved in the entry’s history, so it can be undone entry by entry.

In an entry, **From spelling** next to an IPA field does the same for one pronunciation.

## Alphabetical order

The order of letters for sorting the dictionary (and published dictionaries), separated by spaces:

```
a b c ch d e f g h i j k l m n ny o p r s sh t u v z
```

Letters written with several characters count as one: here *ch* sorts after *c*, and *chad* after *cud*. Letters you leave out sort after the listed ones. Leave the box empty to sort as in English. **Letters in use** fills it with every letter found in the headwords, to rearrange.

## Checks

- **Check against the dictionary** compares entries’ IPA with the inventory: sounds used in transcriptions but missing from the inventory, and sounds in the inventory that no word uses.
- **Phonological analysis**:
  - **Where sounds occur**: counts of each sound at the start, middle and end of words. A sound that never appears in some position points to a phonotactic restriction.
  - **Minimal pairs**: words that differ in exactly one sound, evidence that two sounds are separate phonemes.
  - **Syllable check**: words whose shape does not fit the syllable pattern.

## Recordings

Recordings belong to pronunciations in entries: record or upload them next to each IPA. See [Entries](entries#recordings).
