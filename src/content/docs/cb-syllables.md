# 7. Syllable structure changes

Many sound changes alter the shape of syllables: vowels are lost or inserted, clusters are simplified, codas disappear. This chapter describes how the sound changer represents syllables and gives recipes for the principal changes.

## Syllable structure

A syllable consists of a **nucleus**, normally a vowel, optionally preceded by an **onset** and followed by a **coda**. A syllable without a coda is **open**; one with a coda is **closed**.

The sound changer divides each word into syllables from its vowels, and repeats the division after every rule:

- every vowel (or syllabic consonant) is a nucleus;
- consonants before the first vowel form the first onset, and consonants after the last vowel form the last coda;
- between two vowels, the last consonant begins the next syllable, or the last two if they are an obstruent followed by a liquid or glide (*pa.tra*, *a.kwa*); the remaining consonants close the preceding syllable.

| Word | Syllables | Codas |
|---|---|---|
| *pasta* | pas.ta | s |
| *patra* | pa.tra | none: *tr* is a permissible onset |
| *akta* | ak.ta | k |
| *strand* | strand | n, d |

Each consonant carries the feature [coda] (class `CODA` or `ONSET`), and each vowel carries [closed] (class `CLOSED` or `OPEN`). Because the division is repeated after every rule, a change that deletes or inserts a sound automatically **resyllabifies** the word for the rules that follow.

## Syncope

**Overview.** Loss of a vowel within a word.

**Linguistic explanation.** **Syncope** affects weak vowels between consonants, especially unstressed vowels adjacent to the stressed syllable, which are the shortest in the word. Loss is typically limited to positions where the resulting cluster is pronounceable, and it often applies to every other syllable, because the loss of one vowel strengthens its neighbour.

**Example.** Latin *calidus* > *caldus* > Italian *caldo* ‘hot’; *oculus* > *oclus* > *occhio* ‘eye’.

**Implementation.**

```
stress first
UNSTRESSED > 0 / VC_CV @ltr
```

`VC_CV` requires a single consonant on each side of the target, with a vowel beyond each, so that no cluster longer than two consonants can arise. `UNSTRESSED` restricts the change to vowels without stress. `@ltr` applies the rule from left to right, with each deletion visible to the next match.

**Worked example.**

| Input | Output | |
|---|---|---|
| *kalidus* | *ˈkaldus* | i is unstressed and stands between single consonants |
| *okulus* | *ˈoklus* | u is lost in the same position |
| *patakama* | *ˈpatkama* | the second a is lost; the third then stands after the cluster *tk* and survives |

Without `@ltr`, every match is identified in the original word and all are applied together, giving *patkma* with a cluster of three consonants. `@ltr` produces the alternating pattern characteristic of syncope.

