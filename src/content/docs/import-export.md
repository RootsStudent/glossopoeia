# Import and export

Bring a word list into a dictionary from a spreadsheet or file, and take any dictionary out again: whole, or just a selection or a tag.

## Importing

Open **Import** (under Resources) in the language you are adding to. Editors and owners can import; viewers cannot.

### 1. Choose a file

Drop a file on the page or **Choose a file**. Accepted formats, up to 30 MB:

| Format | Notes |
|---|---|
| CSV (`.csv`, `.txt`) | Commas or semicolons, detected automatically. UTF-8 (Excel’s “CSV UTF-8” option). |
| TSV (`.tsv`, `.txt`) | Tab-separated, as copied from a spreadsheet. |
| Excel (`.xlsx`) | The first sheet. |
| JSON (`.json`) | A Glossopoeia JSON export, an array of entries, or an object with an `entries` array. |

Tick **The first row holds column names** if it does (it is detected for you).

### 2. Match the columns

Each column of the file gets a destination. Columns with familiar names (*word*, *lemma*, *gloss*, *meaning*, *POS*, *IPA*…) are matched automatically; change any of them.

| Import as | Notes |
|---|---|
| Headword | Required: choose which column holds it |
| IPA | The first pronunciation |
| Part of speech | Matched by name or abbreviation; new ones are created |
| Word class | Matched by name; new ones are created |
| Definition | Several senses separated by ` \| ` |
| English translation, Gloss | Of the first sense |
| Alternate spellings | Comma-separated |
| Transliteration, Status, Notes | |
| Tags | Separated by `;` or `,`; new tags are created |
| Example sentence, Example translation | One example |
| Etymology: origin, Etymology: source language | |
| Inflected forms | `label: form; label: form` |
| A custom field | Any [custom field](language-settings#custom-fields) of the language |
| Do not import | Leave the column out |

A column with an unknown name is never silently dropped: it becomes a **new custom field** (short text), and the page lists the fields that will be created. Choose *Do not import* to leave it out instead.

### 3. Check the rows

Before anything is saved, every row is checked and sorted into:

- **New entries**: ready to import.
- **Already in the dictionary**: the same headword and part of speech as an existing entry. Choose to **skip them** (keep the existing entry), **update the existing entry with what the file has**, or **add them as separate entries**.
- **Repeated in the file**: the same word twice.
- **Rows with errors**: no headword, a headword over 300 characters, and similar; these are not imported.

### 4. Import

Entries are saved in batches of 500, each one recorded in its history as *Imported*. **Import finished** shows how many entries were new, updated, skipped as duplicates and had errors, and, for a JSON file, how many relationships were linked. If the import stops part way (for example, the connection drops), the entries before the failing batch are saved; running it again with *skip duplicates* continues safely.

> **Tip:** to try an import safely, create a throwaway language, import there, look at the result, then import into the real one.

## Exporting

Open **Export** (under Resources), or use the **Export** menu in the dictionary.

### Which entries

- **All entries**.
- **The selection** you came with, from the dictionary (selected or shown entries).
- **Entries tagged** with a given tag.

### Format and fields

| Format | Contents |
|---|---|
| CSV | The chosen columns, UTF-8 with a byte-order mark so Excel reads accents correctly |
| TSV | The same, tab-separated |
| Excel (`.xlsx`) | The same, as a workbook |
| JSON | **Everything**: the language and its settings (inflection tables, spelling rules, alphabetical order), parts of speech, word classes, tags, custom fields, relationship types, morphemes, morphology rules, the sound inventory and phonology, and every entry in full (senses, pronunciations, examples, forms, etymology, relationships, custom field values) |

For CSV, TSV and Excel, choose the columns. Definitions keep their senses apart with ` | `, and inflected forms are written `label: form; …`, so an exported file imports back cleanly.

JSON is the format to keep as a **backup**. Importing a JSON export into another language brings back its entries with their meanings, pronunciations, examples, forms, etymology and relationships, and creates its parts of speech, word classes and tags as needed; the language’s settings, morphemes, morphology rules and sound inventory stay in the file for reference but are not re-created by importing. Relationships within the language are re-linked by headword once both entries are in the dictionary; relationships of your own custom types, and links to other languages, are not.

## From other tools

- **Spreadsheets**: export as CSV (UTF-8) or `.xlsx`, then import and match the columns.
- **Other conlanging tools**: export the lexicon to a spreadsheet, then import it here. Recreate declensions as [inflection tables](inflection-tables) and pronunciation rules as [spelling rules](pronunciation#from-spelling-to-pronunciation).
- **Sound change rules**: open a plain text file of rules with **Open** on the Sound changes page, then adjust it to the [notation](cb-syntax).
- **The studio**: studio languages are copied into the dictionary when their project is opened; see [The studio](studio).
