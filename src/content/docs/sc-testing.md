# Testing, errors and warnings

## Test words

The **Test words** tab runs the rules on words as you type, both the rules and the words. One word per line:

```
pater
lakus = lagus
== Palatalization ==
kena = t͡ʃena
gelu
```

- **A word** on its own line is run through the rules, and the result shown beside it.
- **A word with its expected result**, written `lakus = lagus`, also checks the result: ✓ when it matches, ✗ and the expected form when it doesn’t. The expected form can be the IPA result or, if you have `write` rules, the spelled one.
- **A section line**, such as `== Palatalization ==`, runs the words below it with that section only, until the next such line. This is how a set of independent examples is tested in one document, and how the example sets are loaded.
- `//` starts a comment.

A line can hold several words separated by spaces; each space is a word edge.

The results table shows each word, its result (and its spelling, when `write` rules make it different, in ‹angle brackets›), whether it matched what was expected, a warning mark when something needs attention (hover to read it), and how many rules changed it. Click a row, or press <kbd>Enter</kbd> on it, to see its trace.

Test words are saved with the rules, so the checks are there next time.

## Running part of the rules

The **Run** menu above the editor chooses what the test words go through:

| Choice | Runs |
|---|---|
| All rules | everything, in order |
| A section | that section’s rules only |
| A function | a function without parameters alone; for one with parameters, the rules of all its calls |
| Lines a–b | the rules on the selected lines, including calls on those lines |

**Run selection** (or <kbd>Ctrl</kbd> <kbd>Enter</kbd> in the editor) takes the lines selected in the editor, or the line the cursor is on. While only part of the rules runs, a note above the results says so, with a link back to everything. Declarations (classes, variables, features, symbols, functions) always apply, wherever they are.

## Trace

The **Trace** tab shows, for the chosen word, every rule that changed it, in order, with the form before and after, the stages at the end of each section, and any warnings for that word. Click a line number to jump to the rule. Rules that came from a function show the function: `lenite › voice › …`.

## Rules

The **Rules** tab lists every rule as it will run (function calls expanded), with its section and how many of the test words it changed. A rule that changed none is marked **none**: either the test words don’t contain its target, or something earlier has already removed it, which is often worth knowing. The same information is in the editor’s gutter: a blue dot beside a rule that changed at least one word, a faint dot beside one that compiled but changed nothing.

## Errors and warnings

Problems are found as you type and shown in four places: underlined at the exact text in the editor, as a red or amber line number, under the editor for the line the cursor is on, and in the **Problems** tab (click one to jump to it).

**Errors** stop a rule from running; every other rule still runs, so you can keep testing while you fix one. Deriving dictionary entries waits until there are no errors.

| Message | Cause |
|---|---|
| Unknown feature: voic. Did you mean voice? | a misspelled feature name |
| Undefined name: Stop. Did you mean STOP? | a class or variable that isn’t defined (names are case-sensitive) |
| Undefined function: lenit. Did you mean lenite? | a call to a function that doesn’t exist |
| lenite takes 1 argument (%c), but 2 are given | a call with the wrong number of arguments |
| This function has no parameter %y | a parameter the function doesn’t declare |
| %x is a parameter: parameters exist only inside a func | a parameter outside a function |
| Only one _ per environment | two `_` in an environment |
| This environment has no _ | an environment without `_` |
| # is a word edge: it goes at the outer end of an environment | `#` in the middle |
| This list has 3 items, the one it pairs with has 2 | lists of different lengths |
| A feature change needs one target part per change part | a matrix after the arrow, with a target of a different length |
| α has no value | an α-variable used after the arrow but not before it |
| A sound can’t be both +high and +low | contradictory values |
| An insertion needs an environment | `0 > x` with no `/` |
| Nothing before / after the arrow | a missing target or change |
| Unknown option @fast | options are `@ltr`, `@rtl`, `@repeat` |
| f calls itself (f → g → f) | recursive functions |
| Not a rule | a line that isn’t a rule or a declaration; misspelled keywords get a suggestion |

**Warnings** don’t stop anything, but point at something likely to be a mistake:

- *No IPA symbol has all of [+tap, +trill], so this never matches*: a matrix nothing can satisfy.
- *“ꙮ” is not an IPA symbol Glossopoeia knows*: an unknown character, matched as written, without features.
- *X is already defined on line 3*: a class or variable defined twice; the later definition counts.
- *f has no rules*: an empty function.

**Notes** (shown at the end of Problems) mention things such as a function that is never called.

Some problems only appear when words are run, and are shown with the word’s result and in its trace:

- *No IPA symbol has exactly the features of a with [+click]; the closest, a, was used*: the change asks for a sound IPA can’t write.
- *“x” has no known features, so [+voice] left it unchanged*: a feature change met an unknown symbol.
- *@repeat stopped after 100 rounds*: a rule that keeps changing the word.

## Common mistakes

**A rule that never applies.** Check the Rules tab. Usual causes: the target is written with a diacritic the words don’t have, or the other way round (`a` doesn’t match *aː*; use `V` or features), or an earlier rule has already changed the target. The Trace shows the word at each step.

**Affricates written as two letters.** `ts` is t then s. Write `t͡s`, or declare `symbol ts = t͡s`.

**Order.** `p > b / V_V` before `b > β / V_V` lenites p all the way to β; the other order stops at b. If a change seems to “not happen”, check whether its input is created later.

**Simultaneous application.** `e > i / i_` changes only the e right after an i, because each place is checked against the word before the rule. Add `@ltr` for spreading.

**Feature changes that need more than one feature.** `p > [+nasal]` gives a voiceless m̥, because voicing is kept. Write the full change: `[+nasal, +voice]`.

**Classes with no order after the arrow.** `V > {a e}` can’t work, because V has no order. Pair lists with lists, or use a feature change.

**Capital letters.** Names start with capitals, and capitals are never IPA. `Q > p` is an error (undefined name), not a uvular stop; write `q` or `ɢ`.

**Comments.** Use `//`, or `#` at the very start of a line. A `#` inside a rule is a word edge.

**Spaces inside lists.** Without commas, `{ts s}` is two items, *ts* and *s*. With commas, `{t s, s}` is two items, *t s* and *s*.

**A matrix right after a class.** `C[+voice]` is one thing: the class C narrowed to voiced sounds. To mean “a consonant, then a voiced sound”, put a space between them: `C [+voice]`.

**Negation at the edge of a word.** `_!V` means “before a sound that isn’t a vowel”, so it doesn’t match at the end of a word, where there is no sound. Add the edge as another environment: `_!V, _#`.

**Spelling rules that overlap.** All `read` lines apply in one pass, longest spelling first, so `ch` is read before `c` whatever the order of the lines. A sound produced by one `read` line is never changed by another; if you need two steps, write the second as a rule.

**Changing weight or syllable type directly.** `[+heavy]` and `[+closed]` follow from the word, so a rule can match them but not change them. Change the vowel’s length, or add or remove a consonant.

For more working patterns, see the [sound change cookbook](cb-introduction), and [Errors and debugging](cb-debugging) for every message.
