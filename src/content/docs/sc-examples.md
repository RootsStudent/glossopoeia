# Example sets

Three collections of sound changes that show the notation at work, from single substitutions to functions with parameters. They are not languages: each example is a small, self-contained process. Open **Examples** below the editor to load a set; its words appear under **Test words**, each checked against the result given here. Every example below is run by Glossopoeia’s tests, so the results shown are exactly what the sound changer produces.

## Basic

Single sounds changing into others, voicing and devoicing, vowel changes, changes at the end of a word, and simple assimilation.

### Simple substitution

One sound replaces another everywhere it occurs. Historically, Proto-Indo-European *p became f in Germanic (Latin pater, English father).

```
p > f
```

| Input | Output |
|---|---|
| pater | fater |
| ped | fed |

**Why:** There is no environment, so every p becomes f.

### Intervocalic voicing

Voiceless stops become voiced between vowels, as in Latin to Spanish (lacum > lago, vitam > vida).

```
p > b / V_V
t > d / V_V
k > g / V_V
```

| Input | Output |
|---|---|
| lakus | lagus |
| vita | vida |
| kapa | kaba |

**Why:** V is the built-in class of vowels. Only stops with a vowel on both sides change: the k of kapa is at the start of the word, so it stays.

### Final devoicing

Voiced obstruents lose their voicing at the end of a word, as in German (Rad is pronounced [ʁaːt]) and Russian.

```
[-sonorant, +voice] > [-voice] / _#
```

| Input | Output |
|---|---|
| rad | rat |
| taɡ | tak |
| hauz | haus |
| rade | rade |

**Why:** # is the edge of the word, so _# means “at the end”. [-sonorant, +voice] matches every voiced obstruent; [-voice] changes only the voicing, so d becomes t, g becomes k and z becomes s, keeping their place and manner.

### Vowel raising

A mid vowel rises to a high vowel at the end of a word, as in many Romance and Slavic varieties.

```
e > i / _#
o > u / _#
```

| Input | Output |
|---|---|
| kane | kani |
| lupo | lupu |
| meso | mesu |

**Why:** Each rule changes one vowel in one place. Vowels inside the word are not at the edge, so the e of meso stays.

### Final vowel loss (apocope)

An unstressed vowel at the end of the word is lost, as in Old French (Latin muru > mur).

```
V > 0 / C_#
```

| Input | Output |
|---|---|
| muru | mur |
| kasa | kas |
| mia | mia |

**Why:** 0 after the arrow deletes the target. The rule needs a consonant before the vowel, so mia (vowel after vowel) keeps its a.

### Nasal assimilation

A nasal takes the place of articulation of the stop after it: Latin in- + possibilis > impossibilis, and n before k is ŋ in most languages.

```
n > m / _{p b}
n > ŋ / _{k g}
```

| Input | Output |
|---|---|
| inpos | impos |
| anka | aŋka |
| anta | anta |

**Why:** {p b} means “p or b”. The second rule handles velars. Before t, n is already in the same place, so nothing changes.

## Intermediate

Feature-based rules, natural classes of your own, several environments, nasal assimilation by features, palatalization, lenition, vowel reduction, deletion, insertion, rule order, variables, compensatory lengthening, metathesis, diacritics and stress.

### Voicing by features

One rule voices every voiceless obstruent between vowels, keeping its place and manner.

```
let VOICELESS = [-voice, -sonorant]

VOICELESS > [+voice] / V_V
```

| Input | Output |
|---|---|
| apata | abada |
| asa | aza |
| afa | ava |
| aka | aga |

**Why:** VOICELESS is a variable holding the matrix [-voice, -sonorant]. Changing [+voice] keeps everything else, so p → b, t → d, s → z, f → v, k → g.

### Lenition chain

Between vowels, voiceless stops become voiced and voiced stops become fricatives, a common two-step weakening (Western Romance, Celtic).

```
// 1. voicing
[-voice, -continuant, -sonorant] > [+voice] / V_V
// 2. spirantization
[+voice, -continuant, -sonorant] > [+continuant] / V_V
```

| Input | Output |
|---|---|
| apa | aβa |
| aba | aβa |
| ata | aða |
| aka | aɣa |

**Why:** Rule order matters: the first rule turns p into b, then the second turns every b, old and new, into β. Swap the two lines and apa would stop at aba.

### Nasal place assimilation by agreement

A nasal copies the place of the following consonant. = before a feature means “the same value as the other sound”: [=labial] after the arrow takes the value of [labial] from the consonant matched by [=labial] in the environment.

