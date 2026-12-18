# The workspace and derivation

This page describes the Sound changes workspace and its connection to the dictionary: the editor, the test words and their results, partial runs, saving, and the derivation of a daughter dictionary. For the notation itself, begin with the [cookbook](cb-introduction); the complete grammar is in the [notation reference](cb-syntax).

## Layout

On a wide screen, the workspace has three areas: the editor, the references below it, and the test words and results on the right. On a narrow screen they are stacked in the order editor, results, references, and long lines in the editor wrap.

## The editor

The editor holds the rules, one statement per line.

- **Highlighting** distinguishes sounds, features, classes, functions, parameters, comments and section headings.
- **Problems are marked where they occur**: errors are underlined in red at the characters concerned, warnings in amber. The message for the current line appears below the editor, and every message is listed in **Problems**.
- **The gutter** shows each line’s status: a faint green dot for a rule that compiled, a blue dot for a rule that changed at least one test word, red or amber for an error or warning.
- **Completion** suggests feature names inside `[ ]`, classes and variables after a capital letter, parameters after `%`, and functions and statements at the start of a line. <kbd>Ctrl</kbd> <kbd>Space</kbd> opens suggestions; <kbd>↑</kbd> <kbd>↓</kbd> select; <kbd>Enter</kbd> or <kbd>Tab</kbd> accepts.
- **Editing**: <kbd>Tab</kbd> and <kbd>Shift</kbd> <kbd>Tab</kbd> indent and outdent (the selected lines, if any); <kbd>Enter</kbd> preserves indentation and indents after a `func` line; <kbd>Ctrl</kbd> <kbd>/</kbd> comments or uncomments the selected lines; <kbd>Ctrl</kbd> <kbd>Enter</kbd> runs the selected lines.

The bar above the editor reports whether the rules are ready, selects what to run, and provides **Open** and **Download** for rule files (plain UTF-8 text).

## References

| Tab | Contents |
|---|---|
| **Outline** | sections, functions with their parameters, classes and variables, built-in classes, and declared features, symbols and diacritics; any section or function can be run alone (▶) |
| **Features** | every feature, with its definition, abbreviations and the symbols that have each value |
| **IPA** | consonants by manner, vowels by height, and prosodic marks, each with its description, code points and features |
| **Diacritics** | every diacritic and modifier letter, with its feature effect and a preview on a chosen sound |
| **Examples** | three sets of worked examples, Basic, Intermediate and Advanced ([Example sets](sc-examples)) |

## Test words

Test words are entered one per line and run through the rules as they are typed.

```
pater
lakus = lagus
== Palatalization ==
kena = t͡ʃena
gelu
```

| Line | Effect |
|---|---|
| a word | the word is run and its result shown |
| `word = expected` | the result is also checked against the expected form, with ✓ or ✗; the expected form may be the IPA result or, with `write` rules, the spelled form |
| `== Section ==` | the words below it are run through that section only, until the next such line |
| `// comment` | ignored |

A line may contain several words separated by spaces; each is processed separately, and a space is always a word boundary.

The results list each word with its output, its spelled form (when `write` rules alter it), the outcome of any check, a mark for words with warnings, and the number of rules that changed it. Selecting a word opens its trace. Test words are saved with the rules.

## Results panels

**Trace** lists, for the selected word, every rule that changed it in order, with the form before and after, the form at the end of each section, and any warnings. Rules applied through a function are labelled with the function’s name: `lenite › voice › …`. Selecting a line number moves the editor to that rule.

**Rules** lists every rule as it is applied (with function calls expanded), its section, and the number of test words it changed. A rule that changed no word is marked, which usually indicates that no test word contains its target or that an earlier rule has removed it.

**Problems** lists every error and warning with its position. See [Troubleshooting](cb-debugging) for every message.

## Running part of the rules

The **Run** selector determines which rules the test words pass through:

| Choice | Rules applied |
|---|---|
| all rules | every rule, in order |
| a section | the rules of that section |
| a function | the function’s rules (for a function with parameters, the rules of all its calls) |
| lines *a*–*b* | the rules on the selected lines, including calls on those lines |

<kbd>Ctrl</kbd> <kbd>Enter</kbd> runs the lines selected in the editor, or the line containing the cursor. While only part of the rules applies, a note above the results says so. Declarations (classes, variables, features, symbols, diacritics and functions) always apply, wherever they appear.

## A sound changer without a language

Outside a language, **Sound changes** in the sidebar opens a standalone sound changer with the same editor, references, examples and test words. Its rules and test words are saved with your account (**Save**, or <kbd>Ctrl</kbd> <kbd>S</kbd>) and are available on any device. Because no dictionary is attached, it cannot derive words; to apply rules to a dictionary, open the language’s own Sound changes page.

## Saving

**Save** (or <kbd>Ctrl</kbd> <kbd>S</kbd>) stores the rules and test words together. Anyone who can edit the language can change them; viewers can read them and run them on their own test words, but cannot save.

## Deriving a dictionary

The **source language**, chosen above the workspace, is usually the parent. It may be any language in the same project or, for the language’s owner, any other language they own.

**Derive**, below the workspace, applies the saved rules to every headword of the source and groups the results:

| Group | Meaning | Action |
|---|---|---|
| **Not derived yet** | source words with no corresponding entry | **Create new entries** |
| **Would change** | entries derived earlier whose result now differs | **Update changed** |
| **Up to date** | entries that match the current rules | none |

New entries take the source word’s meanings and part of speech, begin as drafts, are linked to their source as *inherited from* it, and record their development in their etymology: the source form, the form at the end of each section, and every change. The output of the rules becomes the entry’s pronunciation; its headword is the output after any `write` spelling rules ([Spelling and sound](cb-notation#spelling-and-sound)). An update replaces only the headword, the first pronunciation and the etymology, and is recorded in the entry’s history.

Derivation requires rules without errors, and the preview indicates when it is based on unsaved rules. Large dictionaries are discussed in [Large lexicons](cb-large-lexicons).

## Rules from earlier versions

Sound changes written in an earlier version of Glossopoeia remain stored with their language. When such a language’s Sound changes page is opened, a banner offers to **carry them over**: they are written into the editor in the current notation, with anything requiring revision marked `// earlier:`. Nothing is saved until **Save** is used, and the earlier rules remain stored in either case.

## Scope and limitations

- **Syllabification** follows a single onset principle ([Syllable structure](cb-syllables#syllable-structure)); written syllable boundaries are preserved but do not alter it.
- **Tone** has five features (high, mid, low, rising, falling); other tone marks are preserved and matched as written.
- **Morphology**: rules recognize morpheme boundaries (`+`) but not grammatical categories.
- **Feature combinations without an IPA symbol** are realized with the closest symbol plus diacritics, with a warning if no exact match exists.
- **Functions** belong to the rules in which they are defined; there is no library shared between languages.
- **Words are processed separately**: a rule never applies across a word boundary.
