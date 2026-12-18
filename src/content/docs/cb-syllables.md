# 7. Syllable structure changes

Recipes for changes that alter the shape of syllables: losing vowels, inserting them, and simplifying consonant clusters.

## How the sound changer sees syllables

Rules work on strings of sounds, but every sound also knows its place in the syllable, worked out from the vowels each time a word changes:

- every vowel is the **nucleus** of a syllable;
- between two vowels, the last consonant (or an obstruent followed by a liquid or glide) begins the next syllable, the **onset**; the rest end the syllable before, the **coda**;
- consonants before the first vowel are an onset; consonants after the last vowel are a coda.

| Word | Syllables |
|---|---|
| pasta | pas.ta |
| patra | pa.tra |
| akta | ak.ta |
| strand | strand |

Consonants are `[+coda]` (class `CODA`) or `[-coda]` (class `ONSET`); vowels are `[+closed]` (class `CLOSED`) or `[-closed]` (class `OPEN`) depending on whether a coda follows them. Because the division is recalculated after every rule, deleting a vowel **resyllabifies** the word automatically (see the last recipe).

## Syncope: deleting medial vowels

**Goal.** Delete vowels inside the word between single consonants.

**Background.** **Syncope** affects weak vowels between consonants, typically unstressed ones next to the stressed syllable: Latin *calidus* > *caldus* > Italian *caldo*; *oculus* > *oclus* > *occhio*.

**Rule.**

```
stress first
UNSTRESSED > 0 / VC_CV @ltr
```

| Input | Output |
|---|---|
| kalidus | ˈkaldus |
| okulus | ˈoklus |
| patakama | ˈpatkama |

**How it works.** `VC_CV`: a vowel between single consonants, each with a vowel on its far side, so a cluster never grows beyond two consonants. `UNSTRESSED` limits it to unstressed vowels. `@ltr` applies the rule from left to right, each deletion seen by the next match: in *patakama*, losing the second a leaves *patkama*, where the third a is no longer between single consonants and survives. That alternating pattern is typical of syncope.

**Mistakes.** Without `@ltr`, every match is found in the original word and all are deleted at once, giving *patkma*, a cluster of three. Without `UNSTRESSED`, stressed vowels are lost too.

**Variations.** Syncope of only one particular vowel: `ə > 0 / VC_CV`. In words without marked stress, put a `stress` line first (chapter 14).

