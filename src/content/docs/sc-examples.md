# Example sets

Three collections of sound changes that show the notation at work, from single substitutions to functions with parameters. They are not languages: each example is a small, self-contained process. Open **Examples** beside the editor to load a set; its words appear under **Test words**, each checked against the result given here. Every example below is run by Glossopoeia’s tests, so the results shown are exactly what the engine produces.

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

Feature-based rules, natural classes of your own, several environments, nasal assimilation by features, palatalization, lenition, vowel reduction, deletion, insertion, rule order and variables.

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

### Nasal place assimilation with α-variables

A nasal copies the place of the following consonant. Greek letters (α β γ …) stand for “the same value”: the standard phonological notation for agreement.

```
let PLACE-OF-NEXT = [αlabial, βcoronal, γdorsal, δanterior, εdistributed]
[+nasal, -syllabic] > [αlabial, βcoronal, γdorsal, δanterior, εdistributed] / _[-syllabic, -sonorant, αlabial, βcoronal, γdorsal, δanterior, εdistributed]
```

| Input | Output |
|---|---|
| anpa | ampa |
| amka | aŋka |
| amta | anta |
| anʃa | an̠ʃa |

**Why:** α, β, γ, δ and ε take their values from the following obstruent and are copied onto the nasal; a value the obstruent leaves unspecified (p has no [anterior]) is left unspecified on the nasal too. Before ʃ the nasal becomes postalveolar; IPA has no letter for that, so it is written n̠, n with the retraction mark.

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

## Advanced

Functions with parameters, several functions, complex environments, feature changes with several diacritics, conditioned changes, chain shifts and ordered interactions.

### Parameterized functions

A function is a reusable rule template. Its parameters (%x, %y) are filled in by each call: here one function describes lenition, and calls apply it to different classes.

```
// voiceless sounds of a class become voiced between two contexts
func voice-between(%sounds, %before, %after):
    %sounds[-voice] > [+voice] / %before_%after

voice-between([-sonorant], V, V)
voice-between(s, n, V)
```

| Input | Output |
|---|---|
| apa | aba |
| ansa | anza |
| assa | assa |

**Why:** The first call voices every voiceless obstruent between vowels; the second voices s after n. %sounds[-voice] means “the argument, restricted to voiceless sounds”. In assa, each s has another s beside it, so neither call applies.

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

### A chain shift

In a push or drag chain, vowels move one step each without merging, as in the English Great Vowel Shift. A list after the arrow pairs with the list before it, and all changes in one rule happen at once.

```
{iː uː} > {aj aw}
{eː oː} > {iː uː}
{aː} > {eː}
```

| Input | Output |
|---|---|
| miːs | majs |
| geːs | giːs |
| naːm | neːm |
| muːs | maws |

**Why:** The rules run in order: first the high vowels diphthongize, which frees their place; then the mid vowels rise into it; then a rises to e. Written in the opposite order, every vowel would end up as aj or aw.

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

### Vowel harmony, left to right

Suffix vowels agree in backness with the vowel before them, as in Finnish and Turkish. @ltr applies the rule from left to right, so each change can trigger the next.

```
[+syllabic, -low] > [αback, -αfront] / [+syllabic, αback] C* _ @ltr
```

| Input | Output |
|---|---|
| kotile | kotɯlɤ |
| kiteta | kiteta |
| putike | putɯkɤ |

**Why:** α copies the backness of the previous vowel, and -αfront gives the opposite value for front. C* allows any number of consonants in between. Because the rule runs left to right, a vowel changed by the rule then conditions the next one.

### Conditioned split with stress

A vowel changes only in stressed syllables, and stress marks are kept in place.

```
e > ie / ˈC*_
o > uo / ˈC*_
```

| Input | Output |
|---|---|
| ˈpede | ˈpiede |
| ˈboka | ˈbuoka |
| peˈde | peˈdie |

**Why:** Stress marks (ˈ) are skipped by ordinary rules, so V_V still matches across them; here the environment mentions ˈ to require a stressed syllable: ˈ, any consonants, then the vowel. Unstressed e and o stay.
