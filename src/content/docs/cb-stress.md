# 14. Stress and prosody

Stress decides which vowels survive, lengthen, diphthongize or reduce. This chapter shows how to place stress, how to refer to it, how to move it, and how tone is handled.

## How stress is represented

Stress is written in words with ˈ (primary) and ˌ (secondary) before the syllable: *ˌpataˈkama*. Every vowel carries it as features:

| Feature | Class | Means |
|---|---|---|
| `[+stress]` | `STRESSED` | primary stress |
| `[+secondary]` | `SECONDARY` | secondary stress |
| `[-stress, -secondary]` | `UNSTRESSED` | no stress |
| `[+heavy]` | `HEAVY` | a heavy (two-mora) syllable |
| `[-heavy]` | `LIGHT` | a light (one-mora) syllable |

Consonants have no stress value. Stress marks are **transparent**: `t > d / V_V` changes *aˈta* to *aˈda*; a rule only notices a mark when it mentions it.

## Placing stress

If your words don’t have stress marked, place it with a `stress` line. It stresses every word:

```
stress penult
```

| Input | Output |
|---|---|
| pataka | paˈtaka |
| kasa | ˈkasa |
| ka | ˈka |

| Line | Stresses |
|---|---|
| `stress first` | the first syllable |
| `stress second` | the second |
| `stress last` | the last |
| `stress penult` | the next-to-last |
| `stress antepenult` | the third from the end |
| `stress penult unless stressed` | the penult, except in words that already have a primary stress |
| `stress clear` | nothing: removes primary stress |

A word too short for the position is stressed on its nearest syllable. The mark goes before the syllable’s onset: the whole initial cluster (*ˈstrata*), otherwise one consonant or an obstruent with a following liquid or glide (*paˈtra*, *pakˈta*).

### Weight-sensitive stress

**Goal.** Stress the penult if it is heavy, otherwise the antepenult.

**Background.** This is the Latin stress rule: *aˈmīcus*, *ˈdominus*, *feˈnestra* (the closed syllable *nes* is heavy).

**Rule.**

```
weight coda
stress penult if heavy else antepenult
```

| Input | Output |
|---|---|
| amiːkus | aˈmiːkus |
| dominus | ˈdominus |
| fenestra | feˈnestra |
| kanis | ˈkanis |

**How it works.** A syllable is **heavy** (two moras) if its vowel is long or a diphthong. `weight coda` makes closed syllables heavy too; the default, `weight long`, counts vowels only. The `stress` line tries its choices in order: the penult if heavy; otherwise the antepenult.

**Variations.**

| Line | Stresses |
|---|---|
| `stress last if heavy else penult` | the last syllable if heavy (Classical Arabic type) |
| `stress last heavy else first` | the last heavy syllable anywhere, or the first if none |
| `stress first heavy else last` | the first heavy syllable, or the last |

A `weight` line applies to the rules after it, so a language can change its weight system partway through its history.

### Secondary stress

**Goal.** Add secondary stress on alternating syllables.

**Rule.**

```
stress penult
stress secondary alternate
```

| Input | Output |
|---|---|
| patakamanila | ˌpataˌkamaˈnila |
| patakamanilaso | paˌtakaˌmaniˈlaso |

**How it works.** Secondary stress is placed relative to the primary, so put it after a `stress` line. `alternate` puts ˌ on every second syllable counting away from the primary stress, in both directions.

| Line | Secondary stress on |
|---|---|
| `stress secondary alternate` | every second syllable from the primary, both sides |
| `stress secondary alternate left` / `right` | the same, one side only |
| `stress secondary first` | the first syllable, unless it is next to the primary |
| `stress secondary last` | the last syllable, unless it is next to the primary |
| `stress secondary heavy` | every heavy syllable without primary stress |
| `stress secondary clear` | removes secondary stress |

## Stress-dependent sound changes

**Goal.** A change that happens only in stressed syllables.

**Background.** Stressed vowels are longer and more fully articulated, so they undergo different changes from unstressed ones: Spanish diphthongization (*ˈpetra* > *ˈpiedra*) affected only stressed vowels.

**Rule.**

```
stress penult
{e o} > {je we} / ˈC*_
```

| Input | Output |
|---|---|
| petra | ˈpjetra |
| porta | ˈpwerta |
| petrina | peˈtrina |

**How it works.** `ˈC*_` is the vowel after a primary stress mark and any consonants: the nucleus of the stressed syllable. `STRESSED` is an alternative for vowel targets (`STRESSED[-high, -low] > …`); the `ˈC*_` form is needed when the change makes a sequence.

## Unstressed vowel reduction

**Goal.** Reduce every unstressed vowel to schwa.

```
stress penult
UNSTRESSED > ə
```

| Input | Output |
|---|---|
| patika | pəˈtikə |
| ˌkalaˈmata | ˌkaləˈmatə |

