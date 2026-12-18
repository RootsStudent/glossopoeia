# 9. Dissimilation

**Dissimilation** is a change by which a sound becomes less similar to another sound nearby. Where assimilation reduces articulatory effort, dissimilation reduces the difficulty of producing, or perceiving, the same complex articulation twice in close succession. It typically affects segments with marked properties (liquids, aspirates, nasals, labials) and usually operates **at a distance**, across one or more syllables.

Dissimilation is more often **sporadic** than assimilation: it affects some words and not others. Where it is regular, it is expressed like any other conditioned change, with `…` (any intervening material) or an explicit pattern reaching from target to trigger.

## Liquid dissimilation

**Overview.** One of two identical liquids in a word changes into the other liquid.

**Linguistic explanation.** Sequences of two /r/ or two /l/ in neighbouring syllables are articulatorily and perceptually costly, and one of them is often replaced by the other liquid, which shares its sonority and manner but not its tongue configuration.

**Example.** The Latin adjectival suffix *-alis* appears as *-aris* after a stem containing *l*: *lunaris* ‘lunar’, *militaris* ‘military’, but *natalis* ‘natal’. Spanish *árbol* from Latin *arbor* shows the reverse change, *r…r* > *r…l*.

**Implementation.**

```
l > r / l…_
```

`l…_` is satisfied when an *l* occurs anywhere earlier in the word. The first *l* of a word can never be a target, since nothing precedes it.

**Worked example.**

| Input | Output | |
|---|---|---|
| *lunalis* | *lunaris* | the suffix l follows the l of the stem |
| *militalis* | *militaris* | the same |
| *natalis* | *natalis* | the word contains only one l |

**Variations.** *r…r* > *r…l*: `r > l / r…_` (*arbor* > *arbol*). **Anticipatory** dissimilation, in which the first of the two liquids changes: `r > l / _…r` (Latin *peregrinus* > Italian *pellegrino*).

## Dissimilation of aspiration: Grassmann’s law

**Overview.** The first of two aspirated stops in a word loses its aspiration.

**Linguistic explanation.** Aspiration is a salient laryngeal gesture. When two aspirates occur in successive syllables, the first is deaspirated. Grassmann’s law operated independently in Sanskrit and Greek, and is a standard example of regular dissimilation.

**Example.** Greek *thrix* ‘hair’, genitive *trikhos* (from *\*thrikhos*); Sanskrit reduplicated perfect *ba-bhūva* (from *\*bha-bhūva*).

**Implementation.** `[+spread]` is aspiration (spread glottis). The target is an aspirated obstruent with another aspirate anywhere later in the word:

```
[+obstruent, +spread] > [-spread] / _…[+obstruent, +spread]
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *tʰrikʰos* | *trikʰos* | tʰ precedes kʰ and is deaspirated |
| *bʰabʰuːva* | *babʰuːva* | the first bʰ precedes bʰ |
| *tʰriks* | *tʰriks* | no aspirate follows tʰ |

The trigger is restricted to obstruents because /h/ is also [+spread]; without the restriction a word such as *tʰaha* would be affected.

## Vowel dissimilation

**Overview.** One of two identical vowels in successive syllables changes its quality.

**Example.** Latin *vīcīnus* ‘neighbour’ > Spanish *vecino*, French *voisin*: the first of two *i*’s was lowered.

**Implementation.**

```
i > e / _C*i
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *vikinus* | *vekinus* | the first i precedes another i in the next syllable |
| *finis* | *fenis* | the same |
| *fines* | *fines* | the next vowel is e |

**Variations.** Any two high vowels: `[+syllabic, +high] > [-high] / _C*[+syllabic, +high]`.

## Nasal dissimilation across syllables

**Overview.** A nasal loses its nasality when a nasal occurs in the preceding syllable.

**Linguistic explanation.** In several Bantu languages, **Meinhof’s rule** affects a nasal followed by a voiced stop when the next syllable also contains a nasal. A simplified constructed version is used here: a nasal consonant becomes the oral stop at the same place when the preceding syllable begins with a nasal.

**Implementation.** The scope of the trigger determines the result, and two formulations illustrate the difference. In the first, `N…_` allows the trigger anywhere earlier in the word:

```
[+nasal, -syllabic] > [-nasal, -sonorant] / N…_
```

| Input | Output | |
|---|---|---|
| *manana* | *madada* | both n’s have a nasal earlier in the word |
| *nima* | *niba* | m follows n |
| *kana* | *kana* | only one nasal |

In the second, the trigger must be in the immediately preceding syllable (`N V _`), and `@ltr` applies the rule from left to right so that each change is visible to the next match:

```
[+nasal, -syllabic] > [-nasal, -sonorant] / N V _ @ltr
```

| Input | Output | |
|---|---|---|
| *manana* | *madana* | the first n follows *ma* and becomes d; the second n now follows *da* and is unaffected |
| *kanamana* | *kanabana* | m follows *na*; the following n then follows *ba* |
| *nima* | *niba* | m follows *ni* |

The second formulation yields the alternating pattern typical of distant dissimilation. `[-nasal, -sonorant]` produces the oral stop at the nasal’s place (n > d, m > b): nasals are sonorants, and a stop must be [−sonorant].

## Avoidance of repeated place: the OCP

**Overview.** Two consonants with the same place of articulation are avoided within a root; historically, one of them shifts.

**Linguistic explanation.** The **Obligatory Contour Principle** (OCP) disfavours adjacent identical features, and in many languages it extends to consonants separated by vowels within a root. Semitic roots avoid two labials (no *\*b-m-f*); Proto-Indo-European roots avoid two plain voiced stops.

**Implementation.** A constructed change that repairs such sequences by moving the second labial to the alveolar place:

```
[+bilabial] > [+alveolar] / [+bilabial]…_
```

**Worked example.**

| Input | Output | |
|---|---|---|
| *paba* | *pada* | b follows the labial p and becomes d |
| *mapa* | *mata* | p follows m and becomes t |
| *pata* | *pata* | t is not bilabial |

**Limitations.** The sound changer applies changes; it does not enforce static constraints. A restriction such as the OCP is represented by the change that repairs its violations. Constraining the shape of newly created words is the task of the [word generator](word-generator).
