# Browsing and editing the dictionary

The **Dictionary** shows every entry of the current language, as a table or as cards. From here you search, filter, sort, choose what to see, save views, and change many entries at once.

## Table and cards

The **Table** shows one entry per row with the columns you choose; the **Cards** show each entry as it reads in a printed dictionary. Switch with the **View** buttons. Click a headword (or a card) to open the entry.

In the table:

- **Resize** a column by dragging the edge of its header; **move** it by dragging the header.
- **Sort** by clicking a header; click again to reverse. The **Sort by** menu does the same.
- **Columns** chooses which columns are shown and their order; **Reset columns** goes back to the default.
- Long lists are split into pages; **Previous** and **Next** move between them.

### Columns

| Column | What it shows |
|---|---|
| Headword | The entry’s main form |
| IPA | The first pronunciation |
| Part of speech, Word class | As set in the entry |
| Definition, Translation, Gloss | From the entry’s senses (several senses are numbered) |
| Tags, Morphemes | What the entry is labelled with or built from |
| Status | Draft, In review, Approved or Deprecated |
| Alternate spellings, Transliteration | From Basic information |
| Notes, Examples, Etymology, Related words | Summaries of those sections |
| Inflected forms | Forms stored in the entry (corrected table forms and other forms) |
| Created, Last modified | Dates |
| Custom fields | One column per field defined in [Language settings](language-settings) |

## Search

The search box looks through headwords, alternate spellings, transliteration, IPA, definitions, translations, glosses, tags, examples, etymology, notes, custom fields, stored forms, and every form the [inflection tables](inflection-tables) make. Typing `walken` finds *walk* if the tables produce *walken*.

Accents are ignored by default, so `e` finds `é`. Turn **Match accents** on when é and e are different letters in your language.

<kbd>/</kbd> or <kbd>Ctrl K</kbd> puts the cursor in the search box.

## Filters

**Filters** narrows the list with conditions on any column:

- Text columns: *contains*, *does not contain*, *is*, *is not*, *starts with*, *ends with*, *is empty*, *is not empty*, and *matches pattern* (a regular expression such as `^k.*a$`; capitals are ignored unless **Match accents** is on, and a pattern with a mistake in it is skipped).
- Lists (part of speech, word class, status): *is*, *is not*, *is empty*, *is not empty*.
- Tags and morphemes: *includes*, *does not include*, *is empty*, *is not empty*.
- Numbers: =, ≠, <, >, *is empty*, *is not empty*.
- Yes-or-no fields: *is yes*, *is not yes*.
- Dates: *in the last … days*, *before*, *after*, *is empty*.

**Add condition** adds a line. Above the conditions, **Show entries that match** chooses **all conditions (AND)** or **any condition (OR)**. **Clear search and filters** shows everything again.

## Saved views

A **view** remembers the columns, sort, search and filters. Open **Views**, give the current setup a name and save it; choose it later to get the same list back. **Replace with the current settings** updates a view. Views are personal: other people who open the language do not see yours.

## Changing many entries at once

Tick the boxes at the start of rows (or press <kbd>Ctrl A</kbd> to select every entry shown), and a bar appears with the number selected and:

- **Part of speech**, **Word class** and **Status**: set them for every selected entry.
- **Add tag** and **Remove tag**.
- **Set field**: a [custom field](language-settings#custom-fields), for every selected entry.
- **Duplicate**: copies the entries as new entries you can edit freely.
- **Export**: the selected entries as a CSV file.
- **Delete**: removes them, after asking. They can be restored from [Deleted entries](history-and-safety#deleted-entries).
- **Clear selection**.

Bulk changes are saved like any other change, so each entry’s history records them.

## Adding and exporting entries

**Add entry** opens a short form above the list for adding words one after another: the word, and optionally a definition, part of speech and IPA. See [Adding words](entries#adding-words). **Import a file** brings in a word list; see [Import and export](import-export). The [Word generator](word-generator) suggests new words that fit the language.

The **Export** menu above the table downloads the **shown entries** or the **selected entries** as CSV, or opens the full Export page (**More formats and fields…**).

## Viewers

People with the viewer role see the dictionary as **read only**: they can search, filter, save views for themselves, and export.
