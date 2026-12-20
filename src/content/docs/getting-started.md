# Your first language

This walk-through builds a small language from nothing: its sounds, a few words, a plural, and a daughter language that inherits its words through sound changes. Each step links to the full page for that tool.

## 1. Create an account and a language

1. Sign up with an email address and password, and confirm the email if asked.
2. On the **Overview**, choose **Create**. The same page opens from **New language** anywhere in the app.
3. Under **What are you creating?**, keep **A constructed language**. The other choices are a proto-language, a daughter language or dialect of one you have, a natural language, a language family or project, or a kind you name yourself.
4. Give it a name (for example *Old Veshari*). The name in the language and a description are optional and can be changed later.
5. If you have projects, choose one to keep it in, choose **New project…** to start one, or leave it standalone. Projects group related languages, such as a family; see [Projects, languages and the workspace](concepts).
6. Under **How to begin**, keep **Common parts of speech** to get noun, verb, adjective and the rest, and choose **Create language**.

The language opens in its **Dictionary**, which is empty. Every tool in the sidebar now works on this language. To switch to another language, use the **language switcher** in the sidebar (on a phone, at the top of the screen); it keeps you on the same page, so from one language's Grammar you go to the other's Grammar.

> **Tip:** to look around first, choose **Create** on the Overview and, under **Or start from a finished example**, pick **Examplish**: your own copy of a small language with every tool filled in. **Latin to Italian** is a larger worked example with 2,000 entries, attested sound changes and paradigms.

> **Guided set-up:** under **How to begin** on the **Create** page, choose **Guided set-up** (an empty Overview also offers it). The language is created and a guide appears at the top of its pages, with five steps: its sounds, ten words, an inflection table, the grammar, and a daughter language. The first three tick themselves off as you do them; the last two you tick by hand. Fold the guide, or close it with ×.

## 2. Choose the sounds

Open **Pronunciation**.

1. Add the consonants and vowels to the **inventory**: type a symbol such as `p` or `ʃ` and it is placed on the IPA chart. Under **Spelling and allophones**, give each its spelling if it is written differently, for example `ʃ` written `sh`.
2. Describe the syllables, phonotactics, stress and tone under **Syllables, phonotactics, stress and tone**.
3. Under **From spelling to pronunciation**, choose **Start from the sound inventory**. Each spelling now turns into its IPA, so entries can get their pronunciation automatically.

See [Sounds, spelling and IPA](pronunciation).

## 3. Add words

- In the **Dictionary**, choose **Add entry**. Type the word, a definition and the part of speech, and press <kbd>Enter</kbd>: the entry is created and the form is ready for the next word. Open a word later to add its pronunciation, more senses, examples and the rest; the editor saves as you type.
- Next to the IPA field, **From spelling** fills in the pronunciation.
- For many words at once, open the **Word generator**: it suggests words that fit your sounds. Tap the ones you like, give each a meaning, and add them as draft entries.
- Already have a word list? **Import** reads CSV, TSV, Excel and JSON files; see [Import and export](import-export).

## 4. Give nouns a plural

Open **Morphology** and, under **Inflection tables**:

1. Name a table *Noun declension* and choose the part of speech *Noun*. It starts with a dimension *Number: singular, plural*.
2. Add a rule: **Applies to** *plural*, **Find** `$` (the end of the word), **Replace with** `en`.
3. Save. Every noun now shows its singular and plural in its entry, and the dictionary search finds plural forms too.

Add a *Case* dimension to get a full declension grid. See [Inflection tables](inflection-tables).

## 5. Make a daughter language

1. Create a second language, for example *Veshari*, and in **Language settings → Details** choose *Old Veshari* as its parent.
2. Open **Sound changes** in the new language. The source language is already the parent.
3. Write a few changes, one per line:

```
p > b / V_V
k > t͡ʃ / _{i e}
V > 0 / VC_#
```

   `V` is the built-in class of vowels and `C` of consonants; `_` marks where the sound is and `#` the end of the word.
4. Type some words under **Test words** to see the results; click a word to see each change step by step.
5. Press **Save**. In the **Derive** section below the rules, check the preview and create the new entries. Every word of *Old Veshari* now has a descendant in *Veshari*, with its earlier forms and the changes it went through.

See [Sound changes](sound-changes) and the [example sets](sc-examples).

## 6. Write the grammar, share, publish

- **Grammar** holds documents with headings, tables, glossed examples and links to entries; see [Grammar documents](grammar).
- Invite editors or viewers to a project, or publish a dictionary for anyone to read; see [Sharing and publishing](sharing-and-publishing).
- Export the dictionary whenever you like; see [Import and export](import-export).
