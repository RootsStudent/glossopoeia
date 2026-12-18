# 27. Complete syntax reference

Everything the sound changer accepts, in one place. The [Notation reference](sc-reference) has the full tables of every IPA symbol, diacritic and feature with its values; this chapter is the grammar.

## Rule syntax and grammar

A document is a list of lines. Each line is one statement, a comment, or empty. Lines indented under a `func` line belong to that function.

```
document    = { line }
line        = statement [ comment ] | comment | empty
statement   = rule | declaration | section | call | stress-line | weight-line
rule        = target ">" change [ "/" environments ] [ "unless" environments ] { option }
target      = sequence | "0"
change      = sequence | "0"
environments = environment { "," environment }
environment = { element } "_" { element }
option      = "@ltr" | "@rtl" | "@repeat"
sequence    = element { element }
element     = sound | name | matrix | list | reference | index | parameter
            | optional | repeated | negated | "…" | "#" | boundary-mark
```

In words:

- A **rule** is `target > change`, optionally followed by `/` and environments, `unless` and exceptions, and options.
- A **target** is one element or a sequence, or `0` (insertion).
- A **change** is one element or a sequence, or `0` (deletion).
- An **environment** contains exactly one `_`. Elements to its left must come immediately before the target, elements to its right immediately after.

## Every supported operator

| Operator | Meaning | Allowed in |
|---|---|---|
| `>` | becomes (the only arrow) | rules |
| `/` | introduces the environments | rules |
| `unless` | introduces the exceptions | rules |
| `,` | separates environments, exceptions, list items, arguments | rules, lists, calls |
| `_` | the target’s position | environments |
| `@ltr` | apply left to right, each change visible to the next | end of a rule |
| `@rtl` | apply right to left | end of a rule |
| `@repeat` | apply until nothing changes (at most 100 times) | end of a rule, with or without `@ltr`/`@rtl` |
| `=` | defines a class, variable, symbol or diacritic | declarations |

`->`, `=>` and `→` are errors: the arrow is always `>`.

## Every supported element

| Element | Example | Meaning | Allowed in |
|---|---|---|---|
| sound | `p` `t͡s` `aː` `kʷ` | one IPA sound with its diacritics | anywhere |
| sequence | `s k` `sk` | sounds in a row | anywhere |
| name | `V` `STOP` `FRONT` | a class or variable (capital first letter) | anywhere |
| matrix | `[+voice, -sonorant]` | before the arrow: sounds with all these values; after: a feature change | anywhere |
| narrowed name | `V[+high]` | a class narrowed by features | anywhere |
| list | `{p t k}` `{a, e i}` | any one item; lists before and after the arrow pair up | anywhere |
| nothing | `0` `∅` | insertion (before the arrow) or deletion (after) | target, change |
| reference | `1` `2[+long]` | the first, second… part of the target | change |
| index | `V1` `C2` `[+syllabic]1` | the same sound wherever the number appears | anywhere |
| parameter | `%x` | a function’s argument | function bodies |
| optional | `(C)` `(s t)` | may or may not be present | environments |
| repeated | `C*` `CLASS*` | any number, including none | environments |
| negated | `!V` `![+nasal]` | one sound that is not this | environments |
| gap | `…` `...` | anything in between, within the word | environments |
| word edge | `#` | the start or end of the word | outer ends of environments |
| stress mark | `ˈ` `ˌ` | a primary or secondary stress mark in the word | environments |
| syllable break | `.` | a syllable break written in the word | environments |
| morpheme boundary | `+` | a morpheme boundary written in the word | environments |

**Spacing.** Spaces separate parts but are otherwise ignored, with one important exception: a matrix written directly after a sound or name **narrows** it (`V[+high]`, `ɪ[-voice]`), while a matrix after a space is a separate sound (`ɪ [-voice]`).

## Every supported declaration

