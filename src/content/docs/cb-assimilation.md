# 8. Assimilation

**Assimilation** is a sound becoming more like a neighbouring sound. It is the most frequent kind of sound change, because it makes articulation easier: the articulators don’t have to move as far between sounds.

Assimilation is classified along three dimensions:

| Dimension | Types |
|---|---|
| Direction | **regressive** (anticipatory): a sound becomes like the one after it · **progressive** (perseverative): like the one before it · **reciprocal**: two sounds affect each other |
| Degree | **partial**: some features are copied · **complete** (total): the sound becomes identical to its neighbour |
| Distance | **contact**: adjacent sounds · **distant**: across other sounds (see harmony, chapters 10 and 11) |

In the notation, direction is where the trigger stands in the environment (`_X` for regressive, `X_` for progressive), and copying a feature from the trigger uses a Greek letter: `[αvoice]` means “the same value of [voice] as the sound marked α”.

## Regressive assimilation

**Goal.** Make a sound take a feature from the sound after it.

**Background.** Regressive assimilation is far more common than progressive: speakers anticipate the next sound. Latin *octo* > Italian *otto*; English *in-* > *im-* before labials (*impossible*).

**Rule.**

```
[+obstruent] > [αvoice] / _[+obstruent, αvoice]
```

| Input | Output |
|---|---|
| akda | agda |
| abta | apta |
| asta | asta |

**How it works.** The target is an obstruent; the environment is “before an obstruent whose voicing is α”. In the change, `[αvoice]` gives the target that same value. In *akda*, d is voiced, so α is +, and k becomes g. In *asta* both are already voiceless.

**Mistakes.** The Greek letter must appear in the environment (or the target) as well as in the change; otherwise it has no value, and the rule is an error.

## Progressive assimilation

**Goal.** Make a sound take a feature from the sound before it.

**Background.** Progressive assimilation is rarer but well attested: English plural and past *-s*, *-d* are voiceless after voiceless sounds (*cats* [s], *walked* [t]); Latin *-ln-* > *-ll-*.

**Rule.**

```
[+obstruent] > [αvoice] / [+obstruent, αvoice]_
```

| Input | Output |
|---|---|
| katz | kats |
| dogs | dogz |
| atda | atta |

**How it works.** The same rule with the trigger moved to the left of `_`. In *katz*, z follows voiceless t, so it devoices.

## Reciprocal assimilation and coalescence

**Goal.** Two adjacent sounds merge into one with features of both.

**Background.** In **coalescence**, two sounds fuse: t + j > t͡ʃ (English *nature*, *don’t you* [ˈdoʊnt͡ʃu]), a + i > e (Latin *ae* > *e*). The result is postalveolar like j’s influence and an affricate like t’s.

**Rule.**

```
[+coronal, +plosive] j > 1[+postalveolar, +affricate]
```

| Input | Output |
|---|---|
| natja | nat͡ʃa |
| adja | ad͡ʒa |

**How it works.** The target has two parts: a coronal plosive, then j. `1` in the change refers to the first part; `1[+postalveolar, +affricate]` is that sound with the new features. Part 2 (j) isn’t mentioned in the change, so it is gone. Each consonant keeps its voicing: t gives t͡ʃ, d gives d͡ʒ.

**Variations.** Vowel coalescence with a fixed result: `a i > e`. One rule per pair with a list: `{ai au} > {e o}`.

## Voicing assimilation

**Goal.** Make every obstruent cluster agree in voicing with its last member.

**Rule.**

```
[+obstruent] > [αlaryngeal] / _[+obstruent, αlaryngeal]
```

| Input | Output |
|---|---|
| akda | agda |
| atba | adba |
| abta | apta |

**How it works.** `[αlaryngeal]` copies voicing, aspiration and glottalization together. It is shorthand for `[αvoice, βspread, γconstricted]`, so an obstruent before an aspirated stop becomes aspirated too. Use `[αvoice]` to copy voicing alone.

