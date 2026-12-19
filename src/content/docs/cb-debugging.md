# 28. Troubleshooting

When a rule does not behave as intended, the cause is nearly always one of a small number of things. This chapter explains how problems are reported, lists every message with its cause, and gives a procedure for finding out why a rule applies too narrowly, too broadly or not at all.

## How problems are reported

Problems are detected as the rules are typed, and reported in four places: underlined at the relevant characters in the editor (red for errors, amber for warnings), in the colour of the line number, below the editor for the line containing the cursor, and in the **Problems** tab.

An **error** prevents the rule from applying; the remaining rules still apply, so testing can continue. A dictionary cannot be derived while any error remains. A **warning** indicates a probable mistake but does not prevent application. **Notes**, listed last in Problems, report conditions such as a function that is never called.

## Errors

| Example | Message | Correction |
|---|---|---|
| `p -> f` | Write the arrow as > | `p > f` |
| `p > f / V V` | This environment has no _ | `p > f / V_V` |
| `p > b / _ _` | Only one _ per environment | put both sounds in the target: `V C > …` |
| `p > b / V_V / C` | A second /: separate several environments with commas | `p > b / V_V, C_` |
| `[-voic] > [+voice]` | Unknown feature: voic. Did you mean voice? | correct the name |
| `VOICELESS > b` | Undefined name: VOICELESS | define it with `class` or `let`; names are case-sensitive |
| `Q > p` | Undefined name: Q | capital letters are names; write the IPA letter `q` |
| `p > f / _#a` | # is a word edge: it goes at the outer end of an environment | `/ _#` or `/ #_` |
| `p > (b)` | ( ) marks an optional part of an environment | optional parts belong in environments |
| `[+high, +low] > a` | A sound can’t be both +high and +low | describe a possible class of sounds |
| `p > [-velar]` | -velar doesn’t say what the sound becomes | state the new place: `[+alveolar]` |
| `V > {a e}` | V is defined by features, so it has no order to pair with this list | use a feature change or a list class |
| `{p t} > {f}` | This list has 1 item, the one it pairs with has 2 | equal lengths, or a single sound |
| `V C > [+long]` | A feature change needs one target part per change part | `V C > 1[+long] 2` |
| `p > 3` | The target has 1 part: there is no part 3 | refer only to existing parts |
| `V > [=round]` | =round has no value | the agreement must also occur in the target or environment |
| `0 > e` | An insertion needs an environment | `0 > e / #_sC` |
| `0 a > e` | 0 in the target means insertion: write it alone | two separate rules |
| `p > b / V_V unless` | Nothing after unless | `unless _i` |
| `p > b @fast` | Unknown option | `@ltr`, `@rtl` or `@repeat` |
| `%x > b` | %x is a parameter: parameters exist only inside a func | use parameters within a function |
| `lenite(p)` | Undefined function: lenite | define `func lenite(%x):` |
| `lenite(p, t)` | lenite takes 1 argument | match the number of parameters |
| a function that calls itself | f calls itself (f → g → f) | functions may not be recursive |
| `stress pen` | Write stress first, stress penult… | `stress penult` |
| `N > [+place]` | place is only used to agree with another sound | `[=place]` |

## Warnings and notes

| Message | Meaning |
|---|---|
| No IPA symbol has all of [+tap, +trill], so this never matches | the matrix describes an impossible sound |
| “ꙮ” is not an IPA symbol Glossopoeia knows | an unknown character, matched as written, without features |
| X is already defined | a name defined twice; the later definition applies |
| f has no rules | an empty function |
| f is never called | the function’s rules do not apply unless it is called or run from the Outline |

Some problems arise only when words are processed, and are shown with the word’s result and in its trace:

| Message | Meaning |
|---|---|
| No IPA symbol has exactly the features of … ; the closest, …, was used | the change requires a sound that no symbol and diacritic combination represents exactly |
| “x” has no known features, so [+voice] left it unchanged | a feature change met an unknown symbol |
| @repeat stopped after 100 rounds | a repeated rule continued to change the word |

