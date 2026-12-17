# Glossopoeia

A workspace for constructed languages and their histories: a full dictionary for each language, sounds and spelling, morphology and inflection tables, sound changes that derive daughter languages, etymology, a reference grammar, analysis, and sharing or publishing.

Live at <https://glossopoeia.vercel.app>. User documentation is in the app at **/docs** (source: `src/content/docs`).

## What is where

```
src/
  app/                     Next.js routes
    (app)/                 signed-in pages: dashboard, projects, languages, settings, help…
      l/[langId]/…         the dictionary workspace: one folder per tool (dictionary, entry, pronunciation,
                           morphology, sound-changes, grammar, etymology, statistics, analysis, quiz, import…)
    docs/                  public documentation (pages from src/content/docs)
    explore/               published projects and dictionaries (no sign-in)
    privacy/, terms/       legal pages
  components/
    AppShell.tsx           sidebar, top bar, language switcher
    dashboard/             Home
    lexicon/               the dictionary workspace
      DictionaryView       table and cards, filters, bulk editing
      EntryEditor          one entry
      LexiconPages         collections, morphology, pronunciation
      SoundChangesPage     sound changes page and derivation
      PhonoWorkspace       the sound change editor, panels and test words
      AnalysisPages        word generator, lexical analysis, phonology tools
      PolyglotTools        inflection tables, spelling-to-IPA rules, alphabetical order, quiz
      LangPages            settings, tags, word classes, statistics, sharing
  lib/
    lexicon/               dictionary logic shared by pages: types, query (search/sort/filter),
                           client (all database calls), polyglot (tables, spelling, alphabet)…
      sound/               sound changes:
        phono/features.ts    distinctive features, IPA symbols, diacritics, segments
        phono/notation.ts    the rule notation: parser, diagnostics, matcher, runner
        phono/examples.ts    the Basic, Intermediate and Advanced example sets
        phono/convert.ts     carries rules saved in earlier notations into the current one
        engine.ts            the runner used by the page and by derivation
    dashboard/             Home data and the list of tools
    __tests__/             unit tests (node:test)
  content/docs/            documentation pages (Markdown)
public/studio/             the original studio (plain JavaScript), still used by studio projects
supabase/                  database: see supabase/README.md for what to run
```

## Two systems, one app

Glossopoeia began as a single-page studio (`public/studio`) that stores each project as one JSON document. The dictionary workspace (`src/components/lexicon`, tables `lx_*`) replaced it for languages: every entry is a row, with history, permissions and search. Studio projects can be copied into the dictionary from the Languages page. Lessons, the family graph and the studio's own tools still live in the studio.

## Database

See [`supabase/README.md`](supabase/README.md). In short: on a new Supabase project run `supabase/setup.sql`, then `supabase/fix-10.sql`; on an existing one, `fix-10.sql` always brings it up to date.

## Run it locally

Requirements: Node 20+, and a Supabase project (or the local Supabase stack with Docker).

```bash
npm install
cp .env.example .env.local   # NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, NEXT_PUBLIC_SITE_URL
npm run dev                  # http://localhost:3000
```

## Deploy

1. Create a Supabase project and run the scripts above in its SQL editor.
2. In Supabase → Authentication → URL configuration, add `https://your-domain/auth/callback`.
3. Deploy to Vercel with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `NEXT_PUBLIC_SITE_URL`. Pushing to `main` deploys.

## Tests

```bash
npm test                                # sound changes, tables, spelling, alphabet, studio engine
PGHOST=/path/to/socket supabase/tests/run.sh   # schema, permissions and every database function, on Postgres 15+
```


See **ARCHITECTURE.md** for the design and data model.
