# 17. Complex rule environments

This chapter collects every tool for saying precisely where a change happens: several environments, exceptions, optional and repeated parts, long-distance conditions, and indices.

## Multiple environmental conditions

**Goal.** One change in several unrelated places.

```
s > h / #_, V_V, _C
```

| Input | Output |
|---|---|
| sasta | hahta |
| as | as |

**How it works.** Environments separated by commas are alternatives: the rule applies wherever **any** of them matches. *as* has its s at the end of the word, which none of the three environments covers.

**Mistakes.** A comma inside `{ }` separates list items, not environments: `/ _{t k}` is “before t or k”, one environment.

## Combining conditions

**Goal.** Require several things at once: features of the target, of both neighbours, and a position.

```
[+plosive, -voice, +coda] > [+glottal] / V_[+sonorant]
```

| Input | Output |
|---|---|
| atma | aʔma |
| akla | akla |
| atta | atta |

**How it works.** Everything in one environment must hold together: the target is a voiceless plosive at the end of its syllable, after a vowel and before a sonorant. In *akla*, k and l together begin the second syllable (an obstruent and a liquid), so k is not a coda. In *atta*, the next sound is not a sonorant.

Conditions combine in three places:

| Where | Means | Example |
|---|---|---|
| a matrix on the target | “a target that also has these features” | `s[+coda]`, `V[+stress]` |
| a matrix in the environment | “a neighbour with these features” | `_[+front]` |
| several items in one environment | “all of these, in this order” | `#C_[+nasal]V` |

## Optional environments

**Goal.** A change that happens with or without something.

```
e > i / _(C)i
```

| Input | Output |
|---|---|
| ei | ii |
| eki | iki |
| ekti | ekti |

**How it works.** `(C)` may or may not be there. The rule raises e before i, directly or across one consonant, but not across two.

**Variations.** Optional sequences: `_(C L)V`. Several optional parts: `#(C)(C)_`.

## Excluding particular environments

**Goal.** Apply a rule everywhere except in some places.

```
k > t͡ʃ / _V unless _a, _o
```

| Input | Output |
|---|---|
| ki | t͡ʃi |
| ke | t͡ʃe |
| ka | ka |
| ko | ko |

**How it works.** `unless` lists **exceptions**, separated by commas. The rule applies where an environment matches and no exception does. Exceptions can be given without any environment: `k > t͡ʃ unless _a`.

Three other ways to exclude:

| Tool | Means | Example |
|---|---|---|
| `!` | any one sound but this | `_!V`: before a non-vowel |
| a narrower class | describe what is allowed | `_[+front]` instead of `_V unless _[+back]` |
| `[-feature]` | a neighbour without a feature | `_[-nasal]` |

```
a > e / _!V
```

| Input | Output |
|---|---|
| kak | kek |
| kai | kai |

`!` requires a sound: `_!V` doesn’t match at the end of the word. Add `_#` as a second environment if you want that.

## Working with natural classes

**Goal.** Define the groups of sounds your rules need, once.

```
class FRONT = {i e y ø}
class SIBILANT = [+sibilant]
class LIQUID = {l r}
SIBILANT > ʃ / _FRONT
LIQUID > 0 / _#
```

| Input | Output |
|---|---|
| sir | ʃi |
| zel | ʃe |

**How it works.** A class can be a list of sounds or a feature matrix. In environments it matches any one member; as a target, any member. Here every sibilant before a front vowel becomes ʃ, and every final liquid is lost.

The change `ʃ` is a sound, so every member of the class becomes exactly ʃ: z loses its voicing. To change only what you name and keep the rest, write the change as features:

```
class SIBILANT = [+sibilant]
class FRONT = {i e y ø}
SIBILANT > [+postalveolar] / _FRONT
```

| Input | Output |
|---|---|
| sir | ʃir |
| zel | ʒel |

After the arrow, a list class can also pair with another list class of the same size, member by member (see [chapter 10](cb-vowel-harmony#features-or-lists-choosing-how-vowels-pair)).

## Long-distance conditions

**Goal.** Condition a change on a sound anywhere in the word.

```
r > l / r…_
```

| Input | Output |
|---|---|
| rara | rala |
| rata | rata |

**How it works.** `…` (or `...`) is anything in between, within the word. `r…_` is “some r earlier in the word”. It also works on the right: `_…r` is “some r later in the word”.

`C*` and other starred items are more precise: “any number of these, and nothing else”. `V > [+long] / _C*#` lengthens the last vowel of the word, because only consonants may stand between it and the end.

| Pattern | Reaches across |
|---|---|
| `…` | anything |
| `C*` | consonants only |
| `CLASS*` | members of the class only (see [Transparent vowels](cb-vowel-harmony#transparent-and-opaque-vowels)) |

## Complex sound sequences

**Goal.** Match a sequence of several sounds as the target.

```
s k > ʃ
```

| Input | Output |
|---|---|
| skip | ʃip |
| fisk | fiʃ |

**How it works.** A target can be a sequence: here s followed by k, replaced by one sound (Old English *sc* > *sh*). The parts are separated by spaces, or written together when each is a single symbol.

### The same sound twice: indices

**Goal.** Match two identical sounds, or move a sound across others.

```
C1 C1 > 1
```

| Input | Output |
|---|---|
| atta | ata |
| akta | akta |

**How it works.** `C1` is a consonant labelled 1, and every `C1` in the rule must be **the same** sound. *atta* has t twice; *akta* has two different consonants, so it doesn’t match. After the arrow, `1` is the first part of the target.

```
V1 C V2 > V2 C V1
```

| Input | Output |
|---|---|
| tapo | topa |

Indices also let two vowels change places across a consonant, which a plain target reference can’t do without naming every sound.

## Change only one word

**Goal.** Make a change apply to one word only, or keep one word out of a change.

```
p > f / #_ater#
k > t͡ʃ / _i unless #_irk#
```

| Input | Output |
|---|---|
| pater | fater |
| pata | pata |
| kiki | t͡ʃit͡ʃi |
| kirk | kirk |

**How it works.** An environment can spell out the whole word around the target, from `#` to `#`. The first rule applies only to *pater*; the second applies everywhere except *kirk*. This is how to represent **sporadic** changes, borrowings that escaped a change, and analogical exceptions.

**Mistakes.** Spell the word as it is **at that point** in the history: earlier rules may already have changed it.
