# Glossarium — architecture

Glossarium is a studio for constructed languages and their histories, with accounts and sharing.

## Pieces

| Part | Where | What it does |
|---|---|---|
| Website | `src/app` (Next.js 15, React 19, Tailwind) | Landing page, sign-up/sign-in/password reset, dashboard of projects, folders, sharing and invitations, account settings |
| Studio | `public/studio` (plain JS, no build) | The language workspace: lexicon, phonology, sound changes with a test bench, families, grammar with forms tables, word histories. Lessons and the translator are present but switched off (`FEATURES`). Navigation is described in AUDIT.md. Based on Conlang Workbench |
| Studio sync | `public/studio/cloud.js` + `src/app/api/workspace/[projectId]` | Loads and saves the project's studio workspace to the account; keeps a device copy for offline use; resolves conflicts between devices |
| Database | `supabase/migrations` (Postgres + row-level security) | Accounts, projects, members, invitations, folders, and one versioned `workspaces` document per project |

Open a project at `/studio/index.html?p=<project id>`. Add `&view=1` for **view mode**, which shows the
project exactly as a viewer sees it.

## Data

- `projects`, `project_members`, `project_invitations`, `folders`, `profiles`: who owns and can see what.
  Roles are owner, editor and viewer; visibility is private, link or public.
- `workspaces(project_id, data, version)`: the whole studio project (families, languages, words, rules,
  forms tables, grammar, lessons) as one JSON document. `save_workspace()` only accepts a save made on top
  of the current version, so two devices can't silently overwrite each other; the studio then offers
  "Load theirs" or "Keep mine". `workspace_summaries()` gives the dashboard names and word counts.
- Row-level security: viewers read, editors write, strangers see nothing. Tested in
  `supabase/tests/rls_test.sql` from the point of view of an owner, editor, viewer and stranger.
- The older per-word tables (`languages`, `entries`, `sound_changes`, …) remain for projects made before the
  studio; the first time such a project is opened, `src/lib/studio-convert.ts` turns it into a workspace.

## Sound changes

`public/studio/evolve.js` applies ordered rules to every word, grouped into dated stages:

- `A > B / L _ R // exception`, sets `{p t k}`, classes `V C`, `#` word edge, `!` not, `∅` insert/delete,
  `%1` copies, `C+ C* (C)`, several environments with `|`, regular-expression rules.
- Feature matrices: `[voiceless stop] > [voiced] / V _ V`. Features come from the IPA of each symbol
  automatically (voice, manner, place, height, backness, rounding, stress, plus shorthands such as
  labial, obstruent, sonorant) and can be declared: `Feature +long`, `Symbol ā: vowel low central +long`.
- `$` syllable breaks; `else` alternatives; per-rule options `ltr:`, `rtl:`, `propagate:`, `cleanup:`.
- Spelling and IPA tables may contain rules with environments.

Tests: `npm test` (engine, with the Latin to Italian example as a regression check, and the translator) and `npm run test:db`.

## Exports

Spreadsheets (.xlsx: dictionary, sound changes, tables, every inflected form, grammar) are written in the
browser by `public/studio/xlsx.js`; chart images by `public/studio/chart.js`; CSV, backups and single-language
files by the studio itself.
