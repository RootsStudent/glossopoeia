# 27. Notation reference

This chapter defines the complete notation: the structure of a rule, every element and statement, the application of rules to words, and the characters with special meaning. It is a reference; the cookbook chapters explain how the notation is used. Tables of every IPA symbol, diacritic and feature value are in the [symbol and feature tables](sc-reference).

## Rule structure

A rule has the form

```
target > change / environment unless exception option
```

of which only the target and the change are required.

| Component | Content |
|---|---|
| **target** | one element or a sequence of elements; or `0` (insertion) |
| **change** | one element or a sequence; or `0` (deletion) |
| **environments** | after `/`; one or more, separated by commas; each contains exactly one `_` |
| **exceptions** | after `unless`; one or more environments, separated by commas |
| **options** | `@ltr`, `@rtl`, `@repeat` |

```
document     = { line }
line         = [ statement ] [ comment ]
statement    = rule | declaration | section | call | stress-statement | weight-statement
rule         = target ">" change [ "/" envs ] [ "unless" envs ] { option }
target       = sequence | "0"
change       = sequence | "0"
envs         = env { "," env }
env          = { element } "_" { element }
sequence     = element { element }
```

Lines indented under a `func` line belong to that function.

## Kinds of change

| Kind | Form | Example | Effect |
|---|---|---|---|
| substitution | sound or sequence > sound or sequence | `θ > f`, `s k > ʃ` | the target is replaced as a whole |
| feature change | target > matrix | `[+plosive, -voice] > [+voice]` | only the stated features change; every other property is preserved |
| deletion | target > `0` | `V > 0 / C_#` | the target is removed |
| insertion | `0` > change | `0 > e / #_sC` | the change is inserted at the position of `_`; an environment is required |
| list | list > list | `{p t k} > {b d g}` | items are paired by position; both lists have the same number of items |
| part-by-part | sequence > sequence of equal length | `V C > [+long] 0 / _#` | each part of the target becomes the corresponding part of the change |
| reference | sequence > references | `s k > 2 1`, `V s > 1[+long]` | numerals refer to target parts, which may be reordered, repeated, modified or omitted |

**Feature changes** determine the resulting sound from its features: p with [+voice] is b; pʰ with [+voice] is bʰ; ã with [+long] is ãː. If no IPA letter has the resulting features, diacritics are added (t with [+high, +front] is tʲ); if no combination is exact, the closest is used and a warning is given.

**Lists** may contain `0`: `{h ʔ} > {0 0}` deletes both. Items are separated by spaces, or by commas where an item is a sequence: `{a, ei, ou}`. A list rule applies all its pairings simultaneously, so `{a e i} > {e i aj}` turns *tapeti* into *tepitaj*. A class defined as a list pairs in the same way; a class defined by features has no order and cannot be paired.

**References.** When the change has a different number of parts from the target, it is written out in full with numerals, sounds and modified numerals (`1[+long]`). A bare feature matrix then has no part to apply to, and is an error.

## Elements

| Element | Example | Meaning | Allowed in |
|---|---|---|---|
| sound | `p` `t͡s` `aː` `kʷ` | one IPA symbol with its diacritics | anywhere |
| class or variable | `V` `STOP` `FRONT` | a named set or value; names begin with a capital letter | anywhere |
| feature matrix | `[+voice, -sonorant]` | before the arrow, every sound with these values; after it, a change of these values | anywhere |
| narrowed element | `V[+high]` `s[+coda]` | an element restricted by a matrix written directly after it | anywhere |
| list | `{p t k}` `{a, e i}` | any one item | anywhere |
| null | `0` `∅` | nothing | target, change |
| reference | `1` `2[+long]` | a part of the target, as matched | change |
| index | `V1` `C2` `[+syllabic]1` | every element with the same index is the same sound | anywhere |
| parameter | `%x` | a function argument | function bodies |
| optional | `(C)` `(s t)` | present or absent | environments |
| repetition | `C*` `CLASS*` | any number of occurrences, including none | environments |
| negation | `!V` `![+nasal]` | one sound not belonging to the element | environments |
| gap | `…` `...` | any material within the word | environments |
| word boundary | `#` | the beginning or end of the word | the outer edge of an environment |
| morpheme boundary | `+` | a boundary written in the word | environments |
| syllable boundary | `.` | a boundary written in the word | environments |
| stress mark | `ˈ` `ˌ` | a stress mark written in the word | environments |

**Adjacency of matrices.** A matrix written directly after an element narrows that element: `ɪ[-voice]` is a voiceless ɪ. A matrix separated by a space is a separate element: `ɪ [-voice]` is ɪ followed by a voiceless sound. Two matrices written together, `[…][…]`, are combined into one.

**Indices.** An index is a numeral written directly after a class or matrix. Every element with the same index must match the same sound, and after the arrow the indexed element stands for that sound (`V1[+long]` is that sound, lengthened). An index used after the arrow must appear in the target or an environment. A class or variable whose own name ends in a numeral (`class V1 = …`) is referred to by its name and is not an index.

## Agreement

`=` or `!` in place of + or − stands for a value taken from the matched sound. Everything is typed with ordinary keyboard characters:

