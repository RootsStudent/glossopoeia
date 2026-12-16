# Advanced notation (Lexurgy)

The **Advanced** notation on the Sound changes page is the rule language of [Lexurgy](https://www.lexurgy.com/), the sound-change applier by Graham Hill. Glossopoeia runs its own implementation of it, checked against Lexurgy’s published behaviour, so `.lsc` files written for Lexurgy work here: open them with **Open a file**.

Use it when you already have Lexurgy rules, or need something the [simple notation](sound-change-notation) does not offer. Everything in the simple notation is translated into this one, and **Open in advanced notation** shows that translation.

This page summarises the language. Lexurgy’s own documentation covers it in more depth.

## The shape of a file

Declarations come first, then rules, which apply in order. `#` starts a comment.

```
Feature type(*consonant, vowel)
Class vowel {a, e, i, o, u}

Deromanizer:
    ph => f

lenition:
    {p, t, k} => {b, d, g} / @vowel _ @vowel

Romanizer:
    f => ph
```

## Rules and expressions

A rule is a name (letters, digits and hyphens) and a colon, followed by its **expressions**, one per line:

```
rule-name:
    from => to / environment // exclusion
```

- All expressions of a rule apply **at the same time** to the word as it was before the rule. Where they would overlap, the earlier expression wins.
- `_` marks the changing part in the environment; `$` is a word edge, `$$` the gap between words; `*` is nothing (for deletion and insertion).
- Several environments: `/ {$ _, _ $}`. Exclusions after `//`.
- An expression can be the keyword `unchanged` (do nothing).

### Blocks

```
example:
    a => b
    Then:
    b => c
    Else:
    x => y
```

`Then:` runs the next part on the result; `Else:` runs only if nothing before it in the rule matched (per word). Parts can be grouped in parentheses and nested. `:other-rule` runs another rule at that point.

### Modifiers

After the rule name:

| Modifier | Effect |
|---|---|
| `propagate` | Repeat until the word stops changing |
| `ltr`, `rtl` | Apply one match at a time, left to right or right to left |
| `defer` | Only run when another rule refers to it with `:name` |
| `cleanup` | Run now and after every later rule; turn off with a rule of the same name containing `off` |
| `@class` or `[matrix]` | A filter: the rule sees only the sounds that match |

## Matching

| Element | Matches |
|---|---|
| `abc` | That sequence of sounds |
| `{a, b, c}` | Any one alternative; paired with a list of the same length on the other side |
| `@vowel` | A class |
| `[stop -voiced]` | Any sound with those features; `[]` is any sound |
| `(a b)` | A group |
| `x+`, `x*`, `x?`, `x*(2-4)` | Repeats: one or more, any number, optional, a range |
| `!x` | Anything but x (one sound), or “not here” at the edge of an environment |
| `x&y`, `x&!y` | Both at once; x but not y |
| `x$1` … `$1` | Capture, then match or emit the same sounds again; `~$1` ignores floating diacritics |
| `.` | A syllable break |
| `<syl>` | One whole syllable |
| `a!` | Exactly a, without any floating diacritics |
| `x / env // excl` | An element with its own environment, inside a list or group |

Sounds written with several characters must be declared as symbols (`Symbol ts`), or they are read as separate sounds.

## Features

```
Feature place(labial, alveolar, velar)
Feature manner(*stop, fricative, nasal)
Feature +voiced, +long
Feature (syllable) +stress

Symbol p [labial]
Symbol b [labial +voiced]
Symbol f [labial fricative]

Diacritic ː [+long]
Diacritic ˈ (before) [+stress]
```

- A feature with a list of values; the value marked `*` is the default (absent).
- `+name` declares a yes/no feature whose default is `-name`; without `+`, a yes/no feature also has an “absent” value written `*name`.
- `(syllable)` features belong to syllables rather than sounds, such as stress or tone.
- **Symbols** give sounds their features. **Diacritics** add features; `(before)` writes the mark before the sound, `(first)` after its first character, `(floating)` makes it stay through changes to the sound.

In rules:

| Write | Means |
|---|---|
| `[stop !voiced]` | a stop that is not voiced |
| `[*manner]` | a sound with no value for *manner* |
| `[stop] => [fricative]` | change the feature; the result is written with the matching symbol and diacritics |
| `[$place]` | match or copy the value of *place* from elsewhere in the expression |
| `* => [nasal $place] / _ [stop $place]` | insert a nasal with the same place as the following stop |

## Syllables

```
Syllables:
    @consonant? @vowel @consonant?
```

Words are divided into syllables before the first rule and again after every rule. Several patterns are allowed; the shortest division that works is chosen, left to right. Structured patterns `onset :: nucleus :: coda` prefer the longest nucleus and maximal onsets; `onset ?: onset2 :: …` makes the first part reluctant. Patterns can carry environments and give syllables features: `@consonant @vowel @consonant => [heavy]`.

`explicit` keeps the breaks written in the input; `clear` removes syllables.

## Spelling

- `Deromanizer:` runs first and turns input spelling into sounds. `Deromanizer literal:` reads the input as plain characters, ignoring declarations.
- `Romanizer:` runs last; its result is the derived **headword**, and the form before it is the **IPA**.
- `Romanizer-name:` records an intermediate form, shown as a stage of each derived word.

## Escapes and words

Put `\` before a special character to use it as a sound: `\+`, `\@`. Keywords can be used as sounds in expressions. Input with spaces is several words: rules apply to each word, and `$$` matches between them.

## Not supported

The transforming operator `>` (as in `@stop>[+voiced]`) is not supported yet; write the change as a separate expression.

## How it was checked

The engine was tested against every enabled behaviour case in Lexurgy’s test suite (471 cases: rules, environments, features, diacritics, syllables, romanizers, multiple words and more), and all of them pass. Differences may still exist in rare cases; if a file behaves differently from Lexurgy, please [report it](https://github.com/RootsStudent/glossopoeia/issues).
