# Entries

An entry is one word of the language with everything known about it. It opens from the dictionary (click a headword) or with **Add entry**, and is divided into sections that can be folded away.

## Saving

Changes are kept as you type but saved only when you press **Save** (or <kbd>Ctrl S</kbd>). **Save and add another** saves and opens a blank entry. If you try to leave with unsaved changes, you are asked first.

If someone else saved the same entry after you opened it, saving does not overwrite their work: you are told, and **Reload the entry** shows the current version so you can apply your change again.

The arrows beside the title open the previous and next entry of the dictionary list. **Duplicate** makes a copy of the entry. **Delete** removes it after asking; it can be restored from [Deleted entries](history-and-safety#deleted-entries).

## Sections

### Basic information

- **Headword**: the entry’s main form (required).
- **Status**: *Draft*, *In review*, *Approved* or *Deprecated*. Deprecated entries are left out of quizzes and published dictionaries.
- **Alternate spellings** (comma-separated) and **Transliteration**.
- **Pronunciation**: any number, each with its **IPA**, an optional **label** (dialect, register…) and a **recording**. **From spelling** fills in the IPA from the language’s [spelling rules](pronunciation#from-spelling-to-pronunciation).

#### Recordings

Each pronunciation can have one recording. **Record** uses the microphone (the browser asks for permission); **Upload** takes an audio file. **Play** listens back. Recordings are private: only people who can open the language can play them, and they are not part of published dictionaries. Save a new entry once before adding a recording.

### Meaning

One or more **senses**, numbered, each with:

- **Definition**: a full description in any language.
- **English translation**: a short equivalent, used by search, quizzes and comparisons.
- **Gloss**: the short label for interlinear glosses, such as `river.N` or `go.PST`.
- **Usage label**: *poetic*, *archaic*, *slang*…
- **Context**: where or how this sense is used.

The ↑ and ↓ buttons reorder senses.

### Grammar

**Part of speech** and **Word class** (choose one, or **New word class…** to make one right there), and the custom fields placed in this section, such as gender, noun class or aspect. Define those fields in [Language settings](language-settings#custom-fields).

### Usage

**Examples**, each with the **sentence**, a **word-by-word gloss** (words line up with the sentence), a **translation** and **usage notes**.

### Morphology

- **Built from**: the morphemes the word is made of, in order. Type a root or affix to find it, or create a new morpheme on the spot. See [Morphemes](morphology).
- **Inflection tables**: every [table](inflection-tables) for the entry’s part of speech, filled in from the headword. Change any cell to correct it by hand; the correction is marked, kept with the entry, and ↺ returns to the rule’s form.
- **Inflected and derived forms**: any other forms, each with a label (**Add a form**). **Fill from rules** adds the forms that the language’s [morphology rules](morphology#morphology-rules) make; **Morphemes and rules** opens the Morphology page.
- **Roots, compounds and derivations**: links between whole entries are listed here and edited as [relationships](#relationships).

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

Links to other entries, in this language or another you can open:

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

### Metadata

**Tags** (tick existing ones, or type a new tag and press Enter), **Notes**, custom fields placed here, the dates the entry was created and last modified, and its **history**.

## History

Every save is kept. **Edit history** lists who changed the entry, when and how (created, edited, imported, derived by sound changes, restored). **Restore the version before this** on an edit brings the entry back to how it was before that edit; owners and editors can restore. Restoring is itself saved as a change, so it can be undone too.

## Discussion

Below the entry, anyone who can open the language can leave a **comment**, for example to question a definition. Comments show their author and time; authors can **Edit** or **Delete** their own. A comment that has been dealt with can be marked **Resolve**d, by its author or by an owner or editor, and **Reopen**ed later. Resolved comments are folded away under **Show … resolved**. <kbd>Ctrl Enter</kbd> sends.

## Hiding sections

Languages that do not need every section can hide some for all their entries: **Language settings → Entry sections**. Hidden sections keep their data, and an entry with hidden sections says so, with a **Choose sections** link.