```
[+nasal, -syllabic] > [=labial, =coronal, =dorsal, =anterior, =distributed] / _[-syllabic, -sonorant, =labial, =coronal, =dorsal, =anterior, =distributed]
```

| Input | Output |
|---|---|
| anpa | ampa |
| amka | aŋka |
| amta | anta |
| anʃa | an̠ʃa |

**Why:** Each =feature takes its value from the following obstruent and copies it onto the nasal; a value the obstruent leaves unspecified (p has no [anterior]) is left unspecified on the nasal too. [=place] is a shorter way to agree in every place feature at once. Before ʃ the nasal becomes postalveolar; IPA has no letter for that, so it is written n̠, n with the retraction mark.

### Palatalization

Velar stops become postalveolar affricates before front vowels, as in Old English (cīese > cheese) and Italian (cena [t͡ʃena]).

```
class FrontV = [+syllabic, +front]

k > t͡ʃ / _FrontV
g > d͡ʒ / _FrontV
```

| Input | Output |
|---|---|
| kena | t͡ʃena |
| gelu | d͡ʒelu |
| kasa | kasa |
| kyr | t͡ʃyr |

**Why:** FrontV is a natural class of your own, defined by features, so it includes every front vowel (e, i, y, ø …). Before a (not front) the k stays. Affricates are written with a tie bar (t͡ʃ) so they count as one sound.

### Vowel reduction and syncope

Vowels in the middle of a word between single consonants are lost (Latin calidus > caldo), and the remaining final vowels reduce to schwa.

```
V > 0 / VC_CV
[+syllabic, -long] > ə / C_#
```

| Input | Output |
|---|---|
| kalida | kaldə |
| anima | anmə |
| tela | telə |

**Why:** The first rule needs a vowel, consonant, the target vowel, consonant and vowel, so only the middle vowel of three-syllable words goes. The second rule then reduces a short final vowel after a consonant to ə.

### Insertion (prothesis and epenthesis)

Spanish adds e before s + consonant at the start of a word (scola > escuela); many languages break up clusters with a vowel.

```
0 > e / #_sC
0 > ə / C_C#
```

| Input | Output |
|---|---|
| skola | eskola |
| stella | estella |
| film | filəm |
| sola | sola |

**Why:** 0 before the arrow means insertion: the new sound goes where _ is. In the second rule, a vowel is inserted between two consonants at the end of a word.

### Several environments and an exception

A change that happens in more than one context, except in one.

```
s > h / #_, V_V unless _i
```

| Input | Output |
|---|---|
| sapa | hapa |
| asa | aha |
| asi | asi |
| kas | kas |

**Why:** Environments after / are separated by commas: s becomes h at the start of a word or between vowels, but not before i. Word-final s is in neither environment.

### Compensatory lengthening

A consonant is lost before another and the vowel lengthens to keep the syllable’s weight, as in Latin *nisdos > nīdus.

```
V s > 1[+long] / _C
```

| Input | Output |
|---|---|
| nisdos | niːdos |
| kasta | kaːta |
| asa | asa |

**Why:** The target is two parts, a vowel and s. After the arrow, 1 refers to the first part (the vowel) and [+long] adds length, written ː; s, not mentioned, is dropped.

### Metathesis

Two neighbouring sounds swap places, as in Old English brid > bird.

```
r V > 2 1 / C_C
```

| Input | Output |
|---|---|
| brid | bird |
| kras | kars |
| ara | ara |

**Why:** Numbers after the arrow refer to the target’s parts in order: 2 1 writes them reversed. The environment C_C limits it to r + vowel between consonants.

### Several diacritics

Feature changes add and keep diacritics: an aspirated stop that voices stays aspirated (breathy), and a nasalized vowel that lengthens stays nasal.

```
[-voice, -continuant, +spread] > [+voice] / V_V
V[+nasal] > [+long] / _#
```

| Input | Output |
|---|---|
| apʰa | abʰa |
| atʰã | adʰãː |
| kʷã | kʷãː |

**Why:** Only the feature named in the change is altered. pʰ keeps its aspiration (ʰ) when it voices; ã keeps its nasality (̃) and gains length (ː). The labialized kʷ is untouched.

### Stress and vowel reduction

Stress is placed on the next-to-last syllable of every word; then unstressed vowels weaken, as in many Romance and Slavic varieties, while stressed ones lengthen.

```
stress penult
UNSTRESSED > ə / _#
STRESSED > [+long] / _C*V
```

| Input | Output |
|---|---|
| pataka | paˈtaːkə |
| kasa | ˈkaːsə |
| mirelo | miˈreːlə |