**How it works.** `UNSTRESSED` excludes both primary and secondary stress, so the secondarily stressed a of *ˌkala-* survives. To reduce secondary stress too, use `[-stress]`.

## Stress-conditioned deletion

**Goal.** Lose unstressed vowels next to the stressed syllable.

**Background.** Vowels right before or after the stress (**pretonic** and **post-tonic**) are the weakest in many languages: Latin *ˈcalidus* > *ˈcaldus*, *ˈoculus* > *ˈoclus*.

**Rule.**

```
stress antepenult
UNSTRESSED > 0 / ˈC*VC_CV
```

| Input | Output |
|---|---|
| kalidus | ˈkaldus |
| okulus | ˈoklus |
| amikus | ˈamkus |

**How it works.** `ˈC*VC_CV`: the vowel after the stressed syllable (a stress mark, its consonants and vowel, one consonant), followed by one consonant and a vowel: the post-tonic vowel.

**Variations.** Pretonic, the vowel just before the stressed syllable: `UNSTRESSED > 0 / VC_ˈCV` (the stress mark stands before the stressed syllable’s consonant). Any unstressed medial vowel: [Syncope](cb-syllables#syncope-deleting-medial-vowels).

## Stress-conditioned lengthening

**Goal.** Lengthen stressed vowels in open syllables.

```
stress penult
OPEN[+stress] > [+long]
```

| Input | Output |
|---|---|
| nama | ˈnaːma |
| pasta | ˈpasta |

**How it works.** `OPEN` is every vowel in an open syllable; `[+stress]` narrows it to the stressed one. *pas.ta* has a closed stressed syllable.

## Stress shifts and their consequences

**Goal.** Move stress, and see what the move does to later changes.

**Background.** A stress shift changes which vowels are protected: Proto-Germanic moved stress to the first syllable, and the old stressed vowels of later syllables weakened and were lost.

**Rule.**

```
stress first
UNSTRESSED > ə / _C*#
```

| Input | Output |
|---|---|
| paˈtakan | ˈpatakən |

**How it works.** `stress first` moves the primary stress to the first syllable (removing the old mark), and the final vowel, now unstressed, reduces.

To move stress by a rule instead of a `stress` line, change the feature:

```
V > [+stress] / _C*#
```

| Input | Output |
|---|---|
| ˈpataka | pataˈka |

`[+stress]` moves the primary stress to that vowel and removes it elsewhere in the word. `[+secondary] > [+stress]` promotes a secondary stress; `STRESSED > [+secondary]` demotes the primary.

**Order matters.** Changes conditioned by stress must come after the stress is where you want it. A rule placed before a stress shift sees the old stress; one placed after sees the new one. See [chapter 18](cb-rule-ordering).

## Pitch and tone-related changes

Tone is written with marks on vowels, and each is a feature:

| Mark | Feature |
|---|---|
| á | `[+hightone]` |
| ā | `[+midtone]` |
| à | `[+lowtone]` |
| ǎ | `[+rising]` |
| â | `[+falling]` |

A vowel has one tone; giving it a new one replaces the old.

### Tonogenesis from consonant voicing

**Goal.** Create tone from a voicing contrast that is then lost.

**Background.** **Tonogenesis**: voiced consonants lower the pitch of the following vowel. When the voicing contrast is lost, the pitch difference becomes a tone contrast. Vietnamese, Chinese and many languages of Southeast Asia developed tone this way.

**Rule.**

```
V > [+lowtone] / [+obstruent, +voice]_
V > [+hightone] / [+obstruent, -voice]_
[+obstruent] > [-voice]
```

| Input | Output |
|---|---|
| ba | pà |
| pa | pá |

**How it works.** The first two rules give each vowel a tone from the consonant before it; the third removes voicing. *ba* and *pa* now differ only in tone.

### Tone spreading

**Goal.** A high tone spreads to following toneless vowels.

```
V[-hightone, -lowtone, -midtone] > [+hightone] / [+hightone]C*_ @ltr
```

| Input | Output |
|---|---|
| mákata | mákátá |

**How it works.** A toneless vowel (no high, low or mid tone) after a high-toned vowel becomes high; `@ltr` carries the tone along the word.

### Contour formation

**Goal.** A low tone followed by a high tone forms a rising contour.

```
V[+hightone] > [+rising] / [+lowtone]C_
```

| Input | Output |
|---|---|
| màná | mànǎ |

**Limits.** Five tones are features (high, mid, low, rising, falling). Extra-high and extra-low marks (ő ȁ), other contours and tone letters (˥ ˦ ˧ ˨ ˩) are kept with the vowel and matched as written, but have no features. Tone is a property of the vowel: there is no separate tonal tier, so floating tones and downstep must be written with the marks themselves. Pitch accent can be represented as stress plus tone, or with tone marks alone.
