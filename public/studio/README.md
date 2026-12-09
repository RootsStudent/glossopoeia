# Glossopoeia Studio

The language workspace that Glossopoeia opens for each project at `/studio/index.html?p=<project id>`.
It is plain JavaScript with no build step. The website around it (accounts, projects, sharing) is the Next.js app in `src/`.

- **Dictionary**: roots, compounds and same-form words, linked to the words built from them. Search by meaning, form, IPA or any inflected form.
- **Sound changes**: an ordered rule list per language, with dated stages, feature matrices, syllables and Lexurgy-style options.
- **Families**: split a language off at any rule, borrow words at a given year, and see every language on a timeline.
- **Forms and Grammar**: inflection tables that evolve with the language, grammar sections with tables and glossed examples, charts and PDF printing.
- **Translate**: English to the language using the dictionary and forms tables. It learns word order, word choices and forms from corrections, and can write what it learns into the Grammar page.
- **Learn**: lessons with exercises, XP and streaks.
- **Exports**: spreadsheets (.xlsx), CSV, chart images and JSON backups.

## How it stores data

`cloud.js` loads and saves the project's workspace through `/api/workspace/<id>`, with version checks so two editors can't silently overwrite each other. It keeps an offline copy in IndexedDB. Viewers get a read-only studio, and `&view=1` shows owners what viewers see.

## Files

| File | Purpose |
|---|---|
| `index.html`, `style.css`, `app.js` | the studio |
| `evolve.js` | the sound-change engine |
| `translate.js` | the translator |
| `xlsx.js`, `chart.js` | spreadsheet and chart exports |
| `cloud.js`, `theme.js` | account sync, view mode, appearance |
| `examplish.json` | the Examplish example family (also copied into each new account) |
| `sw.js`, `manifest.webmanifest`, `icons/` | offline use and installing |

If you change any file here, change the `CACHE` name at the top of `sw.js` so devices pick up the update.
