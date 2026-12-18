# 2. A first sound change

This chapter introduces the notation through one of the most common sound changes in the world’s languages, intervocalic voicing, and then builds a short history of three changes.

## The process: intervocalic voicing

A consonant is **voiced** when the vocal folds vibrate during its articulation: [b], [d], [ɡ] are voiced; [p], [t], [k] are **voiceless**. Vowels are normally voiced. A consonant is **intervocalic** when it stands between two vowels.

In **intervocalic voicing**, a voiceless consonant becomes voiced between vowels. The vocal folds vibrate through the vowel on either side, and keeping them vibrating through a short consonant takes less effort than stopping and restarting them. The consonant keeps its place and manner of articulation; only its voicing changes. Latin *sapere* ‘to know’ and *lacum* ‘lake’ became Spanish *saber* and *lago* this way.

## Writing the rule

The change of *p* to *b* between vowels is written:

```
p > b / V_V
```

| Part | Meaning |
|---|---|
| `p` | the **target**: the sound that changes |
| `>` | “becomes”: the direction of the change |
| `b` | the **change**: the sound that replaces the target |
| `/` | introduces the **environment**, the context in which the change applies |
| `V_V` | the environment: `_` is the position of the target, and `V` stands for any vowel, so the target must have a vowel immediately before and immediately after it |

`V` is a **class**: a name for a set of sounds. It is built in, along with `C` (any consonant) and several others introduced in [chapter 3](cb-notation#classes).

## Applying it to words

Type the rule into the editor and the following words under **Test words**, one per line:

| Input | Output | |
|---|---|---|
| *sapere* | *sabere* | p is between a and e |
| *kapa* | *kaba* | p is between two a’s |
| *pala* | *pala* | p is word-initial: no vowel precedes it |
| *apta* | *apta* | p is followed by t, not a vowel |

The two words in which the rule does not apply matter as much as the two in which it does: they show that the environment is doing its work. When you design a rule, always test it on words where it should not apply.

To check results automatically, write each test word with the form you expect: `kapa = kaba`. A ✓ marks a match and ✗ a mismatch, so that a later rule which disturbs an earlier result is noticed at once.

## Conditioned and unconditioned changes

Without an environment, a rule applies to every occurrence of its target. In Proto-Germanic, Proto-Indo-European *\*p* became *f* in nearly every position (Latin *pater*, *piscis*, English *father*, *fish*):

```
p > f
```

| Input | Output | |
|---|---|---|
| *pater* | *fater* | the only p becomes f |
| *papa* | *fafa* | every p becomes f |

An unconditioned change is rarer than a conditioned one, and it applies to every instance of the target present when the rule runs, including those produced by earlier rules.

## Several sounds at once

Intervocalic voicing usually affects a whole series of consonants, not one. A **list** in curly braces pairs its items with those of a list after the arrow, in order:

```
{p t k} > {b d g} / V_V
```

| Input | Output | |
|---|---|---|
| *lakum* | *lagum* | k is between a and u (compare Spanish *lago*) |
| *vita* | *vida* | t is between i and a |
| *kapta* | *kapta* | neither p nor t is between vowels |

The three changes happen together, as one rule. The same process can be stated through phonetic features instead of a list of sounds, which is the subject of [chapter 3](cb-notation#features).

## A history of three changes

A language’s history is a sequence of rules, each applying to the output of the one before. The following three changes are constructed but typical: spirantization of voiceless stops (as in Germanic), spirantization of voiced stops between vowels (as in Spanish), and loss of final vowels (as in French). `0` after the arrow denotes deletion.

```
{p t k} > {f θ x}
{b d g} > {β ð ɣ} / V_V
V > 0 / _#
```

| Input | Output | |
|---|---|---|
| *pater* | *faθer* | rule 1 changes p and t |
| *kaba* | *xaβ* | rule 1: k > x; rule 2: b > β between vowels; rule 3: the final a is lost |
| *dogu* | *doɣ* | rule 2: g > ɣ; rule 3: final u is lost; d is initial, so rule 2 leaves it |

The order of the rules matters. In *kaba*, rule 2 applies while b is still between two vowels. If the loss of final vowels came first, *kaba* would become *kab*, b would no longer be intervocalic, and the result would be *xab*. The relation between rules that interact this way is the subject of [chapter 18](cb-rule-ordering).

Selecting a word in the results opens its **Trace**, which lists every rule that changed it and the form after each one. It is the quickest way to understand an unexpected result.

[Chapter 3](cb-notation) introduces the rest of the notation: IPA, classes, features and the special symbols.
