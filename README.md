# Glossarium

A studio for constructed languages and their histories. Create a proto-language, evolve it through
centuries of sound changes into a family of daughter languages, and document every word, form and rule.

- **Lexicon** with roots, compounds, borrowings and meanings that change over time; each entry is a full
  record linked to its etymology, its sound history rule by rule, its paradigm and the grammar that cites it
- **Sound changes** with stages, feature matrices, syllables and Lexurgy-style options, and a test bench that
  shows what every rule and every unapplied edit does to the whole lexicon
- **Families**: split languages at any rule, borrow between them, follow any word through time
- **Grammar** with evolving inflection tables, charts, glossed examples and `[[word]]` links to the lexicon
- **Accounts and sharing**: projects saved to your account, shared with editors and viewers, with a view mode
- **Exports**: spreadsheets, CSV, chart images and backups

Every new account gets its own copy of **Latin to Italian**, an example where Vulgar Latin evolves into Italian through real sound changes.
The studio lives in `public/studio`; the website around it (accounts, projects, sharing) is the Next.js app in `src`.
See **ARCHITECTURE.md** for the design and data model, and **AUDIT.md** for the workspace's information architecture.
Lessons and the translator are switched off for now (`FEATURES` in `public/studio/app.js`); their code and data are kept.

## Set up the database

In the Supabase SQL editor, run `supabase/setup.sql` once on a new project. It contains every migration in
`supabase/migrations`. On an existing project, run only the `supabase/fix-N.sql` files you have not run yet.

## Run it locally

Requirements: Node 20+, Docker (for the local Supabase stack).

```bash
npm install
npx supabase init            # once; keeps the existing supabase/migrations folder
npx supabase start           # starts Postgres, Auth, Storage locally and applies migrations
cp .env.example .env.local   # paste the API URL and anon key printed by `supabase start`
npm run dev                  # http://localhost:3000
```

Email confirmations in local development appear in Inbucket (URL printed by `supabase start`).

## Deploy

1. Create a Supabase project and run `npx supabase link` then `npx supabase db push`.
2. In Supabase → Authentication → URL configuration, add `https://your-domain/auth/callback`.
3. Deploy to Vercel (or any Node host) with `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `NEXT_PUBLIC_SITE_URL` set.
4. Backups: enable Point-in-Time Recovery in Supabase (Pro plan) or schedule `supabase db dump`.

## Tests

```bash
npm test                                # sound-change engine and translator
PGHOST=/path/to/socket npm run test:db  # schema + row-level security (access rules from the point of view of an owner, editor, viewer and stranger) on any Postgres 15+
```
