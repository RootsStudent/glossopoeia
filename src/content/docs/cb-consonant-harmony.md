# 11. Consonant harmony

In **consonant harmony**, consonants agree in some feature across intervening vowels and consonants: all sibilants in a word are alveolar or all are postalveolar; all stops are aspirated or none are. It works like vowel harmony, with consonants as triggers and targets, and is written the same way: the target, `…` or a class to reach across the word, and α-variables to copy the harmonic feature.

Consonant harmony is usually **regressive**: the last relevant consonant of the word (often in a suffix) decides the others.

## Sibilant harmony

**Goal.** Every sibilant in a word takes the place of the last sibilant.

**Background.** Navajo, Chumash and many other languages of the Americas have sibilant harmony: s and ʃ can’t both occur in a word, and the rightmost sibilant wins. Navajo *si-ʒéé’* > *ʃi-ʒéé’* ‘my gall’.

**Rule.**

```
[+sibilant] > [αanterior, βdistributed] / _…[+sibilant, αanterior, βdistributed] @rtl
```

| Input | Output |
|---|---|
| sakaʃ | ʃakaʃ |
| ʃakas | sakas |
| sizaʃ | ʃiʒaʃ |
| ʃasis | sasis |

**How it works.** Alveolar and postalveolar sibilants differ in two features, [anterior] and [distributed] (s is [+anterior, −distributed], ʃ [−anterior, +distributed]), so two Greek letters copy both. `_…[+sibilant]` finds a sibilant later in the word. `@rtl` applies the rule from right to left: the second-to-last sibilant takes the value of the last, then the one before takes the (new) value of that one, and so on. The last sibilant decides everything.

**Mistakes.** Without `@rtl`, each sibilant takes its value from the next sibilant in the original word, and *sizaʃ* becomes *siʒaʃ*: s copies z, which was still alveolar. With one Greek letter for both features (`[αanterior, αdistributed]`), nothing matches, because the two features have different values in each sibilant.

**Variations.** Only alveolar > postalveolar (an asymmetric system): `[+sibilant, +alveolar] > [+postalveolar] / _…[+sibilant, +postalveolar]`.

## Place harmony

**Goal.** Velars and uvulars agree within a word.

**Background.** Some languages (Tlingit, some Quechua varieties) don’t allow velars and uvulars in the same root; a velar becomes uvular in a word with a uvular.

**Rule.**

```
[+velar] > [+uvular] / _…[+uvular]
[+velar] > [+uvular] / [+uvular]…_
```

| Input | Output |
|---|---|
| kaqa | qaqa |
| qaka | qaqa |
| kaka | kaka |

**How it works.** The first rule handles a velar before a uvular, the second a velar after one. `[+uvular]` moves the sound to the uvular place and keeps its manner: k > q, x > χ.

## Laryngeal harmony

**Goal.** Stops agree in aspiration and glottalization.

**Background.** Several Mayan and Bantu languages require the stops of a root to agree in their laryngeal features: two ejectives, or none.

**Rule.**

```
[+plosive] > [αspread, βconstricted] / _…[+plosive, αspread, βconstricted]
```

| Input | Output |
|---|---|
| tapʼa | tʼapʼa |
| tʰapa | tapa |

**How it works.** `[spread]` is aspiration and `[constricted]` glottalization (ejectives); the earlier stop copies both from the later one.

## Nasal harmony

**Goal.** Nasality spreads from a nasal through vowels and glides.

**Background.** In nasal harmony (Guaraní, Malay, many Amazonian languages), nasality spreads from a nasal consonant to following vowels and glides, and is stopped by obstruents: Malay *mãjãn* ‘stalk’, but *mãkan* ‘eat’.

**Rule.**

```
[+sonorant, -consonantal] > [+nasal] / [+nasal] _ @ltr
```

| Input | Output |
|---|---|
| maja | mãj̃ã |
| mawa | mãw̃ã |
| mata | mãta |

**How it works.** Vowels and glides are `[+sonorant, -consonantal]`. Each one right after a nasal sound becomes nasal, and with `@ltr` the newly nasal sound passes nasality to the next. An obstruent (t in *mata*) isn’t a target and isn’t nasal, so the spread stops there.

**Variations.** Let liquids carry nasality too: `[+sonorant] > [+nasal]`. Regressive nasal spread: `/ _[+nasal] @rtl`.

## Consonant harmony across syllables

All the rules above reach across vowels and other consonants: `…` covers anything in between, and `@ltr`/`@rtl` carry the value along. To limit harmony to a smaller span, replace `…` with a pattern: `_V C* V[+sibilant]` reaches only one syllable.

To let harmony pass some consonants but be stopped by others, use a class instead of `…`, as for vowel harmony ([Blocking harmony](cb-vowel-harmony#blocking-harmony)):

```
class PASS = {V, p, t, k, m, n, l, r}
[+sibilant] > [αanterior, βdistributed] / _PASS*[+sibilant, αanterior, βdistributed] @rtl
```

| Input | Output |
|---|---|
| sapaʃ | ʃapaʃ |
| sajaʃ | sajaʃ |

Here j isn’t in `PASS`, so it blocks the spread.

## Creating restrictions on consonant combinations

Harmony rules repair words that break a restriction (“no s and ʃ in the same word”). The sound changer applies changes, not constraints: there is no rule type that forbids a combination. A restriction is expressed by its repair, which is how it arises historically anyway. For the choice of repairs (change one sound, delete it, insert something), see [Repairing illegal sound sequences](cb-phonotactics#repairing-illegal-sound-sequences) and [Dissimilation](cb-dissimilation).