| Notation | Meaning |
|---|---|
| `[=voice]` | the same value of [voice] as elsewhere in the rule |
| `[!voice]` | the opposite value |
| `[x=back, x!front]` | a named variable: any lowercase letter or word before `=` or `!` links different features; here front gets the opposite of the trigger’s backness |
| `[=place]` | agreement in every place feature |
| `[=manner]` | agreement in every manner feature |
| `[=laryngeal]` | agreement in voice, spread glottis and constricted glottis |

A feature written with `=` (or a named variable such as `x`) takes its value from the first sound it is matched against, in the target or an environment, and must agree wherever else it appears, including twice within one matrix. A value may be “unspecified”: a nasal assimilating to p acquires no value for [anterior], as p has none. Every agreement used after the arrow must also occur before it or in the environment. Place and manner names (`[+velar]`) cannot be used to agree; use `[=place]` or `[=manner]`. Rules from earlier versions written with Greek letters (`[αvoice]`, `[-αfront]`) are still read and mean the same thing.

## Environments

| Notation | Position of the target |
|---|---|
| no environment | everywhere |
| `/ _X` | before X |
| `/ X_` | after X |
| `/ X_Y` | between X and Y |
| `/ #_`, `/ _#` | word-initial, word-final |
| `/ #X_Y#` | in the word *XtargetY* only |
| `/ X…_`, `/ _…X` | anywhere after or before X within the word |
| `/ X C*_` | after X, with only consonants between |
| `/ _(C)#` | before the end of the word, with or without one consonant |
| `/ _!X` | before a sound that is not X (not at a word boundary) |
| `/ _+`, `/ +_` | before or after a morpheme boundary |
| `/ ˈC*_` | in a syllable with primary stress |
| `/ A, B` | in A or in B |
| `/ A unless B` | in A, but not in B |

An exception is checked against the same occurrence of the target as the environment. Exceptions may be given without an environment: `s > h unless _#`.

The following are errors: an environment without `_`, or with more than one; a second `/` (environments are separated by commas); optional parts, gaps, repetition, negation or `#` in the target or change; and `#` other than at the outer edge of an environment.

**Syllable positions** are features of the target rather than environments: `s[+coda]`, `CODA`, `ONSET`, `CLOSED`, `OPEN`, `HEAVY`, `LIGHT`.

## Statements

| Statement | Example | Meaning |
|---|---|---|
| `class` | `class FRONT = {i e y}` | a named set of sounds: a list, a matrix, or other classes |
| `let` | `let VOICELESS = [-voice]` | a named value of any kind: a sound, sequence, matrix or list |
| `func` | `func lenite(%x):` | a function; its rules are indented on the following lines ([Variables and functions](sc-functions)) |
| call | `lenite({p, t, k})` | applies a function; a list argument applies it once per item |
| `feature` | `feature glottalic` | a binary feature of your own; every sound is initially [−] |
| `symbol` | `symbol ts = t͡s` | a sound of your own, or a sequence of letters treated as one sound |
| `diacritic` | `diacritic ◌̄ = [+long]` | the feature effect of a diacritic |
| `read` | `read ch > t͡ʃ` | spelling to IPA, applied to input before the rules |
| `write` | `write t͡ʃ > ch` | IPA to spelling, applied to output after the rules |
| section | `== Old Kesh ==` or `section Old Kesh` | begins a historical stage |
| `stress` | `stress penult if heavy else antepenult` | assigns primary stress ([chapter 14](cb-stress)) |
| `stress secondary` | `stress secondary alternate` | assigns secondary stress |
| `weight` | `weight coda` | sets which syllables are heavy |
| comment | `// …`; `# …` at the start of a line | ignored |

Classes, variables and functions may be defined anywhere in the rules, before or after their use. Defining a name twice is a warning; the later definition applies. A class named like a built-in class replaces it.

`read` and `write` mappings are applied in a single pass from left to right, preferring the longest matching spelling; the output of one mapping is not subject to another.

## Application of rules

Rules apply **in order**, each to the output of the previous rule. Sections and function calls do not alter this: a function’s rules apply at the position of the call.

Within one rule, application is **simultaneous** by default: every match is identified in the word as it stands before the rule, matches do not overlap and are found from left to right, and all are then changed together. Thus `e > i / i_` turns *ieee* into *iiee*. Options modify this:

| Option | Application |
|---|---|
| `@ltr` | left to right, one match at a time, each change visible to subsequent matches: `e > i / i_ @ltr` turns *ieee* into *iiii* |
| `@rtl` | the same, from right to left |
| `@repeat` | the rule is reapplied until the word no longer changes, at most 100 times; it may be combined with `@ltr` or `@rtl` |

After every rule, stress features, syllable weight and syllable positions are recalculated from the word as it then stands.

## Reserved characters

| Character | Meaning |
|---|---|
| `>` `/` `_` `,` | rule structure |
| `[` `]` `{` `}` `(` `)` | matrices, lists, optional parts |
| `#` | word boundary; a comment at the very start of a line |
| `*` `!` `…` | repetition, negation, gap |
| `0` `∅` | null |
| `1`–`9` | references and indices |
| `%` | parameters |
| `@` | options |
| `+` `-` `−` | feature values inside `[ ]`; `+` is a morpheme boundary elsewhere |
| `=` `!` | agreement inside `[ ]` before a feature name; `=` is a definition elsewhere, `!` a negation in environments |
| `A`–`Z` | names of classes and variables |
| `//` | comment |

Every IPA letter denotes itself, and no reserved character is an IPA letter, so no escape mechanism is needed. Capital letters always denote names, never sounds.
