-- Home dashboard.
--
-- 1. Archive. A project can be archived by its owner: it leaves Home and My projects but stays
--    complete and editable, and can be brought back at any time. (Trash is still for deleting.)
-- 2. Project category: a free label such as "Language", "Research project" or "Language family".
-- 3. Activity. The studio reports what changed in each save ("added 3 entries to Italian"),
--    which is stored in the existing activity table (new columns, no rows changed). Repeated
--    changes of one kind within 20 minutes are merged into one line.
-- 4. Personal notes: a private scratchpad, optionally linked to a language.
-- 5. Read-only summaries for the dashboard: each language's metadata and size, lessons and
--    learning progress, and pending invitations addressed to you.
--
-- Safe to run more than once. Changes no existing rows. Deletes nothing.

-- ───────────────────────── archive and category ─────────────────────────
alter table projects add column if not exists archived_at timestamptz;
alter table projects add column if not exists category text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'projects_category_len') then
    alter table projects add constraint projects_category_len check (category is null or length(category) <= 40);
  end if;
end $$;
-- deleted_at is added by the previous update; repeated here so this file also works on its own
alter table projects add column if not exists deleted_at timestamptz;

-- only the owner may archive (besides ownership, sharing and the Trash)
create or replace function guard_project_update() returns trigger language plpgsql as $$
begin
  if (new.owner_id, new.visibility, new.share_token, new.deleted_at, new.archived_at)
       is distinct from (old.owner_id, old.visibility, old.share_token, old.deleted_at, old.archived_at)
     and not is_owner(old.id) then
    raise exception 'only the project owner can change sharing settings, archive or delete the project' using errcode = '42501';
  end if;
  if new.folder_id is distinct from old.folder_id and new.folder_id is not null
     and not exists (select 1 from folders f where f.id = new.folder_id and f.owner_id = auth.uid()) then
    raise exception 'folder not found' using errcode = '42501';
  end if;
  return new;
end $$;

create or replace function archive_project(p_id uuid, p_archive boolean default true) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_owner(p_id) then raise exception 'only the owner can archive this project' using errcode = '42501'; end if;
  update projects set archived_at = case when p_archive then coalesce(archived_at, now()) else null end where id = p_id;
end $$;

-- ───────────────────────── activity ─────────────────────────
alter table activity add column if not exists detail jsonb;
alter table activity add column if not exists updated_at timestamptz;
create index if not exists activity_user_recent_idx on activity(user_id, id desc);

-- Records what a save changed. Items: [{kind, lang, langName, n, sample[], target, area}].
-- Only editors of the project can record; anything malformed is skipped, never an error.
create or replace function record_activity(p_project_id uuid, p_items jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare it jsonb; k text; lg text; n int; prev activity; merged jsonb; cnt int := 0; samp jsonb; cutoff bigint;
begin
  if auth.uid() is null or not can_edit(p_project_id) or jsonb_typeof(p_items) <> 'array' then return 0; end if;
  for it in select value from jsonb_array_elements(p_items) limit 40 loop
    k := it->>'kind';
    if k is null or k !~ '^[a-z]+\.[a-z]+$' or length(k) > 30 then continue; end if;
    lg := left(coalesce(it->>'lang', ''), 80);
    n := greatest(1, least(coalesce(case when (it->>'n') ~ '^\d{1,7}$' then (it->>'n')::int end, 1), 1000000));
    samp := coalesce((select jsonb_agg(left(s, 80)) from (select value #>> '{}' as s from jsonb_array_elements(
              case when jsonb_typeof(it->'sample') = 'array' then it->'sample' else '[]'::jsonb end) limit 3) z), '[]'::jsonb);
    select * into prev from activity a
      where a.project_id = p_project_id and a.user_id = auth.uid() and a.action = k
        and coalesce(a.detail->>'lang', '') = lg and coalesce(a.updated_at, a.created_at) > now() - interval '20 minutes'
      order by a.id desc limit 1;
    if found and prev.detail is not null then
      merged := prev.detail || jsonb_build_object(
        'n', coalesce((prev.detail->>'n')::int, 1) + n,
        -- newest names first, no repeats, at most three
        'sample', (select coalesce(jsonb_agg(x order by o), '[]'::jsonb) from (
                     select x, min(o) as o from (
                       select value as x, ord as o from jsonb_array_elements(samp) with ordinality as t(value, ord)
                       union all
                       select value, 100 + ord from jsonb_array_elements(coalesce(prev.detail->'sample', '[]'::jsonb)) with ordinality as t(value, ord)) u
                     group by x order by min(o) limit 3) d),
        'target', left(coalesce(it->>'target', ''), 300), 'area', left(coalesce(it->>'area', ''), 300));
      update activity set detail = merged, updated_at = now() where id = prev.id;
    else
      insert into activity (project_id, user_id, action, detail, updated_at)
      values (p_project_id, auth.uid(), k, jsonb_build_object(
        'lang', lg, 'langName', left(coalesce(it->>'langName', ''), 200), 'n', n, 'sample', samp,
        'target', left(coalesce(it->>'target', ''), 300), 'area', left(coalesce(it->>'area', ''), 300)), now());
    end if;
    cnt := cnt + 1;
  end loop;
  -- keep the newest 2,000 lines per project
  select id into cutoff from activity where project_id = p_project_id order by id desc offset 2000 limit 1;
  if cutoff is not null then delete from activity where project_id = p_project_id and id <= cutoff; end if;
  return cnt;
