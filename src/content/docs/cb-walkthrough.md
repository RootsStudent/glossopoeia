# 26. A complete language evolution walkthrough

This chapter builds the whole history of one language, from proto-language to modern daughter, in five stages. It uses most of the cookbook: stress, lenition, syncope, assimilation, monophthongization, palatalization, reduction, apocope, final devoicing and a length merger. At the end, the proto-language’s lexicon and the daughter’s are compared.

The language is **Proto-Vesh**, and its daughter **Veshari**.

## Starting phonology

| | Inventory |
|---|---|
| Consonants | p t k · b d g · s · m n · l r · j w |
| Vowels | i e a o u, short and long (iː eː aː oː uː) |
| Diphthongs | aj aw (a vowel and a glide, one syllable) |
| Syllables | (C)V(C); medial clusters of two consonants |
| Stress | none marked: placed by the first stage |

**Writing diphthongs.** Diphthongs are written with a glide, *aj* and *aw*, not *ai* and *au*. Two vowels are two syllables to the sound changer (*a.i*), which would put stress in the wrong place; a vowel and a glide are one syllable.

The starting lexicon, used as test words throughout:

| Proto-Vesh | Meaning |
|---|---|
| pataka | bird |
| kima | water |
| sukala | river |
| dentu | tooth |
| ampira | fire |
| keːra | stone |
| tawna | house |
| gaspe | wind |
| rumi | night |
| bikti | hand |
| ajki | eye |
| kalimatu | mountain |
| sanipadu | heart |
| tokisaːra | star |

## The complete rules

Here is the whole history. The following sections go through it stage by stage.

```
// Proto-Vesh to Veshari

== Early Vesh ==
// stress falls on the next-to-last syllable
stress penult
// lenition: voiceless plosives voice between vowels
[+plosive, -voice] > [+voice] / V_V

== Middle Vesh ==
// syncope: unstressed vowels between single consonants are lost
UNSTRESSED > 0 / VC_CV @ltr
// clusters agree: nasals in place, obstruents in voicing
[+nasal, -syllabic] > [αplace] / _[-syllabic, αplace]
[+obstruent] > [αvoice] / _[+obstruent, αvoice]

== Old Veshari ==
// diphthongs become long vowels
{aj aw} > {eː oː}
// velars palatalize before front vowels
{k g} > {t͡ʃ d͡ʒ} / _[+syllabic, +front]

== Veshari ==
// unstressed final vowels reduce
UNSTRESSED > ə / _#
// final schwa is lost; final obstruents devoice
ə > 0 / _#
[+obstruent] > [-voice] / _#
// length is lost
[+syllabic, +long] > [-long]
```

| Input | Output |
|---|---|
| pataka | paˈdak |
| kima | ˈt͡ʃim |
| sukala | suˈgal |
| dentu | ˈdent |
| ampira | amˈpir |
| keːra | ˈt͡ʃer |
| tawna | ˈton |
| gaspe | ˈgasp |
| rumi | ˈrum |
| bikti | ˈbikt |
| ajki | ˈet͡ʃ |
| kalimatu | kalˈmat |
| sanipadu | samˈbat |
| tokisaːra | tokˈsar |

Every word at the end of every stage:

| Proto-Vesh | Early Vesh | Middle Vesh | Old Veshari | Veshari |
|---|---|---|---|---|
| pataka | paˈdaga | paˈdaga | paˈdaga | paˈdak |
| kima | ˈkima | ˈkima | ˈt͡ʃima | ˈt͡ʃim |
| sukala | suˈgala | suˈgala | suˈgala | suˈgal |
| dentu | ˈdentu | ˈdentu | ˈdentu | ˈdent |
| ampira | amˈpira | amˈpira | amˈpira | amˈpir |
| keːra | ˈkeːra | ˈkeːra | ˈt͡ʃeːra | ˈt͡ʃer |
| tawna | ˈtawna | ˈtawna | ˈtoːna | ˈton |
| gaspe | ˈgaspe | ˈgaspe | ˈgaspe | ˈgasp |
| rumi | ˈrumi | ˈrumi | ˈrumi | ˈrum |
| bikti | ˈbikti | ˈbikti | ˈbikti | ˈbikt |
| ajki | ˈajki | ˈajki | ˈeːt͡ʃi | ˈet͡ʃ |
| kalimatu | kaliˈmadu | kalˈmadu | kalˈmadu | kalˈmat |
| sanipadu | saniˈbadu | samˈbadu | samˈbadu | samˈbat |
| tokisaːra | togiˈsaːra | tokˈsaːra | tokˈsaːra | tokˈsar |

## Stage 1: Early sound changes

```
stress penult
[+plosive, -voice] > [+voice] / V_V
```

Stress is placed first, because later stages depend on it. Then the first step of lenition voices voiceless plosives between vowels: *pataka* > *paˈdaga*, *kalimatu* > *kaliˈmadu*, *tokisaːra* > *togiˈsaːra*. Clusters protect stops: the t of *dentu* and the k of *bikti* are not between vowels.

## Stage 2: Assimilation and deletion

```
UNSTRESSED > 0 / VC_CV @ltr
[+nasal, -syllabic] > [αplace] / _[-syllabic, αplace]
[+obstruent] > [αvoice] / _[+obstruent, αvoice]
```

**Syncope** removes an unstressed vowel between single consonants, but only in longer words: *kaliˈmadu* > *kalˈmadu*, *saniˈbadu* > *sanˈbadu*, *togiˈsaːra* > *togˈsaːra*. Two-syllable and three-syllable words keep their vowels, because the vowel next to the stress has no vowel on its other side.

