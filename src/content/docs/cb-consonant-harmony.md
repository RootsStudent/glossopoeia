# 11. Consonant harmony

In **consonant harmony**, consonants of a particular type must agree in some feature across intervening vowels and consonants: every sibilant in a word is alveolar, or every one is postalveolar; every stop is ejective, or none is. Consonant harmony is less common than vowel harmony, and it is usually restricted to consonants that already share most of their features, such as the class of sibilants.

Consonant harmony is expressed like vowel harmony: a target, a trigger reached across the word by `…` or by a class with `*`, and agreement (`=`) to copy the harmonic feature ([chapter 10](cb-vowel-harmony#how-harmony-is-expressed)). It is typically **regressive**: the rightmost relevant consonant, often in the stem or a suffix, determines the others.

## Sibilant harmony

**Overview.** All sibilants in a word agree in place of articulation with the last sibilant.

**Linguistic explanation.** Sibilant harmony is the best-documented type of consonant harmony. It distinguishes alveolar sibilants (s z t͡s) from postalveolar ones (ʃ ʒ t͡ʃ), which differ only in the position of the tongue blade. The harmony is usually anticipatory: a sibilant takes the place of the next sibilant in the word.

**Example.** In Navajo, the sibilants of a word agree in place with the last sibilant of the stem, so that prefixes containing *s* appear with *ʃ* before a stem containing *ʃ* or *ʒ*. Chumash shows the same pattern.

**Implementation.** Alveolar and postalveolar sibilants differ in two features: s is [+anterior, −distributed], ʃ is [−anterior, +distributed]. Each `=` copies one of the two values. `@rtl` applies the rule from right to left, so that each sibilant takes the value of the following one, which has already been harmonized:

```
[+sibilant] > [=anterior, =distributed] / _…[+sibilant, =anterior, =distributed] @rtl
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *sakaʃ* | *ʃakaʃ* | s takes the place of the final ʃ |
| *ʃakas* | *sakas* | ʃ takes the place of the final s |
| *sizaʃ* | *ʃiʒaʃ* | z becomes ʒ before ʃ, then s becomes ʃ before the new ʒ |
| *sakat* | *sakat* | there is only one sibilant |

Without `@rtl`, each sibilant would be compared with the next sibilant in the original word: in *sizaʃ*, s would agree with the still-alveolar z, giving *siʒaʃ*. Linking the two features to one named variable (`[x=anterior, x=distributed]`) would match no sibilant, since each sibilant has opposite values for the two features; written separately, each `=` agrees on its own.

**Variations.** An asymmetric system, in which only alveolars assimilate to postalveolars: `[+sibilant, +alveolar] > [+postalveolar] / _…[+sibilant, +postalveolar]`.

## Laryngeal harmony

**Overview.** Stops within a root agree in their laryngeal features: all ejective, or all plain.

**Linguistic explanation.** In languages with ejectives or aspirates, roots containing two stops frequently require them to agree laryngeally. Such restrictions are reported in several Mayan languages and in languages of the Andes.

**Implementation.** `[spread]` is aspiration and `[constricted]` glottalization (ejectives). The first stop takes both values from a later stop:

```
[+plosive] > [=spread, =constricted] / _…[+plosive, =spread, =constricted]
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *tapʼa* | *tʼapʼa* | t becomes ejective before the ejective pʼ |
| *tʰapa* | *tapa* | tʰ loses its aspiration before plain p |
| *tama* | *tama* | there is only one stop |

## Dorsal place harmony

**Overview.** Velar and uvular consonants agree within a word.

**Linguistic explanation.** In languages that contrast velars and uvulars, the two series sometimes cannot co-occur within a root; historically, one assimilates to the other. The rule below is a constructed example of this pattern.

**Implementation.** Two rules make a velar uvular whether the uvular follows or precedes it:

```
[+velar] > [+uvular] / _…[+uvular]
[+velar] > [+uvular] / [+uvular]…_
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *kaqa* | *qaqa* | k precedes the uvular q |
| *qaka* | *qaqa* | k follows q |
| *kaka* | *kaka* | no uvular is present |

`[+uvular]` moves the consonant to the uvular place and keeps its manner: k > q, x > χ, ŋ > ɴ.

## Nasal harmony

**Overview.** Nasality spreads from a nasal consonant through following vowels and glides until an obstruent is reached.

**Linguistic explanation.** In **nasal harmony**, also called nasal spreading, the velum stays lowered after a nasal consonant, nasalizing the following sonorants. Obstruents, which require a raised velum for their oral pressure, stop the spread. Nasal harmony is found in Malay, in Guaraní and widely in the Amazon.

**Example.** Malay *mãjãn* ‘stalk’ (nasality spreads through j to the following a) and *mãkan* ‘eat’ (k stops it).

**Implementation.** Vowels and glides are [+sonorant, −consonantal]. Each one immediately after a nasal sound becomes nasal; with `@ltr`, a newly nasalized sound passes nasality to the next:

```
[+sonorant, -consonantal] > [+nasal] / [+nasal] _ @ltr
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *majan* | *mãj̃ãn* | nasality spreads through a, j and a |
| *makan* | *mãkan* | k is an obstruent and stops the spread |
| *pata* | *pata* | no nasal is present |

**Variations.** Spreading through liquids as well: `[+sonorant] > [+nasal] / [+nasal] _ @ltr`. Regressive spreading: `[+sonorant, -consonantal] > [+nasal] / _[+nasal] @rtl`.

## Restricting the reach of harmony

`…` reaches across the whole word. To make harmony pass only certain consonants, replace it with a class followed by `*`, as for vowel harmony ([Blocking](cb-vowel-harmony#blocking)):

```
class PASS = {V, p, t, k, m, n, l, r}
[+sibilant] > [=anterior, =distributed] / _PASS*[+sibilant, =anterior, =distributed] @rtl
```

| Input | Output | |
|---|---|---|
| *sapaʃ* | *ʃapaʃ* | only members of PASS intervene |
| *sajaʃ* | *sajaʃ* | j is not in PASS and blocks the spread |

## Co-occurrence restrictions

A harmony requirement is a constraint on possible words (“no word contains both s and ʃ”). The sound changer applies changes rather than enforcing constraints, so a constraint is represented by the change that eliminates its violations, which is also how such constraints arise historically. Other repairs, such as dissimilation or deletion, are covered in [chapter 9](cb-dissimilation) and [Repairing illegal sequences](cb-phonotactics#repairing-illegal-sequences).
