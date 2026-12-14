-- Paste this whole file into the Supabase SQL editor and run it once.
-- It contains BOTH database updates, so it works whether or not fix-8.sql was ever run:
--   part 1 = fix-8 (Trash, version history, search), part 2 = the Home dashboard.
-- Safe to run more than once. Changes no existing rows and deletes nothing.

-- ═════════════════ part 1: Trash, version history, search ═════════════════
-- Data safety: nothing a person makes should be lost by one click or one bad save.
--
-- 1. Trash. Deleting a project moves it to the owner's Trash for 30 days; it can be restored
--    until then. While it is in the Trash only the owner can see it, nobody can edit it, and it
--    is hidden from Explore. "Delete forever" (a real delete) is still possible from the Trash.
-- 2. Version history. Before a save replaces a project's content, the content it replaces is
--    kept as a snapshot (at most one every 15 minutes, always before an overwrite or a restore),
--    and the newest 25 are kept per project. Editors can restore any of them.
--
-- Safe to run more than once. Changes no existing rows.

-- ───────────────────────── trash ─────────────────────────
alter table projects add column if not exists deleted_at timestamptz;
-- an optional colour for the project's mark in the project browser (one of the design system's swatches)
alter table projects add column if not exists color text check (color is null or color ~ '^[a-z]{3,12}$');
create index if not exists projects_trash_idx on projects(owner_id, deleted_at) where deleted_at is not null;

-- a project in the Trash is visible to its owner only
create or replace function can_view(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from projects p
    where p.id = pid and (
      p.owner_id = auth.uid()
      or (p.deleted_at is null and (
            p.visibility = 'public'
            or exists (select 1 from project_members m where m.project_id = p.id and m.user_id = auth.uid())))
    )
  )
$$;