**Mistakes.** `C > [αvoice] / _C[αvoice]` would also devoice a nasal before t (*anta* > *an̥ta*). Restrict the target and the trigger to obstruents.

## Place assimilation

**Goal.** Make a consonant take the place of articulation of the next consonant.

**Rule.**

```
[+plosive] > [αplace] / _[+plosive, αplace]
```

| Input | Output |
|---|---|
| akta | atta |
| apka | akka |

**How it works.** `[αplace]` copies every place feature (labial, coronal, dorsal, and the finer distinctions) from the trigger. Copying place between two plosives makes them identical: a geminate. This is **complete assimilation** reached through place.

## Nasal assimilation

**Goal.** Make nasals agree in place with the following consonant.

**Background.** Nasal place assimilation is close to universal: a nasal before a stop takes the stop’s place. English *input* is often [ˈɪmpʊt]; Latin *in-* + *possibilis* > *impossibilis*.

**Rule.**

```
[+nasal, -syllabic] > [αplace] / _[-syllabic, αplace]
```

| Input | Output |
|---|---|
| anpa | ampa |
| amta | anta |
| anka | aŋka |
| anfa | aɱfa |
| anca | aɲca |

**How it works.** Every nasal consonant before another consonant takes all its place features: before velar k it becomes velar ŋ, before labiodental f labiodental ɱ.

**Variations.** Only before stops: `_[+plosive, αplace]`. The same across a morpheme boundary: `_+[-syllabic, αplace]` with words written *in+possibilis* (see [chapter 16](cb-morphophonology)).

## Insert a sound that agrees with its neighbour

**Goal.** Insert a stop between a nasal and r, at the nasal’s place.

**Background.** An **excrescent** stop appears as the velum closes before the tongue moves: Latin *camera* > French *chambre*, Greek *anr-* > *andr-* (*andros* ‘of a man’).

**Rule.**

```
N r > 1 1[-nasal] 2
```

| Input | Output |
|---|---|
| kamra | kambra |
| honra | hondra |

**How it works.** The target is a nasal followed by r. The change writes part 1 (the nasal), then part 1 again without nasality (a voiced stop at the same place), then part 2 (r). One rule covers every nasal.

## Complete and partial assimilation

**Goal.** Choose how much of the neighbour a sound copies.

**Partial assimilation** copies some features: the voicing rule above copies only laryngeal features, and k stays velar. **Complete assimilation** makes the sound identical to its neighbour. To copy everything, repeat the neighbour:

```
[+plosive] [+plosive] > 2 2
```

| Input | Output |
|---|---|
| okto | otto |
| apta | atta |

**How it works.** The target is two plosives; the change writes the second one twice. Latin *octo* > Italian *otto*, *septem* > *sette*.

**Variations.** Complete assimilation of a nasal to a following liquid: `n l > 2 2` (Latin *in-legalis* > *illegalis*). Progressive complete assimilation: `l n > 1 1` (Latin *-ln-* > *-ll-*).

## Assimilation across word boundaries

**Goal.** Let a sound at the end of one word assimilate to the start of the next.

**Background.** **External sandhi**: French liaison, Sanskrit *tat* + *ca* > *tac ca*, English *ten pounds* [tem paʊndz].

**Limits.** The sound changer processes one word at a time. A test line can contain several words, but a space is a word edge and no rule sees across it.

**Workaround.** Write the phrase as one word, with `+` where the word boundary is. Rules look through `+` unless they mention it, so the sandhi rule can apply:

```
[+nasal, -syllabic] > [αplace] / _+[-syllabic, αplace]
```

| Input | Output |
|---|---|
| ten+paundz | tem+paundz |
| ten+aŋz | ten+aŋz |

Here the rule mentions `+`, so it applies only at the boundary. See [chapter 16](cb-morphophonology) for more about boundaries.
