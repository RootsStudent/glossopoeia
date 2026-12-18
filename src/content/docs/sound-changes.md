# Sound changes: overview

The **Sound changes** page is a workspace for historical phonology. You write ordered sound changes in a phonological notation (IPA, distinctive features, natural classes, environments, variables and functions), test them on any words, and derive a whole daughter dictionary from its parent.

This page gives a tour of the workspace and how it connects to the dictionary. The pages after it describe the notation in detail:

- [Rules and rule order](sc-rules): what a rule is, every kind of change, sections and ordering.
- [IPA, diacritics and Unicode](sc-ipa): how sounds are written and read.
- [Features and natural classes](sc-features): feature matrices, α-agreement, classes, and features of your own.
- [Environments](sc-environments): where a change applies.
- [Variables and functions](sc-functions): reusable values and parameterized rules.
- [Testing, errors and warnings](sc-testing): running rules, reading the results, and common mistakes.
- [Example sets](sc-examples): Basic, Intermediate and Advanced examples you can load and run.
- [Notation reference](sc-reference): every feature, symbol, diacritic and class.

New here? The [sound change cookbook](cb-introduction) starts from a first rule and walks through every kind of change, from apocope to vowel harmony, with 26 chapters of recipes and projects.

## A first rule

```
p > b / V_V
```

reads “p becomes b between vowels”. In phonological terms: the **target** `p` is rewritten as the **change** `b` in the **environment** `V_V`, where `V` is the class of vowels and `_` marks the target’s position. The same rule written with features applies to every voiceless obstruent at once:

```
[-voice, -sonorant] > [+voice] / V_V
```

Here `[-voice, -sonorant]` is a natural class described by its features, and `[+voice]` changes only that feature: p becomes b, t becomes d, s becomes z, and each keeps its place and manner.

## The workspace

On a wide screen the workspace has three areas: the editor, the references below it, and the test words and results on the right. On a phone they stack: the editor, then the results, then the references.

**The editor** takes most of the space. One statement per line:

- **Highlighting**: sounds, features, classes, functions, parameters, comments and section headings each have their own colour.
- **Problems in place**: an error is underlined in red at the exact characters it concerns, a warning in amber. The line number turns red, and the message for the line you are on appears under the editor. Hover over a line number to read its messages.
- **Status in the gutter**: a dot beside each line shows its state: red for an error, amber for a warning, faint green for a rule that compiled, and blue for a rule that changed at least one of your test words.
- **Completion**: inside `[ ]` the editor suggests feature names; after a capital letter, your classes and variables; after `%`, the parameters of the function you are in; at the start of a line, functions and keywords. Press <kbd>Ctrl</kbd> <kbd>Space</kbd> to ask for suggestions, <kbd>↑</kbd> <kbd>↓</kbd> to choose, <kbd>Enter</kbd> or <kbd>Tab</kbd> to accept.
- **Editing keys**: <kbd>Tab</kbd> indents (or indents every selected line), <kbd>Shift</kbd> <kbd>Tab</kbd> outdents, <kbd>Enter</kbd> keeps the indentation (and indents after a `func` line), <kbd>Ctrl</kbd> <kbd>/</kbd> comments or uncomments the selected lines, <kbd>Ctrl</kbd> <kbd>Enter</kbd> runs the selected lines.

**The references**, below the editor, hold what you need while writing:

- **Outline**: sections (click to jump, ▶ to run one alone), functions with their parameters, your variables and classes, the built-in classes, and your own features, symbols and diacritics.
- **Features**: every feature, searchable, with its meaning and abbreviations. Open one to see which IPA symbols have it, and insert `[+name]` or `[-name]` with one click.
- **IPA**: consonants by manner, vowels by height, and stress and boundary marks. Click a symbol to see its description, Unicode code points and features; double-click to insert it.
- **Diacritics**: every IPA diacritic and modifier letter, searchable by name, effect or code point, with its feature effect and a live preview on a sound of your choice (type it in the **on** box).
- **Examples**: three example sets to read or load.

**The results panel**, on the right, shows what the rules do:

