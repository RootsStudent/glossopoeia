# Glossopoeia: architecture

Glossopoeia is a workspace for constructed languages and their histories, with accounts, sharing and publishing. It has two parts that share one website and one account: the **dictionary workspace** (current) and the original **studio**.

## Pieces

| Part | Where | What it does |
|---|---|---|
| Website | `src/app` (Next.js 15, React 19) | Landing, sign-in, Home, projects and folders, languages, sharing, settings, documentation (`/docs`), Explore |
| Dictionary workspace | `src/app/(app)/l/[langId]/*`, `src/components/lexicon`, `src/lib/lexicon` | One language at a time: dictionary, entries, collections, word classes, tags, pronunciation, morphology and inflection tables, sound changes and derivation, grammar, etymology, statistics, analysis, quiz, import and export, settings, publishing |
| Studio | `public/studio` (plain JS, no build) | The original single-page studio: lexicon, phonology, sound changes with a test bench, families graph, grammar with forms tables, lessons. Opened at `/studio/index.html?p=<project id>` |
| Studio sync | `public/studio/cloud.js`, `src/app/api/workspace/[projectId]` | Loads and saves a studio project to the account; offline copy; conflict resolution |
| Database | `supabase/` (Postgres with row-level security) | See `supabase/README.md` |

## Data

### Accounts and projects
`projects`, `project_members`, `project_invitations`, `folders`, `profiles`: who owns and can see what. Roles are owner, editor and viewer; visibility is private, link or public. Deleted projects go to the trash for 30 days; earlier versions are kept (`workspace_snapshots`).

### The dictionary (`lx_*` tables)
- `lx_languages`: a language, standalone or in a project, with `settings` (JSON: hidden entry sections, inflection tables, spelling rules, alphabetical order), an optional parent language, and `public_slug` when published.
- `lx_entries` with `lx_senses`, `lx_pronunciations` (and recordings in the private `lx-audio` bucket), `lx_examples`, `lx_forms`, `lx_etymologies`, `lx_relations`, tags, word classes, parts of speech, custom fields, collections, morphemes.
- `lx_changes`: every save of an entry with the previous state, so any version can be restored and deleted entries brought back.
- `lx_sound_changes`: one per language: the source language and the rules (`config.code` and the test words `config.tests`; rules saved before the current notation stay in `config.simple`, `config.lsc` and `config.items`, and can be carried over into the editor).
- Writes to entries go through `SECURITY DEFINER` functions (`lx_save_entry`, `lx_import`, `lx_derive`, `lx_fill_ipa`) that check `lx_can_edit` and write history. Reads are filtered by row-level security (`lx_can_view`).

### Studio projects
`workspaces(project_id, data, version)`: a whole studio project as one JSON document. `save_workspace()` only accepts a save made on top of the current version, so two devices cannot silently overwrite each other. Studio languages can be copied into the dictionary (`src/lib/lexicon/studio-copy.ts`); the copy remembers its source (`lx_languages.source`), which the Home page uses to open the copy instead of the studio.

## Sound changes

`src/lib/lexicon/sound/`:

- **phono/features.ts**: the feature system (major class, manner, laryngeal, place as binary features, length), every IPA symbol's feature bundle, diacritics and their feature effects, splitting Unicode IPA into segments (tie bars, ligatures, combining marks, suprasegmentals), and building the closest IPA spelling for a feature bundle (keeping the source's diacritics, preferring fewer new ones).
- **phono/notation.ts**: the notation. `compile(text)` parses a whole document (rules, sections, `class`, `let`, `func` with `%parameters`, calls, `feature`, `symbol`, `diacritic`, `read`/`write`) into steps, with diagnostics carrying line and column; function calls are expanded with their arguments at compile time. `run(program, word, filter?)` applies the steps in order (simultaneous by default, `@ltr`, `@rtl`, `@repeat`), with α-variables, optional parts, gaps, repetition, negation, exceptions and transparent suprasegmentals, and returns the output, stages, trace and warnings.
- **phono/examples.ts**: the three example sets; every example is run by the tests.
- **phono/convert.ts**: turns rules saved in earlier notations into a starting point in the current one.
- **engine.ts**: `compileAny(config)` gives the `Runner` (`develop(word)` → headword, IPA, earlier forms, trace) used by the page and by derivation.

The documentation pages `sc-reference.md` and `sc-examples.md` are generated from these tables by `scripts/gen-phono-docs.ts`; a test checks they are up to date.

## Grammar tools (`src/lib/lexicon/polyglot.ts`)

Inflection tables (dimensions × ordered find/replace rules with conditions), spelling-to-IPA rules (left to right, first match), and the alphabetical-order collation. Generated forms are not stored; hand corrections are kept as the entry's forms with the label `Table: cell`.

## Tests

`npm test`: unit tests in `src/lib/__tests__` (sound changes, tables, spelling, alphabet, the studio engine). `supabase/tests/run.sh`: builds a scratch database from the migrations and checks permissions and every database function.

## Exports

The dictionary exports CSV, TSV, Excel and JSON (`src/lib/lexicon/xlsx.ts` writes Excel in the browser). The studio writes spreadsheets, chart images, CSV and backups itself (`public/studio/xlsx.js`, `chart.js`).

`AUDIT.md` records the December 2026 audit of the studio's navigation.