end $$;

-- The newest activity in projects you own or are a member of (yours and your collaborators').
create or replace function my_activity(p_limit int default 60)
returns table (id bigint, project_id uuid, project_name text, user_id uuid, user_name text, action text, summary text,
               detail jsonb, at timestamptz)
language sql stable security invoker set search_path = public as $$
  select a.id, a.project_id, p.name, a.user_id, coalesce(nullif(trim(pr.display_name), ''), pr.username),
         a.action, a.summary, a.detail, coalesce(a.updated_at, a.created_at)
  from activity a
  join projects p on p.id = a.project_id
  left join profiles pr on pr.id = a.user_id
  where p.deleted_at is null
    and (p.owner_id = auth.uid() or exists (select 1 from project_members m where m.project_id = p.id and m.user_id = auth.uid()))
  order by coalesce(a.updated_at, a.created_at) desc
  limit least(greatest(coalesce(p_limit, 60), 1), 200)
$$;

-- ───────────────────────── personal notes ─────────────────────────
create table if not exists user_notes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  body       text not null default '' check (length(body) <= 20000),
  project_id uuid references projects(id) on delete set null,
  lang_id    text check (lang_id is null or length(lang_id) <= 80),
  lang_name  text check (lang_name is null or length(lang_name) <= 200),
  pinned     boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists user_notes_user_idx on user_notes(user_id, updated_at desc);
alter table user_notes enable row level security;
drop policy if exists "own notes" on user_notes;
create policy "own notes" on user_notes for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and (project_id is null or can_view(project_id)));
drop trigger if exists touch on user_notes;
create trigger touch before update on user_notes for each row execute function touch_updated_at();
grant select, insert, update, delete on user_notes to authenticated;

-- ───────────────────────── summaries for the dashboard ─────────────────────────
-- One row per language in projects you own or are a member of (not public projects of others).
create or replace function my_language_summaries()
returns table (project_id uuid, lang_id text, name text, native text, kind text, script text, family text, parent text,
               entries int, rules int, stages int, grammar int, paradigms int, lessons int, phonology boolean, updated_at timestamptz)
language sql stable security invoker set search_path = public as $$
  with mine as (
    select p.id, p.updated_at, w.data from projects p join workspaces w on w.project_id = p.id
    where p.deleted_at is null and p.archived_at is null
      and (p.owner_id = auth.uid() or exists (select 1 from project_members m where m.project_id = p.id and m.user_id = auth.uid()))
  )
  select m.id, l->>'id', l->>'name', nullif(trim(l->>'native'), ''), nullif(trim(l->>'kind'), ''), nullif(trim(l->>'script'), ''),
    (select f->>'name' from jsonb_array_elements(case when jsonb_typeof(m.data->'families') = 'array' then m.data->'families' else '[]'::jsonb end) f
      where f->>'id' = l->>'fam' limit 1),
    (select q->>'name' from jsonb_array_elements(m.data->'langs') q where q->>'id' = l->'parent'->>'id' limit 1),
    case when jsonb_typeof(l->'words') = 'array' then jsonb_array_length(l->'words') else 0 end,
    (select count(*)::int from jsonb_array_elements(case when jsonb_typeof(l->'cfg'->'items') = 'array' then l->'cfg'->'items' else '[]'::jsonb end) i where i->>'t' = 'r'),
    (select count(*)::int from jsonb_array_elements(case when jsonb_typeof(l->'cfg'->'items') = 'array' then l->'cfg'->'items' else '[]'::jsonb end) i where i->>'t' = 's'),
    case when jsonb_typeof(l->'grammar') = 'array' then jsonb_array_length(l->'grammar') else 0 end,
    case when jsonb_typeof(l->'paradigms') = 'array' then jsonb_array_length(l->'paradigms') else 0 end,
    case when jsonb_typeof(l->'lessons') = 'array' then jsonb_array_length(l->'lessons') else 0 end,
    length(trim(coalesce(l->'cfg'->>'classes', ''))) > 0,
    m.updated_at
  from mine m, jsonb_array_elements(case when jsonb_typeof(m.data->'langs') = 'array' then m.data->'langs' else '[]'::jsonb end) l
$$;

-- Lessons and learning progress, per project: the learner state and each language's lesson titles.
create or replace function my_learning()
returns table (project_id uuid, learn jsonb, courses jsonb)
language sql stable security invoker set search_path = public as $$
  select p.id, coalesce(w.data->'learn', '{}'::jsonb),
    coalesce((select jsonb_agg(jsonb_build_object('lang', l->>'id', 'name', l->>'name',
        'lessons', (select coalesce(jsonb_agg(jsonb_build_object('id', x->>'id', 'title', x->>'title')), '[]'::jsonb) from jsonb_array_elements(l->'lessons') x)))
      from jsonb_array_elements(case when jsonb_typeof(w.data->'langs') = 'array' then w.data->'langs' else '[]'::jsonb end) l
      where jsonb_typeof(l->'lessons') = 'array' and jsonb_array_length(l->'lessons') > 0), '[]'::jsonb)
  from projects p join workspaces w on w.project_id = p.id
  where p.deleted_at is null and p.archived_at is null
    and (p.owner_id = auth.uid() or exists (select 1 from project_members m where m.project_id = p.id and m.user_id = auth.uid()))
