-- fix-18: stars for languages (favorites), as projects already have.
-- Adds one table. Nothing existing is changed or removed.

create table if not exists lx_language_stars (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  language_id uuid not null references lx_languages(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, language_id)
);

alter table lx_language_stars enable row level security;
drop policy if exists "own" on lx_language_stars;
create policy "own" on lx_language_stars for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and lx_can_view(language_id));
grant select, insert, delete on lx_language_stars to authenticated;
