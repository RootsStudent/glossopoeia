# 26. A complete language history

This chapter develops the complete history of a constructed language, from proto-language to modern daughter, in four periods. It draws on most of the cookbook: stress assignment, lenition, syncope, assimilation, monophthongization, palatalization, reduction, apocope, final devoicing and the loss of length. It ends with a comparison of the two lexicons and of their phonological systems.

The proto-language is **Proto-Vesh**; its daughter is **Veshari**. All forms are constructed.

## Starting phonology

| | Inventory |
|---|---|
| consonants | /p t k b d g s m n l r j w/ |
| vowels | /i e a o u/, short and long |
| diphthongs | /aj aw/, a vowel followed by a glide, forming a single syllable |
| syllable structure | (C)V(C), with medial clusters of two consonants |
| stress | not marked; assigned by the first period |

Diphthongs are transcribed with glides (*aj*, *aw*) rather than as two vowels (*ai*, *au*), which the sound changer, like a phonologist, would treat as two syllables.

| Proto-Vesh | Gloss |
|---|---|
| *pataka* | ‘bird’ |
| *kima* | ‘water’ |
| *sukala* | ‘river’ |
| *dentu* | ‘tooth’ |
| *ampira* | ‘fire’ |
| *keːra* | ‘stone’ |
| *tawna* | ‘house’ |
| *gaspe* | ‘wind’ |
| *rumi* | ‘night’ |
| *bikti* | ‘hand’ |
| *ajki* | ‘eye’ |
| *kalimatu* | ‘mountain’ |
| *sanipadu* | ‘heart’ |
| *tokisaːra* | ‘star’ |

## The complete rules

The full history is given first; the following sections examine it stage by stage.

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

Each word at the end of each stage:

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

## Period 1: Early Vesh

```
stress penult
[+plosive, -voice] > [+voice] / V_V
```

Stress is assigned first, because later changes depend on it. The first step of lenition then voices voiceless plosives between vowels: *pataka* > *paˈdaga*, *kalimatu* > *kaliˈmadu*, *tokisaːra* > *togiˈsaːra*. Stops in clusters are protected: the *t* of *dentu* and the *k* of *bikti* do not stand between vowels.

## Period 2: Middle Vesh

```
UNSTRESSED > 0 / VC_CV @ltr
[+nasal, -syllabic] > [αplace] / _[-syllabic, αplace]
[+obstruent] > [αvoice] / _[+obstruent, αvoice]
```

**Syncope** removes unstressed vowels between single consonants. It affects only the four-syllable words: *kaliˈmadu* > *kalˈmadu*, *saniˈbadu* > *sanˈbadu*, *togiˈsaːra* > *togˈsaːra*. In shorter words, no unstressed vowel stands between two single consonants each flanked by a vowel.

The clusters created by syncope then **assimilate**. In *sanˈbadu*, n takes the bilabial place of b (*samˈbadu*). In *togˈsaːra*, g takes the voicelessness of s (*tokˈsaːra*), reversing the effect of lenition in that word: the k was voiced while intervocalic, and devoiced again once syncope placed it before a voiceless consonant. Syncope **feeds** both assimilations.

## Period 3: Old Veshari

```
{aj aw} > {eː oː}
{k g} > {t͡ʃ d͡ʒ} / _[+syllabic, +front]
```

The diphthongs **monophthongize** to long mid vowels: *ˈtawna* > *ˈtoːna*, *ˈajki* > *ˈeːki*. No new vowel qualities arise, since /eː/ and /oː/ already existed, but their frequency increases.

The new *eː* **feeds** palatalization: velars become postalveolar affricates before front vowels, so that *ˈeːki* > *ˈeːt͡ʃi*; *kima* and *keːra* are also affected. At this stage, [t͡ʃ] occurs only before front vowels and is an **allophone** of /k/.

## Period 4: Veshari

```
UNSTRESSED > ə / _#
ə > 0 / _#
[+obstruent] > [-voice] / _#
[+syllabic, +long] > [-long]
```

Four changes transform the system:

