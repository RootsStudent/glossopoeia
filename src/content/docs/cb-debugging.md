# 28. Error messages and debugging

When a rule doesn’t do what you expect, the cause is almost always one of a handful of things. This chapter explains how to read the editor’s messages, and how to find out why a rule applies too little, too much, or not at all.

## Reading highlighted errors

The editor checks every line as you type:

| Sign | Means |
|---|---|
| red underline | an **error** at exactly those characters: the line can’t be run |
| amber underline | a **warning**: the line runs, but probably not as you intend |
| red or amber line number | the line has an error or warning; hover to read it |
| message under the editor | the message for the line the cursor is on |
| **Problems** tab | every message, with line and column; click to jump |
| dot in the gutter | faint green: a rule that compiled · blue: a rule that changed at least one test word · red/amber: error/warning · no dot: not a rule (a comment, declaration or empty line) |

While any line has an error, the rules can still be tested (the lines with errors are skipped), but they can’t be used to derive a dictionary.

## Understanding syntax errors

The most common messages, what they mean, and the fix:

| You wrote | Message | Fix |
|---|---|---|
| `p -> f` | Write the arrow as  >  (not ->) | `p > f` |
| `p > f / V V` | This environment has no _ | `p > f / V_V` |
| `[-voic] > [+voice]` | Unknown feature: voic. Did you mean voice? | `[-voice]` |
| `Q > p` | Undefined name: Q | capitals are names; write the IPA letter `q` |
| `p > f / _#a` | # is a word edge: it goes at the outer end of an environment | `/ _#` or `/ #_` |
| `[+high, +low] > a` | A sound can’t be both +high and +low | describe the sounds you mean |
| `p > [-velar]` | -velar doesn’t say what the sound becomes | name the new place: `[+alveolar]` |
| `V > {a e}` | V is defined by features, so it has no order to pair with this list | a feature change, or a list class |
| `{p t} > {f}` | This list has 1 item, the one it pairs with has 2 | make the lists the same length, or use one sound |
| `p > 3` | The target has 1 part: there is no part 3 | refer only to existing parts |
| `V > [αround]` | α has no value | put `[αround]` in the target or environment too |
| `0 > e` | An insertion needs an environment | `0 > e / #_sC` |
| `0 a > e` | 0 in the target means insertion: write it alone | split into two rules |
| `p > b / V_V unless` | Nothing after unless | `unless _i` |
| `%x > b` | %x is a parameter: parameters exist only inside a func | use it inside a function |
| `lenite(p)` | Undefined function: lenite | define `func lenite(%x):` |
| `stress pen` | Write stress first, stress penult… | `stress penult` |

Warnings:

| You wrote | Warning | Meaning |
|---|---|---|
| `[+tap, +trill] > r` | No IPA symbol has all of [+tap, +trill], so this never matches | the matrix describes an impossible sound |
| `…` an unknown character | is not an IPA symbol Glossopoeia knows | it is matched as written, with no features |
| a function with no call | f is never called | the function’s rules don’t run (you can still run it from the Outline) |

## Why a rule isn’t applying

**Check the trace first.** Click the word, open **Trace**: if the rule isn’t listed, it didn’t change the word. Then check, in this order:

**1. The target is written differently in the word.** Sounds are matched with their diacritics: `a` doesn’t match *aː*, *ã* or *á*.

```
a > e
```

| Input | Output |
|---|---|
| pat | pet |
| paːt | paːt |

To include long, nasal and toned vowels, use features: `[+syllabic, +low] > [-low]`.

**2. The environment doesn’t match.** Try the rule with no environment. If it applies, put the environment back one piece at a time.

**3. An earlier rule changed the word first.** The Trace shows the word as each rule sees it. A rule written for *ke* won’t apply if an earlier rule made it *ki*.

**4. A class doesn’t contain what you think.** Open the class in the **Outline** (or hover its name) to see its members. `C` includes glides; `V` includes syllabic consonants.

**5. A matrix narrowed a sound by accident.** `ɪ[-voice]` is “a voiceless ɪ”, not “ɪ, then a voiceless sound”. Put a space between them.

**6. The rule is inside a function that is never called**, or in a section you are not running (check what the **Run** selector says).

## Why too many sounds are changing

**1. The target is too broad.** `[-voice] > [+voice] / V_V` voices voiceless sonorants and vowels as well as obstruents. Add the features that limit it: `[+obstruent, -voice]`.

```
[-voice] > [+voice]
```

| Input | Output |
|---|---|
| ḁta | ada |

**2. The environment is too general.** `…` reaches across the whole word; `C*` across any number of consonants. Use a narrower pattern.

**3. The rule feeds itself through order.** Two rules where the first creates input for the second (`p > b`, then `b > β`) carry sounds further than one step. Reverse them, or write one list rule.

**4. A change applies to sounds created by earlier rules.** An unconditioned change (`e > i`) changes every e, including those produced by earlier changes. If only old e should change, apply the rule earlier.

## Why a rule changes nothing

Besides the reasons above:

- **The rule changes a sound into itself.** `[+voice] > [+voice]` matches but changes nothing. Feature changes only change features you name.
- **The change can’t be expressed.** If no IPA symbol has the resulting features, the closest one is used with a warning; that closest symbol can be the original sound.
- **An exception covers every case.** Check the `unless` part.

## Debugging rule environments

A step-by-step method:

1. **Shrink the test.** Put one word that should change in Test words, alone.
2. **Remove the environment.** If the rule now applies, the environment is the problem.
3. **Rebuild it piece by piece.** Add one element at a time (`_`, then `_V`, then `C_V`…) and watch the result.
4. **Write the expected neighbours explicitly.** Replace a class with the exact sound in your word (`_i` instead of `_FRONT`). If that works, the class is the problem.
5. **Check transparency.** Stress marks, syllable breaks and `+` are invisible unless the environment mentions them, but a space between words is a word edge.

## Debugging rule ordering

- **Trace** shows the order of changes for one word.
- The **Rules** tab shows how many test words each rule changed. A rule that changed nothing is marked: either it never applies, or an earlier rule removed its input.
- **Run part of the rules**: the **Run** selector above the editor chooses everything, one section, one function, or the selected lines. Run up to the rule you are investigating, and look at the words just before it.
- **Expected results** (`word = expected`) make every order change visible at once: a ✗ appears on every word the change affected.

See [chapter 18](cb-rule-ordering) for the four ordering relations.

## Common beginner mistakes

| Mistake | Instead |
|---|---|
| writing words in spelling (*ship*, *church*) | IPA (*ʃip*, *t͡ʃɝt͡ʃ*), or `read` lines |
| `ts`, `tʃ` for affricates | `t͡s`, `t͡ʃ`, or `symbol ts = t͡s` |
| `aa` for a long vowel | `aː` |
| `ai` for a diphthong in a syllable count | `aj`, or `ai̯` |
| `p > b / V_V` expecting it to change *aˈpa* across the stress mark | it does: marks are transparent. To require the mark, mention it. |
| `V > ə` expecting only unstressed vowels | place stress, then `UNSTRESSED > ə` |
| capital letters for sounds | IPA letters; capitals are names |
| `#` for a comment in the middle of a line | `//`; `#` is a comment only at the very start of a line |
| a matrix written right after a sound to mean the next sound | a space: `ɪ [-voice]` |
| expecting `[+voice]` on p to give m | name every feature that changes: `[+nasal, +voice]` |