## A rule that does not apply

Open **Trace** for a word that should have changed. If the rule is not listed, its target or environment did not match. Check the following, in order:

1. **The target is transcribed differently.** A sound is matched together with its diacritics: `a` does not match *aː*, *ã* or *á*. To include them, describe the target by features.

```
a > e
```

| Input | Output | |
|---|---|---|
| *pat* | *pet* | a matches |
| *paːt* | *paːt* | aː is a different sound |

2. **The environment does not match.** Remove it: if the rule now applies, restore the environment one element at a time until the failing element is found.
3. **An earlier rule has changed the word.** The trace shows the form each rule received.
4. **A class does not contain what was assumed.** The Outline lists the members of every class. `C` includes glides; `V` includes syllabic consonants.
5. **A matrix narrows an element unintentionally.** `ɪ[-voice]` is a voiceless ɪ; `ɪ [-voice]` is ɪ followed by a voiceless sound.
6. **The rule is not being run**: it is in a function that is never called, or outside the section selected in the **Run** menu.

## A rule that applies too widely

1. **The target is underspecified.** `[-voice] > [+voice] / V_V` also affects voiceless vowels and sonorants:

```
[-voice] > [+voice]
```

| Input | Output | |
|---|---|---|
| *ḁta* | *ada* | the voiceless vowel ḁ is also voiced |

Add the features that define the intended class: `[+obstruent, -voice]`.

2. **The environment reaches too far.** `…` spans the whole word and `C*` any number of consonants; use the narrowest element that describes the context.
3. **Rules feed one another.** In `p > b / V_V` followed by `b > β / V_V`, original p becomes β. Reverse the order, or state the changes as a single list rule ([chapter 18](cb-rule-ordering)).
4. **An unconditioned change applies to sounds produced by earlier rules.** If only original instances should change, apply the rule earlier.

## A rule that matches but does not change the word

- The change produces the original sound: `[+voice] > [+voice]` matches every voiced sound and alters nothing.
- No symbol represents the result exactly, and the closest one is the original sound; a warning is shown.
- An exception covers the case.

## Debugging environments

1. Test a single word that should change.
2. Remove the environment, and confirm that the target matches.
3. Restore the environment one element at a time.
4. Replace classes with the exact sounds of the test word (`_i` for `_FRONT`); if this succeeds, the class is at fault.
5. Recall that stress marks, syllable boundaries and `+` are ignored unless mentioned, and that a space between words is always a word boundary.

## Debugging rule order

- **Trace** shows the sequence of changes for one word.
- **Rules** shows how many test words each rule changed; a rule marked as changing none either never matches or has had its input removed by an earlier rule.
- The **Run** menu applies one section, one function or the selected lines, so that a word can be inspected just before a particular rule.
- Expected results (`word = expected`) reveal every word affected by a reordering at once.

## Common errors of transcription and notation

| Written | Intended | Correct form |
|---|---|---|
| *ship*, *church* | English words | IPA: *ʃɪp*, *t͡ʃɝt͡ʃ*, or `read` mappings |
| *ts*, *tʃ* | affricates | *t͡s*, *t͡ʃ*, or `symbol ts = t͡s` |
| *aa* | a long vowel | *aː* |
| *ai* | a diphthong of one syllable | *aj* or *ai̯* |
| `V > ə` | reduction of unstressed vowels | `stress penult`, then `UNSTRESSED > ə` |
| `p > [+nasal]` | p becomes m | `p > [+nasal, +voice]`: unmentioned features are preserved |
| `#` within a line as a comment | a comment | `//`; `#` begins a comment only at the start of a line |
| `Stop` | the class `STOP` | names are case-sensitive; a word in mixed case may be read as a shorter class followed by sounds (`S`, then *t o p*) |
