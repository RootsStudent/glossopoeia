-- fix-14: lets you create a language outside a project. Run in the Supabase SQL editor.
-- Same as supabase/migrations/20261219000018_language_returning.sql.
-- Creating a language failed with "You do not have permission to do that".
-- The app inserts a language and asks for its id back (insert … returning). Postgres checks
-- the new row against the "read" policy, and lx_can_view(id) looks the language up in the
-- table, where the row being inserted is not visible yet, so the check failed for every
-- language created outside a project. The owner can now always read their own languages
-- directly; who else can read a language is unchanged.
-- Safe to run more than once. Changes no data.
drop policy if exists "read" on lx_languages;
create policy "read" on lx_languages for select to authenticated using (owner_id = auth.uid() or lx_can_view(id));