**See also.** [Stress-conditioned deletion](cb-stress#stress-conditioned-deletion).

## Apocope: deleting final vowels

**Goal.** Delete unstressed final vowels.

**Background.** **Apocope** removed final vowels in Old French (*murum* > *mur*), Catalan and many others. It usually spares a vowel needed to support a cluster: French kept *-e* after a cluster (*patrem* > *père*).

**Rule.**

```
stress penult
UNSTRESSED > 0 / VC_#
```

| Input | Output |
|---|---|
| muru | ˈmur |
| patre | ˈpatre |
| ka | ˈka |

**How it works.** `VC_#`: a final vowel after a single consonant, itself after a vowel. In *patre* the vowel follows a cluster, so it stays (it would leave *patr*). *ka* has one syllable, which is stressed.

**Variations.** Every final vowel: `V > 0 / _#`. Only one vowel: `ə > 0 / _#`.

## Aphaeresis: deleting initial sounds

**Goal.** Delete an initial unstressed vowel.

**Background.** **Aphaeresis** is the loss of a word-initial sound, usually an unstressed vowel: Latin *ecclesia* > Old French and English *-glise*, Greek *eleēmosynē* > English *alms*; English *(a)mend*, *(e)squire*.

**Rule.**

```
stress penult
UNSTRESSED > 0 / #_C
```

| Input | Output |
|---|---|
| eskwira | ˈskwira |
| amenda | ˈmenda |
| aːna | ˈaːna |

**How it works.** `#_C`: at the start of the word, before a consonant. *aːna* is stressed on its first vowel.

**Variations.** Initial consonant loss is aphaeresis too: `h > 0 / #_`, or the loss of k before n in English *knee*: `k > 0 / #_n`.

## Epenthesis: inserting sounds

**Goal.** Insert a vowel to break up a final cluster.

**Background.** **Epenthesis** inserts a sound inside the word, most often a vowel that splits a cluster the language doesn’t allow (Old English *ofn* > *oven*, Hindi *iskūl* from English *school*), or a consonant between two others (see [Consonant insertion](cb-consonants#consonant-insertion)).

**Rule.**

```
0 > ə / C_[+sonorant, -syllabic]#
```

| Input | Output |
|---|---|
| ofn | ofən |
| setl | setəl |
| kast | kast |

**How it works.** A vowel is inserted between a consonant and a final sonorant consonant: the clusters *fn*, *tl* are broken, but *st* (an obstruent cluster) is left.

**Variations.** Every final cluster: `0 > ə / C_C#`. Between any two consonants: `0 > ə / C_C`.

## Prothesis: inserting initial sounds

**Goal.** Insert a vowel before an initial s and a consonant.

**Background.** **Prothesis** adds a sound at the start of the word. Western Romance added *e-* before initial *s* + consonant: Latin *schola*, *stella*, *spatha* > Spanish *escuela*, *estrella*, *espada*.

**Rule.**

```
0 > e / #_sC
```

| Input | Output |
|---|---|
| skola | eskola |
| stella | estella |
| sala | sala |

**How it works.** `#_sC`: at the start of the word, before s and a consonant.

**Variations.** A glottal stop before an initial vowel (as in German): `0 > ʔ / #_V`.

## Cluster simplification

**Goal.** Reduce consonant clusters.

**Background.** Clusters are simplified by losing one member, most often the one in the weakest position: the middle of three (English *castle* [ˈkɑːsl̩], *often*), or a final stop after a fricative or nasal (*last* > [lɑːs] in many dialects; *lamb*).

**Rule.**

```
t > 0 / s_C
[+plosive, +voice] > 0 / N_#
```

| Input | Output |
|---|---|
| kastle | kasle |
| lamb | lam |
| kast | kast |

**How it works.** The first rule drops t between s and a consonant; the second drops a voiced stop after a final nasal.

**Variations.** The first of any two final consonants: `C > 0 / _C#`. The second: `C > 0 / C_#`. A general three-consonant reduction: `C > 0 / C_C`.

## Coda deletion

**Goal.** Delete every consonant at the end of a syllable, creating open syllables.

**Background.** Many languages have lost codas entirely: Classical Chinese final stops were lost in Mandarin; Proto-Slavic eliminated closed syllables (the “law of open syllables”).

**Rule.**

```
CODA > 0
```

| Input | Output |
|---|---|
| pasta | pata |
| pat | pa |
| patra | patra |

**How it works.** `CODA` is every consonant at the end of a syllable. In *patra*, t and r together begin the second syllable (*pa.tra*), so neither is a coda.

**Variations.** Only obstruent codas: `[+obstruent, +coda] > 0`. Only word-final ones: `C > 0 / _#`. Replace instead of delete, to keep the syllable weight: see [Compensatory lengthening](cb-other-processes#compensatory-lengthening).

## Onset simplification

**Goal.** Simplify initial clusters.

**Background.** Initial clusters are simplified by dropping one member: Old English *hring*, *cnāwan* > *ring*, *know*; Latin *planus* > Italian *piano*, where the liquid became a glide.

**Rule.**

```
[+liquid] > j / #[+plosive]_
```

| Input | Output |
|---|---|
| planu | pjanu |
| klave | kjave |
| lana | lana |

**How it works.** A liquid after an initial plosive becomes j. To delete it instead, write `0` after the arrow.

**Variations.** Drop the first of two initial consonants: `C > 0 / #_C` (*knee*, *gnaw*).

## Resyllabification

**Goal.** Let a change in one place alter syllable structure, and have later rules see the new structure.

**Background.** When a vowel is lost, the consonants around it rearrange into new syllables. In *ka.bi.da*, b begins a syllable; after syncope it ends one (*kab.da*), and a language with syllable-final devoicing then devoices it.

**Rule.**

```
V > 0 / VC_CV
[+obstruent, +coda] > [-voice]
```

| Input | Output |
|---|---|
| kabida | kapda |
| kabda | kapda |
| kaba | kaba |

**How it works.** Syllables are recalculated after every rule. After the first rule, *kabda* has b in a coda, so the second rule devoices it. In *kaba* b is still an onset.

**Limits.** The syllable division always follows the onset rule described at the top of this chapter; it can’t be changed per language. Syllable breaks written in words (*pa.ta*) are kept in the output, but they don’t change the division the features use, and a rule can’t delete them (`. > 0` does nothing). To remove them from the spelling, add `write . > 0`.