1. **Reduction** turns every unstressed final vowel into ə, neutralizing all vowel contrasts in that position.
2. **Apocope** removes the final ə; almost every word now ends in a consonant.
3. **Final devoicing** neutralizes the voicing contrast word-finally: *paˈdagə* > *paˈdag* > *paˈdak*.
4. **Loss of length** merges long and short vowels: *ˈt͡ʃeːr* > *ˈt͡ʃer*.

Apocope also causes a **split**. Before it, [t͡ʃ] was predictable from the following front vowel. After it, *ˈet͡ʃ* ‘eye’ ends in t͡ʃ, while *paˈdak* ‘bird’ ends in k: the two contrast in the same position, and /t͡ʃ/ has become a phoneme. The loss of the conditioning vowel has phonemicized a former allophone ([Phonemicization](cb-daughter#new-phonemes-phonemicization)).

## The resulting phonology

| | Proto-Vesh | Veshari |
|---|---|---|
| consonants | /p t k b d g s m n l r j w/ | /p t k b d g s m n l r t͡ʃ d͡ʒ/; /j w/ have disappeared, having occurred only in diphthongs |
| new phonemes | | /t͡ʃ/ from /k/; /d͡ʒ/ from /g/ in principle, though no word in this sample attests it |
| vowels | /i e a o u/ with a length contrast | /i e a o u/ without length |
| word-final segments | vowels only | mostly consonants; final obstruents are voiceless |
| stress | penultimate | final |

Veshari stress has moved without any stress rule. Every word lost the syllable following its stressed penult, so the former penult is now the final syllable: *paˈdak*, *suˈgal*, *kalˈmat*, *tokˈsar*. A penultimate system has become a final one through apocope alone, a common route by which stress systems change.

## Comparing the lexicons

| Gloss | Proto-Vesh | Veshari | Changes undergone |
|---|---|---|---|
| ‘bird’ | *pataka* | *paˈdak* | lenition, reduction, apocope, devoicing |
| ‘water’ | *kima* | *ˈt͡ʃim* | palatalization, reduction, apocope |
| ‘river’ | *sukala* | *suˈgal* | lenition, reduction, apocope |
| ‘tooth’ | *dentu* | *ˈdent* | reduction, apocope |
| ‘fire’ | *ampira* | *amˈpir* | reduction, apocope |
| ‘stone’ | *keːra* | *ˈt͡ʃer* | palatalization, reduction, apocope, loss of length |
| ‘house’ | *tawna* | *ˈton* | monophthongization, reduction, apocope, loss of length |
| ‘wind’ | *gaspe* | *ˈgasp* | reduction, apocope |
| ‘night’ | *rumi* | *ˈrum* | reduction, apocope |
| ‘hand’ | *bikti* | *ˈbikt* | reduction, apocope |
| ‘eye’ | *ajki* | *ˈet͡ʃ* | monophthongization, palatalization, reduction, apocope, loss of length |
| ‘mountain’ | *kalimatu* | *kalˈmat* | lenition, syncope, reduction, apocope, devoicing |
| ‘heart’ | *sanipadu* | *samˈbat* | lenition, syncope, nasal assimilation, reduction, apocope, devoicing |
| ‘star’ | *tokisaːra* | *tokˈsar* | lenition, syncope, voicing assimilation, reduction, apocope, loss of length |

Some regular correspondences between the two languages:

| Proto-Vesh | Veshari | Condition |
|---|---|---|
| k | t͡ʃ | before a front vowel |
| k | k | elsewhere, including after lenition and devoicing (*pataka* > *paˈdak*) |
| final V | ∅ | always |
| aj, aw | e, o | |
| medial unstressed V | ∅ | between single consonants, in words of four syllables |

## Reproducing the history

1. Create Proto-Vesh and enter its lexicon, or substitute your own.
2. Create Veshari with Proto-Vesh as its parent.
3. Enter the complete rules in Veshari’s Sound changes, and the Proto-Vesh words in Test words with their expected outputs.
4. Save and **Derive**: every Proto-Vesh word receives a Veshari descendant, with its four intermediate forms in its etymology.
5. Move palatalization after the reduction rule and observe the effect in **Would change**: *ˈet͡ʃ* becomes *ˈek*, because the conditioning *i* has already become ə, and no split occurs.