**Why:** stress penult writes ˈ before the next-to-last syllable of each word. UNSTRESSED and STRESSED are built-in classes of vowels in unstressed and stressed syllables. The first change weakens a final unstressed vowel to ə; the second lengthens a stressed vowel followed by another syllable.

### Weight-sensitive stress

Latin stresses the next-to-last syllable if it is heavy (a long vowel, a diphthong, or a closed syllable) and the one before it otherwise. Long words also get secondary stress on every second syllable before the main one.

```
weight coda
stress penult if heavy else antepenult
stress secondary alternate left
```

| Input | Output |
|---|---|
| amiːkus | aˈmiːkus |
| dominus | ˈdominus |
| fenestra | feˈnestra |
| kantaːbamus | kanˈtaːbamus |
| imperaːtoːrem | imˌperaːˈtoːrem |

**Why:** weight coda makes closed syllables heavy as well as long vowels, so the nes of fenestra counts. The stress line tries the penult if heavy, and otherwise takes the antepenult. The last line puts ˌ on every second syllable counting leftward from the main stress.

## Advanced

Whole historical processes: ordered rule interactions conditioned by stress, chain shifts, functions called with lists, place assimilation by agreement, nasal vowels from lost nasals, and two-feature vowel harmony.

### Grimm’s and Verner’s laws

The consonant shifts from Proto-Indo-European to Proto-Germanic. Grimm’s law is a chain of three shifts (voiceless stops to fricatives, voiced stops to voiceless, breathy-voiced stops to voiced fricatives). Verner’s law then voices the new fricatives unless the vowel before them was stressed, which is why English has *father* but *brother*. Only afterwards does Germanic move stress to the first syllable, erasing the conditioning stress.

```
== Grimm’s law ==
// voiceless stops become fricatives, except after s
[-sonorant, -continuant, -delayed, -voice] > [+continuant] unless s_
// plain voiced stops become voiceless
[-sonorant, -continuant, +voice, -spread] > [-voice]
// breathy-voiced stops become voiced fricatives
[-sonorant, -continuant, +voice, +spread] > [+continuant, -spread]

== Verner’s law ==
// voiceless fricatives voice after an unstressed vowel
[-sonorant, +continuant, -voice] > [+voice] / UNSTRESSED_

== Stress shift ==
stress first
```

| Input | Output |
|---|---|
| pəˈteːr | ˈɸəðeːr |
| ˈbʰraːteːr | ˈβraːθeːr |
| ˈspekjoː | ˈspexjoː |
| ˈdekm̩ | ˈtexm̩ |
| ˈgʰostis | ˈɣostiz |

**Why:** Order is everything. The three Grimm rules run in sequence, so p becomes ɸ before b becomes p, and the new p is not turned into a fricative (counterfeeding). Verner’s law reads the old stress: in pəˈteːr the t, now θ, follows unstressed ə and voices to ð; in ˈbʰraːteːr it follows stressed aː and stays θ. The final line moves stress to the first syllable only after Verner’s law has used it. unless s_ keeps sp st sk intact, and the s of ˈgʰostis voices to z under Verner’s law.

### Latin vowels to Old Spanish

Classical Latin length becomes vowel quality; the new open-mid vowels break into diphthongs in stressed syllables (petra > piedra, focus > fuego) and close up elsewhere; then stops voice between vowels, and final -m is lost.

```
== Latin stress ==
// the penult if heavy, else the antepenult
weight coda
stress penult if heavy else antepenult

== Vowel quality ==
// length becomes quality, all at once
{iː i eː e aː o oː u uː} > {i e e ɛ a ɔ o o u}

== Diphthongization ==
// open-mid vowels break when stressed, and close up elsewhere
{ɛ ɔ} > {je we} / ˈC*_
{ɛ ɔ} > {e o}

== Consonants ==
[-voice, -continuant, -sonorant] > [+voice] / V_(L)V
m > 0 / _#
u > o / _#
w > b / #_
```

| Input | Output |
|---|---|
| petram | ˈpjedra |
| fokum | ˈfwego |
| portam | ˈpwerta |
| muːrum | ˈmuro |
| wiːtam | ˈbida |
| lakum | ˈlago |
| amiːkum | aˈmigo |
| mariːtum | maˈrido |

**Why:** Stress is placed first, while vowel length still decides it: amiːkum is stressed on its long penult, petram on its first syllable. The vowel-quality rule is one simultaneous mapping, so short e becomes ɛ while long eː becomes e without the two colliding. ˈC*_ finds the vowel of the stressed syllable. (L) lets the stop voice before a liquid too: petram > pjedra. Final u lowers to o only after -m has gone, so -um ends as -o.