**Variations.** Syncope of one particular vowel: `ə > 0 / VC_CV`. Syncope of the vowel immediately after the stressed syllable only: [Stress-conditioned deletion](cb-stress#stress-conditioned-deletion).

## Apocope

**Overview.** Loss of a word-final vowel.

**Linguistic explanation.** Final unstressed vowels are weak and frequently lost. The loss often spares vowels after a cluster, which would otherwise be left word-final, and such vowels may survive as schwa.

**Example.** Latin *murum* > French *mur*; but *patrem* > *père*, where *-e* survived after the cluster *tr*.

**Implementation.**

```
stress penult
UNSTRESSED > 0 / VC_#
```

`VC_#` requires a single consonant before the final vowel.

**Worked example.**

| Input | Output | |
|---|---|---|
| *muru* | *ˈmur* | final u follows the single consonant r |
| *patre* | *ˈpatre* | final e follows the cluster *tr* |
| *ka* | *ˈka* | the only vowel is stressed |

**Variations.** Loss of every final vowel: `V > 0 / _#`.

## Aphaeresis

**Overview.** Loss of a word-initial sound.

**Example.** Greek *eleēmosynē* > English *alms*; English *(e)squire*, *(a)mend*; Old English *cnāwan* > *know* [n].

**Implementation.** Loss of an initial unstressed vowel before a consonant:

```
stress penult
UNSTRESSED > 0 / #_C
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *eskwira* | *ˈskwira* | initial e is unstressed |
| *amenda* | *ˈmenda* | initial a is unstressed |
| *aːna* | *ˈaːna* | initial aː is stressed |

**Variations.** Loss of initial consonants: `h > 0 / #_`; `k > 0 / #_n` (*know*).

## Epenthesis

**Overview.** Insertion of a sound within a word, usually a vowel that breaks up a cluster.

**Linguistic explanation.** Epenthetic vowels repair clusters that violate a language’s phonotactics. They are typically short and central (schwa) or high, and they appear between consonants of rising sonority at the end of a word, where a syllabic sonorant would otherwise be needed.

**Example.** Old English *ofn* > *oven*, *setl* > *settle*; Hindi *iskūl* from English *school*.

**Implementation.** `0` before the arrow denotes insertion. The environment places the vowel between a consonant and a final sonorant consonant:

```
0 > ə / C_[+sonorant, -syllabic]#
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *ofn* | *ofən* | f and final n are separated |
| *setl* | *setəl* | t and final l are separated |
| *kast* | *kast* | t is an obstruent, not a sonorant |

**Variations.** Every final cluster: `0 > ə / C_C#`. Every cluster: `0 > ə / C_C`. Consonant epenthesis: [Insertion](cb-consonants#insertion).

## Prothesis

**Overview.** Insertion of a sound at the start of a word.

**Example.** Western Romance inserted *e-* before initial *s* + consonant: Latin *schola*, *stella*, *spatha* > Spanish *escuela*, *estrella*, *espada*.

**Implementation.**

```
0 > e / #_sC
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *skola* | *eskola* | s + consonant at the start of the word |
| *stella* | *estella* | the same |
| *sala* | *sala* | s is followed by a vowel |

**Variations.** A glottal stop before initial vowels: `0 > ʔ / #_V`.

## Cluster simplification

**Overview.** One member of a consonant cluster is lost.

**Linguistic explanation.** Clusters are simplified by losing the member in the weakest position: the middle of three consonants, or a stop after a homorganic nasal or a fricative at the end of a word.

**Example.** English *castle* [ˈkɑːsl̩], *often* (t lost between s/f and a consonant); *lamb*, *climb* (final b lost after m).

**Implementation.**

```
t > 0 / s_C
[+plosive, +voice] > 0 / N_#
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *kastle* | *kasle* | t between s and l is lost |
| *lamb* | *lam* | final b after m is lost |
| *kast* | *kast* | t is final, not between consonants |

**Variations.** The first of any two final consonants: `C > 0 / _C#`. The second: `C > 0 / C_#`. The middle of any three: `C > 0 / C_C`.

## Coda deletion

**Overview.** Every syllable-final consonant is lost, so that all syllables become open.

**Example.** Proto-Slavic eliminated closed syllables (the “law of open syllables”); Middle Chinese final stops were lost in Mandarin.

**Implementation.**

```
CODA > 0
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *pasta* | *pata* | s closes the first syllable |
| *pat* | *pa* | final t is a coda |
| *patra* | *patra* | t and r form the onset of the second syllable |

**Variations.** Obstruent codas only: `[+obstruent, +coda] > 0`. Word-final codas only: `C > 0 / _#`. Loss with lengthening of the preceding vowel: [Compensatory lengthening](cb-other-processes#compensatory-lengthening).

## Onset simplification

**Overview.** An initial cluster loses or weakens one member.

**Example.** Latin *planus*, *clavis* > Italian *piano*, *chiave*: the liquid after an initial stop became j.

**Implementation.**

```
[+liquid] > j / #[+plosive]_
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *planu* | *pjanu* | l follows an initial plosive |
| *klave* | *kjave* | l follows initial k |
| *lana* | *lana* | l is itself initial |

**Variations.** Loss of the first consonant of an initial cluster: `C > 0 / #_C` (*knee*, *gnaw*).

## Resyllabification

**Overview.** A change in one part of a word alters its syllable structure, and later changes apply to the new structure.

**Linguistic explanation.** When a vowel is lost, the consonants on either side are regrouped into new syllables. A consonant that formerly began a syllable may now end one, and becomes subject to coda processes.

**Implementation.** Syllable structure is recalculated after every rule, so no special notation is needed:

```
V > 0 / VC_CV
[+obstruent, +coda] > [-voice]
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *kabida* | *kapda* | syncope gives *kab.da*; b is now a coda and devoices |
| *kaba* | *kaba* | b remains an onset (*ka.ba*) |

**Limitations.** The syllable division always follows the onset principle described at the start of this chapter; it cannot be adjusted for languages that divide clusters differently (for example, *a.kta* rather than *ak.ta*). Syllable boundaries written in the input (*pa.ta*) are preserved in the output, and rules may refer to them, but they do not alter the division used by the syllable features, and they cannot themselves be deleted by a rule; `write . > 0` removes them from the spelled form.