$$;

-- Invitations sent to your email address that you have not accepted yet.
create or replace function my_invitations()
returns table (token text, role project_role, project_name text, invited_by text, created_at timestamptz, expires_at timestamptz)
language sql stable security definer set search_path = public as $$
  select i.token, i.role, p.name, coalesce(nullif(trim(pr.display_name), ''), pr.username, 'Someone'), i.created_at, i.expires_at
  from project_invitations i
  join projects p on p.id = i.project_id
  left join profiles pr on pr.id = i.invited_by
  where i.email is not null and lower(i.email::text) = lower((select email from auth.users where id = auth.uid()))
    and i.accepted_at is null and i.expires_at > now() and p.deleted_at is null
  order by i.created_at desc
  limit 20
$$;

-- search also finds your own notes
create or replace function search_my_content(p_q text, p_limit int default 120)
returns table (kind text, project_id uuid, project_name text, lang_id text, lang_name text, item text, label text, detail text)
language sql stable security invoker set search_path = public as $$
  with q as (select '%' || replace(replace(replace(trim(coalesce(p_q, '')), '\', '\\'), '%', '\%'), '_', '\_') || '%' as pat),
  mine as (
    select p.id, p.name, w.data from projects p join workspaces w on w.project_id = p.id
    where p.deleted_at is null and (p.owner_id = auth.uid() or exists (select 1 from project_members m where m.project_id = p.id and m.user_id = auth.uid()))
  ),
  langs as (select m.id as pid, m.name as pname, l from mine m, jsonb_array_elements(coalesce(m.data->'langs', '[]'::jsonb)) l),
  hits as (
    select 'language'::text as kind, pid, pname, l->>'id' as lid, l->>'name' as lname, l->>'id' as item, l->>'name' as label, left(coalesce(l->>'note', ''), 160) as detail, 0 as rank
      from langs, q where l->>'name' ilike q.pat or coalesce(l->>'note', '') ilike q.pat or coalesce(l->>'native', '') ilike q.pat
    union all
    select 'entry', pid, pname, l->>'id', l->>'name', (l->>'id') || '.m' || (w->>'uid'), w->>'proto', left(coalesce(w->>'gloss', '') || case when coalesce(w->>'note', '') <> '' then ' · ' || (w->>'note') else '' end, 160), 1
      from langs, jsonb_array_elements(coalesce(l->'words', '[]'::jsonb)) w, q
      where w->>'proto' ilike q.pat or coalesce(w->>'gloss', '') ilike q.pat or coalesce(w->>'note', '') ilike q.pat or coalesce((w->'f')::text, '') ilike q.pat
    union all
    select 'rule', pid, pname, lid, lname, n::text, txt, coalesce(note, ''), 2 from (
      select pid, pname, l->>'id' as lid, l->>'name' as lname, it->>'text' as txt, it->>'note' as note,
             count(*) filter (where it->>'t' = 'r' and coalesce((it->>'on')::boolean, true)) over (partition by pid, l->>'id' order by ord) as n,
             (it->>'t' = 'r' and coalesce((it->>'on')::boolean, true)) as live
      from langs, jsonb_array_elements(coalesce(l->'cfg'->'items', '[]'::jsonb)) with ordinality as x(it, ord)) r, q
      where live and (txt ilike q.pat or coalesce(note, '') ilike q.pat)
    union all
    select 'grammar', pid, pname, l->>'id', l->>'name', g->>'id', g->>'title', left(regexp_replace(coalesce(g->>'body', ''), '\s+', ' ', 'g'), 160), 3
      from langs, jsonb_array_elements(coalesce(l->'grammar', '[]'::jsonb)) g, q
      where coalesce(g->>'title', '') ilike q.pat or coalesce(g->>'body', '') ilike q.pat
    union all
    select 'note', n.project_id, p.name, n.lang_id, n.lang_name, n.id::text, left(split_part(n.body, E'\n', 1), 120), left(regexp_replace(n.body, '\s+', ' ', 'g'), 160), 4
      from user_notes n left join projects p on p.id = n.project_id, q
      where n.user_id = auth.uid() and n.body ilike q.pat
  )
  select kind, pid, pname, lid, lname, item, label, detail from hits
  where length(trim(coalesce(p_q, ''))) >= 2
  order by rank, length(label), label
  limit least(greatest(coalesce(p_limit, 120), 1), 300)
$$;

grant execute on function archive_project(uuid, boolean), record_activity(uuid, jsonb), my_activity(int),
  my_language_summaries(), my_learning(), my_invitations(), search_my_content(text, int) to authenticated;
revoke execute on function my_invitations() from anon;