- **Test words**: words on the left, results on the right. See [Testing](sc-testing).
- **Problems**: every error and warning, with its line and column; click one to jump to it.
- **Trace**: for the chosen word, every rule that changed it, with the form before and after.
- **Rules**: each rule, its section, and how many of the test words it changed. A rule that changed none is marked, which helps find rules that never apply.

The bar above the editor shows whether the rules are ready (or how many errors there are), chooses what to run (everything, a section, a function, or the selected lines), and has **Open** and **Download** for rule files (plain text, UTF-8).

## Without a language

Outside a language, **Sound changes** in the sidebar opens a sound changer of your own: the same editor, references, examples and test words, with no language attached. Its rules and test words are saved with your account (**Save**, or <kbd>Ctrl</kbd> <kbd>S</kbd>), so they are there on any device. It can’t derive words, since there is no dictionary to derive from; to apply rules to a dictionary, open the language and use its Sound changes page, where you can paste rules from here.

## Saving

Rules and test words are saved together with **Save** (or <kbd>Ctrl</kbd> <kbd>S</kbd>). Until then, reloading the page brings back the saved version. Everyone who can edit the language can change the rules; viewers can read them, run them on their own test words and see every result, but not save.

## Deriving the dictionary

Choose a **Source language** above the workspace (usually the parent). Below the workspace, **Derive** runs the saved rules on every headword of the source and lists the results:

- **Not derived yet**: source words with no entry here. **Create new entries** makes them.
- **Would change**: entries derived earlier whose result is now different. **Update changed** brings them up to date.
- **Up to date**: entries that already match.

New entries copy the source word’s meanings and part of speech, start as drafts, are linked “Inherited from” the source word, and record their development in Etymology: the source form, the form at the end of each section, and every change. The rules’ output becomes the entry’s IPA; its headword is the output after your `write` spelling rules (see [IPA, diacritics and Unicode](sc-ipa#spelling-in-and-out)). Updating replaces only the headword, the first IPA and the etymology, and every change is in the entry’s history, so it can be undone.

Derivation is only available when the rules have no errors, and the preview warns when it is using unsaved rules.

## How rules are applied

Rules run **in order, from top to bottom**, each on the result of the one before it. Within one rule, every place it applies is found first and all of them change at once; options change that for harmony and other spreading processes. Function calls run their rules where the call is written. See [Rules and rule order](sc-rules#rule-order).

The same rules serve two purposes:

- **Testing words by hand**: type any words under Test words.
- **Applying to the lexicon**: deriving runs the same rules over every headword of the source language.

## Rules written before this notation

Languages that had sound changes before this notation keep them, stored with the language. When you open the Sound changes page of such a language, a banner offers to **carry them over**: they are written into the editor in this notation, with anything that needs rewriting by hand marked `// earlier:`. Nothing is saved until you press Save, and the earlier rules stay stored either way.

## Limitations

What the current version does not do, so you can plan around it:

- **Syllables follow a simple onset rule.** Between two vowels, the last consonant (or an obstruent and a liquid or glide) starts the next syllable and the rest close the one before. Stress, weight (`[+heavy]`) and closed syllables (`[+closed]`) are worked out this way; syllable breaks you write in a word (`.`) are kept, but they don’t change where the rule divides syllables.
- **Tone has five features.** High, mid, low, rising and falling tone (á ā à ǎ â) are features; other tone marks and tone letters are kept and matched as written.
- **No morpheme boundaries.** Rules see sounds and word edges only; there is no symbol for the boundary between a root and a suffix.
- **Some feature combinations have no IPA letter.** When a change produces one, the closest symbol is built with diacritics, and if none fits exactly the closest one is used with a warning.
- **Functions are per document.** A function is available in the rules where it is defined; there is no library of functions shared between languages yet.
- **Digraphs need declaring.** `ts` is two sounds unless written `t͡s` or declared with `symbol ts = t͡s`.
- **Words are processed one at a time.** A test line can hold several words separated by spaces; each space counts as a word edge (`#`), and no rule reaches from one word or entry into another.
