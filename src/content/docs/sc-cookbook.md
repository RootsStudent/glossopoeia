# How do I…? A sound change cookbook

This page is for looking things up. Each recipe starts from something you want to do (“lose final vowels”, “make nasals agree with the next consonant”, “run one rule on a list of sounds”) and shows how to write it, with words and their results. Every recipe is run by Glossopoeia’s tests, so each result is exactly what the sound changer produces. Copy a recipe into the editor, then change the sounds to fit your language.

If you are new to the notation, start with the [tutorial](sc-tutorial). For the full rules of each part, see [Rules](sc-rules), [Environments](sc-environments), [Features](sc-features) and [Functions](sc-functions).

## Find a recipe by name

Historical linguistics has a name for most kinds of change. If you know the name, find it here:

| Change | What it is | Recipe |
|---|---|---|
| Apocope | loss of a final vowel | [Lose final vowels](#lose-final-vowels-apocope) |
| Aphaeresis | loss of an initial vowel | [Lose initial vowels](#lose-initial-vowels-aphaeresis) |
| Assimilation | a sound becomes like a neighbour | [Place](#make-nasals-agree-in-place-with-the-next-consonant), [voicing](#make-clusters-agree-in-voicing), [total](#total-assimilation) |
| Breaking, diphthongization | a vowel becomes a diphthong | [Diphthongize stressed vowels](#diphthongize-stressed-vowels) |
| Chain shift | sounds move along a scale | [Shift vowels in a chain](#shift-vowels-in-a-chain) |
| Compensatory lengthening | a vowel lengthens when the next consonant is lost | [Compensatory lengthening](#compensatory-lengthening) |
| Debuccalization | a consonant loses its place: s > h | [Debuccalize](#debuccalize-s-to-h-and-stops-to) |
| Degemination, gemination | double consonants become single, or the reverse | [Geminates](#make-double-consonants-single-or-double) |
| Devoicing | voiced sounds become voiceless | [Final devoicing](#devoice-at-the-end-of-a-word) |
| Dissimilation | a sound becomes unlike a similar one nearby | [Dissimilate](#dissimilate-two-similar-sounds) |
| Epenthesis | a sound is inserted between others | [Insert a vowel between consonants](#insert-a-vowel-to-break-up-clusters-epenthesis) |
| Feeding, bleeding | one rule changes what another sees | [Rule interactions](#rule-interactions) |
| Fortition | a sound becomes stronger: j > d͡ʒ | [Fortition](#strengthen-a-sound-fortition) |
| Harmony | vowels agree across the word | [Vowel harmony](#vowel-harmony) |
| Lenition | sounds weaken, often in steps | [Lenition](#weaken-consonants-between-vowels-lenition) |
| Merger | two sounds become one | [Merge sounds](#merge-several-sounds-into-one) |
| Metathesis | sounds change places | [Metathesis](#swap-two-neighbouring-sounds-metathesis) |
| Monophthongization | a diphthong becomes one vowel | [Monophthongize](#turn-diphthongs-into-single-vowels) |
| Nasalization | a vowel becomes nasal before a nasal | [Nasal vowels](#make-nasal-vowels) |
| Palatalization | a consonant moves toward the palate before front vowels | [Palatalize](#palatalize-before-front-vowels) |
| Paragoge | a vowel is added at the end | [Add a final vowel](#add-a-vowel-at-the-end-paragoge) |
| Prothesis | a vowel is added at the start | [Add an initial vowel](#add-a-vowel-at-the-start-prothesis) |
| Rhotacism | s > r, usually between vowels | [Rhotacism](#turn-s-into-r-between-vowels-rhotacism) |
| Spirantization | stops become fricatives | [Lenition](#weaken-consonants-between-vowels-lenition) |
| Split | one sound becomes two, depending on context | [Split a sound](#split-a-sound-by-context) |
| Syncope | loss of a vowel inside the word | [Lose middle vowels](#lose-vowels-inside-the-word-syncope) |
| Tonogenesis | tone arises from consonants | [Tone from voicing](#create-tone-from-consonant-voicing) |
| Umlaut | a vowel fronts before i in the next syllable | [Umlaut](#front-vowels-before-i-in-the-next-syllable-umlaut) |
| Vowel reduction | unstressed vowels weaken | [Reduce unstressed vowels](#reduce-unstressed-vowels) |

## The basics

### Change one sound everywhere

```
p > f
```

| Input | Output |
|---|---|
| pater | fater |
| kapa | kafa |

No environment means everywhere.

### Change several sounds at once

Pair a list before the arrow with a list after it:

```
{p t k} > {f θ x}
```

| Input | Output |
|---|---|
| pataka | faθaxa |

Items can be separated by spaces or commas. With features, one rule can say the same thing without listing the sounds: `[+plosive, -voice] > [+fricative]`.

### Swap sounds without a collision

A list rule changes everything at once, so sounds can swap:

```
{a i} > {i a}
```

| Input | Output |
|---|---|
| kati | kita |

Two separate rules (`a > i` then `i > a`) would turn every vowel into a.

### Merge several sounds into one

A list before the arrow with a single sound after it:

```
{e ɛ} > e
{o ɔ} > o
```

| Input | Output |
|---|---|
| pɛtɔ | peto |

### Split a sound by context

One sound becomes different sounds depending on where it is. Write the special cases first, then the general one:

```
k > t͡ʃ / _{i e}
k > x / V_V
```

| Input | Output |
|---|---|
| kike | t͡ʃit͡ʃe |
| aka | axa |
| kaka | kaxa |

The first k of *kaka* is at the start of the word and before a, so neither rule applies.

### Change a sound only in some places

After `/`, write where the change happens, with `_` for the sound itself:

```
t > s / _i
```

| Input | Output |
|---|---|
| tita | sita |

### Change a sound in several places

Separate environments with commas. The rule applies if any of them matches:

```
s > h / #_, V_V
```

| Input | Output |
|---|---|
| sasa | haha |
| asta | asta |

### Change a sound everywhere except somewhere

`unless` gives exceptions. They can stand alone or follow an environment:

```
k > t͡ʃ unless _a
```

| Input | Output |
|---|---|
| kiko | t͡ʃit͡ʃo |
| kaki | kat͡ʃi |

```
s > h / V_V unless _i
```

| Input | Output |
|---|---|
| asa | aha |
| asi | asi |

### Change only at the start or end of a word

`#` is the edge of the word:

```
s > h / #_
a > ə / _#
```

| Input | Output |
|---|---|
| sasa | hasə |

### Change only between vowels

`V` is any vowel:

```
t > d / V_V
```

| Input | Output |
|---|---|
| atata | adada |
| tat | tat |

### Change only next to a kind of sound

Any class, list or feature matrix can be the neighbour:

```
a > e / _[+palatal]
o > u / _N
```

| Input | Output |
|---|---|
| kaj | kej |
| kon | kun |

`N` is the built-in class of nasal consonants.

### Change only when something is not next to it

`!` means “one sound that is not this”:

```
a > e / _!V
```

| Input | Output |
|---|---|
| kak | kek |
| kai | kai |

`!` needs a sound to be there: at the end of a word `_!V` doesn’t match. To include the end of the word, add it: `a > e / _!V, _#`.

### Change only in the first or last syllable

`C*` is any number of consonants, including none:

```
V > [+long] / #C*_
```

| Input | Output |
|---|---|
| pata | paːta |
| sprata | spraːta |

```
V > ə / _C*#
```

| Input | Output |
|---|---|
| patak | patək |

### Change only when another sound is anywhere before or after

`…` (or `...`) is anything in between, within the word:

```
r > l / r…_
```

| Input | Output |
|---|---|
| rara | rala |
| rata | rata |

### Change only one word

An environment can spell out the whole word, so an irregular change affects that word alone:

```
p > f / #_ater#
```

| Input | Output |
|---|---|
| pater | fater |
| pata | pata |

## Deleting and adding sounds

### Delete a sound

`0` after the arrow deletes:

```
h > 0
```

| Input | Output |
|---|---|
| haha | aa |

### Lose final vowels (apocope)

```
V > 0 / _#
```

| Input | Output |
|---|---|
| muru | mur |
| kasa | kas |

To lose only unstressed final vowels, place stress first and use `UNSTRESSED`:

```
stress penult
UNSTRESSED > 0 / _#
```

| Input | Output |
|---|---|
| muru | ˈmur |
| ka | ˈka |

### Lose initial vowels (aphaeresis)

```
V > 0 / #_C
```

| Input | Output |
|---|---|
| apata | pata |
| ia | ia |

### Lose vowels inside the word (syncope)

A vowel between single consonants is lost:

```
V > 0 / VC_CV
```

| Input | Output |
|---|---|
| kalidus | kaldus |
| patakama | patkma |

All the matches in *patakama* are found first and changed together, so both middle vowels go. To let each loss affect the next (the usual pattern, where losing one vowel protects its neighbour), apply the rule left to right with `@ltr`:

```
V > 0 / VC_CV @ltr
```

| Input | Output |
|---|---|
| patakama | patkama |

Syncope usually hits unstressed vowels only:

```
stress first
UNSTRESSED > 0 / VC_CV @ltr
```

| Input | Output |
|---|---|
| kalidus | ˈkaldus |

### Simplify consonant clusters

Delete one consonant of a cluster by naming its neighbours:

```
t > 0 / s_#
C > 0 / _C#
```

| Input | Output |
|---|---|
| kast | kas |
| kamp | kap |

The first rule is specific (final t after s); the second is general (the first of any two final consonants).

### Insert a vowel to break up clusters (epenthesis)

`0` before the arrow inserts, and needs an environment saying where:

```
0 > ə / C_C#
```

| Input | Output |
|---|---|
| kamp | kaməp |

### Add a vowel at the start (prothesis)

Spanish *escuela* from Latin *schola*:

```
0 > e / #_sC
```

| Input | Output |
|---|---|
| skola | eskola |
| sala | sala |

### Add a vowel at the end (paragoge)

```
0 > a / C_#
```

| Input | Output |
|---|---|
| kat | kata |

### Insert a glide between vowels

```
0 > j / i_V
0 > w / u_V
```

| Input | Output |
|---|---|
| ia | ija |
| ua | uwa |

## Consonants

### Voice consonants between vowels

```
[+obstruent, -voice] > [+voice] / V_V
```

| Input | Output |
|---|---|
| apata | abada |
| asa | aza |

### Devoice at the end of a word

```
[+obstruent] > [-voice] / _#
```

| Input | Output |
|---|---|
| bad | bat |
| raz | ras |

`[+obstruent]` is the same as `[-sonorant]`: plosives, fricatives and affricates.

### Make clusters agree in voicing

`[αlaryngeal]` copies voicing (and aspiration and glottalization) from the next sound:

```
[+obstruent] > [αlaryngeal] / _[+obstruent, αlaryngeal]
```

| Input | Output |
|---|---|
| abta | apta |
| atba | adba |

To copy voicing only, use `[αvoice]` in both places.

### Weaken consonants between vowels (lenition)

Lenition often goes in steps: voiceless stops voice, voiced stops become fricatives, fricatives are lost. Order the steps so each sound moves one step only, weakest first:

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

Written in the opposite order, p would become b, then β, then disappear, all at once: a **feeding** order. Each order is a real pattern; choose the one your language had. The [example sets](sc-examples#a-lenition-chain-from-one-function-call) show the same chain as one function call.

### Strengthen a sound (fortition)

```
j > d͡ʒ / #_
w > ɡʷ / #_
```

| Input | Output |
|---|---|
| jama | d͡ʒama |
| wata | ɡʷata |

### Palatalize before front vowels

Move velars to the palatal place, then make palatal plosives into affricates:

```
[+velar] > [+palatal] / _[+front]
[+palatal, +plosive] > [+affricate, +postalveolar]
```

| Input | Output |
|---|---|
| ki | t͡ʃi |
| ge | d͡ʒe |
| ka | ka |

Or, more simply, with a list:

```
{k g} > {t͡ʃ d͡ʒ} / _{i e}
```

| Input | Output |
|---|---|
| kige | t͡ʃid͡ʒe |

To palatalize without changing place, add the mark ʲ with `[+high, +front]`: `C > [+high, +front] / _i` turns *ta* before i into *tʲi*.

### Turn stops into affricates

```
t > [+affricate] / _i
```

| Input | Output |
|---|---|
| ti | t͡si |

### Make nasals agree in place with the next consonant

`[αplace]` copies every place feature from the next sound:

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

### Total assimilation

A sound becomes a copy of its neighbour. Number the parts of the target and repeat the second:

```
[+plosive] [+plosive] > 2 2
```

| Input | Output |
|---|---|
| akta | atta |
| apka | akka |

### Make double consonants single or double

Indices (`C1`) mean “the same sound”. Two identical consonants become one:

```
C1 C1 > 1
```

| Input | Output |
|---|---|
| atta | ata |
| akta | akta |

The reverse, doubling a consonant after a stressed vowel:

```
C > 1 1 / ˈV_V
```

| Input | Output |
|---|---|
| ˈata | ˈatta |

If your language writes long consonants with ː instead, use `C > [+long] / ˈV_V` (*ˈatːa*).

### Debuccalize: s to h, and stops to ʔ

```
s > h / _C
[+plosive, -voice] > [+glottal] / _#
```

| Input | Output |
|---|---|
| asta | ahta |
| tak | taʔ |

`[+glottal]` moves the sound to the glottis and keeps its manner, so a plosive becomes ʔ. Lose the h afterwards with `h > 0 / _C`.

### Turn s into r between vowels (rhotacism)

Latin *flos*, *floris*: s voices to z between vowels, then z becomes r:

```
s > z / V_V
z > r / V_V
```

| Input | Output |
|---|---|
| flosis | floris |
| flos | flos |

### Aspirate stops

```
[+plosive, -voice] > [+spread] / #_
```

| Input | Output |
|---|---|
| pata | pʰata |

`[+spread]` (spread glottis) is aspiration; `[-spread]` removes it.

### Dissimilate two similar sounds

The second of two l’s becomes r (Latin *-alis* after l became *-aris*):

```
l > r / l…_
```

| Input | Output |
|---|---|
| lunalis | lunaris |
| natalis | natalis |

### Swap two neighbouring sounds (metathesis)

Number the target’s parts and write them in the new order:

```
s k > 2 1
```

| Input | Output |
|---|---|
| aska | aksa |

```
V r > 2 1 / C_C
```

| Input | Output |
|---|---|
| kerta | kreta |

## Vowels

### Raise or lower vowels

Features change one dimension and keep the rest:

```
[+syllabic, -high, -low] > [+high] / _#
```

| Input | Output |
|---|---|
| kane | kani |
| lupo | lupu |

### Front vowels before i in the next syllable (umlaut)

```
{a o u} > {e ø y} / _C*i
```

| Input | Output |
|---|---|
| bati | beti |
| kosi | køsi |
| kuti | kyti |
| kata | kata |

With features instead of a list: `[+syllabic, +back] > [-back, +front] / _C*i`.

### Vowel harmony

Vowels take backness and rounding from the vowel before them. `@ltr` applies the rule from left to right, so each changed vowel passes its value on to the next:

```
[+syllabic, +high] > [αback, -αfront, βround] / [+syllabic, αback, βround] C* _ @ltr
```

| Input | Output |
|---|---|
| kutil | kutul |
| kitum | kitim |
| kotulin | kotulun |

Only high vowels change here; take out `+high` to make every vowel harmonize. For harmony that spreads from the end of the word backwards (from suffixes to roots), put the trigger after the target and use `@rtl`:

```
V > [αback, -αfront, βround] / _C*[+syllabic, αback, βround] @rtl
```

| Input | Output |
|---|---|
| kitelu | kutolu |

### Diphthongize stressed vowels

`ˈC*_` is the vowel of a stressed syllable: after a stress mark and any consonants.

```
{e o} > {ie ue} / ˈC*_
```

| Input | Output |
|---|---|
| ˈpetra | ˈpietra |
| ˈporta | ˈpuerta |
| peˈtaka | peˈtaka |

### Turn diphthongs into single vowels

```
{ai au} > {e o}
```

| Input | Output |
|---|---|
| kaisa | kesa |
| tauro | toro |

### Shift vowels in a chain

In a chain shift each sound moves into the place of the next. A list does it all at once, so nothing moves twice:

```
{iː eː aː} > {ai iː eː}
```

| Input | Output |
|---|---|
| miːs | mais |
| meːt | miːt |
| maːt | meːt |

The same shift as ordered rules must start at the end of the chain (a **drag chain**: the first sound leaves, then the next moves into its place):

```
iː > ai
eː > iː
aː > eː
```

| Input | Output |
|---|---|
| miːs | mais |
| meːt | miːt |
| maːt | meːt |

Written top-down from aː, every vowel would end as ai.

### Make nasal vowels

A vowel becomes nasal before a nasal consonant that is final or before another consonant; then the nasal consonant is lost:

```
V > [+nasal] / _N!V, _N#
N > 0 / V[+nasal]_
```

| Input | Output |
|---|---|
| kan | kã |
| kanta | kãta |
| kana | kana |

### Lengthen or shorten vowels

```
V > [+long] / _#
```

| Input | Output |
|---|---|
| kata | kataː |

`[-long]` shortens. Long vowels are written with ː (*aː*).

### Shorten vowels in closed syllables

A closed syllable ends in a consonant (*kas.ta*); `CLOSED` is the built-in class of vowels in closed syllables:

```
CLOSED > [-long]
```

| Input | Output |
|---|---|
| kaːsta | kasta |
| kaːta | kaːta |

### Lengthen stressed vowels in open syllables

```
stress penult
OPEN[+stress] > [+long]
```

| Input | Output |
|---|---|
| pata | ˈpaːta |
| pasta | ˈpasta |

`OPEN` is the built-in class of vowels in open syllables, and `[+stress]` restricts it to the stressed one.

### Compensatory lengthening

A consonant is lost and the vowel before it lengthens to keep the syllable’s weight (Latin *nisdos* > *nīdus*). Name both parts and keep only the first, lengthened:

```
V s > 1[+long] / _C
```

| Input | Output |
|---|---|
| nisdos | niːdos |

### Reduce unstressed vowels

```
stress penult
UNSTRESSED > ə
```

| Input | Output |
|---|---|
| patika | pəˈtikə |

### Turn vowels into glides

A high vowel before another vowel becomes a glide:

```
i > j / _V
u > w / _V
```

| Input | Output |
|---|---|
| pia | pja |
| kuat | kwat |

## Stress and syllables

### Put stress on a fixed syllable

```
stress first
```

| Input | Output |
|---|---|
| patakan | ˈpatakan |

Also `second`, `last`, `penult` (next to last) and `antepenult` (third from last).

### Stress depends on syllable weight

Latin stresses the next-to-last syllable if it is heavy, otherwise the one before. `weight coda` makes syllables ending in a consonant heavy as well as long vowels:

```
weight coda
stress penult if heavy else antepenult
```

| Input | Output |
|---|---|
| amiːkus | aˈmiːkus |
| dominus | ˈdominus |
| fenestra | feˈnestra |

Other patterns: `stress last heavy else first` (the last heavy syllable), `stress first heavy else last`.

### Add secondary stress

```
stress penult
stress secondary alternate
```

| Input | Output |
|---|---|
| patakamanila | ˌpataˌkamaˈnila |

Also `alternate left`, `alternate right`, `first`, `last`, `heavy` and `clear`. See [Stress](sc-rules#stress).

### Keep stress that is already marked

```
stress penult unless stressed
```

| Input | Output |
|---|---|
| ˈpataka | ˈpataka |
| pataka | paˈtaka |

### Move stress

Changing `[+stress]` moves the mark to that vowel:

```
V > [+stress] / _C*#
```

| Input | Output |
|---|---|
| ˈpataka | pataˈka |

`[+secondary] > [+stress]` turns secondary stress into primary; `STRESSED > [+secondary]` demotes it.

### Change sounds in stressed or unstressed syllables

```
stress first
[+obstruent, +continuant, -voice] > [+voice] / UNSTRESSED_
```

| Input | Output |
|---|---|
| fafaf | ˈfafav |

This is Verner’s law: voiceless fricatives voice after an unstressed vowel. Only the last f follows an unstressed vowel; the middle one follows the stressed a.

### Change the vowel before the stress

A pretonic vowel comes before the stressed syllable: before consonants and a stress mark.

```
V > ə / _C*ˈ
```

| Input | Output |
|---|---|
| paˈtaka | pəˈtaka |
| kanˈto | kənˈto |

## Tone

Tone is written with marks on the vowel: á (high), ā (mid), à (low), ǎ (rising), â (falling). Each is a feature: `[+hightone]`, `[+midtone]`, `[+lowtone]`, `[+rising]`, `[+falling]`. A vowel has one tone; giving it a new one takes the old one away.

### Create tone from consonant voicing

Vowels after voiced obstruents get low tone, after voiceless ones high tone; then the voicing contrast is lost:

```
V > [+lowtone] / [+obstruent, +voice]_
V > [+hightone] / [+obstruent, -voice]_
[+obstruent] > [-voice]
```

| Input | Output |
|---|---|
| ba | pà |
| pa | pá |

### Spread a tone

A high tone spreads onto the next toneless vowel:

```
V[-hightone, -lowtone, -midtone] > [+hightone] / [+hightone]C*_ @ltr
```

| Input | Output |
|---|---|
| mákata | mákátá |

### Change a tone next to another

Low followed by high becomes rising:

```
V[+hightone] > [+rising] / [+lowtone]C_
```

| Input | Output |
|---|---|
| màná | mànǎ |

### Remove tone

```
V > [-hightone, -midtone, -lowtone, -rising, -falling]
```

| Input | Output |
|---|---|
| máà | maa |

## Features in depth

### Describe sounds by place and manner

```
[+velar] > [+palatal] / _[+front]
[+plosive, +voice] > [+fricative] / V_V
```

| Input | Output |
|---|---|
| kiga | ciɣa |

Before the arrow, a place or manner name matches every sound made that way; after it, it moves the sound to that place or manner and keeps everything else. See [Places and manners by name](sc-features#places-and-manners-by-name).

### Agree with a neighbour: α-variables

A Greek letter stands for “the same value”. Here a vowel takes the rounding of the next vowel:

```
V > [αround] / _C [+syllabic, αround]
```

| Input | Output |
|---|---|
| pelu | pølu |
| pole | pɤle |

Only rounding changes: o before e becomes ɤ, the back unrounded vowel, because the rule says nothing about backness (add `αback, -αfront` to copy that too). Note the space in `C [+syllabic, αround]`: written `C[+syllabic, αround]` without it, the matrix would narrow the class C (a consonant that is also a vowel, which never matches). `[-αround]` means “the opposite value”. Several Greek letters can be used at once for different features. `[αplace]`, `[αmanner]` and `[αlaryngeal]` agree on a whole group of features.

### Narrow a class with features

Add a matrix right after a class to restrict it:

```
V[+high] > [+long] / _#
```

| Input | Output |
|---|---|
| kati | katiː |
| kata | kata |

### Add a feature of your own

```
feature glottalic
symbol ɓ = ɓ[+glottalic]
[+glottalic] > b
```

| Input | Output |
|---|---|
| ɓaɓa | baba |

Every sound starts as `[-glottalic]`; `symbol` gives the feature to the sounds that have it.

### Treat two letters as one sound

```
symbol ts = t͡s
ts > s / _#
```

| Input | Output |
|---|---|
| kats | kas |

### Give a mark a meaning

```
diacritic ◌̄ = [+long]
V[+long] > [-long] / _#
```

| Input | Output |
|---|---|
| katā | kata |

## How rules apply

### All at once, the default

A rule finds every place it matches in the word first, then changes them all together:

```
a > e / _a
```

| Input | Output |
|---|---|
| aaa | eea |

Each a before an a changes, judged on the word as it was before the rule.

### Left to right, each change seen by the next

`@ltr` applies the rule from left to right, and each change is visible to the next match. Use it for spreading:

```
e > i / i_ @ltr
```

| Input | Output |
|---|---|
| ieee | iiii |

Without `@ltr` only the first e (the one next to the original i) would change.

### Right to left

```
e > i / _i @rtl
```

| Input | Output |
|---|---|
| eeei | iiii |

### Until nothing changes

`@repeat` applies the rule again and again until the word stops changing:

```
a a > a @repeat
```

| Input | Output |
|---|---|
| kaaaat | kat |

## Functions and variables

### Name a group of sounds

`class` and `let` give a name to sounds or features. Names start with a capital letter:

```
class SIBILANT = {s z ʃ ʒ}
let FRONT = [+syllabic, +front]
SIBILANT > ʃ / _FRONT
```

| Input | Output |
|---|---|
| si | ʃi |
| za | za |

### Write a rule once and use it several times

A function’s rules are indented under `func`; `%x` is filled in by each call:

```
func voice-between(%x):
    %x > [+voice] / V_V

voice-between(p)
voice-between(s)
```

| Input | Output |
|---|---|
| apasa | abaza |
| ata | ata |

### Run one rule on a list of sounds

A list as an argument runs the function once for each item, in order:

```
func lenite(%x):
    %x > [+continuant] / V_V

lenite({b, d, g})
```

| Input | Output |
|---|---|
| abadaga | aβaðaɣa |

### Pair two lists item by item

Several list arguments are taken together: the first items, then the second items, and so on:

```
func shift(%from, %to):
    %from > %to / _#

shift({a, e, o}, {ə, i, u})
```

| Input | Output |
|---|---|
| kata | katə |
| kote | koti |
| pato | patu |

### Pass a place as an argument

Arguments can go in the environment too:

```
func lose-before(%c):
    V > 0 / C_%c

lose-before(r)
```

| Input | Output |
|---|---|
| kapera | kapra |

### Restrict an argument with features

`%x[-voice]` is the argument, limited to its voiceless sounds:

```
func voice-in(%x):
    %x[-voice] > [+voice] / V_V

voice-in(STOP)
```

| Input | Output |
|---|---|
| apaba | ababa |

### Pass a change as an argument

```
func between-vowels(%target, %change):
    %target > %change / V_V

between-vowels(s, h)
between-vowels([+plosive, -voice], [+voice])
```

| Input | Output |
|---|---|
| asata | ahada |

### Build a process from smaller ones

Functions can call other functions, passing their parameters on:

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

### Name a stage without parameters

A function with no parameters is a named block of rules. Call it where it belongs in the history:

```
func lose-finals():
    V > 0 / _#
    C > 0 / _C#

p > f / #_
lose-finals()
```

| Input | Output |
|---|---|
| pasta | fat |

You can also run any function on its own from the **Outline** (▶), to test it without the rest of the rules.

### Keep a library of processes

Define your processes once at the top, then write the history as a list of calls. Functions can be defined anywhere, before or after their calls:

```
func voice(%x):
    %x[-voice] > [+voice] / V_V

func drop-final(%x):
    %x > 0 / _#

== Old period ==
voice(STOP)
drop-final(V)

== Middle period ==
voice(F)
drop-final(C)
```

| Input | Output |
|---|---|
| apasate | abaza |

### Variable, class or function?

| Use | When | Example |
|---|---|---|
| `class` or `let` | the same set of sounds or features appears in several rules | `class FRONT = {i e y}` |
| `func` with parameters | the same kind of rule applies to different sounds or places | `lenite({b, d, g})` |
| `func` without parameters | a group of rules belongs together and you want to name it or run it alone | `lose-finals()` |
| a section `== Name ==` | a period of the history whose result you want to see | `== Old Keshi ==` |

## Rule interactions

When one rule changes what another rule sees, their order decides the result. The four classic relations:

### Feeding: the first rule creates input for the second

```
e > i / _#
k > t͡ʃ / _i
```

| Input | Output |
|---|---|
| ke | t͡ʃi |

Raising makes a new i, and palatalization applies to it.

### Counterfeeding: the same rules in the other order

```
k > t͡ʃ / _i
e > i / _#
```

| Input | Output |
|---|---|
| ke | ki |

Palatalization has already run when the new i appears, so *ki* keeps its k. Languages often show this: an old change doesn’t apply to sounds that arose later.

### Bleeding: the first rule removes input for the second

```
V > 0 / _#
k > t͡ʃ / _i
```

| Input | Output |
|---|---|
| aki | ak |

The final i is lost before palatalization can see it.

### Counterbleeding: the other order

```
k > t͡ʃ / _i
V > 0 / _#
```

| Input | Output |
|---|---|
| aki | at͡ʃ |

Palatalization applies first, and the i that caused it is then lost: the t͡ʃ remains as the only trace of the vowel.

To see which relation holds in your own rules, open **Trace** for a word, or **Rules** to see which words each rule changed.

## Organizing a long history

### Split the history into periods

```
== Proto ==
{ai au} > {e o}

== Old ==
[+plosive, -voice] > [+voice] / V_V

== Middle ==
V > 0 / _#
```

| Input | Output |
|---|---|
| taupaka | tobag |

Each section’s result is shown as an earlier form of the word, and the **Outline** runs any section alone. In test words, a line `== Old ==` runs the words below it with that section only.

### Leave notes

`//` starts a comment anywhere on a line; `#` starts one at the beginning of a line:

```
// Grimm's law, first step
p > f   // only the voiceless stops
```

| Input | Output |
|---|---|
| pa | fa |

## Spelling

### Write words in your own spelling

`read` rules turn the spelling into IPA before the rules run; `write` rules turn the result back:

```
read c > k
read ch > t͡ʃ
write t͡ʃ > ch
write k > c
k > t͡ʃ / _i
```

| Input | Output |
|---|---|
| cata | kata |
| cica | t͡ʃika |

The results show the IPA (*t͡ʃika*) and the spelling (*chica*) side by side. Longer spellings are read first, so *ch* is never read as *c* + *h*.

### Write stress in the spelling

```
write ˈ > 0
stress penult
```

| Input | Output |
|---|---|
| pataka | paˈtaka |

The IPA keeps the stress mark, and the spelling (*pataka*) drops it.

## When a recipe doesn’t work

- **Nothing changes:** check the **Trace** for the word. If the rule isn’t listed, its target or environment didn’t match: a sound might have a diacritic you didn’t write, or a class might not contain what you think (hover the class name, or open it in the **Outline**).
- **The wrong sound comes out:** a feature change keeps everything you didn’t mention. Look at the sound in the **IPA** tab to see its features, and name the ones that should change.
- **A later rule undoes an earlier one:** rules run in order, each on the result of the last. Move the rule, or use a list so the changes happen at once.
- **A warning says no symbol has those features:** the combination doesn’t exist in the IPA (for example a voiceless nasal tap). The closest sound is used; add a `symbol` if you need a new one.

See [Testing, errors and warnings](sc-testing) for every message and what to do about it.