The new clusters then **assimilate**:

- *sanˈbadu*: n takes the place of b, giving *samˈbadu*.
- *togˈsaːra*: g takes the voicelessness of s, giving *tokˈsaːra*. The lenition of stage 1 is undone in this word: k had become g between vowels, and now that the vowel is gone, the cluster makes it voiceless again.

This is a **feeding** relationship (syncope creates clusters, assimilation applies to them) and it shows how a later change can hide an earlier one.

## Stage 3: Vowel system changes

```
{aj aw} > {eː oː}
{k g} > {t͡ʃ d͡ʒ} / _[+syllabic, +front]
```

The diphthongs **monophthongize** into long mid vowels: *ˈtawna* > *ˈtoːna*, *ˈajki* > *ˈeːki*. The vowel system gains no new qualities (eː and oː already existed), but more words now have long vowels.

The new eː **feeds** palatalization: velars become postalveolar affricates before front vowels, so *ˈeːki* > *ˈeːt͡ʃi*. *kima* and *keːra* palatalize too. At this stage, t͡ʃ occurs only before front vowels: it is still an **allophone** of k.

## Stage 4: Phonemic mergers and splits

```
UNSTRESSED > ə / _#
ə > 0 / _#
[+obstruent] > [-voice] / _#
[+syllabic, +long] > [-long]
```

Four changes reshape the system:

1. **Reduction**: every unstressed final vowel becomes ə, a **merger** of all final vowel qualities.
2. **Apocope**: final ə is lost. Most words now end in a consonant.
3. **Final devoicing**: final obstruents become voiceless, a **merger** of voiced and voiceless at the end of the word (*paˈdagə* > *paˈdag* > *paˈdak*).
4. **Length loss**: long and short vowels **merge** (*ˈt͡ʃeːr* > *ˈt͡ʃer*).

Apocope also causes a **split**. Before it, t͡ʃ was predictable: it occurred only before front vowels. After it, *ˈet͡ʃ* ‘eye’ has t͡ʃ at the end of the word, where *paˈdak* ‘bird’ has k. The two now contrast in the same position: t͡ʃ has become a **phoneme**. This is a secondary split, created by the loss of the conditioning vowel ([chapter 20](cb-daughter#developing-new-phonemes)).

## Stage 5: Final phonology

| | Proto-Vesh | Veshari |
|---|---|---|
| Consonants | p t k b d g s m n l r j w | p t k b d g s m n l r t͡ʃ d͡ʒ; j and w are gone (they only occurred in the diphthongs aj, aw) |
| New phonemes | | t͡ʃ (from k), and d͡ʒ in principle (from g, though no word here shows it) |
| Vowels | i e a o u, with length | i e a o u, no length |
| Final consonants | none: every word ends in a vowel | most words end in a consonant, always voiceless if an obstruent |
| Stress | penultimate (placed in stage 1) | final: always on the last syllable |

Veshari’s stress has moved without any stress rule. Every word lost its final vowel, which was the syllable after the stressed penult, so the old penult is now the last syllable: *paˈdak*, *suˈgal*, *kalˈmat*, *tokˈsar*. A penultimate system has become a final one through apocope alone. Languages often change their stress pattern this way.

## Compare the original and resulting lexicons

| Meaning | Proto-Vesh | Veshari | Changes |
|---|---|---|---|
| bird | pataka | paˈdak | lenition, reduction, apocope, devoicing |
| water | kima | ˈt͡ʃim | palatalization, reduction, apocope |
| river | sukala | suˈgal | lenition, reduction, apocope |
| tooth | dentu | ˈdent | reduction, apocope |
| fire | ampira | amˈpir | reduction, apocope |
| stone | keːra | ˈt͡ʃer | palatalization, reduction, apocope, length loss |
| house | tawna | ˈton | monophthongization, reduction, apocope, length loss |
| wind | gaspe | ˈgasp | reduction, apocope |
| night | rumi | ˈrum | reduction, apocope |
| hand | bikti | ˈbikt | reduction, apocope |
| eye | ajki | ˈet͡ʃ | monophthongization, palatalization, reduction, apocope, length loss |
| mountain | kalimatu | kalˈmat | lenition, syncope, reduction, apocope, devoicing |
| heart | sanipadu | samˈbat | lenition, syncope, nasal assimilation, reduction, apocope, devoicing |
| star | tokisaːra | tokˈsar | lenition, syncope, voicing assimilation, reduction, apocope, length loss |

Some regular **correspondences** between the two languages:

| Proto-Vesh | Veshari | Condition |
|---|---|---|
| k | t͡ʃ | before a front vowel |
| k | k | elsewhere, including after lenition and devoicing (*pataka* > *paˈdak*) |
| final V | ∅ | always |
| aj aw | e o | |
| VC_CV vowel | ∅ | unstressed, in words of four syllables or more |

## Doing it yourself

1. Create Proto-Vesh as a language and enter the lexicon (or use your own).
2. Create Veshari with Proto-Vesh as its parent.
3. Paste the complete rules into Veshari’s **Sound changes**, and the starting words into Test words with their expected results.
4. Save, and **Derive**: every Proto-Vesh word gets its Veshari descendant, with its four intermediate forms in its etymology.
5. Change one rule (move palatalization after reduction, for example) and watch **Would change** show which words are affected, and how *ˈet͡ʃ* becomes *ˈek*.
