# 25. Advanced recipes

Six projects that build complete systems: harmony with neutral vowels, interacting assimilations, a chain shift, a multi-stage palatalization, morphologically conditioned alternations, and opaque ordering.

## Build a complete vowel harmony system with neutral vowels

**Goal.** Finnish-type backness harmony: back a o u and front æ ø y alternate in suffixes; i and e are neutral and transparent; roots are never changed; any number of suffixes harmonize.

**Background.** In Finnish, a suffix vowel is back if the nearest **harmonic** vowel before it is back, otherwise front: *talo-ssa* ‘in the house’, *kylä-ssä* ‘in the village’, *koti-ssa* ‘at home’ (back, because of o, although i comes between), *veri-ssä* ‘in the blood’ (front: only neutral vowels).

**Sounds.**

| | Back | Front |
|---|---|---|
| harmonic | a o u | æ ø y |
| neutral (transparent) | | i e |

**Steps.**

1. Define the classes: the two harmonic sets and the material harmony passes through.
2. Put the harmony rule in a function, so it can be called again if a later change creates new suffix vowels.
3. Write test words with `+` before each suffix; include a root with only neutral vowels, one with a neutral vowel between a back vowel and the suffix, and words with two or three suffixes.

**Rule.**

```
class SKIP = {C, i, e}
class BACK = {a o u}
class FRONT = {æ ø y}
func harmonize():
    FRONT > BACK / BACK SKIP* + SKIP* _, +…BACK SKIP* _ @ltr

harmonize()
```

| Input | Output |
|---|---|
| talo+ssæ | talo+ssa |
| kylæ+ssæ | kylæ+ssæ |
| koti+ssæ | koti+ssa |
| veri+ssæ | veri+ssæ |
| talo+i+ssæ | talo+i+ssa |
| tuoli+llæ+ni | tuoli+lla+ni |
| pøytæ+llæ | pøytæ+llæ |
| osa+kin+pæ | osa+kin+pa |

**How it works.**

- `FRONT > BACK`: the two list classes pair æ > a, ø > o, y > u. Neutral i and e are in neither list, so they never change.
- `BACK SKIP*`: the trigger is a back vowel, followed by any number of consonants and neutral vowels. This makes i and e **transparent**: *koti+ssæ* finds o across t and i.
- `+ SKIP* _` and `+…`: the target must come after a morpheme boundary, so roots are left alone (**root control**). The first environment covers the first suffix vowel; the second, later ones.
- `@ltr` carries the back value from suffix to suffix: in *osa+kin+pæ*, the suffix *-kin* has only a neutral vowel, and the back value of *osa* passes through it to *-pæ*.
- *pøytæ* has only front harmonic vowels, so its suffix stays front.

**Mistakes.**

- A feature rule (`[αback, -αfront]`) would make neutral i and e harmonize too, and pair æ with ɑ rather than a. Use list classes for harmony systems whose pairs aren’t phonetic counterparts.
- Without `+` in a test word, nothing happens; that is root control working as intended.

**Variations.**