| Declaration | Example | Meaning |
|---|---|---|
| `class` | `class FRONT = {i e y}` | a named set of sounds |
| `let` | `let VOICELESS = [-voice]` | a named value of any kind |
| `func` | `func lenite(%x):` | a function; its rules are indented below (see [ways to use functions](sc-functions#patterns-ways-to-use-functions)) |
| call | `lenite({p, t, k})` | runs a function; a list argument runs it once per item |
| `feature` | `feature glottalic` | a binary feature of your own (every sound starts `-`) |
| `symbol` | `symbol ts = t͡s` | a sound of your own, or a digraph as one sound |
| `diacritic` | `diacritic ◌̄ = [+long]` | what a mark means |
| `read` | `read ch > t͡ʃ` | spelling to IPA, before the rules |
| `write` | `write t͡ʃ > ch` | IPA to spelling, after the rules |
| section | `== Old Kesh ==` or `section Old Kesh` | a historical stage |
| `stress` | `stress penult if heavy else antepenult` | places primary stress (see [chapter 14](cb-stress)) |
| `stress secondary` | `stress secondary alternate` | places secondary stress |
| `weight` | `weight coda` | which syllables are heavy |

## Every supported environment

| Position | Write |
|---|---|
| everywhere | no environment |
| before X | `/ _X` |
| after X | `/ X_` |
| between X and Y | `/ X_Y` |
| word-initial, word-final | `/ #_`, `/ _#` |
| the whole word | `/ #X_Y#` |
| syllable-final (target) | `CODA`, `[+coda]`, `s[+coda]` |
| syllable-initial (target) | `ONSET`, `[-coda]` |
| in a closed or open syllable (vowel) | `CLOSED`, `OPEN` |
| in a stressed syllable | `STRESSED`, `[+stress]`, or `/ ˈC*_` |
| before or after a morpheme boundary | `/ _+`, `/ +_` |
| anywhere before or after | `/ X…_`, `/ _…X` |
| with optional material | `/ _(C)#` |
| across a run of sounds | `/ X C*_` |
| not before X | `/ _!X`, or `unless _X` |
| one of several | `/ #_, V_V` |

## Every supported feature class

The built-in classes, which can be redefined by declaring a class with the same name:

| Class | Definition |
|---|---|
| `V` | `[+syllabic]` |
| `C` | `[-syllabic]` |
| `N` | `[+nasal, +consonantal]` |
| `O` | `[-sonorant]` |
| `S` | `[+sonorant, -syllabic]` |
| `F` | `[+continuant, -sonorant]` |
| `STOP` | `[-continuant, -sonorant, -delayed]` |
| `AFF` | `[+delayed]` |
| `L` | `[+consonantal, +sonorant, +approximant]` |
| `G` | `[-syllabic, -consonantal, +sonorant]` |
| `STRESSED` `SECONDARY` `UNSTRESSED` | vowels by stress |
| `HEAVY` `LIGHT` | vowels by syllable weight |
| `CLOSED` `OPEN` | vowels by syllable type |
| `CODA` `ONSET` | consonants by syllable position |

Every feature and every place and manner name is listed, with the symbols that have it, in the **Features** tab and in the [Notation reference](sc-reference#features).

## Every supported boundary

| Boundary | Written in words | In rules | Transparent? |
|---|---|---|---|
| word edge | a space between words, or the ends of the input | `#` | no: rules never cross it |
| morpheme boundary | `+` | `+` | yes, unless the rule mentions it |
| syllable break | `.` | `.` | yes, unless the rule mentions it |
| stress marks | `ˈ` `ˌ` | `ˈ` `ˌ` | yes, unless the rule mentions it |
| linking, group marks | `‿` `\|` `‖` | as written | yes |

## Reserved characters

These characters have a meaning in rules and are never read as sounds:

| Character | Meaning |
|---|---|
| `>` `/` `_` `,` | rule structure |
| `[` `]` `{` `}` `(` `)` | matrices, lists, optional parts |
| `#` | word edge (comment at the very start of a line) |
| `*` `!` `…` | repetition, negation, gap |
| `0` `∅` | nothing |
| `1`–`9` | target references and indices |
| `%` | parameters |
| `@` | options |
| `+` `-` `−` | feature values inside `[ ]`; `+` is a morpheme boundary outside |
| `α β γ δ ε ζ η θ` | agreement variables inside `[ ]` |
| `A`–`Z` | names (classes, variables) |
| `=` | definitions |
| `//` | comment |

There is no escape character. Every IPA letter stands for itself, and none of the reserved characters is an IPA letter, except that the Greek letters β and θ are both IPA sounds and α-variables: they are read as variables only inside square brackets before a feature name (`[βround]`), and as sounds everywhere else (`β > v`).
