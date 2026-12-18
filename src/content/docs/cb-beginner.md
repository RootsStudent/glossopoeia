# 23. Beginner recipes

Five complete projects to follow step by step. Each uses only what chapters 2 to 4 introduce: sounds, lists, classes, features and simple environments.

## Turn voiced stops into voiceless stops

**Goal.** Every voiced plosive becomes voiceless, everywhere.

**Background.** An unconditioned devoicing merges two series of stops. Proto-Germanic *b d g* became *p t k* as part of Grimm’s law (Latin *decem*, English *ten*).

**Sounds.** b d g > p t k.

**Steps.**

1. Open **Sound changes** and clear the editor.
2. Type the rule below.
3. Under **Test words**, type each word with its expected result: `bada = pata`.
4. Check that every word has a ✓.

**Rule.**

```
[+plosive, +voice] > [-voice]
```

| Input | Output |
|---|---|
| bada | pata |
| gaba | kapa |
| mana | mana |

**How it works.** `[+plosive, +voice]` matches every voiced plosive. `[-voice]` changes only the voicing, so b becomes p, d becomes t, g becomes k. m and n are nasals, not plosives, so they stay.

**Mistakes.** `[+voice] > [-voice]` would devoice every voiced sound, vowels included (*bada* would become *pḁtḁ*). Always describe the target precisely.

**Variations.** With a list: `{b d g} > {p t k}`. Only at the start of the word: add `/ #_`.

**See also.** [Consonant devoicing](cb-consonants#consonant-devoicing).

## Delete all final vowels

**Goal.** Every word loses its final vowel.

**Background.** **Apocope** is common in the history of French, Catalan, Romanian and English (Old English *sunu* > *son*).

**Rule.**

```
V > 0 / _#
```

| Input | Output |
|---|---|
| kasa | kas |
| mur | mur |
| tawro | tawr |

**How it works.** `V` is any vowel, `0` deletes, and `_#` is the end of the word. *mur* ends in a consonant. *tawro* is written with the glide w, so its diphthong is one syllable; only the final o is lost.

**Mistakes.** A word that is a single vowel disappears entirely. If your language has such words, protect them: `V > 0 / C_#`. Stress is usually involved too; see the variation.

**Variations.** Only unstressed final vowels: put `stress penult` first and write `UNSTRESSED > 0 / _#`. Only after a single consonant: `V > 0 / VC_#`.

**See also.** [Apocope](cb-syllables#apocope-deleting-final-vowels).

## Change /s/ into /ʃ/ before front vowels

**Goal.** s becomes ʃ before i and e.

**Background.** Palatalization of s before front vowels happened in many languages (Japanese *si* > *ʃi*, Korean *si* [ɕi]).

**Rule.**

```
s > ʃ / _[+syllabic, +front]
```

| Input | Output |
|---|---|
| si | ʃi |
| sela | ʃela |
| sa | sa |
| asi | aʃi |

**How it works.** `[+syllabic, +front]` is every front vowel: i, e, y, ø, æ. The rule applies wherever s comes right before one.

**Mistakes.** `_[+front]` alone would also match front consonants such as j (the palatal glide): *sja* would become *ʃja*. That may be what you want; add `+syllabic` if not.

**Variations.** Voiced z too, keeping voicing: `[+sibilant, +alveolar] > [+postalveolar] / _[+syllabic, +front]` (z > ʒ).

## Turn /p t k/ into /b d g/ between vowels

**Goal.** Intervocalic voicing of voiceless stops.

**Background.** Latin *lacum*, *vitam*, *sapere* > Spanish *lago*, *vida*, *saber*.

**Rule.**

```
{p t k} > {b d g} / V_V
```

| Input | Output |
|---|---|
| apa | aba |
| atak | adak |
| kapta | kapta |

**How it works.** The list pairs each voiceless stop with its voiced partner. `V_V` requires a vowel on both sides. In *atak*, the final k has no vowel after it; in *kapta*, neither p nor t is between vowels.

**Variations.** The same with features, covering every voiceless obstruent: `[+obstruent, -voice] > [+voice] / V_V`.

**See also.** [Consonant voicing](cb-consonants#consonant-voicing), [Lenition](cb-consonants#lenition).

## Insert vowels into illegal consonant clusters

**Goal.** The language allows no word-final clusters and no clusters of three: insert ə to break them.

**Background.** **Epenthesis** repairs clusters: Hindi *iskūl* < English *school*; Old English *ofn* > *oven*.

**Rule.**

```
0 > ə / C_C#
0 > ə / C_CC
```

| Input | Output |
|---|---|
| kast | kasət |
| ankta | anəkta |
| pata | pata |

**How it works.** `0` before the arrow inserts. The first rule puts ə between two final consonants; the second between the first and second of three consonants. Insertion always needs an environment.

**Mistakes.** Order matters when both rules could apply: in *kampst*, the first rule breaks *st*, and the second then finds *mps*. Test words with many consonants.

**Variations.** Insert at the start instead (prothesis): `0 > e / #_sC`. Delete instead of insert: [Cluster simplification](cb-syllables#cluster-simplification).