- **Opaque neutral vowels**: remove i from `SKIP`. Harmony then stops at i, and the suffix after it keeps its front vowel.
- **Rounding harmony as well**: add a second function for rounding and call it after `harmonize()`, as in the [Turkish system](cb-vowel-harmony#a-complete-system-turkish).

**Limits.** Finnish compounds have a separate harmony domain for each member; write each member as a separate word. Words in a dictionary don’t contain `+`, so this root-controlled system applies to test words and paradigms written with boundaries.

## Create a complex system of regressive assimilation

**Goal.** Clusters assimilate leftward in voicing, place, nasality, and completely before l.

**Background.** Several assimilations usually operate together: in Latin *ad-* + *capiō* > *accipiō*, *in-* + *legalis* > *illegalis*; Korean nasalizes stops before nasals (*pap-mək-* > *pammək-*).

**Rule.**

```
// 1. voicing: an obstruent takes the voicing of the next obstruent
[+obstruent] > [αlaryngeal] / _[+obstruent, αlaryngeal]
// 2. place: a nasal takes the place of the next consonant
[+nasal, -syllabic] > [αplace] / _[-syllabic, αplace]
// 3. nasality: a stop before a nasal becomes nasal
[+plosive] > [+nasal, +voice] / _N
// 4. total assimilation of n to l
n l > 2 2
```

| Input | Output |
|---|---|
| akda | agda |
| anba | amba |
| apma | amma |
| inla | illa |
| akma | aŋma |

**How it works.** Each rule copies a different part of the following sound. Rule 3 turns p into m before m in *apma*: `[+nasal]` makes the stop nasal at the same place, and `+voice` because nasals are voiced. *akma* shows rules 3 and 2 interacting: k becomes ŋ, which is already velar.

**Steps.** Test every pair of consonant types your language allows: obstruent + obstruent, nasal + obstruent, obstruent + nasal, nasal + liquid.

**Mistakes.** Rule 2 must come before rule 3 if you want new nasals from rule 3 to adjust their place; here they already have the right place, so the order doesn’t matter. When you add rules, check their interactions with Trace.

## Develop a chain shift

**Goal.** A front vowel chain shift that keeps all contrasts: each long front vowel rises one step, and the highest diphthongizes.

**Rule.**

```
{iː eː ɛː aː} > {əi iː eː ɛː}
```

| Input | Output |
|---|---|
| tiːm | təim |
| feːt | fiːt |
| mɛːt | meːt |
| naːm | nɛːm |

**How it works.** A list applies every step at once, so no vowel moves twice. See [chapter 22](cb-chains) for the same shift as separate ordered rules (a drag chain), and the complete Great Vowel Shift.

## Create a historical palatalization process

**Goal.** Velars before front vowels pass through three stages: palatalized velar, postalveolar affricate, and (between vowels) fricative.

**Background.** Romance palatalization went through such stages: Latin *centum* [k] > *[kʲ] > Italian *cento* [t͡ʃ]; in Tuscan, t͡ʃ between vowels became ʃ (*la cena* [la ˈʃeːna]).

**Rule.**

```
== Palatalization ==
{k g} > {kʲ gʲ} / _[+syllabic, +front]

== Assibilation ==
{kʲ gʲ} > {t͡ʃ d͡ʒ}

== Deaffrication ==
t͡ʃ > ʃ / V_V
```

| Input | Output |
|---|---|
| kentum | t͡ʃentum |
| kiwitate | t͡ʃiwitate |
| gente | d͡ʒente |
| dekem | deʃem |
| pake | paʃe |
| kasa | kasa |

**How it works.** Each stage is a section, so the results show the intermediate forms: *dekem* is *dekʲem*, then *det͡ʃem*, then *deʃem*. The second stage doesn’t need an environment: by then every kʲ is before a front vowel, because only that context created it.

**Steps.** Check the stages one by one: in Test words, a line `== Assibilation ==` runs the words below it through that section only.

**Mistakes.** Writing the whole process as `k > ʃ / V_[+front]` loses the stages and gets word-initial k wrong (it should stop at t͡ʃ).

**Variations.** French-style: continue with `t͡ʃ > ʃ` everywhere (Old French *[t͡ʃ]* > Modern French [ʃ], *chanter*).

## Develop morphologically conditioned alternations

**Goal.** Stem-final velars palatalize before the plural *-i*, and the plural suffix is later lost, leaving the consonant change as the mark of the plural.

**Background.** Italian *amico*/*amici* [k]/[t͡ʃ]; Slavic stem alternations before front-vowel endings.

**Rule.**

```
k > t͡ʃ / _+i
i > 0 / +_#
```

| Input | Output |
|---|---|
| amik+i | amit͡ʃ+ |
| amik+o | amik+o |
| kiko | kiko |

**How it works.** The first rule applies only at a boundary before *-i*; inside a morpheme (*kiko*), k before i is untouched. The second rule deletes the plural *-i*, leaving the boundary marker and the palatalized stem: the plural is now marked only by t͡ʃ. Add `write + > 0` to hide the boundary in the spelled form.

**Limits.** The sound changer can’t tell two suffixes with the same sounds apart; to restrict a change to one affix, name its sounds in the environment, as here.

## Create interacting sound changes with opaque rule ordering

**Goal.** Vowels raise before voiceless consonants; then intervocalic consonants voice. The raised vowels remain, although their cause is gone.

**Background.** **Opacity** (see [chapter 18](cb-rule-ordering#opaque-rules)) makes a language’s alternations hard to state on the surface, and it is evidence for the order of changes. Canadian raising is the classic case.

**Rule.**

```
a > e / _[-voice, -syllabic]
[+plosive, -voice] > [+voice] / V_V
```

| Input | Output |
|---|---|
| pata | peda |
| pada | pada |
| sakar | segar |
| sagar | sagar |

**How it works.** Raising applies first, while t and k are still voiceless; voicing then removes the voiceless context. *peda* and *pada* now differ only in their vowels, and the reason (a voiceless consonant) is no longer visible: raising has **overapplied** from the point of view of the surface form.

**Steps.** Reverse the two rules and compare:

```
[+plosive, -voice] > [+voice] / V_V
a > e / _[-voice, -syllabic]
```

| Input | Output |
|---|---|
| pata | pada |
| pada | pada |

Voicing now bleeds raising: *pata* and *pada* merge.

**Variations.** Add a later rule that depends on the raised vowel (`[+plosive] > [+affricate] / e_`) to see how opacity can cascade.