-- and nobody edits it until it is restored
create or replace function can_edit(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(project_role_of(pid) >= 'editor', false)
     and not exists (select 1 from projects p where p.id = pid and p.deleted_at is not null)
$$;

-- only the owner may move a project to or from the Trash (besides ownership and sharing settings)
create or replace function guard_project_update() returns trigger language plpgsql as $$
begin
  if (new.owner_id, new.visibility, new.share_token, new.deleted_at) is distinct from (old.owner_id, old.visibility, old.share_token, old.deleted_at)
     and not is_owner(old.id) then
    raise exception 'only the project owner can change sharing settings or delete the project' using errcode = '42501';
  end if;
  if new.folder_id is distinct from old.folder_id and new.folder_id is not null
     and not exists (select 1 from folders f where f.id = new.folder_id and f.owner_id = auth.uid()) then
    raise exception 'folder not found' using errcode = '42501';
  end if;
  return new;
end $$;

-- removes the caller's projects that have been in the Trash for more than 30 days
create or replace function purge_trash() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  delete from projects where owner_id = auth.uid() and deleted_at < now() - interval '30 days';
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function trash_project(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_owner(p_id) then raise exception 'only the owner can delete this project' using errcode = '42501'; end if;
  update projects set deleted_at = now() where id = p_id and deleted_at is null;
end $$;

create or replace function restore_project(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_owner(p_id) then raise exception 'only the owner can restore this project' using errcode = '42501'; end if;
  update projects set deleted_at = null where id = p_id;
end $$;

-- Explore lists published projects that are not in the Trash
do $$
declare src text;
begin
  select pg_get_functiondef('explore_projects(text, text, int, int, boolean)'::regprocedure) into src;
  if position('p.deleted_at is null' in src) = 0 then
    src := replace(src, 'where p.visibility = ''public''', 'where p.visibility = ''public'' and p.deleted_at is null');
    execute src;
  end if;
  select pg_get_functiondef('explore_project(uuid)'::regprocedure) into src;
  if position('p.deleted_at is null' in src) = 0 then
    src := replace(src, 'where p.id = p_id and (p.visibility = ''public'' or can_view(p.id))',
                        'where p.id = p_id and ((p.visibility = ''public'' and p.deleted_at is null) or can_view(p.id))');
    execute src;
  end if;
end $$;

-- ───────────────────────── version history ─────────────────────────
create table if not exists workspace_snapshots (
  id          bigint generated always as identity primary key,
  project_id  uuid not null references projects(id) on delete cascade,
  data        jsonb not null,
  version     int not null,
  saved_by    uuid references auth.users(id) on delete set null,
  saved_at    timestamptz not null,
  reason      text not null default 'autosave' check (reason in ('autosave', 'overwrite', 'restore')),
  created_at  timestamptz not null default now()
);
create index if not exists workspace_snapshots_project_idx on workspace_snapshots(project_id, created_at desc);
alter table workspace_snapshots enable row level security;
drop policy if exists "editors read snapshots" on workspace_snapshots;
create policy "editors read snapshots" on workspace_snapshots for select to authenticated using (can_edit(project_id));
-- no insert, update or delete policies: only the functions below write snapshots

-- keeps a copy of the project's current content before it is replaced
create or replace function snapshot_workspace(p_project_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare last_at timestamptz;
begin
  if not can_edit(p_project_id) then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_reason = 'autosave' then
    select max(created_at) into last_at from workspace_snapshots where project_id = p_project_id;
    if last_at is not null and last_at > now() - interval '15 minutes' then return; end if;
  end if;
  insert into workspace_snapshots (project_id, data, version, saved_by, saved_at, reason)
    select w.project_id, w.data, w.version, w.updated_by, w.updated_at, p_reason from workspaces w where w.project_id = p_project_id;
  delete from workspace_snapshots s where s.project_id = p_project_id and s.id not in (
    select id from workspace_snapshots where project_id = p_project_id order by created_at desc, id desc limit 25);
end $$;

-- save_workspace as before, with a snapshot of what it replaces
create or replace function save_workspace(p_project_id uuid, p_data jsonb, p_base_version int, p_force boolean default false)
returns int language plpgsql security invoker set search_path = public as $$
declare cur int; nv int;
begin
  if not can_edit(p_project_id) then raise exception 'not allowed' using errcode = '42501'; end if;
  select version into cur from workspaces where project_id = p_project_id for update;
  if cur is null then
    insert into workspaces (project_id, data, version, updated_by) values (p_project_id, p_data, 1, auth.uid());
    nv := 1;
  elsif cur <> coalesce(p_base_version, 0) and not p_force then
    return -cur;
  else
    perform snapshot_workspace(p_project_id, case when cur <> coalesce(p_base_version, 0) then 'overwrite' else 'autosave' end);
    nv := cur + 1;
    update workspaces set data = p_data, version = nv, updated_by = auth.uid(), updated_at = now() where project_id = p_project_id;
  end if;
  update projects set updated_at = now() where id = p_project_id;
  return nv;
end $$;

-- the list for the Version history page, without sending the content itself
create or replace function workspace_snapshot_list(p_project_id uuid)
returns table (id bigint, version int, saved_at timestamptz, reason text, saved_by_name text, languages int, words int)
language sql stable security invoker set search_path = public as $$
  select s.id, s.version, s.saved_at, s.reason,
         coalesce(nullif(trim(pr.display_name), ''), pr.username),
         jsonb_array_length(coalesce(s.data->'langs', '[]'::jsonb)),
         (select coalesce(sum(jsonb_array_length(coalesce(l->'words', '[]'::jsonb))), 0)::int from jsonb_array_elements(coalesce(s.data->'langs', '[]'::jsonb)) l)
  from workspace_snapshots s
  left join profiles pr on pr.id = s.saved_by
  where s.project_id = p_project_id
  order by s.created_at desc, s.id desc
$$;

-- puts an earlier version back; the version it replaces is kept too, so a restore can be undone
create or replace function restore_workspace_snapshot(p_project_id uuid, p_snapshot_id bigint) returns int
language plpgsql security definer set search_path = public as $$
declare snap jsonb; nv int;
begin
  if not can_edit(p_project_id) then raise exception 'not allowed' using errcode = '42501'; end if;
  select data into snap from workspace_snapshots where id = p_snapshot_id and project_id = p_project_id;
  if snap is null then raise exception 'that version no longer exists' using errcode = 'P0002'; end if;
  perform 1 from workspaces where project_id = p_project_id for update;
  perform snapshot_workspace(p_project_id, 'restore');
  update workspaces set data = snap, version = version + 1, updated_by = auth.uid(), updated_at = now()
    where project_id = p_project_id returning version into nv;
  update projects set updated_at = now() where id = p_project_id;
  return nv;
end $$;

-- ───────────────────────── search across your projects ─────────────────────────
-- Languages, entries, sound-change rules and grammar sections in every project you own or are a member of.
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
      from langs, q where l->>'name' ilike q.pat or coalesce(l->>'note', '') ilike q.pat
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
  )
  select kind, pid, pname, lid, lname, item, label, detail from hits
  where length(trim(coalesce(p_q, ''))) >= 2
  order by rank, length(label), label
  limit least(greatest(coalesce(p_limit, 120), 1), 300)
$$;

grant execute on function search_my_content(text, int) to authenticated;
grant execute on function purge_trash(), trash_project(uuid), restore_project(uuid),
  workspace_snapshot_list(uuid), restore_workspace_snapshot(uuid, bigint) to authenticated;
revoke execute on function snapshot_workspace(uuid, text) from public, anon;
grant execute on function snapshot_workspace(uuid, text) to authenticated;

-- ═════════════════ part 2: Home dashboard ═════════════════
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
