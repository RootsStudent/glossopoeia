# Database scripts

Glossopoeia keeps its data in Supabase (PostgreSQL). Every change to the database is a numbered file in `migrations/`. The `fix-*.sql` files are the same changes, packaged to paste into the **Supabase SQL editor** (Dashboard → SQL Editor → New query → paste → Run).

All scripts are **safe to run more than once**. None of them deletes or rewrites existing data.

## What to run

| Your database | Run |
|---|---|
| A brand-new Supabase project | `setup.sql`, then `fix-10.sql` |
| Set up before the redesign (December 2026), or not sure | `fix-10.sql`: it contains every update since the redesign |
| Already ran `fix-10.sql` before 15 December | `fix-12.sql` if you have not, then `fix-13.sql`, then `fix-14.sql` |
| Already ran `fix-12.sql` | `fix-13.sql`, then `fix-14.sql` |
| Already ran `fix-13.sql` | `fix-14.sql` |

If a page says “needs the latest database update”, running `fix-10.sql` always brings the database fully up to date.

## The scripts

| File | Contents | Migration |
|---|---|---|
| `setup.sql` | The original schema: accounts, projects, members, studio workspaces, publishing, account deletion | 1–11 |
| `fix-10.sql` | **Everything since the redesign** (parts 1–6 below) | 12–17 |
| `fix-11.sql` | Part 4 alone: collections, morphology, pronunciation inventory, etymology | 15 |
| `fix-12.sql` | Part 5 alone: recordings, sound changes and derivation, comments, published dictionaries | 16 |
| `fix-13.sql` | Part 6 alone: bulk IPA from spelling rules, inflection tables on published dictionaries | 17 |
| `fix-14.sql` | Part 7 alone: creating a language outside a project (fixes “You do not have permission”) | 18 |

Parts of `fix-10.sql`: 1 trash and version history (12), 2 home dashboard (13), 3 the dictionary (14), 4 collections and morphology (15), 5 recordings, sound changes, comments, publishing (16), 6 bulk IPA and public tables (17).

`archive/` holds the older one-off scripts (`fix-1` to `fix-9`). Their changes are already in `setup.sql` and `fix-10.sql`; they are kept for history only.

## Migrations

| Migration | What it adds |
|---|---|
| 01–04 | Core schema, row-level security, functions, storage buckets |
| 05–06 | Fixes for project creation and avatar uploads |
| 07–08 | Studio workbench and phonology settings |
| 09 | Studio workspaces (one document per studio project) |
| 10 | Deleting your own account |
| 11 | Publishing and Explore |
| 12 | Trash (30 days) and project version history |
| 13 | Home dashboard: language summaries, activity, notes |
| 14 | The relational dictionary: `lx_languages`, entries, senses, pronunciations, examples, tags, word classes, custom fields, history (`lx_changes`) |
| 15 | Collections, morphemes and morphology rules, sound inventory, etymology links |
| 16 | Recordings (`lx-audio` bucket), sound changes (`lx_sound_changes`), derivation (`lx_derive`), comments, public dictionaries |
| 17 | `lx_fill_ipa`, inflection tables and alphabet in `lx_public_dictionary` |

## Security model

Every `lx_*` table has row-level security. Access is decided by four functions: `lx_can_view`, `lx_can_edit`, `lx_can_admin` (by language, through its owner or project membership) and `lx_entry_lang`. Entries and their parts are written only through `SECURITY DEFINER` functions (`lx_save_entry`, `lx_import`, `lx_derive`, `lx_fill_ipa`…) that check those permissions and record every change in `lx_changes`, so any earlier version can be restored.

## Tests

`tests/run.sh` builds a scratch database from `migrations/` and runs the SQL test suites (permissions, the dictionary, each later part):

```sh
PGHOST=/path/to/socket supabase/tests/run.sh
```
