# 16. Morphophonological changes

**Morphophonology** is where sound and word structure meet: changes that happen at the boundary between a stem and an affix, and the alternations they leave behind (*knife*/*knives*, German *Rad* [raːt] / *Rades* [raːdəs]).

The sound changer works on sounds. It knows nothing of grammatical categories (plural, past, noun), but it does know **morpheme boundaries**, written `+` inside words. With boundaries you can condition changes on morphological structure, and see how regular sound changes create alternations.

## Writing morpheme boundaries

Write `+` between morphemes in your test words: *kat+i*, *in+possibilis*, *ev+ler+de*.

- **Rules look through boundaries** (`+`) unless they mention them: `t > d / V_V` changes *kat+a* to *kad+a*, as if the boundary weren’t there. Historical sound change mostly ignores morphology, so this is the right default.
- **Mentioning a boundary requires it**: `t > d / _+V` changes t only right before a boundary.
- **The boundary stays in the output**, so you can see the morphemes in the result. Add `write + > 0` to drop it from the spelling.

```
t > d / _+V
```

| Input | Output |
|---|---|
| kat+a | kad+a |
| kata | kata |

## Changes at morpheme boundaries

**Goal.** Resolve hiatus between a stem and a suffix.

**Background.** Vowel sequences arise mostly at boundaries (*casa* + *-ito*), and languages repair them there: elision of the stem vowel (Spanish *casa* + *-ita* > *casita*), or an inserted glide.

**Rule.**

```
V > 0 / _+V
```

| Input | Output |
|---|---|
| kasa+ita | kas+ita |
| kasa+s | kasa+s |

**How it works.** A vowel right before a boundary and another vowel is deleted. Inside a morpheme (*kaita*), the rule doesn’t apply, because it mentions `+`.

**Variations.** Insert a glide instead: `0 > j / V+_V` gives *kasa+jita*.

## Prefix-conditioned changes

**Goal.** A prefix nasal assimilates to the stem.

**Background.** Latin *in-* ‘not’ takes the place of the following consonant (*impossibilis*, *incapabilis* [iŋ-]), and assimilates completely to l and r (*illegalis*, *irregularis*).

**Rule.**

```
[+nasal, -syllabic] > [αplace] / _+[-syllabic, αplace]
n > l / _+l
n > r / _+r
```

| Input | Output |
|---|---|
| in+possibilis | im+possibilis |
| in+kapabilis | iŋ+kapabilis |
| in+legalis | il+legalis |
| in+regularis | ir+regularis |
| in+ers | in+ers |

**How it works.** The first rule copies the place of the next consonant across the boundary. The next two turn n into l or r before those sounds. Before a vowel, n stays.

**Variations.** Prefix nasals that voice the stem’s first consonant (common in Bantu):

```
[+obstruent] > [+voice] / N+_
```

| Input | Output |
|---|---|
| n+tala | n+dala |
| m+pasa | m+basa |

## Suffix-conditioned changes

**Goal.** Palatalize a stem-final velar before a suffix with a front vowel.

**Background.** Slavic **first palatalization** before front-vowel suffixes produced alternations like Russian *ruka* ‘hand’ / *ručka* ‘little hand’; Italian *amico*/*amici* [k]/[t͡ʃ].

**Rule.**

```
k > t͡ʃ / _+i
```

| Input | Output |
|---|---|
| amik+i | amit͡ʃ+i |
| amik+o | amik+o |
| kiko | kiko |

**How it works.** k changes only at the end of a morpheme before *-i*. Inside a morpheme (*kiko*), k before i is untouched, because the rule requires the boundary. As a historical change, you would normally drop the `+` from the environment and let it apply everywhere; the boundary is how you make it **morphologically conditioned**.

## Stem alternations

**Goal.** See how a regular change creates an alternation in a paradigm.

**Background.** German final devoicing applies to the end of the word. A stem ending in d keeps d when a suffix follows, and becomes t when it is final: *Rad* [raːt], *Rades* [ˈraːdəs]. The alternation t ~ d is not a rule about the stem; it is the visible trace of a sound change.

**Rule.**

```
[+obstruent] > [-voice] / _#
```

| Input | Output |
|---|---|
| raːd | raːt |
| raːd+es | raːd+es |
| raːt+es | raːt+es |

**How it works.** Run the same stem in each form of the paradigm as separate test words. The rule doesn’t see morphology at all; it devoices whatever is final. *raːd* and *raːt* merge in the bare form but stay apart with a suffix: a **neutralization**.

**Variations.** English *knife*/*knives* comes from voicing between vowels, which applied in the plural (*knīfas* > *knīvas*) but not in the singular. Test both: `f > v / V_V` with *knif* and *knif+as*.

## Allomorphy

**Goal.** Derive the three forms of the English plural from one.

**Background.** The English plural is /-z/ after voiced sounds (*dogs*), /-s/ after voiceless ones (*cats*), and /-əz/ after sibilants (*buses*). These **allomorphs** follow from two rules applied to one underlying form, /-z/.

**Rule.**

```
0 > ə / [+sibilant]+_z
z > s / [-voice]+_
```

| Input | Output |
|---|---|
| kæt+z | kæt+s |
| dɔg+z | dɔg+z |
| bʌs+z | bʌs+əz |
| t͡ʃɝt͡ʃ+z | t͡ʃɝt͡ʃ+əz |

**How it works.** First, a schwa is inserted between a sibilant and the suffix. Then z devoices after a voiceless sound. The order matters: in *bʌs+əz*, z now follows ə (voiced), so it stays voiced. Reverse the rules and *bʌs+z* gives *bʌs+s*: devoicing applies first, and the insertion rule, which looks for z, no longer finds one.

**See also.** Harmony is another source of allomorphy: Turkish *-ler*/*-lar*, *-i*/*-ɯ*/*-y*/*-u* in [chapter 10](cb-vowel-harmony#a-complete-system-turkish).

## Morphologically conditioned sound changes

**Goal.** A change that applies only to some morphemes.

The boundary lets you limit a change to a position (before a suffix, after a prefix). To limit it to a particular **affix**, name the affix in the environment:

```
e > i / _C*+n#
```

| Input | Output |
|---|---|
| ber+n | bir+n |
| ber+s | ber+s |

Here e raises only in the syllable before the suffix *-n*: `C*` covers the rest of the stem, and `+n#` names the suffix.

**Limits.** Rules can’t refer to grammatical categories (plural, past tense, verbs). Two affixes with the same sounds can’t be told apart. To keep morphology and sound change separate in a dictionary, use [inflection tables](inflection-tables) for paradigms, and let sound changes derive the stems.

## Sound changes that affect some forms but not others

Real languages are full of changes that applied to some grammatical forms and not others, often through **analogy**: a form is rebuilt on the model of related forms, undoing a sound change. English *roofs* (not *\*rooves*) is analogical; *hooves* kept the regular result.

The sound changer applies changes regularly; analogy is not a sound change. Three ways to represent it:

1. **Spell out the exceptional word** in an exception: `f > v / V_V unless #ruː_` keeps the f of *ruːf+as* while *huːf+as* becomes *huːv+as* (see [Change only one word](cb-complex-environments#change-only-one-word)).
2. **Use different test words for different forms**, as in the paradigm examples above, and compare the results.
3. **Edit the derived entry** in the dictionary afterwards: derived entries record their history, and your edit is kept as a change.

**Limits.** Dictionary headwords contain no `+`, so boundary-conditioned rules affect only words that you write with boundaries: test words, paradigms in test words, and any entries you choose to write that way.
