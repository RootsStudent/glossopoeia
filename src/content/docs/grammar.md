# Grammar documents

The **Grammar** page holds the language’s reference grammar as documents: headings, paragraphs, lists, tables, glossed examples, IPA, and links to dictionary entries. Start with an overview, then a document per topic (sounds, nouns, verbs, word order), and group them into parts.

## Documents

- **New document** (or **Write the first document**) opens the editor with a **Title** and an optional **Part**, such as *Phonology*, *Nouns* or *Verbs*. Documents with the same part are listed together.
- Move documents up and down in the list to set their order.
- A document opens for reading; **Edit** opens the editor, with the text on one side and a **preview** on the other. **Save** (or <kbd>Ctrl S</kbd>) keeps the changes and **Cancel** discards them; leaving with unsaved changes asks first.
- **Delete** removes a document for good, after asking; entries it links to are not affected.
- Long documents get an **In this document** list of their headings.

The toolbar inserts each kind of formatting: **Heading**, **List**, **Table**, **Glossed example**, **IPA** and **Link to entry**.

## Formatting

```
# Heading
## Subheading
### Minor heading

Paragraphs are separated by blank lines; **bold** and *italic*.

- a list item
- another

| Case | Singular | Plural |
| --- | --- | --- |
| Nominative | tala | talar |
| Genitive | talais | talaris |

ex: kanis-i domu
gl: dog-PL house
tr: 'the dogs' house'

Phonemic /ˈtala/ and phonetic [ˈtaːla] transcriptions.
A link to an entry: [[tala]].
```

| Write | Shows |
|---|---|
| `# Heading`, `## …`, `### …` | Three levels of heading |
| `**bold**`, `*italic*` | **bold**, *italic* |
| `- item` | A list |
| Lines starting with `\|` | A table; a row of `---` under the first row makes it a header row |
| `ex:` `gl:` `tr:` | A numbered glossed example: the sentence, a word-by-word gloss whose words line up under it, and a translation (`ex:` alone is fine) |
| `/…/` and `[…]` | Phonemic and phonetic transcription, in the IPA font |
| `[[headword]]` | A link to that entry; the preview marks links to words not in the dictionary |

If a gloss line has more words than its example, the editor points it out.

## Tips

- Keep the paradigm tables of the [Inflection tables](inflection-tables) in the Morphology page, and describe them in the grammar: the tables are then always correct, and the grammar explains them.
- Link words generously with `[[…]]`: readers can jump to the entry, and you notice when a linked word is missing from the dictionary.
