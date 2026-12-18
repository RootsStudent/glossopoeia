# IPA, diacritics and Unicode

Rules and words are written in the International Phonetic Alphabet. The engine reads them as **segments**: one base symbol together with its diacritics and modifier letters. Every built-in symbol has a full set of distinctive features, so rules can match and change sounds by their features as well as by their symbols. The complete list is in the [Notation reference](sc-reference).

## Sounds

Type IPA directly, or insert it from the **IPA** tab below the editor.

```
θ > f
x > h
ŋ > n / _#
ɣ > 0 / V_V
```

A run of IPA without spaces is a sequence of sounds: `sk` is s followed by k, `aka` is three sounds. Spaces between sounds are optional: `s k` is the same as `sk`.

Supported symbols include every pulmonic consonant on the IPA chart (plosives, nasals, trills, taps, fricatives, lateral fricatives, approximants, lateral approximants), implosives (ɓ ɗ ʄ ɠ ʛ), clicks (ʘ ǀ ǃ ǂ ǁ), labial-velars (k͡p g͡b ŋ͡m), w ʍ ɥ ɫ, the common affricates, and all 28 vowels.

**a is central.** IPA’s *a* is officially an open front vowel, but almost every transcription uses it for the central open vowel, so Glossopoeia treats *a* as [-front, -back]. The open front vowel is *æ*; the back one *ɑ*.

**g and ɡ** (the IPA’s script g, U+0261) are both the voiced velar plosive. A g produced by a rule is written g.

## Affricates and tie bars

An affricate is one sound, written with a tie bar: `t͡s`, `d͡ʒ`, `p͡f`. The tie bar below (`t͜s`) means the same and is read as the tie bar above. The single-character ligatures ʦ ʣ ʧ ʤ ʨ ʥ are read as their tie-bar spellings.

Without a tie bar, `ts` is two sounds, t then s: in phonology the difference matters (*cats* vs *tsetse*). To write affricates without tie bars, declare them:

```
symbol ts = t͡s
symbol tʃ = t͡ʃ
```

After this, `ts` is one sound with the features of t͡s, in rules and in words. The same works for any digraph: `symbol aa = a[+long]` makes *aa* one long vowel.

## Diacritics and modifier letters

A diacritic belongs to the sound before it. Diacritics with a phonological meaning change the sound’s features; the others are kept with the sound exactly as written:

| | Examples |
|---|---|
| Laryngeal | voiceless ̥, voiced ̬, aspirated ʰ, breathy ̤, creaky ̰, ejective ʼ, glottalized ˀ |
| Nasality | nasalized ̃ |
| Secondary articulation | labialized ʷ, palatalized ʲ, velarized ˠ, pharyngealized ˤ |
| Length and syllabicity | long ː, syllabic ̩ ̍, non-syllabic ̯ ̑ |
| Place | dental ̪, apical ̺, laminal ̻, retracted ̠ (on coronals: postalveolar) |
| Tongue root | advanced ̘, retracted ̙ |
| Kept as written | half-long ˑ, extra-short ̆, release marks ⁿ ˡ ̚, advanced ̟, centralized ̈, raised ̝, lowered ̞, more or less rounded ̹ ̜, rhoticity ˞, tone marks and tone letters |

The **Diacritics** tab lists all of them with their Unicode code points and feature effects, and previews each on a sound you choose: type *k* in the **on** box to see kʷ, kʲ, kʰ, k̚ …

Because diacritics are features, rules keep them unless they say otherwise:

```
[-voice] > [+voice] / V_V        atʰa > adʰa   (aspiration kept)
V > [+long] / _#                 tã > tãː      (nasality kept)
```

### Matching sounds with diacritics

A sound written in a rule matches exactly that sound: `a` matches *a* but not *aː* or *ã*. To match a sound with or without a mark, use features: `[+syllabic, +low]` matches *a*, *aː*, *ã* and *ãː*; `V[+long]` matches every long vowel.

### Giving a mark a meaning

Some marks have no features by default (the macron is officially a mid tone in IPA). Declare what a mark means in your rules:

```
diacritic ◌̄ = [+long]
V[+long] > [-long] / _CC          āttā > attā
```

Write the mark alone or on a dotted circle (◌) so it’s easy to see. A declared mark is used both to read words and to build new sounds.

## Length, stress and tone

- **Length** is the feature [long], written ː: `V > [+long] / _#`. Geminates can be written as two consonants (`tt`) or as a long one (`tː`); they are different spellings, so choose one.
- **Stress** is written with ˈ before the stressed syllable, and has a full section of its own on [Rules and rule order](sc-rules#stress): `stress penult` places it, `[+stress]` and `STRESSED` match it, and `V > [+stress]` moves it.
- **Stress marks** ˈ ˌ, the syllable break `.`, the linking mark ‿ and the group marks | ‖ are **transparent**: rules skip over them, so `p > b / V_V` changes *aˈpa* to *aˈba*, and the mark stays where it was.
- **Tone** marks are features of the vowel: á `[+hightone]`, ā `[+midtone]`, à `[+lowtone]`, ǎ `[+rising]`, â `[+falling]`. A vowel has one tone, and giving it a new one replaces the old: `V > [+lowtone] / [+voice, -sonorant]_` turns *bá* into *bà*. Other tone marks (ő ȁ, and the contours ᷄ ᷅ ᷈) and tone letters (˥ ˦ ˧ ˨ ˩) belong to their sound and are kept through every change; match them as written. See [Tone](cb-stress#pitch-and-tone-related-changes) in the cookbook.
- **Closed and open syllables**: `[+closed]` is a vowel in a syllable that ends in a consonant, `[-closed]` one in an open syllable (built-in classes `CLOSED` and `OPEN`). Like stress, it follows from the word.

## Spelling in and out

Words in a dictionary are often spelled rather than written in IPA. Two kinds of line convert between them:

```
read ch > t͡ʃ
read y > j
write t͡ʃ > ch
write aː > ā
```

`read` lines turn the spelling of each source word into the sounds the rules work on; `write` lines turn the result back into spelling. All the `read` lines apply together, in one pass through the word: where several could apply at the same place, the longest spelling wins, so with `read c > k` and `read ch > t͡ʃ`, *chica* is read as *t͡ʃika*, not *khika*, whatever the order of the lines. A sound produced by one line is never changed again by another. `write` lines work the same way. When words are derived, the result before `write` becomes the entry’s IPA, and the result after it becomes the headword; under Test words, a spelled result is shown after the IPA in ‹angle brackets›.

## Unicode

IPA can be typed in more than one way: *ã* is one character (U+00E3) or *a* followed by a combining tilde (U+0061 U+0303). Glossopoeia treats both the same, in rules and in words, and writes results in the composed form where one exists. In particular:

- Combining marks are put in a consistent order, so *ã̰* and *ã̰* typed in different orders match.
- Precomposed letters are read correctly; *ç* stays one sound (the voiceless palatal fricative), not c with a cedilla.
- Tie bars below and above are the same; ligature affricates are read as tie-bar affricates.
- Spacing modifier letters (ʰ ʷ ʲ ː and tone letters) are put in a consistent order when a sound is built: secondary articulation, then laryngeal marks, then length, then tone.

A character the engine doesn’t know as an IPA symbol still works in rules, matched exactly as written, but it has no features: a rule written with features skips it, and the editor warns you about it in rules (and the results warn about it in words). Give it features with `symbol x = …` (see [Features](sc-features#symbols-of-your-own)).
