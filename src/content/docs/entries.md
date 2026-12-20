# Entries

An entry is one word of the language with everything known about it. Creating a word and documenting it are separate steps: a word is added in seconds with only its headword, and its pronunciation, senses, grammar, morphology, etymology and relationships are added whenever you get to them.

## Adding words

**Add entry** in the dictionary opens the **Add words** form above the list:

- **Word**: the headword, the only thing required.
- **Definition**: what it means (optional).
- **Part of speech** (optional). It stays selected for the next word, since word lists are often typed one part of speech at a time.
- **IPA** (optional). If the language has [spelling rules](pronunciation#from-spelling-to-pronunciation), it is filled in from the spelling as you type; type over it to change it.

<kbd>Enter</kbd> (or **Add word**) creates the entry and clears the form for the next word, with the cursor back in **Word**. The words added so far are listed under the form; click one to open it. **Add and open** (<kbd>Ctrl</kbd> <kbd>Enter</kbd>) creates the entry and opens it in the editor. If the dictionary already has an entry with the same headword, the form says so and links to it, but still lets you add another. <kbd>Esc</kbd> or × closes the form.

## Reading an entry

Clicking a headword opens the entry for reading: the word and its pronunciations (with **Play** for recordings), its part of speech, word class and status, then its numbered senses, examples, grammatical properties, forms and morphology, etymology, relationships, tags and notes. Only sections with something in them are shown; the others are listed at the end as **Not recorded yet**, each a link straight to that section of the editor.

The arrows at the top open the previous and next entry of the dictionary list. The ⋯ menu has **Duplicate**, **Add another word** and **Delete** (after a confirmation; deleted entries can be restored from [Deleted entries](history-and-safety#deleted-entries)). Below the entry are its dates, its [history](#history) and the [discussion](#discussion).

## Editing an entry

**Edit** (or the key <kbd>E</kbd>), or **Edit** beside a section, opens the editor.

The editor starts with the word itself: the **headword** in large type, and under it the main pronunciation (**IPA**), **Part of speech**, **Word class** and **Status**, then **Romanization**, **Other spellings** and any further pronunciations. The other sections follow, each a heading with a one-line summary (*3 senses*, *2 forms*, *None yet*); click a heading to open or fold it. Sections open when they have something in them.

On a wide screen an index of the sections stays beside the form; each shows how many items it holds, and choosing one goes to it. On a narrow screen a slim bar stays at the top instead, with the word, its pronunciation and part of speech, and a **sections menu** for going to any section (or folding them all).

Fields are laid out as labelled rows rather than boxes: a field shows its outline when you point at it or type in it. Anything optional stays out of the way until you add it: a sense shows its definition and English translation, with **+ Gloss**, **+ Usage label** and **+ Context** to add the others.

**Changes save by themselves** a moment after you stop typing. The state is shown beside the title (in the bar at the bottom on a phone): *Unsaved changes*, *Saving…* or *All changes saved*. <kbd>Ctrl</kbd> <kbd>S</kbd> saves at once. Changes are also saved when you choose **Done**, go to another entry or page, or switch to another app. A burst of edits is a single change in the entry’s history.

If a change cannot be saved, the editor says *Not saved*, with the reason and **Try again**. An entry cannot be saved without a headword. If someone else saved the same entry after you opened it, your version does not overwrite theirs: you are told, and **Reload the entry** shows the current version.

**Done** saves and returns to the reading view.

## Sections

### Word and pronunciation

- **Headword**: the entry’s main form (required).
- **Status**: *Draft*, *In review*, *Approved* or *Deprecated*. Deprecated entries are left out of quizzes and published dictionaries.
- **Other spellings** (separated by commas) and **Romanization** (a transliteration or transcription).
- **Pronunciations**: the main one is typed under the headword; **Add another pronunciation** adds more. Each has an optional **label** (dialect, register…) and a **recording**, and ↑ makes another one the main pronunciation. When the language has [spelling rules](pronunciation#from-spelling-to-pronunciation), **From spelling** under the IPA fills it in from the headword.

#### Recordings

Each pronunciation can have one recording. **Record** uses the microphone (the browser asks for permission); **Upload** takes an audio file. **Play** listens back. Recordings are private: only people who can open the language can play them, and they are not part of published dictionaries. A new pronunciation can have a recording as soon as it has been saved, a moment after you type it.

### Meanings

One or more **senses**, numbered, each with:

- **Definition**: a full description in any language.
- **English translation**: a short equivalent, used by search, quizzes and comparisons.
- **Gloss**: the short label for interlinear glosses, such as `river.N` or `go.PST`.
- **Usage label**: *poetic*, *archaic*, *slang*…
- **Context**: where or how this sense is used.

The definition and translation are always shown; **+ Gloss**, **+ Usage label** and **+ Context** add the others to that sense. **Add a sense** adds another; ↑ and ↓ reorder them and × removes one (no confirmation: the change can be undone from the [history](#history)).

### Grammar

**Part of speech** and **Word class** (choose one, or **New word class…** to make one right there), and the custom fields placed in this section. No grammatical category is built in: gender, noun class, animacy, countability, aspect or anything else the language has are fields you define in [Language settings](language-settings#custom-fields), each a short text, a choice from a list, several choices, a number or yes-or-no.

### Usage and examples

**Examples**, each with the **sentence**, a **word-by-word gloss** (words line up with the sentence), a **translation** and **usage notes**.

### Morphology and forms

- **Built from**: the morphemes the word is made of, in order. Type a root or affix to find it, or create a new morpheme on the spot. See [Morphemes](morphology).
- **Inflection tables**: every [table](inflection-tables) for the entry’s part of speech, filled in from the headword. Change any cell to correct it by hand; the correction is marked, kept with the entry, and ↺ returns to the rule’s form.
- **Inflected and derived forms**: a table of forms, each with a label, the form and its IPA (**Add a form**; ↑ ↓ reorder, × removes). **Fill from rules** adds the forms that the language’s [morphology rules](morphology#morphology-rules) make; **Morphemes and rules** opens the Morphology page.
- **Roots, compounds and derivations**: the entries this word is built from. Choose the kind (*Has root*, *Compound of*, *Derived from*, or the other way round: *Root of*, *Component of*, *Derived into*), find the other entry by typing its headword or definition, and **Add**. These links are relationships, shown on both entries, and are listed here rather than under Relationships.

### Etymology

- **Original root or etymon** (such as `*suba`) and **Source language**.
- **Source entry**: the word (in this language or another language of the project) this one comes from, linked so you can follow it.
- **Borrowing**: from where, when and how it was borrowed.
- **Historical forms, oldest first**: earlier forms with their stage or date.
- **Sound change history** and **Semantic development**.
- **Notes**.

Leave everything empty when the origin is unknown.

Words derived by [sound changes](sound-changes) have these filled in automatically: the source word, its earlier forms and each change.

### Relationships

Links to other entries, in this language or another you can open (the morphological ones, *Has root*, *Compound of* and *Derived from*, are added under [Morphology and forms](#morphology-and-forms)):

| Kind | Reads the other way as |
|---|---|
| Synonym, Antonym, Cognate, Dialectal equivalent, Related | the same |
| Derived from | Derived into |
| Borrowed from | Lent to |
| Compound of | Component of |
| Has root | Root of |
| Variant of | Has variant |
| Inherited from | Descendant |

A relationship is stored once and shown on both entries. You can add your own kinds in [Language settings](language-settings#relationship-types).

### Tags and notes

**Tags** appear as chips: type in **Add a tag** to find one of the language’s tags, or press <kbd>Enter</kbd> on a new name to create it; × removes a tag, and <kbd>Backspace</kbd> in the empty box removes the last. Then **Notes**, and the custom fields placed here. Custom fields with several choices are shown as chips you switch on and off.

## History

Every change is kept. **Edit history**, at the foot of the reading view, lists who changed the entry, when and what (created, edited, imported, derived by sound changes, restored). Edits one person makes within ten minutes of each other count as one change. **Restore the version before this** on an edit brings the entry back to how it was before that edit; owners and editors can restore. Restoring is itself saved as a change, so it can be undone too.

## Discussion

Below the entry, anyone who can open the language can leave a **comment**, for example to question a definition. Comments show their author and time; authors can **Edit** or **Delete** their own. A comment that has been dealt with can be marked **Resolve**d, by its author or by an owner or editor, and **Reopen**ed later. Resolved comments are folded away under **Show … resolved**. <kbd>Ctrl Enter</kbd> sends.

## Hiding sections

Languages that do not need every section can hide some for all their entries: **Language settings → Entry sections**. Hidden sections keep their data, and an entry with hidden sections says so, with a **Choose sections** link.
