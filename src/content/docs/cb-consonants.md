# 5. Consonant changes

Recipes for changing consonants: replacing, deleting and inserting them, and changing their voicing, place and manner.

## Consonant substitution

**Goal.** Replace one consonant, or several, with others.

**Background.** Unconditioned substitutions are rarer than conditioned ones, but they happen: Proto-Indo-European *p, t, k* became Germanic *f, θ, x* in every position not protected by a preceding s.

**Sounds.** p t k > f θ x.

**Rule.**

```
{p t k} > {f θ x}
```

| Input | Output |
|---|---|
| pater | faθer |
| tekna | θexna |

**How it works.** A list before the arrow pairs with a list after it, item by item. All three changes happen in one step.

**Mistakes.** Writing the substitutions as three rules (`p > f`, `t > θ`, `k > x`) gives the same result here, but not when one change feeds another: `t > s` followed by `s > h` turns every t into h. A list never does, because it changes everything at once.

**Variations.** With features, one rule says the same without listing sounds: `[+plosive, -voice] > [+fricative]`. Add an exception for the s-protected stops: `{p t k} > {f θ x} unless s_`.

**See also.** [Lenition](#lenition), [Chain shifts](cb-chains).

## Consonant deletion

**Goal.** Delete a consonant in some position.

**Background.** Consonants are lost most often at the end of a word or syllable, where they are articulated weakly. Latin lost final *-m* early (*rosam* > *rosa*).

**Rule.**

```
m > 0 / _#
h > 0
```

| Input | Output |
|---|---|
| rosam | rosa |
| habere | abere |

**How it works.** `0` after the arrow deletes the target. The first rule is conditioned (only final m); the second is not (every h).

**Mistakes.** `0` must stand alone after the arrow. `m > 0 a` is an error: write a deletion and an insertion as two rules.

**Variations.** `CODA > 0` deletes every syllable-final consonant (see [Coda deletion](cb-syllables#coda-deletion)).

## Consonant insertion

**Goal.** Insert a consonant between two sounds.

**Background.** An **excrescent** stop often appears between a nasal and a following consonant, as the velum rises early: Latin *camera* > French *chambre*, English *thunder* from Old English *þunor*.

**Rule.**

```
0 > b / m_r
0 > d / n_r
```

| Input | Output |
|---|---|
| kamra | kambra |
| honra | hondra |

**How it works.** `0` before the arrow means insertion; the environment says where. An insertion always needs an environment.

**Variations.** One rule for every nasal, with the inserted stop agreeing in place: see [Insertion with agreement](cb-assimilation#insert-a-sound-that-agrees-with-its-neighbour).

## Consonant voicing

**Goal.** Voice voiceless obstruents between vowels.

**Background.** Intervocalic voicing is one of the commonest changes: the vocal folds keep vibrating from one vowel to the next. Latin *lacum*, *vitam* > Spanish *lago*, *vida*.

**Sounds.** p t k s f > b d g z v.

**Rule.**

```
[+obstruent, -voice] > [+voice] / V_V
```

| Input | Output |
|---|---|
| lakum | lagum |
| vita | vida |
| asa | aza |
| akta | akta |

**How it works.** `[+obstruent, -voice]` matches every voiceless plosive, fricative and affricate. `[+voice]` changes only the voicing: each sound keeps its place and manner. In *akta*, neither k nor t is between vowels.

**Mistakes.** `[-voice] > [+voice] / V_V` would also voice voiceless sonorants (rare, but present in some languages). Say `+obstruent` when you mean obstruents.

**Variations.** Only stops: `[+plosive, -voice]`. Also before a liquid (Latin *petra* > Spanish *piedra*): `/ V_(L)V`.

## Consonant devoicing

**Goal.** Devoice obstruents at the end of a word.

**Background.** **Final devoicing** happened in German, Dutch, Russian, Turkish and many other languages: German *Rad* and *Rat* are both [ʁaːt].

**Rule.**

```
[+obstruent] > [-voice] / _#
```

| Input | Output |
|---|---|
| rad | rat |
| tag | tak |
| raz | ras |
| arm | arm |

**How it works.** Every obstruent at the end of the word becomes voiceless; m is a sonorant, so it stays.

**Variations.** At the end of every syllable: `[+obstruent, +coda] > [-voice]` (see [chapter 4](cb-environments#syllable-initial-and-syllable-final-positions)). Before any voiceless consonant: see [Voicing assimilation](cb-assimilation#voicing-assimilation).

## Place of articulation changes

**Goal.** Move consonants to a new place of articulation.

**Background.** Place changes are usually conditioned by neighbouring sounds (velars move forward before front vowels), but can also be unconditioned: Proto-Slavic *x* and Sanskrit *ś* arose from place shifts.

**Rule.**

```
[+velar] > [+palatal] / _[+front]
[+dental] > [+alveolar]
```

| Input | Output |
|---|---|
| kiga | ciga |
| ŋe | ɲe |
| θa | θ̺a |

**How it works.** Each place of articulation has a name that works as a feature. Before the arrow, `[+velar]` matches every velar consonant; after the arrow, `[+palatal]` moves the sound to the palatal place and keeps its manner and voicing, so k becomes c and ŋ becomes ɲ.

θ is a dental fricative. Moved to the alveolar place it becomes θ̺, an alveolar fricative that is still **not a sibilant**: the change keeps everything it doesn’t mention, and θ isn’t strident. To get s, say so:

```
θ > [+alveolar, +sibilant]
```

| Input | Output |
|---|---|
| θa | sa |

The place names are `bilabial`, `labiodental`, `dental`, `alveolar`, `postalveolar`, `retroflex`, `alveolopalatal`, `palatal`, `velar`, `uvular`, `labiovelar`, `pharyngeal` and `glottal`.

**Mistakes.** `[-velar]` after the arrow is an error: it doesn’t say where the sound goes.

**Variations.** The binary features underneath (`[+coronal]`, `[+dorsal]`, `[+high]`…) can be changed one at a time for finer control.

## Manner of articulation changes

**Goal.** Change how consonants are articulated: stops to fricatives, fricatives to stops, and so on.

**Rule.**

```
[+plosive, +voice] > [+fricative] / V_V
```

| Input | Output |
|---|---|
| aba | aβa |
| ada | aða |
| aga | aɣa |

**How it works.** `[+fricative]` changes the manner and keeps place and voicing: b becomes β, d becomes ð, g becomes ɣ. The manner names are `plosive` (or `stop`), `fricative`, `affricate`, `sibilant`, `liquid` and `glide`, together with the binary features `nasal`, `lateral`, `trill`, `tap` and `approximant`.

**Variations.** Stops to affricates: `t > [+affricate] / _i` gives *t͡si*. Fricatives to stops: `[+fricative] > [+plosive] / N_`.

## Nasalization

**Goal.** Turn a stop into a nasal before a nasal.

**Background.** **Nasal assimilation** of stops is common across a morpheme or syllable boundary: Korean *pap-mək-ta* > *pammək-ta*.

**Rule.**

```
[+plosive] > [+nasal, +voice] / _N
```

| Input | Output |
|---|---|
| apma | amma |
| akna | aŋna |

**How it works.** `[+nasal]` makes the stop nasal at the same place; `+voice` is needed because a nasal is normally voiced, and the feature change keeps everything you don’t mention. Without it, p would become a voiceless m̥.

**See also.** Nasal vowels: [chapter 6](cb-vowels#nasalization-of-vowels).

## Palatalization

**Goal.** Turn velars into palatal affricates before front vowels.

**Background.** Palatalization is the shift of a consonant toward the hard palate under the influence of a following front vowel or j. Latin *centum* [k] > Italian *cento* [t͡ʃ]; Old English *cirice* > *church*.

**Rule.**

```
[+velar] > [+palatal] / _[+front]
[+palatal, +plosive] > [+affricate, +postalveolar]
```

| Input | Output |
|---|---|
| kirika | t͡ʃirika |
| gentum | d͡ʒentum |
| kasa | kasa |

**How it works.** Two steps, as in history: velars move to the palatal place before a front vowel (k > c), then palatal stops become postalveolar affricates (c > t͡ʃ). An affricate made at a coronal place is a sibilant automatically, so the result is t͡ʃ, not a non-sibilant affricate.

**Variations.** In one step with a list: `{k g} > {t͡ʃ d͡ʒ} / _{i e}`. For **secondary** palatalization, where the consonant keeps its place and adds a palatal glide-like quality: `C > [+high, +front] / _i` turns t into *tʲ*.

**Limits.** The second rule applies to every palatal plosive, including old ones. If your language had c before the change, restrict it with an environment or run it right after the first rule.

## Labialization

**Goal.** Add lip rounding to consonants next to rounded vowels.

```
[+velar] > [+round] / _[+round, +syllabic]
```

| Input | Output |
|---|---|
| ku | kʷu |
| ko | kʷo |
| ka | ka |

**How it works.** `[+round]` on a consonant adds the modifier letter ʷ. Labialized velars are common in languages with rounded back vowels (Proto-Indo-European *kʷ*).

**Variations.** The reverse, **delabialization**: `[+round, -syllabic] > [-round]`, or `kʷ > k / _u` before u only (the Latin *quom* > *cum* type).

## Lenition

**Goal.** Weaken consonants between vowels, in steps.

**Background.** **Lenition** is weakening: a consonant becomes more open or more vowel-like. The usual path is voiceless stop > voiced stop > voiced fricative > approximant > zero. Each step is a separate change, and a language can take any number of them: Spanish *vita* > *vida* [βiða].

**Rule.**

```
[+fricative, +voice] > 0 / V_V
[+plosive, +voice] > [+fricative] / V_V
[+plosive, -voice] > [+voice] / V_V
```

| Input | Output |
|---|---|
| apa | aba |
| aba | aβa |
| aβa | aa |

**How it works.** The rules are written weakest first, so each sound moves exactly one step: p only becomes b, because the rule that would turn b into β has already run. This is a **counterfeeding** order (chapter 18).

**Mistakes.** In the opposite order, p would become b, then β, then disappear in one history. That is a real pattern too (a **feeding** order), but usually not the one intended.

**Variations.** The whole chain as one function call, with the steps as list arguments:

```
func weaken(%sounds, %change):
    %sounds > %change / V_V

weaken({[+fricative, +voice], [+plosive, +voice], [+plosive, -voice]}, {0, [+fricative], [+voice]})
```

| Input | Output |
|---|---|
| apa | aba |
| aba | aβa |
| aβa | aa |

**See also.** [Spirantization in harmony with stress](cb-stress), [A system of intervocalic lenition](cb-intermediate#create-a-system-of-intervocalic-lenition).

## Fortition

**Goal.** Strengthen consonants, usually at the start of a word.

**Background.** **Fortition** is the reverse of lenition: glides become fricatives or affricates, fricatives become stops. It is most common word-initially, where articulation is strongest: Latin *iam* [j] > Italian *già* [d͡ʒ]; Proto-Germanic *w* > *gw* in Romance borrowings (*werra* > *guerra*).

**Rule.**

```
j > d͡ʒ / #_
w > ɡʷ / #_
```

| Input | Output |
|---|---|
| jam | d͡ʒam |
| werra | ɡʷerra |
| aja | aja |

**How it works.** Direct substitutions, limited to the start of the word.

**Variations.** Fricatives to stops after nasals: `[+fricative] > [+plosive] / N_` turns *anθa* into *anta*.