### A lenition chain from one function call

A function called with lists runs once per item. Listing the steps of a lenition hierarchy from the weakest end makes a drag chain: each class moves into the place the one before it has just left.

```
func weaken(%sounds, %change):
    %sounds > %change / V_V

// weakest first: voiced fricatives are lost, voiced stops become fricatives, voiceless stops voice
weaken({[+voice, +continuant, -sonorant], [+voice, -continuant, -sonorant], [-voice, -continuant, -sonorant]}, {0, [+continuant], [+voice]})
```

| Input | Output |
|---|---|
| aβa | aa |
| aða | aa |
| aba | aβa |
| apa | aba |
| ata | ada |

**Why:** The call runs weaken three times, pairing the two lists item by item: first fricatives between vowels are deleted, then voiced stops spirantize, then voiceless stops voice. Each sound moves one step. Listed the other way round, apa would go all the way from p to b to β to nothing.

### Nasal vowels

How French-like nasal vowels arise: a nasal assimilates in place to the following stop, the vowel before a nasal that is not followed by a vowel is nasalized, the nasal consonant is lost, and nasal vowels lower.

```
== Assimilation ==
[+nasal, -syllabic] > [=labial, =coronal, =dorsal] / _[-syllabic, -sonorant, =labial, =coronal, =dorsal]

== Nasal vowels ==
V > [+nasal] / _N!V, _N#
N > 0 / V[+nasal]_

== Lowering ==
[+syllabic, +nasal, -low] > [-high, -tense]
```

| Input | Output |
|---|---|
| bon | bɔ̃ |
| bona | bona |
| vin | vɛ̃ |
| kampo | kãpo |
| unda | ɔ̃da |

**Why:** The nasalization rule has two environments: before a nasal and a non-vowel (!V), and before a final nasal; in bona the nasal is followed by a vowel, so nothing happens. The deletion rule only removes a nasal after a nasal vowel, so the two rules must apply in this order. Lowering changes only height and tenseness, keeping backness, rounding and nasality: õ > ɔ̃, ĩ > ɛ̃, ũ > ɔ̃.

### Vowel harmony in backness and rounding

Turkish-style harmony: high suffix vowels copy both the backness and the rounding of the vowel before them, across any consonants, and the change spreads from left to right through every suffix.

```
[+syllabic, +high] > [x=back, x!front, =round] / [+syllabic, x=back, =round] C* _ @ltr
```

| Input | Output |
|---|---|
| evlir | evlir |
| kɯzlir | kɯzlɯr |
| kuzlir | kuzlur |
| gøzlir | gøzlyr |
| kuzlirdir | kuzlurdur |

**Why:** Two independent agreements: =round copies rounding, and the named variable x links backness to frontness: x=back copies the trigger’s backness, and x!front gives front the opposite value. C* skips the consonants between vowels. @ltr applies the rule one vowel at a time from the left, so in kuzlirdir the first suffix vowel becomes u and then conditions the second.

### The Great Vowel Shift

English long vowels each rose one step between Middle and Early Modern English, and the high vowels became diphthongs. Written as a drag chain, the order of the rules is the history of the shift.

```
== Middle English ==
// high vowels diphthongize first, making room
{iː uː} > {əi əu}
{eː oː} > {iː uː}
{ɛː ɔː} > {eː oː}
aː > ɛː

== Early Modern English ==
{əi əu} > {ai au}
ɛː > eː
```

| Input | Output |
|---|---|
| biːtə | baitə |
| huːs | haus |
| meːt | miːt |
| mɛːt | meːt |
| naːmə | neːmə |
| bɔːt | boːt |

**Why:** Each rule moves vowels into a place the previous rule has just emptied, so nothing merges until the second section, where the two front mid vowels do merge (meat and mate both reach eː), as they did in many dialects. The section boundary keeps the Middle English stage as an earlier form.

### Functions calling functions

Larger processes are built from smaller ones. lenite calls voice and spirantize in order, so the order of the steps is written once.

```
func voice(%c):
    %c[-voice] > [+voice] / V_V

func spirantize(%c):
    %c[+voice] > [+continuant] / V_V

func lenite(%c):
    voice(%c)
    spirantize(%c)

lenite(STOP)
```

| Input | Output |
|---|---|
| apa | aβa |
| aka | aɣa |
| pata | paða |

**Why:** STOP is a built-in class (plosives). lenite passes its argument on to the two smaller functions, which run in the order written.
