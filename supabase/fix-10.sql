-- Paste this whole file into the Supabase SQL editor and run it once.
-- It contains ALL database updates since the start of the redesign, so it works whether or not
-- fix-8.sql or fix-9.sql were ever run: part 1 = Trash and version history, part 2 = Home dashboard,
-- part 3 = the relational dictionary (languages, entries, definitions, tags, word classes, history),
-- part 4 = collections, morphology, pronunciation and etymology (also available alone as fix-11.sql),
-- part 5 = recordings, sound changes, comments and public dictionaries (also alone as fix-12.sql),
-- part 6 = bulk IPA from spelling rules and inflection tables on public pages (also alone as fix-13.sql).
-- Safe to run more than once. It changes no existing rows and deletes nothing.
-- ═════════════════ migrations/20261212000012_trash_and_versions.sql ═════════════════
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

-- ═════════════════ migrations/20261214000013_home_dashboard.sql ═════════════════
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

-- ═════════════════ migrations/20261215000014_lexicon.sql ═════════════════
-- Glossopoeia lexicon: a relational dictionary database.
--
-- Languages exist on their own and may belong to a project. Every dictionary entry belongs to one
-- language. Definitions, pronunciations and examples are rows of their own. Parts of speech, word
-- classes, tags, custom fields and relationship types are defined per language: nothing about any
-- particular language is built in.
--
-- Entries and their parts are written only through the functions at the end of this file. They
-- check access, validate input, refuse to overwrite someone else's newer edit, and record a history
-- line (with the previous state) for every change, so deleted entries can be restored.
--
-- Additive only: new tables (prefix lx_) and functions. Nothing existing is changed or removed.
-- Safe to run more than once.

-- ───────────────────────── languages ─────────────────────────
create table if not exists lx_languages (
  id                uuid primary key default gen_random_uuid(),
  owner_id          uuid not null default auth.uid() references auth.users(id) on delete cascade,
  project_id        uuid references projects(id) on delete set null,      -- deleting a project never deletes its languages
  name              text not null check (length(trim(name)) between 1 and 120),
  native_name       text check (native_name is null or length(native_name) <= 120),
  classification    text check (classification is null or length(classification) <= 60),   -- constructed, proto-language, sign language…
  description       text check (description is null or length(description) <= 20000),
  family            text check (family is null or length(family) <= 120),
  parent_id         uuid references lx_languages(id) on delete set null,
  dialect           text check (dialect is null or length(dialect) <= 4000),
  writing_system    text check (writing_system is null or length(writing_system) <= 200),
  phonology_summary text check (phonology_summary is null or length(phonology_summary) <= 20000),
  status            text not null default 'In development' check (length(status) between 1 and 40),
  settings          jsonb not null default '{}'::jsonb,                   -- hidden entry sections and similar
  legacy            jsonb,                                                -- studio configuration copied with the language
  source            jsonb,                                                -- {"project": …, "lang": …} when copied from a studio project
  archived_at       timestamptz,
  deleted_at        timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  check (parent_id is null or parent_id <> id)
);
alter table lx_languages add column if not exists classification text;
create index if not exists lx_languages_owner_idx on lx_languages(owner_id);
create index if not exists lx_languages_project_idx on lx_languages(project_id);
create unique index if not exists lx_languages_source_idx on lx_languages((source->>'project'), (source->>'lang')) where source is not null;

-- Your role in a language: its owner; the owner of its project; or your role in its project.
create or replace function lx_role(p_lang uuid) returns text
language sql stable security definer set search_path = public as $$
  select case
    when l.owner_id = auth.uid() then 'owner'
    when l.project_id is not null and l.deleted_at is null and can_view(l.project_id) then
      case project_role_of(l.project_id)::text when 'owner' then 'project_owner' when 'editor' then 'editor' when 'viewer' then 'viewer' end
  end
  from lx_languages l where l.id = p_lang
$$;
create or replace function lx_can_view(p_lang uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select lx_role(p_lang) is not null), false)
$$;
create or replace function lx_can_edit(p_lang uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select lx_role(l.id) in ('owner', 'project_owner', 'editor') and l.deleted_at is null from lx_languages l where l.id = p_lang), false)
$$;
create or replace function lx_can_admin(p_lang uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select lx_role(p_lang) in ('owner', 'project_owner')), false)
$$;

-- owner, Trash and archive are the owner's (or project owner's); a project must be one you can edit
create or replace function lx_guard_language() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    if new.owner_id <> old.owner_id then raise exception 'the owner of a language cannot be changed' using errcode = '42501'; end if;
    if (new.deleted_at, new.archived_at) is distinct from (old.deleted_at, old.archived_at) and not lx_can_admin(old.id) then
      raise exception 'only the owner can archive or delete this language' using errcode = '42501';
    end if;
    if new.project_id is distinct from old.project_id and not lx_can_admin(old.id) then
      raise exception 'only the owner can move this language' using errcode = '42501';
    end if;
  end if;
  if new.project_id is not null and not can_edit(new.project_id) then
    if tg_op = 'INSERT' then raise exception 'you cannot add languages to that project' using errcode = '42501'; end if;
    if new.project_id is distinct from old.project_id then raise exception 'you cannot add languages to that project' using errcode = '42501'; end if;
  end if;
  if new.parent_id is not null then
    if tg_op = 'INSERT' then
      if not lx_can_view(new.parent_id) then raise exception 'parent language not found' using errcode = '42501'; end if;
    elsif new.parent_id is distinct from old.parent_id and not lx_can_view(new.parent_id) then
      raise exception 'parent language not found' using errcode = '42501';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists guard on lx_languages;
create trigger guard before insert or update on lx_languages for each row execute function lx_guard_language();

alter table lx_languages enable row level security;
drop policy if exists "read" on lx_languages;
drop policy if exists "create" on lx_languages;
drop policy if exists "edit" on lx_languages;
drop policy if exists "remove" on lx_languages;
create policy "read" on lx_languages for select to authenticated using (lx_can_view(id));
create policy "create" on lx_languages for insert to authenticated with check (owner_id = auth.uid());
create policy "edit" on lx_languages for update to authenticated using (lx_can_edit(id) or lx_can_admin(id));
create policy "remove" on lx_languages for delete to authenticated using (lx_can_admin(id) and deleted_at is not null);

-- ───────────────────────── per-language definitions ─────────────────────────
create table if not exists lx_pos (
  id uuid primary key default gen_random_uuid(),
  language_id uuid not null references lx_languages(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  abbr text check (abbr is null or length(abbr) <= 20),
  description text check (description is null or length(description) <= 2000),
  position int not null default 0
);
create unique index if not exists lx_pos_name_idx on lx_pos(language_id, lower(name));

create table if not exists lx_word_classes (
  id uuid primary key default gen_random_uuid(),
  language_id uuid not null references lx_languages(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  description text check (description is null or length(description) <= 2000),
  color text check (color is null or color ~ '^[a-z]{3,12}$'),
  symbol text check (symbol is null or length(symbol) <= 4),
  position int not null default 0
);
create unique index if not exists lx_word_classes_name_idx on lx_word_classes(language_id, lower(name));

create table if not exists lx_tags (
  id uuid primary key default gen_random_uuid(),
  language_id uuid not null references lx_languages(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  description text check (description is null or length(description) <= 2000),
  color text check (color is null or color ~ '^[a-z]{3,12}$')
);
create unique index if not exists lx_tags_name_idx on lx_tags(language_id, lower(name));

-- custom fields: any property a language needs (gender, noun class, animacy, register…)
create table if not exists lx_field_defs (
  id uuid primary key default gen_random_uuid(),
  language_id uuid not null references lx_languages(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  kind text not null default 'text' check (kind in ('text', 'longtext', 'number', 'choice', 'multichoice', 'boolean', 'date', 'url')),
  options jsonb not null default '[]'::jsonb check (jsonb_typeof(options) = 'array'),
  section text not null default 'grammar' check (section in ('basic', 'meaning', 'grammar', 'usage', 'metadata')),
  description text check (description is null or length(description) <= 2000),
  position int not null default 0
);
create unique index if not exists lx_field_defs_name_idx on lx_field_defs(language_id, lower(name));

-- custom relationship types; a type without an inverse name is symmetric ("rhymes with")
create table if not exists lx_relation_types (
  id uuid primary key default gen_random_uuid(),
  language_id uuid not null references lx_languages(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  inverse_name text check (inverse_name is null or length(trim(inverse_name)) between 1 and 60),
  position int not null default 0
);
create unique index if not exists lx_relation_types_name_idx on lx_relation_types(language_id, lower(name));

-- ───────────────────────── entries ─────────────────────────
create table if not exists lx_entries (
  id uuid primary key default gen_random_uuid(),
  language_id uuid not null references lx_languages(id) on delete cascade,
  headword text not null check (length(trim(headword)) between 1 and 300),
  alt_spellings text[] not null default '{}',
  transliteration text check (transliteration is null or length(transliteration) <= 300),
  pos_id uuid references lx_pos(id) on delete set null,
  class_id uuid references lx_word_classes(id) on delete set null,
  status text not null default 'draft' check (status in ('draft', 'review', 'approved', 'deprecated')),
  notes text check (notes is null or length(notes) <= 20000),
  source jsonb,
  created_by uuid default auth.uid(), updated_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists lx_entries_lang_idx on lx_entries(language_id, lower(headword));
create index if not exists lx_entries_updated_idx on lx_entries(language_id, updated_at desc);
create index if not exists lx_entries_source_idx on lx_entries(language_id, (source->>'uid')) where source is not null;

create table if not exists lx_senses (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references lx_entries(id) on delete cascade,
  position int not null default 0,
  definition text check (definition is null or length(definition) <= 4000),
  translation text check (translation is null or length(translation) <= 1000),
  gloss text check (gloss is null or length(gloss) <= 200),
  context text check (context is null or length(context) <= 1000),
  usage text check (usage is null or length(usage) <= 200)
);
create index if not exists lx_senses_entry_idx on lx_senses(entry_id, position);

create table if not exists lx_pronunciations (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references lx_entries(id) on delete cascade,
  position int not null default 0,
  ipa text not null check (length(ipa) between 1 and 300),
  label text check (label is null or length(label) <= 80)          -- dialect, register, "older"…
);
create index if not exists lx_pron_entry_idx on lx_pronunciations(entry_id, position);

create table if not exists lx_examples (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references lx_entries(id) on delete cascade,
  position int not null default 0,
  sentence text not null check (length(sentence) between 1 and 2000),
  translation text check (translation is null or length(translation) <= 2000),
  gloss text check (gloss is null or length(gloss) <= 2000),
  notes text check (notes is null or length(notes) <= 2000)
);
create index if not exists lx_examples_entry_idx on lx_examples(entry_id, position);

create table if not exists lx_entry_tags (
  entry_id uuid not null references lx_entries(id) on delete cascade,
  tag_id uuid not null references lx_tags(id) on delete cascade,
  primary key (entry_id, tag_id)
);
create index if not exists lx_entry_tags_tag_idx on lx_entry_tags(tag_id);

create table if not exists lx_field_values (
  entry_id uuid not null references lx_entries(id) on delete cascade,
  field_id uuid not null references lx_field_defs(id) on delete cascade,
  value jsonb not null,
  primary key (entry_id, field_id)
);
create index if not exists lx_field_values_field_idx on lx_field_values(field_id);

create table if not exists lx_etymologies (
  entry_id uuid primary key references lx_entries(id) on delete cascade,
  origin text check (origin is null or length(origin) <= 300),             -- original root or etymon
  source_language text check (source_language is null or length(source_language) <= 120),
  source_entry_id uuid references lx_entries(id) on delete set null,
  borrowing text check (borrowing is null or length(borrowing) <= 2000),
  forms jsonb not null default '[]'::jsonb check (jsonb_typeof(forms) = 'array'),   -- [{form, label}] historical forms, oldest first
  sound_changes text check (sound_changes is null or length(sound_changes) <= 4000),
  semantic text check (semantic is null or length(semantic) <= 4000),
  notes text check (notes is null or length(notes) <= 4000)
);

-- relationships between entries, in one language or across languages of one project.
-- Directional kinds are stored one way only (derived_from, not derived_into) and symmetric kinds with
-- the lower id first, so adding a connection from the other side finds the existing row.
create table if not exists lx_relations (
  id uuid primary key default gen_random_uuid(),
  from_entry uuid not null references lx_entries(id) on delete cascade,
  to_entry uuid not null references lx_entries(id) on delete cascade,
  kind text not null check (kind in ('synonym', 'antonym', 'cognate', 'dialectal_equivalent', 'related',
    'derived_from', 'borrowed_from', 'compound_of', 'has_root', 'variant_of', 'inherited_from', 'custom')),
  custom_type_id uuid references lx_relation_types(id) on delete cascade,
  note text check (note is null or length(note) <= 1000),
  created_at timestamptz not null default now(),
  check (from_entry <> to_entry),
  check ((kind = 'custom') = (custom_type_id is not null))
);
create unique index if not exists lx_relations_uniq on lx_relations(from_entry, to_entry, kind, coalesce(custom_type_id, '00000000-0000-0000-0000-000000000000'::uuid));
create index if not exists lx_relations_to_idx on lx_relations(to_entry);

-- grammar documents (copied from studio projects now; their editor comes in phase 2)
create table if not exists lx_grammar_docs (
  id uuid primary key default gen_random_uuid(),
  language_id uuid not null references lx_languages(id) on delete cascade,
  title text not null check (length(title) between 1 and 200),
  body text not null default '' check (length(body) <= 200000),
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists lx_grammar_lang_idx on lx_grammar_docs(language_id, position);

-- the history of every entry; snapshot is the state before the change
create table if not exists lx_changes (
  id bigserial primary key,
  language_id uuid not null references lx_languages(id) on delete cascade,
  entry_id uuid,
  headword text,
  user_id uuid default auth.uid(),
  action text not null check (action in ('create', 'update', 'delete', 'import', 'restore')),
  summary text,
  snapshot jsonb,
  at timestamptz not null default now()
);
create index if not exists lx_changes_lang_idx on lx_changes(language_id, id desc);
create index if not exists lx_changes_entry_idx on lx_changes(entry_id, id desc);

-- saved column and filter configurations, per person and language
create table if not exists lx_views (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  language_id uuid not null references lx_languages(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  config jsonb not null default '{}'::jsonb,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists lx_views_idx on lx_views(user_id, language_id);

-- what you opened recently
create table if not exists recent_items (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('language', 'project')),
  item_id uuid not null,
  opened_at timestamptz not null default now(),
  primary key (user_id, kind, item_id)
);

-- ───────────────────────── access rules ─────────────────────────
create or replace function lx_entry_lang(p_entry uuid) returns uuid
language sql stable security definer set search_path = public as $$ select language_id from lx_entries where id = p_entry $$;

do $$ declare t text; begin
  -- definitions: readable with the language, editable by its editors
  foreach t in array array['lx_pos', 'lx_word_classes', 'lx_tags', 'lx_field_defs', 'lx_relation_types', 'lx_grammar_docs'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "read" on %I', t);
    execute format('drop policy if exists "write" on %I', t);
    execute format('create policy "read" on %I for select to authenticated using (lx_can_view(language_id))', t);
    execute format('create policy "write" on %I for all to authenticated using (lx_can_edit(language_id)) with check (lx_can_edit(language_id))', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
  end loop;
  -- entries and their parts: readable with the language; written only through the functions below
  foreach t in array array['lx_senses', 'lx_pronunciations', 'lx_examples', 'lx_entry_tags', 'lx_field_values', 'lx_etymologies'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "read" on %I', t);
    execute format('create policy "read" on %I for select to authenticated using (lx_can_view(lx_entry_lang(entry_id)))', t);
    execute format('grant select on %I to authenticated', t);
  end loop;
end $$;
alter table lx_entries enable row level security;
drop policy if exists "read" on lx_entries;
create policy "read" on lx_entries for select to authenticated using (lx_can_view(language_id));
alter table lx_relations enable row level security;
drop policy if exists "read" on lx_relations;
create policy "read" on lx_relations for select to authenticated using (lx_can_view(lx_entry_lang(from_entry)) and lx_can_view(lx_entry_lang(to_entry)));
alter table lx_changes enable row level security;
drop policy if exists "read" on lx_changes;
create policy "read" on lx_changes for select to authenticated using (lx_can_view(language_id));
alter table lx_views enable row level security;
drop policy if exists "own" on lx_views;
create policy "own" on lx_views for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and lx_can_view(language_id));
alter table recent_items enable row level security;
drop policy if exists "own" on recent_items;
create policy "own" on recent_items for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update on lx_languages to authenticated;
grant delete on lx_languages to authenticated;
grant select on lx_entries, lx_relations, lx_changes to authenticated;
grant select, insert, update, delete on lx_views, recent_items to authenticated;

-- a definition referenced by an entry must belong to the entry's language
create or replace function lx_same_language(p_lang uuid, p_table text, p_id uuid) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare ok boolean;
begin
  if p_id is null then return true; end if;
  execute format('select exists (select 1 from %I where id = $1 and language_id = $2)', p_table) into ok using p_id, p_lang;
  return ok;
end $$;

-- ───────────────────────── reading ─────────────────────────
-- One entry, complete, in the same shape lx_save_entry accepts.
create or replace function lx_entry_json(p_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', e.id, 'language_id', e.language_id, 'headword', e.headword, 'alt', to_jsonb(e.alt_spellings), 'translit', e.transliteration,
    'pos', e.pos_id, 'cls', e.class_id, 'status', e.status, 'notes', e.notes, 'source', e.source,
    'created_at', e.created_at, 'updated_at', e.updated_at,
    'senses', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'definition', s.definition, 'translation', s.translation, 'gloss', s.gloss, 'context', s.context, 'usage', s.usage) order by s.position) from lx_senses s where s.entry_id = e.id), '[]'::jsonb),
    'prons', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'ipa', p.ipa, 'label', p.label) order by p.position) from lx_pronunciations p where p.entry_id = e.id), '[]'::jsonb),
    'examples', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'sentence', x.sentence, 'translation', x.translation, 'gloss', x.gloss, 'notes', x.notes) order by x.position) from lx_examples x where x.entry_id = e.id), '[]'::jsonb),
    'tags', coalesce((select jsonb_agg(t.tag_id) from lx_entry_tags t where t.entry_id = e.id), '[]'::jsonb),
    'fields', coalesce((select jsonb_object_agg(v.field_id, v.value) from lx_field_values v where v.entry_id = e.id), '{}'::jsonb),
    'ety', (select jsonb_build_object('origin', y.origin, 'source_language', y.source_language, 'source_entry', y.source_entry_id, 'borrowing', y.borrowing,
              'forms', y.forms, 'sound_changes', y.sound_changes, 'semantic', y.semantic, 'notes', y.notes) from lx_etymologies y where y.entry_id = e.id)
  ) from lx_entries e where e.id = p_id
$$;
revoke execute on function lx_entry_json(uuid) from public, anon, authenticated;

-- A whole dictionary in one call: the language, its definitions, and every entry in compact form
-- (headword, first IPA, part of speech, class, status, definitions, translations, glosses, tags,
-- custom fields, plus the text of examples, etymology and related words for searching).
create or replace function lx_dictionary(p_lang uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not lx_can_view(p_lang) then raise exception 'language not found' using errcode = '42501'; end if;
  select jsonb_build_object(
    'language', (select to_jsonb(l) - 'legacy' || jsonb_build_object('project_name', p.name, 'parent_name', pl.name, 'has_legacy', l.legacy is not null)
                 from lx_languages l left join projects p on p.id = l.project_id left join lx_languages pl on pl.id = l.parent_id where l.id = p_lang),
    'role', lx_role(p_lang),
    'pos', coalesce((select jsonb_agg(to_jsonb(x) order by x.position, x.name) from lx_pos x where x.language_id = p_lang), '[]'::jsonb),
    'classes', coalesce((select jsonb_agg(to_jsonb(x) order by x.position, x.name) from lx_word_classes x where x.language_id = p_lang), '[]'::jsonb),
    'tags', coalesce((select jsonb_agg(to_jsonb(x) order by lower(x.name)) from lx_tags x where x.language_id = p_lang), '[]'::jsonb),
    'fields', coalesce((select jsonb_agg(to_jsonb(x) order by x.position, x.name) from lx_field_defs x where x.language_id = p_lang), '[]'::jsonb),
    'reltypes', coalesce((select jsonb_agg(to_jsonb(x) order by x.position, x.name) from lx_relation_types x where x.language_id = p_lang), '[]'::jsonb),
    'entries', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id, 'h', e.headword, 'a', to_jsonb(e.alt_spellings), 't', e.transliteration, 'p', e.pos_id, 'c', e.class_id, 's', e.status,
        'i', pr.ipa, 'd', coalesce(sn.d, '[]'::jsonb), 'tr', coalesce(sn.tr, '[]'::jsonb), 'g', coalesce(sn.g, '[]'::jsonb),
        'tg', coalesce(tg.ids, '[]'::jsonb), 'f', coalesce(fv.f, '{}'::jsonb), 'x', ex.txt, 'e', ety.txt, 'r', rel.txt, 'n', e.notes,
        'ca', e.created_at, 'ua', e.updated_at) order by lower(e.headword), e.created_at)
      from lx_entries e
      left join lateral (select p.ipa from lx_pronunciations p where p.entry_id = e.id order by p.position limit 1) pr on true
      left join lateral (select jsonb_agg(s.definition order by s.position) filter (where s.definition is not null) d,
                                jsonb_agg(s.translation order by s.position) filter (where s.translation is not null) tr,
                                jsonb_agg(s.gloss order by s.position) filter (where s.gloss is not null) g from lx_senses s where s.entry_id = e.id) sn on true
      left join lateral (select jsonb_agg(t.tag_id) ids from lx_entry_tags t where t.entry_id = e.id) tg on true
      left join lateral (select jsonb_object_agg(v.field_id, v.value) f from lx_field_values v where v.entry_id = e.id) fv on true
      left join lateral (select string_agg(concat_ws(' ', x.sentence, x.translation, x.gloss), ' ') txt from lx_examples x where x.entry_id = e.id) ex on true
      left join lateral (select concat_ws(' ', y.origin, y.source_language, y.borrowing, y.semantic, y.sound_changes, (select string_agg(z->>'form', ' ') from jsonb_array_elements(y.forms) as q(z))) txt
                         from lx_etymologies y where y.entry_id = e.id) ety on true
      left join lateral (select string_agg(o.headword, ' ') txt from lx_relations r join lx_entries o on o.id = case when r.from_entry = e.id then r.to_entry else r.from_entry end
                         where r.from_entry = e.id or r.to_entry = e.id) rel on true
      where e.language_id = p_lang), '[]'::jsonb)
  ) into r;
  return r;
end $$;

-- One entry for the editor: its content, its relationships in both directions, and its history.
create or replace function lx_entry(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare lang uuid := lx_entry_lang(p_id);
begin
  if lang is null or not lx_can_view(lang) then raise exception 'entry not found' using errcode = '42501'; end if;
  return lx_entry_json(p_id) || jsonb_build_object(
    'relations', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.kind, 'custom_type_id', r.custom_type_id, 'note', r.note,
        'dir', case when r.from_entry = p_id then 'out' else 'in' end,
        'other', jsonb_build_object('id', o.id, 'headword', o.headword, 'language_id', o.language_id, 'language_name', ol.name)) order by r.created_at)
      from lx_relations r
      join lx_entries o on o.id = case when r.from_entry = p_id then r.to_entry else r.from_entry end
      join lx_languages ol on ol.id = o.language_id
      where (r.from_entry = p_id or r.to_entry = p_id) and lx_can_view(o.language_id)), '[]'::jsonb),
    'history', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'action', c.action, 'summary', c.summary, 'at', c.at,
        'user', coalesce(nullif(trim(pr.display_name), ''), pr.username)) order by c.id desc)
      from (select * from lx_changes where entry_id = p_id order by id desc limit 50) c left join profiles pr on pr.id = c.user_id), '[]'::jsonb),
    'source_entry_headword', (select o.headword from lx_etymologies y join lx_entries o on o.id = y.source_entry_id where y.entry_id = p_id and lx_can_view(o.language_id)));
end $$;

-- ───────────────────────── writing entries ─────────────────────────
create or replace function lx_txt(j jsonb, k text, maxlen int) returns text language sql immutable as $$
  select nullif(left(trim(coalesce(j->>k, '')), maxlen), '')
$$;

-- Creates or saves an entry with all its parts in one transaction. Lists (definitions, pronunciations,
-- examples, tags) are replaced by what is sent. If "base" is sent and the entry changed since, nothing
-- is written and a conflict is raised, so one person's save never silently overwrites another's.
create or replace function lx_save_entry(p_lang uuid, p_entry jsonb, p_action text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  eid uuid := nullif(p_entry->>'id', '')::uuid; before jsonb; after jsonb; hw text; it jsonb; i int; keep uuid[]; fid text; fdef lx_field_defs; v jsonb;
  changed text[] := '{}'; k text; act text; st text; nid uuid;
begin
  if not lx_can_edit(p_lang) then raise exception 'you cannot edit this language' using errcode = '42501'; end if;
  hw := lx_txt(p_entry, 'headword', 300);
  if hw is null then raise exception 'An entry needs a headword.' using errcode = '22023'; end if;
  st := coalesce(lx_txt(p_entry, 'status', 20), 'draft');
  if st not in ('draft', 'review', 'approved', 'deprecated') then raise exception 'Unknown status: %', st using errcode = '22023'; end if;
  if not lx_same_language(p_lang, 'lx_pos', nullif(p_entry->>'pos', '')::uuid) then raise exception 'That part of speech belongs to another language.' using errcode = '22023'; end if;
  if not lx_same_language(p_lang, 'lx_word_classes', nullif(p_entry->>'cls', '')::uuid) then raise exception 'That word class belongs to another language.' using errcode = '22023'; end if;

  if eid is not null then
    perform 1 from lx_entries where id = eid and language_id = p_lang for update;
    if not found then raise exception 'That entry no longer exists.' using errcode = 'P0002'; end if;
    before := lx_entry_json(eid);
    if p_entry ? 'base' and (before->>'updated_at')::timestamptz <> (p_entry->>'base')::timestamptz then
      raise exception 'This entry was changed by someone else since you opened it. Reload it to see their changes.' using errcode = '40001';
    end if;
    update lx_entries set headword = hw, alt_spellings = coalesce((select array_agg(left(trim(x), 300)) from jsonb_array_elements_text(coalesce(p_entry->'alt', '[]')) x where trim(x) <> ''), '{}'),
      transliteration = lx_txt(p_entry, 'translit', 300), pos_id = nullif(p_entry->>'pos', '')::uuid, class_id = nullif(p_entry->>'cls', '')::uuid,
      status = st, notes = lx_txt(p_entry, 'notes', 20000), updated_at = clock_timestamp(), updated_by = auth.uid()
    where id = eid;
  else
    insert into lx_entries (language_id, headword, alt_spellings, transliteration, pos_id, class_id, status, notes, source, created_at, updated_at)
    values (p_lang, hw, coalesce((select array_agg(left(trim(x), 300)) from jsonb_array_elements_text(coalesce(p_entry->'alt', '[]')) x where trim(x) <> ''), '{}'),
      lx_txt(p_entry, 'translit', 300), nullif(p_entry->>'pos', '')::uuid, nullif(p_entry->>'cls', '')::uuid, st, lx_txt(p_entry, 'notes', 20000),
      case when jsonb_typeof(p_entry->'source') = 'object' then p_entry->'source' end,
      coalesce(nullif(p_entry->>'created_at', '')::timestamptz, clock_timestamp()), coalesce(nullif(p_entry->>'updated_at', '')::timestamptz, clock_timestamp()))
    returning id into eid;
  end if;

  -- definitions
  keep := '{}'; i := 0;
  for it in select value from jsonb_array_elements(coalesce(p_entry->'senses', '[]')) loop
    if coalesce(lx_txt(it, 'definition', 4000), lx_txt(it, 'translation', 1000), lx_txt(it, 'gloss', 200)) is null then continue; end if;
    i := i + 1;
    if nullif(it->>'id', '') is not null and exists (select 1 from lx_senses where id = (it->>'id')::uuid and entry_id = eid) then
      update lx_senses set position = i, definition = lx_txt(it, 'definition', 4000), translation = lx_txt(it, 'translation', 1000), gloss = lx_txt(it, 'gloss', 200),
        context = lx_txt(it, 'context', 1000), usage = lx_txt(it, 'usage', 200) where id = (it->>'id')::uuid;
      keep := keep || (it->>'id')::uuid;
    else
      insert into lx_senses (entry_id, position, definition, translation, gloss, context, usage)
      values (eid, i, lx_txt(it, 'definition', 4000), lx_txt(it, 'translation', 1000), lx_txt(it, 'gloss', 200), lx_txt(it, 'context', 1000), lx_txt(it, 'usage', 200))
      returning id into nid; keep := keep || nid;
    end if;
  end loop;
  delete from lx_senses where entry_id = eid and not (id = any(keep));

  -- pronunciations
  keep := '{}'; i := 0;
  for it in select value from jsonb_array_elements(coalesce(p_entry->'prons', '[]')) loop
    if lx_txt(it, 'ipa', 300) is null then continue; end if;
    i := i + 1;
    if nullif(it->>'id', '') is not null and exists (select 1 from lx_pronunciations where id = (it->>'id')::uuid and entry_id = eid) then
      update lx_pronunciations set position = i, ipa = lx_txt(it, 'ipa', 300), label = lx_txt(it, 'label', 80) where id = (it->>'id')::uuid;
      keep := keep || (it->>'id')::uuid;
    else
      insert into lx_pronunciations (entry_id, position, ipa, label) values (eid, i, lx_txt(it, 'ipa', 300), lx_txt(it, 'label', 80)) returning id into nid;
      keep := keep || nid;
    end if;
  end loop;
  delete from lx_pronunciations where entry_id = eid and not (id = any(keep));

  -- examples
  keep := '{}'; i := 0;
  for it in select value from jsonb_array_elements(coalesce(p_entry->'examples', '[]')) loop
    if lx_txt(it, 'sentence', 2000) is null then continue; end if;
    i := i + 1;
    if nullif(it->>'id', '') is not null and exists (select 1 from lx_examples where id = (it->>'id')::uuid and entry_id = eid) then
      update lx_examples set position = i, sentence = lx_txt(it, 'sentence', 2000), translation = lx_txt(it, 'translation', 2000), gloss = lx_txt(it, 'gloss', 2000), notes = lx_txt(it, 'notes', 2000)
      where id = (it->>'id')::uuid;
      keep := keep || (it->>'id')::uuid;
    else
      insert into lx_examples (entry_id, position, sentence, translation, gloss, notes)
      values (eid, i, lx_txt(it, 'sentence', 2000), lx_txt(it, 'translation', 2000), lx_txt(it, 'gloss', 2000), lx_txt(it, 'notes', 2000)) returning id into nid;
      keep := keep || nid;
    end if;
  end loop;
  delete from lx_examples where entry_id = eid and not (id = any(keep));

  -- tags: only this language's
  if p_entry ? 'tags' then
    delete from lx_entry_tags where entry_id = eid;
    insert into lx_entry_tags (entry_id, tag_id)
      select distinct eid, t.id from jsonb_array_elements_text(coalesce(p_entry->'tags', '[]')) x join lx_tags t on t.id = x::uuid and t.language_id = p_lang;
  end if;

  -- custom fields, checked against each field's kind
  if p_entry ? 'fields' then
    delete from lx_field_values where entry_id = eid;
    for fid, v in select key, value from jsonb_each(coalesce(p_entry->'fields', '{}')) loop
      select * into fdef from lx_field_defs where id = fid::uuid and language_id = p_lang;
      if not found or v is null or v = 'null'::jsonb or v = '""'::jsonb or v = '[]'::jsonb then continue; end if;
      if fdef.kind = 'number' then
        if jsonb_typeof(v) = 'string' and (v #>> '{}') ~ '^\s*-?\d+(\.\d+)?\s*$' then v := to_jsonb((v #>> '{}')::numeric); end if;
        if jsonb_typeof(v) <> 'number' then raise exception '% must be a number.', fdef.name using errcode = '22023'; end if;
      elsif fdef.kind = 'boolean' then
        if jsonb_typeof(v) <> 'boolean' then v := to_jsonb(lower(v #>> '{}') in ('true', 'yes', '1', 'y')); end if;
      elsif fdef.kind = 'choice' then
        if not (fdef.options @> jsonb_build_array(v #>> '{}')) then raise exception '“%” is not one of the choices for %.', v #>> '{}', fdef.name using errcode = '22023'; end if;
        v := to_jsonb(v #>> '{}');
      elsif fdef.kind = 'multichoice' then
        if jsonb_typeof(v) <> 'array' then v := jsonb_build_array(v #>> '{}'); end if;
        if not (fdef.options @> v) then raise exception 'A value is not one of the choices for %.', fdef.name using errcode = '22023'; end if;
      else
        v := to_jsonb(left(v #>> '{}', case when fdef.kind = 'longtext' then 20000 else 2000 end));
      end if;
      insert into lx_field_values (entry_id, field_id, value) values (eid, fdef.id, v);
    end loop;
  end if;

  -- etymology
  if p_entry ? 'ety' then
    it := coalesce(p_entry->'ety', '{}'::jsonb);
    if jsonb_typeof(it) = 'object' and (coalesce(lx_txt(it, 'origin', 300), lx_txt(it, 'source_language', 120), lx_txt(it, 'borrowing', 2000), lx_txt(it, 'sound_changes', 4000),
        lx_txt(it, 'semantic', 4000), lx_txt(it, 'notes', 4000), nullif(it->>'source_entry', '')) is not null or jsonb_array_length(coalesce(it->'forms', '[]')) > 0) then
      if nullif(it->>'source_entry', '') is not null and not lx_can_view(lx_entry_lang((it->>'source_entry')::uuid)) then it := it - 'source_entry'; end if;
      insert into lx_etymologies (entry_id, origin, source_language, source_entry_id, borrowing, forms, sound_changes, semantic, notes)
      values (eid, lx_txt(it, 'origin', 300), lx_txt(it, 'source_language', 120), nullif(it->>'source_entry', '')::uuid, lx_txt(it, 'borrowing', 2000),
        coalesce((select jsonb_agg(jsonb_build_object('form', left(f->>'form', 300), 'label', left(coalesce(f->>'label', ''), 120))) from jsonb_array_elements(coalesce(it->'forms', '[]')) f where coalesce(trim(f->>'form'), '') <> ''), '[]'),
        lx_txt(it, 'sound_changes', 4000), lx_txt(it, 'semantic', 4000), lx_txt(it, 'notes', 4000))
      on conflict (entry_id) do update set origin = excluded.origin, source_language = excluded.source_language, source_entry_id = excluded.source_entry_id,
        borrowing = excluded.borrowing, forms = excluded.forms, sound_changes = excluded.sound_changes, semantic = excluded.semantic, notes = excluded.notes;
    else
      delete from lx_etymologies where entry_id = eid;
    end if;
  end if;

  -- history: what changed, with the previous state
  after := lx_entry_json(eid);
  if before is null then act := coalesce(p_action, 'create');
  else
    foreach k in array array['headword', 'alt', 'translit', 'pos', 'cls', 'status', 'notes', 'senses', 'prons', 'examples', 'tags', 'fields', 'ety'] loop
      if (before->k) is distinct from (after->k) then changed := changed || k; end if;
    end loop;
    if cardinality(changed) = 0 then return jsonb_build_object('id', eid, 'updated_at', after->'updated_at', 'unchanged', true); end if;
    act := coalesce(p_action, 'update');
  end if;
  insert into lx_changes (language_id, entry_id, headword, action, summary, snapshot)
  values (p_lang, eid, hw, act, case when act = 'update' then array_to_string(changed, ', ') else p_entry->>'summary' end, before);
  update lx_languages set updated_at = now() where id = p_lang and updated_at < now();   -- once per transaction
  return jsonb_build_object('id', eid, 'updated_at', after->'updated_at');
end $$;

-- Quick and bulk edits from the dictionary grid: the same change to one or many entries.
-- Patch keys: headword, translit, status, notes, pos, cls, definition, translation, ipa,
-- add_tags, remove_tags, fields {field id: value or null}.
create or replace function lx_patch_entries(p_lang uuid, p_ids uuid[], p_patch jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare eid uuid; cur jsonb; n int := 0; s jsonb; t text; fid text;
begin
  if not lx_can_edit(p_lang) then raise exception 'you cannot edit this language' using errcode = '42501'; end if;
  if cardinality(p_ids) > 20000 then raise exception 'Too many entries at once.' using errcode = '22023'; end if;
  foreach eid in array p_ids loop
    cur := lx_entry_json(eid);
    if cur is null or (cur->>'language_id')::uuid <> p_lang then continue; end if;
    cur := cur - 'base';
    if p_patch ? 'headword' then cur := jsonb_set(cur, '{headword}', p_patch->'headword'); end if;
    if p_patch ? 'translit' then cur := jsonb_set(cur, '{translit}', p_patch->'translit'); end if;
    if p_patch ? 'status' then cur := jsonb_set(cur, '{status}', p_patch->'status'); end if;
    if p_patch ? 'notes' then cur := jsonb_set(cur, '{notes}', p_patch->'notes'); end if;
    if p_patch ? 'pos' then cur := jsonb_set(cur, '{pos}', p_patch->'pos'); end if;
    if p_patch ? 'cls' then cur := jsonb_set(cur, '{cls}', p_patch->'cls'); end if;
    if p_patch ? 'definition' or p_patch ? 'translation' then
      s := coalesce(cur->'senses'->0, '{}'::jsonb);
      if p_patch ? 'definition' then s := s || jsonb_build_object('definition', p_patch->'definition'); end if;
      if p_patch ? 'translation' then s := s || jsonb_build_object('translation', p_patch->'translation'); end if;
      cur := jsonb_set(cur, '{senses}', case when jsonb_array_length(cur->'senses') = 0 then jsonb_build_array(s) else jsonb_set(cur->'senses', '{0}', s) end);
    end if;
    if p_patch ? 'ipa' then
      cur := jsonb_set(cur, '{prons}', case when jsonb_array_length(cur->'prons') = 0 then jsonb_build_array(jsonb_build_object('ipa', p_patch->'ipa'))
        else jsonb_set(cur->'prons', '{0,ipa}', p_patch->'ipa') end);
    end if;
    if p_patch ? 'add_tags' then
      cur := jsonb_set(cur, '{tags}', (select coalesce(jsonb_agg(distinct x), '[]') from (select jsonb_array_elements_text(cur->'tags') x union select jsonb_array_elements_text(p_patch->'add_tags')) u));
    end if;
    if p_patch ? 'remove_tags' then
      cur := jsonb_set(cur, '{tags}', (select coalesce(jsonb_agg(x), '[]') from jsonb_array_elements_text(cur->'tags') x where not (p_patch->'remove_tags') ? x));
    end if;
    if jsonb_typeof(p_patch->'fields') = 'object' then
      for fid in select jsonb_object_keys(p_patch->'fields') loop
        if p_patch->'fields'->fid is null or p_patch->'fields'->fid = 'null'::jsonb then cur := jsonb_set(cur, '{fields}', (cur->'fields') - fid);
        else cur := jsonb_set(cur, '{fields}', (cur->'fields') || jsonb_build_object(fid, p_patch->'fields'->fid)); end if;
      end loop;
    end if;
    if not (lx_save_entry(p_lang, cur) ? 'unchanged') then n := n + 1; end if;
  end loop;
  return n;
end $$;

create or replace function lx_delete_entries(p_lang uuid, p_ids uuid[]) returns int
language plpgsql security definer set search_path = public as $$
declare eid uuid; n int := 0; snap jsonb;
begin
  if not lx_can_edit(p_lang) then raise exception 'you cannot edit this language' using errcode = '42501'; end if;
  foreach eid in array p_ids loop
    snap := lx_entry_json(eid);
    if snap is null or (snap->>'language_id')::uuid <> p_lang then continue; end if;
    -- relationships are kept in the snapshot so a restore can bring back the ones still possible
    snap := snap || jsonb_build_object('relations', coalesce((select jsonb_agg(jsonb_build_object('from', r.from_entry, 'to', r.to_entry, 'kind', r.kind, 'custom_type_id', r.custom_type_id, 'note', r.note))
              from lx_relations r where r.from_entry = eid or r.to_entry = eid), '[]'));
    insert into lx_changes (language_id, entry_id, headword, action, summary, snapshot) values (p_lang, eid, snap->>'headword', 'delete', null, snap);
    delete from lx_entries where id = eid;     -- definitions, tags, values and relationships go with it
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function lx_duplicate_entries(p_lang uuid, p_ids uuid[]) returns uuid[]
language plpgsql security definer set search_path = public as $$
declare eid uuid; out uuid[] := '{}'; j jsonb;
begin
  if not lx_can_edit(p_lang) then raise exception 'you cannot edit this language' using errcode = '42501'; end if;
  foreach eid in array p_ids loop
    j := lx_entry_json(eid);
    if j is null or (j->>'language_id')::uuid <> p_lang then continue; end if;
    j := (j - 'id' - 'created_at' - 'updated_at' - 'source') || jsonb_build_object('summary', 'Duplicated from “' || (j->>'headword') || '”',
      'senses', (select coalesce(jsonb_agg(s - 'id'), '[]') from jsonb_array_elements(j->'senses') s),
      'prons', (select coalesce(jsonb_agg(s - 'id'), '[]') from jsonb_array_elements(j->'prons') s),
      'examples', (select coalesce(jsonb_agg(s - 'id'), '[]') from jsonb_array_elements(j->'examples') s));
    out := out || (lx_save_entry(p_lang, j)->>'id')::uuid;
  end loop;
  return out;
end $$;

-- Brings back a deleted entry (or an earlier state of an existing one) from its history.
create or replace function lx_restore_change(p_change bigint) returns uuid
language plpgsql security definer set search_path = public as $$
declare c lx_changes; j jsonb; nid uuid; r jsonb;
begin
  select * into c from lx_changes where id = p_change;
  if not found or c.snapshot is null or not lx_can_edit(c.language_id) then raise exception 'nothing to restore' using errcode = '42501'; end if;
  j := c.snapshot - 'base';
  if c.action = 'delete' then
    -- a new entry with the old content; ids of parts are dropped
    j := (j - 'id') || jsonb_build_object('summary', 'Restored after deletion',
      'senses', (select coalesce(jsonb_agg(s - 'id'), '[]') from jsonb_array_elements(j->'senses') s),
      'prons', (select coalesce(jsonb_agg(s - 'id'), '[]') from jsonb_array_elements(j->'prons') s),
      'examples', (select coalesce(jsonb_agg(s - 'id'), '[]') from jsonb_array_elements(j->'examples') s),
      'tags', (select coalesce(jsonb_agg(x), '[]') from jsonb_array_elements_text(j->'tags') x where exists (select 1 from lx_tags t where t.id = x::uuid)));
    nid := (lx_save_entry(c.language_id, j, 'restore')->>'id')::uuid;
    for r in select value from jsonb_array_elements(coalesce(c.snapshot->'relations', '[]')) loop
      begin
        insert into lx_relations (from_entry, to_entry, kind, custom_type_id, note)
        values (case when (r->>'from')::uuid = c.entry_id then nid else (r->>'from')::uuid end, case when (r->>'to')::uuid = c.entry_id then nid else (r->>'to')::uuid end,
          r->>'kind', nullif(r->>'custom_type_id', '')::uuid, r->>'note') on conflict do nothing;
      exception when foreign_key_violation then null;   -- the other entry is gone too
      end;
    end loop;
    return nid;
  else
    if not exists (select 1 from lx_entries where id = c.entry_id) then raise exception 'That entry no longer exists; restore its deletion instead.' using errcode = 'P0002'; end if;
    perform lx_save_entry(c.language_id, j - 'updated_at', 'restore');
    return c.entry_id;
  end if;
end $$;

-- ───────────────────────── relationships ─────────────────────────
-- Adds a relationship from either end. Inverse names (derived_into, lent_to…) are stored the other way
-- round, symmetric ones with the lower id first; adding an existing connection returns the existing row.
create or replace function lx_add_relation(p_from uuid, p_to uuid, p_kind text, p_custom uuid default null, p_note text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare a uuid := p_from; b uuid := p_to; k text := p_kind; la uuid := lx_entry_lang(p_from); lb uuid := lx_entry_lang(p_to); sym boolean; tmp uuid; rid uuid; rt lx_relation_types;
begin
  if la is null or lb is null then raise exception 'entry not found' using errcode = 'P0002'; end if;
  if a = b then raise exception 'An entry cannot be related to itself.' using errcode = '22023'; end if;
  if not (lx_can_edit(la) and lx_can_edit(lb)) then raise exception 'you cannot edit both entries' using errcode = '42501'; end if;
  if la <> lb and not exists (select 1 from lx_languages x join lx_languages y on y.project_id = x.project_id where x.id = la and y.id = lb and x.project_id is not null) then
    raise exception 'Entries can only be related within one language or between languages of the same project.' using errcode = '22023';
  end if;
  k := case k when 'derived_into' then 'derived_from' when 'lent_to' then 'borrowed_from' when 'component_of' then 'compound_of'
              when 'root_of' then 'has_root' when 'has_variant' then 'variant_of' when 'descendant' then 'inherited_from' when 'custom_inverse' then 'custom' else k end;
  if p_kind in ('derived_into', 'lent_to', 'component_of', 'root_of', 'has_variant', 'descendant', 'custom_inverse') then tmp := a; a := b; b := tmp; end if;
  if k = 'custom' then
    select * into rt from lx_relation_types where id = p_custom and language_id in (la, lb);
    if not found then raise exception 'unknown relationship type' using errcode = '22023'; end if;
    sym := rt.inverse_name is null;
  elsif k in ('synonym', 'antonym', 'cognate', 'dialectal_equivalent', 'related') then sym := true;
  elsif k in ('derived_from', 'borrowed_from', 'compound_of', 'has_root', 'variant_of', 'inherited_from') then sym := false;
  else raise exception 'unknown relationship kind %', p_kind using errcode = '22023';
  end if;
  if sym and a > b then tmp := a; a := b; b := tmp; end if;
  insert into lx_relations (from_entry, to_entry, kind, custom_type_id, note) values (a, b, k, case when k = 'custom' then p_custom end, nullif(left(trim(coalesce(p_note, '')), 1000), ''))
  on conflict do nothing returning id into rid;
  if rid is null then
    select id into rid from lx_relations where from_entry = a and to_entry = b and kind = k and coalesce(custom_type_id, '00000000-0000-0000-0000-000000000000') = coalesce(case when k = 'custom' then p_custom end, '00000000-0000-0000-0000-000000000000');
  end if;
  update lx_entries set updated_at = clock_timestamp() where id in (a, b);
  return rid;
end $$;

create or replace function lx_remove_relation(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r lx_relations;
begin
  select * into r from lx_relations where id = p_id;
  if not found then return; end if;
  if not (lx_can_edit(lx_entry_lang(r.from_entry)) or lx_can_edit(lx_entry_lang(r.to_entry))) then raise exception 'you cannot edit these entries' using errcode = '42501'; end if;
  delete from lx_relations where id = p_id;
end $$;

-- Entries to connect to: by headword, in this language and the other languages of its project.
create or replace function lx_find_entries(p_lang uuid, p_q text, p_limit int default 20)
returns table (id uuid, headword text, language_id uuid, language_name text, definition text)
language sql stable security definer set search_path = public as $$
  select e.id, e.headword, l.id, l.name, (select s.definition from lx_senses s where s.entry_id = e.id order by s.position limit 1)
  from lx_entries e join lx_languages l on l.id = e.language_id
  where lx_can_view(p_lang) and length(trim(coalesce(p_q, ''))) >= 1
    and (l.id = p_lang or (l.project_id is not null and l.project_id = (select project_id from lx_languages where id = p_lang) and l.deleted_at is null))
    and lx_can_view(l.id)
    and (e.headword ilike '%' || replace(replace(trim(p_q), '%', '\%'), '_', '\_') || '%'
      or exists (select 1 from lx_senses s where s.entry_id = e.id and (s.definition ilike '%' || trim(p_q) || '%' or s.translation ilike '%' || trim(p_q) || '%')))
  order by (l.id = p_lang) desc, (lower(e.headword) = lower(trim(p_q))) desc, length(e.headword), e.headword
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
$$;

-- ───────────────────────── import ─────────────────────────
-- Imports rows into a language in one transaction. Parts of speech, word classes and tags are
-- matched by name and created when missing; fields named in p_new_fields are created as needed.
-- p_dup: 'skip' (keep existing), 'update' (fill in the existing entry), 'add' (create anyway).
-- A duplicate is an entry with the same headword and part of speech.
create or replace function lx_import(p_lang uuid, p_rows jsonb, p_dup text default 'skip', p_new_fields jsonb default '[]') returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb; pid uuid; cid uuid; tids jsonb; tg uuid; tnm text; fmap jsonb := '{}'; f jsonb; existing uuid; e jsonb; created int := 0; updated int := 0; skipped int := 0; nm text; fields jsonb; k text; fd lx_field_defs;
begin
  if not lx_can_edit(p_lang) then raise exception 'you cannot edit this language' using errcode = '42501'; end if;
  if p_dup not in ('skip', 'update', 'add') then raise exception 'unknown duplicate handling' using errcode = '22023'; end if;
  if jsonb_array_length(p_rows) > 5000 then raise exception 'Import at most 5,000 rows per batch.' using errcode = '22023'; end if;
  for f in select value from jsonb_array_elements(coalesce(p_new_fields, '[]')) loop
    insert into lx_field_defs (language_id, name, kind, options, position)
    values (p_lang, left(trim(f->>'name'), 60), coalesce(nullif(f->>'kind', ''), 'text'), coalesce(f->'options', '[]'), 100)
    on conflict (language_id, lower(name)) do nothing;
  end loop;
  select coalesce(jsonb_object_agg(lower(name), id), '{}') into fmap from lx_field_defs where language_id = p_lang;
  for r in select value from jsonb_array_elements(p_rows) loop
    pid := null; cid := null; existing := null; fd := null;
    nm := lx_txt(r, 'pos', 60);
    if nm is not null then
      select id into pid from lx_pos where language_id = p_lang and (lower(name) = lower(nm) or lower(abbr) = lower(nm)) limit 1;
      if pid is null then insert into lx_pos (language_id, name, position) values (p_lang, nm, 100) returning id into pid; end if;
    end if;
    nm := lx_txt(r, 'cls', 60);
    if nm is not null then
      select id into cid from lx_word_classes where language_id = p_lang and lower(name) = lower(nm);
      if cid is null then insert into lx_word_classes (language_id, name, position) values (p_lang, nm, 100) returning id into cid; end if;
    end if;
    tids := '[]';
    for tnm in select distinct left(trim(x), 60) from jsonb_array_elements_text(coalesce(r->'tags', '[]')) x where trim(x) <> '' loop
      tg := null;
      select id into tg from lx_tags where language_id = p_lang and lower(name) = lower(tnm);
      if tg is null then insert into lx_tags (language_id, name) values (p_lang, tnm) returning id into tg; end if;
      tids := tids || to_jsonb(tg);
    end loop;
    fields := '{}';
    for k in select jsonb_object_keys(coalesce(r->'fields', '{}')) loop
      if fmap ? lower(k) then fields := fields || jsonb_build_object(fmap->>lower(k), r->'fields'->k); end if;
    end loop;
    -- a choice field learns new values from the import instead of rejecting them
    for k in select jsonb_object_keys(fields) loop
      select * into fd from lx_field_defs where id = k::uuid;
      if fd.kind in ('choice', 'multichoice') then
        update lx_field_defs set options = (select coalesce(jsonb_agg(distinct x), '[]') from (select jsonb_array_elements_text(options) x union
          select jsonb_array_elements_text(case when jsonb_typeof(fields->k) = 'array' then fields->k else jsonb_build_array(fields->>k) end)) u where x is not null and x <> '')
        where id = fd.id;
      end if;
    end loop;
    e := jsonb_build_object('headword', r->'headword', 'alt', coalesce(r->'alt', '[]'), 'translit', r->'translit', 'pos', pid, 'cls', cid,
      'status', coalesce(nullif(r->>'status', ''), 'draft'), 'notes', r->'notes', 'senses', coalesce(r->'senses', '[]'),
      'prons', case when lx_txt(r, 'ipa', 300) is not null then jsonb_build_array(jsonb_build_object('ipa', r->'ipa')) else '[]' end,
      'examples', coalesce(r->'examples', '[]'), 'tags', tids, 'fields', fields, 'summary', 'Imported');
    if r ? 'ety' then e := e || jsonb_build_object('ety', r->'ety'); end if;
    if lx_txt(r, 'headword', 300) is null then raise exception 'Row without a headword.' using errcode = '22023'; end if;
    select id into existing from lx_entries where language_id = p_lang and lower(headword) = lower(trim(r->>'headword')) and pos_id is not distinct from pid limit 1;
    if existing is not null and p_dup = 'skip' then skipped := skipped + 1; continue; end if;
    if existing is not null and p_dup = 'update' then
      -- only what the file provides replaces what is there
      e := lx_entry_json(existing) || jsonb_strip_nulls(jsonb_build_object(
        'translit', r->'translit', 'cls', cid, 'notes', r->'notes',
        'senses', case when jsonb_array_length(coalesce(r->'senses', '[]')) > 0 then r->'senses' end,
        'prons', case when lx_txt(r, 'ipa', 300) is not null then jsonb_build_array(jsonb_build_object('ipa', r->'ipa')) end,
        'examples', case when jsonb_array_length(coalesce(r->'examples', '[]')) > 0 then r->'examples' end,
        'status', nullif(r->>'status', '')));
      e := jsonb_set(e, '{tags}', (select coalesce(jsonb_agg(distinct x), '[]') from (select jsonb_array_elements_text(e->'tags') x union select jsonb_array_elements_text(tids)) u));
      e := jsonb_set(e, '{fields}', (e->'fields') || fields);
      if r ? 'ety' then e := e || jsonb_build_object('ety', r->'ety'); end if;
      perform lx_save_entry(p_lang, e, 'import');
      updated := updated + 1;
    else
      perform lx_save_entry(p_lang, e, 'import');
      created := created + 1;
    end if;
  end loop;
  return jsonb_build_object('created', created, 'updated', updated, 'skipped', skipped);
end $$;

-- Complete entries for export (all parts, plus relationships with the other entry's headword and language).
create or replace function lx_export(p_lang uuid, p_ids uuid[] default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not lx_can_view(p_lang) then raise exception 'language not found' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(lx_entry_json(e.id) || jsonb_build_object('relations', coalesce((
      select jsonb_agg(jsonb_build_object('kind', r.kind, 'custom_type_id', r.custom_type_id, 'note', r.note, 'dir', case when r.from_entry = e.id then 'out' else 'in' end,
        'headword', o.headword, 'language', ol.name, 'language_id', ol.id))
      from lx_relations r join lx_entries o on o.id = case when r.from_entry = e.id then r.to_entry else r.from_entry end join lx_languages ol on ol.id = o.language_id
      where (r.from_entry = e.id or r.to_entry = e.id) and lx_can_view(ol.id)), '[]'::jsonb)) order by lower(e.headword))
    from lx_entries e where e.language_id = p_lang and (p_ids is null or e.id = any(p_ids))), '[]'::jsonb);
end $$;

-- ───────────────────────── languages, overview, search ─────────────────────────
create or replace function lx_my_languages(p_include_deleted boolean default false)
returns table (id uuid, name text, native_name text, description text, family text, parent_id uuid, parent_name text, dialect text, writing_system text,
               status text, project_id uuid, project_name text, owner_name text, role text, entries int, archived_at timestamptz, deleted_at timestamptz,
               created_at timestamptz, updated_at timestamptz, has_legacy boolean)
language sql stable security definer set search_path = public as $$
  select l.id, l.name, l.native_name, l.description, l.family, l.parent_id, pl.name, l.dialect, l.writing_system, l.status, l.project_id, p.name,
    coalesce(nullif(trim(o.display_name), ''), o.username), lx_role(l.id), (select count(*)::int from lx_entries e where e.language_id = l.id),
    l.archived_at, l.deleted_at, l.created_at, l.updated_at, l.legacy is not null
  from lx_languages l
  left join projects p on p.id = l.project_id
  left join lx_languages pl on pl.id = l.parent_id
  left join profiles o on o.id = l.owner_id
  where lx_can_view(l.id) and (l.deleted_at is null or (p_include_deleted and l.owner_id = auth.uid()))
  order by l.updated_at desc
$$;

create or replace function lx_overview() returns jsonb
language sql stable security definer set search_path = public as $$
  with langs as (select l.* from lx_languages l where l.deleted_at is null and lx_can_view(l.id)),
  projs as (select p.* from projects p where p.deleted_at is null and p.archived_at is null
             and (p.owner_id = auth.uid() or exists (select 1 from project_members m where m.project_id = p.id and m.user_id = auth.uid())))
  select jsonb_build_object(
    'languages', (select count(*) from langs where archived_at is null),
    'projects', (select count(*) from projs),
    'entries', (select count(*) from lx_entries e where e.language_id in (select id from langs)),
    'recent_languages', coalesce((select jsonb_agg(x order by x.at desc) from (
        select l.id, l.name, l.native_name, p.name as project_name, (select count(*) from lx_entries e where e.language_id = l.id) as entries,
               greatest(l.updated_at, coalesce(r.opened_at, l.updated_at)) as at, r.opened_at
        from langs l left join projects p on p.id = l.project_id left join recent_items r on r.user_id = auth.uid() and r.kind = 'language' and r.item_id = l.id
        where l.archived_at is null order by greatest(l.updated_at, coalesce(r.opened_at, l.updated_at)) desc limit 8) x), '[]'),
    'recent_projects', coalesce((select jsonb_agg(x order by x.at desc) from (
        select p.id, p.name, p.description, (select count(*) from langs l where l.project_id = p.id) as languages,
               greatest(p.updated_at, coalesce(r.opened_at, p.updated_at)) as at
        from projs p left join recent_items r on r.user_id = auth.uid() and r.kind = 'project' and r.item_id = p.id
        order by greatest(p.updated_at, coalesce(r.opened_at, p.updated_at)) desc limit 6) x), '[]'),
    'recent_entries', coalesce((select jsonb_agg(x order by x.at desc) from (
        select * from (
          select distinct on (c.entry_id) c.entry_id as id, e.headword, c.language_id, l.name as language_name, c.action, c.at
          from lx_changes c join langs l on l.id = c.language_id join lx_entries e on e.id = c.entry_id
          where c.id > coalesce((select max(id) - 5000 from lx_changes), 0)
          order by c.entry_id, c.id desc) y
        order by y.at desc limit 12) x), '[]'),
    'activity', coalesce((select jsonb_agg(x order by x.id desc) from (
        select c.id, c.action, c.headword, c.summary, c.at, c.entry_id, c.language_id, l.name as language_name,
               coalesce(nullif(trim(pr.display_name), ''), pr.username) as user_name, (c.user_id = auth.uid()) as mine
        from lx_changes c join langs l on l.id = c.language_id left join profiles pr on pr.id = c.user_id
        order by c.id desc limit 30) x), '[]'))
$$;

create or replace function lx_search(p_q text, p_limit int default 60)
returns table (entry_id uuid, headword text, language_id uuid, language_name text, detail text)
language sql stable security definer set search_path = public as $$
  with q as (select '%' || replace(replace(replace(trim(coalesce(p_q, '')), '\', '\\'), '%', '\%'), '_', '\_') || '%' as pat)
  select e.id, e.headword, l.id, l.name, (select concat_ws(' · ', s.definition, s.translation) from lx_senses s where s.entry_id = e.id order by s.position limit 1)
  from lx_entries e join lx_languages l on l.id = e.language_id, q
  where length(trim(coalesce(p_q, ''))) >= 2 and l.deleted_at is null and lx_can_view(l.id)
    and (e.headword ilike q.pat or array_to_string(e.alt_spellings, ' ') ilike q.pat or e.transliteration ilike q.pat
      or exists (select 1 from lx_senses s where s.entry_id = e.id and (s.definition ilike q.pat or s.translation ilike q.pat or s.gloss ilike q.pat))
      or exists (select 1 from lx_pronunciations p where p.entry_id = e.id and p.ipa ilike q.pat)
      or exists (select 1 from lx_examples x where x.entry_id = e.id and (x.sentence ilike q.pat or x.translation ilike q.pat))
      or exists (select 1 from lx_entry_tags et join lx_tags tg on tg.id = et.tag_id where et.entry_id = e.id and tg.name ilike q.pat))
  order by (lower(e.headword) = lower(trim(p_q))) desc, length(e.headword), e.headword
  limit least(greatest(coalesce(p_limit, 60), 1), 200)
$$;

create or replace function lx_touch_recent(p_kind text, p_id uuid) returns void
language sql security invoker set search_path = public as $$
  insert into recent_items (user_id, kind, item_id, opened_at) values (auth.uid(), p_kind, p_id, now())
  on conflict (user_id, kind, item_id) do update set opened_at = now()
$$;

-- languages in the Trash for more than 30 days are deleted for good
create or replace function lx_purge_languages() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  delete from lx_languages where owner_id = auth.uid() and deleted_at < now() - interval '30 days';
  get diagnostics n = row_count; return n;
end $$;

-- ───────────────────────── copying studio projects ─────────────────────────
-- The app reads a studio project, works out each word's modern form, and sends it here in parts:
-- one call per batch of entries, then one for the relationships. Every call can be repeated: a
-- language is found again by its source, and entries already copied are skipped, so an interrupted
-- copy simply continues. The studio project itself is never changed.
create or replace function lx_studio_lang(p_project uuid, p_key text) returns uuid
language sql stable security definer set search_path = public as $$
  select id from lx_languages where source->>'project' = p_project::text and source->>'lang' = p_key
$$;
create or replace function lx_studio_entry(p_project uuid, p_lang text, p_uid text) returns uuid
language sql stable security definer set search_path = public as $$
  select e.id from lx_entries e where e.language_id = lx_studio_lang(p_project, p_lang) and e.source->>'uid' = p_uid limit 1
$$;

create or replace function lx_import_studio(p_project uuid, p_payload jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare L jsonb; lid uuid; pos_map jsonb; fld_map jsonb; x jsonb; e jsonb; eid uuid; r jsonb; tg uuid; tnm text; tids jsonb; i int; a uuid; b uuid;
  n_lang int := 0; n_ent int := 0; n_rel int := 0; skipped int := 0;
begin
  if not can_edit(p_project) then raise exception 'you cannot edit this project' using errcode = '42501'; end if;
  for L in select value from jsonb_array_elements(coalesce(p_payload->'languages', '[]')) loop
    lid := lx_studio_lang(p_project, L->>'key');
    if lid is null then
      insert into lx_languages (owner_id, project_id, name, native_name, classification, description, family, dialect, writing_system, phonology_summary, status, legacy, source)
      values (auth.uid(), p_project, left(L->>'name', 120), nullif(left(L->>'native_name', 120), ''), nullif(left(L->>'classification', 60), ''), nullif(L->>'description', ''),
        nullif(left(L->>'family', 120), ''), nullif(L->>'dialect', ''), nullif(left(L->>'writing_system', 200), ''), nullif(L->>'phonology_summary', ''),
        coalesce(nullif(left(L->>'status', 40), ''), 'In development'), L->'legacy', jsonb_build_object('project', p_project, 'lang', L->>'key', 'copied_at', now()))
      returning id into lid;
      n_lang := n_lang + 1;
      i := 0;
      for x in select value from jsonb_array_elements(coalesce(L->'grammar', '[]')) loop
        i := i + 1;
        insert into lx_grammar_docs (language_id, title, body, position) values (lid, left(coalesce(nullif(x->>'title', ''), 'Untitled'), 200), left(coalesce(x->>'body', ''), 200000), i);
      end loop;
    elsif not lx_can_edit(lid) then raise exception 'you cannot edit %', L->>'name' using errcode = '42501';
    end if;
    pos_map := '{}'; i := 0;
    for x in select value from jsonb_array_elements(coalesce(L->'pos', '[]')) loop
      i := i + 1;
      insert into lx_pos (language_id, name, abbr, position) values (lid, left(x->>'name', 60), nullif(left(x->>'abbr', 20), ''), i) on conflict (language_id, lower(name)) do nothing;
      pos_map := pos_map || jsonb_build_object(x->>'key', (select id from lx_pos where language_id = lid and lower(name) = lower(left(x->>'name', 60))));
    end loop;
    fld_map := '{}'; i := 0;
    for x in select value from jsonb_array_elements(coalesce(L->'fields', '[]')) loop
      i := i + 1;
      insert into lx_field_defs (language_id, name, kind, options, position) values (lid, left(x->>'name', 60), coalesce(x->>'kind', 'text'), coalesce(x->'options', '[]'), i)
      on conflict (language_id, lower(name)) do update set options = (select coalesce(jsonb_agg(distinct v), '[]') from (select jsonb_array_elements_text(lx_field_defs.options) v union select jsonb_array_elements_text(excluded.options)) u)
        where lx_field_defs.kind in ('choice', 'multichoice');
      fld_map := fld_map || jsonb_build_object(x->>'key', (select id from lx_field_defs where language_id = lid and lower(name) = lower(left(x->>'name', 60))));
    end loop;
    for e in select value from jsonb_array_elements(coalesce(L->'entries', '[]')) loop
      if exists (select 1 from lx_entries where language_id = lid and source->>'uid' = e->>'key') then skipped := skipped + 1; continue; end if;
      tids := '[]';
      for tnm in select distinct left(trim(t), 60) from jsonb_array_elements_text(coalesce(e->'tags', '[]')) t where trim(t) <> '' loop
        tg := null;
        select id into tg from lx_tags where language_id = lid and lower(name) = lower(tnm);
        if tg is null then insert into lx_tags (language_id, name) values (lid, tnm) returning id into tg; end if;
        tids := tids || to_jsonb(tg);
      end loop;
      perform lx_save_entry(lid, jsonb_build_object(
        'headword', e->'headword', 'alt', coalesce(e->'alt', '[]'), 'pos', pos_map->(e->>'pos'), 'status', coalesce(e->>'status', 'draft'), 'notes', e->'notes',
        'senses', coalesce(e->'senses', '[]'), 'prons', coalesce(e->'prons', '[]'), 'examples', coalesce(e->'examples', '[]'), 'tags', tids,
        'fields', coalesce((select jsonb_object_agg(fld_map->>k, v) from jsonb_each(coalesce(e->'fields', '{}')) f(k, v) where fld_map ? k and fld_map->>k is not null), '{}'),
        'ety', e->'ety', 'source', jsonb_build_object('lang', L->>'key', 'uid', e->>'key'),
        'created_at', e->'created_at', 'updated_at', e->'created_at', 'summary', 'Copied from the studio'), 'import');
      n_ent := n_ent + 1;
    end loop;
  end loop;
  for L in select value from jsonb_array_elements(coalesce(p_payload->'parents', '[]')) loop
    a := lx_studio_lang(p_project, L->>'key'); b := lx_studio_lang(p_project, L->>'parent');
    if a is not null and b is not null and a <> b then update lx_languages set parent_id = b where id = a and parent_id is null; end if;
  end loop;
  for r in select value from jsonb_array_elements(coalesce(p_payload->'relations', '[]')) loop
    a := lx_studio_entry(p_project, r->>'from_lang', r->>'from'); b := lx_studio_entry(p_project, r->>'to_lang', r->>'to');
    if a is not null and b is not null and a <> b then
      insert into lx_relations (from_entry, to_entry, kind, note) values (a, b, r->>'kind', nullif(r->>'note', '')) on conflict do nothing;
      if found then n_rel := n_rel + 1; end if;
    end if;
  end loop;
  return jsonb_build_object('languages', n_lang, 'entries', n_ent, 'relations', n_rel, 'skipped', skipped);
end $$;

-- How much of each studio project is already in the dictionary.
create or replace function lx_studio_status(p_project uuid)
returns table (lang_key text, language_id uuid, entries int)
language sql stable security definer set search_path = public as $$
  select l.source->>'lang', l.id, (select count(*)::int from lx_entries e where e.language_id = l.id and e.source is not null)
  from lx_languages l where can_view(p_project) and l.source->>'project' = p_project::text
$$;

grant execute on function lx_role(uuid), lx_can_view(uuid), lx_can_edit(uuid), lx_can_admin(uuid), lx_entry_lang(uuid), lx_same_language(uuid, text, uuid),
  lx_dictionary(uuid), lx_entry(uuid), lx_save_entry(uuid, jsonb, text), lx_patch_entries(uuid, uuid[], jsonb), lx_delete_entries(uuid, uuid[]),
  lx_duplicate_entries(uuid, uuid[]), lx_restore_change(bigint), lx_add_relation(uuid, uuid, text, uuid, text), lx_remove_relation(uuid),
  lx_find_entries(uuid, text, int), lx_import(uuid, jsonb, text, jsonb), lx_my_languages(boolean), lx_overview(), lx_search(text, int),
  lx_touch_recent(text, uuid), lx_purge_languages(), lx_export(uuid, uuid[]), lx_import_studio(uuid, jsonb), lx_studio_lang(uuid, text), lx_studio_entry(uuid, text, text), lx_studio_status(uuid) to authenticated;
revoke execute on function lx_dictionary(uuid), lx_entry(uuid), lx_save_entry(uuid, jsonb, text), lx_patch_entries(uuid, uuid[], jsonb), lx_delete_entries(uuid, uuid[]),
  lx_duplicate_entries(uuid, uuid[]), lx_restore_change(bigint), lx_add_relation(uuid, uuid, text, uuid, text), lx_remove_relation(uuid), lx_import(uuid, jsonb, text, jsonb),
  lx_import_studio(uuid, jsonb), lx_overview(), lx_my_languages(boolean) from anon;

-- ═════════════════ migrations/20261216000015_lexicon_phase2.sql ═════════════════
-- Phase 2 of the relational dictionary: collections, morphology, pronunciation, etymology.
--
-- New tables, all belonging to one language and following its access rules (owner, project editors
-- and viewers): collections and their entries; morphemes, morphological rules, an entry's morpheme
-- segmentation and its inflected forms; the phoneme inventory and phonology notes. Entry content
-- (segmentation, forms, collections) is saved through lx_save_entry, so it is part of every entry's
-- edit history, restores with it and is copied with duplicates.
--
-- Safe to run more than once. Changes no existing rows and deletes nothing.

-- ───────────────────────── collections ─────────────────────────
create table if not exists lx_collections (
  id uuid primary key default gen_random_uuid(),
  language_id uuid not null references lx_languages(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  description text check (description is null or length(description) <= 4000),
  kind text not null default 'manual' check (kind in ('manual', 'smart')),
  filter jsonb,                                   -- smart collections: {q, accents, join, conds} as in the dictionary filters
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (filter is null or (jsonb_typeof(filter) = 'object' and length(filter::text) <= 20000))
);
create unique index if not exists lx_collections_name_idx on lx_collections(language_id, lower(name));

create table if not exists lx_collection_entries (
  collection_id uuid not null references lx_collections(id) on delete cascade,
  entry_id uuid not null references lx_entries(id) on delete cascade,
  position int not null default 0,
  added_at timestamptz not null default now(),
  primary key (collection_id, entry_id)
);
create index if not exists lx_collection_entries_entry_idx on lx_collection_entries(entry_id);

-- ───────────────────────── morphology ─────────────────────────
create table if not exists lx_morphemes (
  id uuid primary key default gen_random_uuid(),
  language_id uuid not null references lx_languages(id) on delete cascade,
  form text not null check (length(trim(form)) between 1 and 120),          -- ka, -en, ge-…-t, <um>
  kind text not null default 'root' check (kind in ('root', 'stem', 'prefix', 'suffix', 'infix', 'circumfix', 'reduplication', 'clitic', 'other')),
  gloss text check (gloss is null or length(gloss) <= 120),                  -- PL, PST, 'water'
  meaning text check (meaning is null or length(meaning) <= 1000),
  notes text check (notes is null or length(notes) <= 4000),
  entry_id uuid references lx_entries(id) on delete set null,               -- the dictionary entry for this morpheme, if it has one
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists lx_morphemes_lang_idx on lx_morphemes(language_id);

create table if not exists lx_morph_rules (
  id uuid primary key default gen_random_uuid(),
  language_id uuid not null references lx_languages(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),          -- plural, past tense, agent noun
  kind text not null default 'inflection' check (kind in ('inflection', 'derivation', 'compounding', 'reduplication', 'other')),
  pos_id uuid references lx_pos(id) on delete set null,                     -- applies to this part of speech (none: any)
  pattern text check (pattern is null or length(pattern) <= 300),           -- {stem}en, ge{stem}t, {stem}>a/e
  description text check (description is null or length(description) <= 4000),
  examples text check (examples is null or length(examples) <= 4000),
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists lx_morph_rules_lang_idx on lx_morph_rules(language_id);

create table if not exists lx_entry_morphemes (
  entry_id uuid not null references lx_entries(id) on delete cascade,
  position int not null,
  morpheme_id uuid not null references lx_morphemes(id) on delete cascade,
  primary key (entry_id, position)
);
create index if not exists lx_entry_morphemes_m_idx on lx_entry_morphemes(morpheme_id);

create table if not exists lx_forms (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references lx_entries(id) on delete cascade,
  position int not null default 0,
  label text check (label is null or length(label) <= 120),                 -- plural, 1sg present
  form text not null check (length(trim(form)) between 1 and 300),
  ipa text check (ipa is null or length(ipa) <= 300),
  rule_id uuid references lx_morph_rules(id) on delete set null
);
create index if not exists lx_forms_entry_idx on lx_forms(entry_id, position);

-- ───────────────────────── pronunciation ─────────────────────────
create table if not exists lx_phonemes (
  id uuid primary key default gen_random_uuid(),
  language_id uuid not null references lx_languages(id) on delete cascade,
  symbol text not null check (length(trim(symbol)) between 1 and 16),       -- IPA
  kind text not null default 'consonant' check (kind in ('consonant', 'vowel', 'other')),
  place text check (place is null or length(place) <= 40),
  manner text check (manner is null or length(manner) <= 40),
  voiced boolean,
  height text check (height is null or length(height) <= 40),
  backness text check (backness is null or length(backness) <= 40),
  rounded boolean,
  grapheme text check (grapheme is null or length(grapheme) <= 40),         -- how it is written
  allophones text check (allophones is null or length(allophones) <= 400),
  notes text check (notes is null or length(notes) <= 2000),
  position int not null default 0
);
create unique index if not exists lx_phonemes_symbol_idx on lx_phonemes(language_id, symbol);

create table if not exists lx_phonology (
  language_id uuid primary key references lx_languages(id) on delete cascade,
  syllable text check (syllable is null or length(syllable) <= 4000),
  phonotactics text check (phonotactics is null or length(phonotactics) <= 20000),
  stress text check (stress is null or length(stress) <= 4000),
  tone text check (tone is null or length(tone) <= 4000),
  notes text check (notes is null or length(notes) <= 20000),
  updated_at timestamptz not null default now()
);

-- grammar documents can be grouped into parts (Phonology, Nouns, Verbs…)
alter table lx_grammar_docs add column if not exists section text check (section is null or length(section) <= 120);
alter table lx_grammar_docs add column if not exists updated_by uuid references auth.users(id) on delete set null;

-- ───────────────────────── access ─────────────────────────
do $$
declare t text;
begin
  foreach t in array array['lx_collections', 'lx_morphemes', 'lx_morph_rules', 'lx_phonemes', 'lx_phonology'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "read" on %I', t);
    execute format('drop policy if exists "write" on %I', t);
    execute format('create policy "read" on %I for select to authenticated using (lx_can_view(language_id))', t);
    execute format('create policy "write" on %I for all to authenticated using (lx_can_edit(language_id)) with check (lx_can_edit(language_id))', t);
  end loop;
  -- an entry's segmentation and forms change only through lx_save_entry
  foreach t in array array['lx_entry_morphemes', 'lx_forms'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "read" on %I', t);
    execute format('create policy "read" on %I for select to authenticated using (lx_can_view(lx_entry_lang(entry_id)))', t);
  end loop;
end $$;

alter table lx_collection_entries enable row level security;
drop policy if exists "read" on lx_collection_entries;
drop policy if exists "write" on lx_collection_entries;
create policy "read" on lx_collection_entries for select to authenticated
  using (exists (select 1 from lx_collections c where c.id = collection_id and lx_can_view(c.language_id)));
create policy "write" on lx_collection_entries for all to authenticated
  using (exists (select 1 from lx_collections c where c.id = collection_id and lx_can_edit(c.language_id)))
  with check (exists (select 1 from lx_collections c where c.id = collection_id and lx_can_edit(c.language_id)));

-- an entry in a collection belongs to the collection's language, and only hand-picked collections hold entries;
-- a morpheme's dictionary entry belongs to its language
create or replace function lx_guard_collection_entry() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from lx_collections c join lx_entries e on e.language_id = c.language_id
                 where c.id = new.collection_id and e.id = new.entry_id and c.kind = 'manual') then
    raise exception 'That entry cannot be added to this collection.' using errcode = '22023';
  end if;
  return new;
end $$;
drop trigger if exists guard on lx_collection_entries;
create trigger guard before insert or update on lx_collection_entries for each row execute function lx_guard_collection_entry();

create or replace function lx_guard_lang_child() returns trigger language plpgsql security definer set search_path = public as $$
declare j jsonb := to_jsonb(new);
begin
  if tg_table_name = 'lx_morphemes' then
    if j->>'entry_id' is not null and lx_entry_lang((j->>'entry_id')::uuid) is distinct from new.language_id then
      raise exception 'That entry belongs to another language.' using errcode = '22023';
    end if;
  elsif tg_table_name = 'lx_morph_rules' then
    if j->>'pos_id' is not null and not exists (select 1 from lx_pos p where p.id = (j->>'pos_id')::uuid and p.language_id = new.language_id) then
      raise exception 'That part of speech belongs to another language.' using errcode = '22023';
    end if;
  end if;
  if tg_op = 'UPDATE' and new.language_id <> old.language_id then
    raise exception 'This cannot be moved to another language.' using errcode = '22023';
  end if;
  if j ? 'updated_at' then new := jsonb_populate_record(new, jsonb_build_object('updated_at', now())); end if;
  return new;
end $$;
drop trigger if exists guard on lx_morphemes;
create trigger guard before insert or update on lx_morphemes for each row execute function lx_guard_lang_child();
drop trigger if exists guard on lx_morph_rules;
create trigger guard before insert or update on lx_morph_rules for each row execute function lx_guard_lang_child();
drop trigger if exists guard on lx_collections;
create trigger guard before insert or update on lx_collections for each row execute function lx_guard_lang_child();
drop trigger if exists guard on lx_phonemes;
create trigger guard before insert or update on lx_phonemes for each row execute function lx_guard_lang_child();

-- ───────────────────────── entries, now with morphology and collections ─────────────────────────
create or replace function lx_entry_json(p_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', e.id, 'language_id', e.language_id, 'headword', e.headword, 'alt', to_jsonb(e.alt_spellings), 'translit', e.transliteration,
    'pos', e.pos_id, 'cls', e.class_id, 'status', e.status, 'notes', e.notes, 'source', e.source,
    'created_at', e.created_at, 'updated_at', e.updated_at,
    'senses', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'definition', s.definition, 'translation', s.translation, 'gloss', s.gloss, 'context', s.context, 'usage', s.usage) order by s.position) from lx_senses s where s.entry_id = e.id), '[]'::jsonb),
    'prons', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'ipa', p.ipa, 'label', p.label) order by p.position) from lx_pronunciations p where p.entry_id = e.id), '[]'::jsonb),
    'examples', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'sentence', x.sentence, 'translation', x.translation, 'gloss', x.gloss, 'notes', x.notes) order by x.position) from lx_examples x where x.entry_id = e.id), '[]'::jsonb),
    'tags', coalesce((select jsonb_agg(t.tag_id) from lx_entry_tags t where t.entry_id = e.id), '[]'::jsonb),
    'fields', coalesce((select jsonb_object_agg(v.field_id, v.value) from lx_field_values v where v.entry_id = e.id), '{}'::jsonb),
    'ety', (select jsonb_build_object('origin', y.origin, 'source_language', y.source_language, 'source_entry', y.source_entry_id, 'borrowing', y.borrowing,
              'forms', y.forms, 'sound_changes', y.sound_changes, 'semantic', y.semantic, 'notes', y.notes) from lx_etymologies y where y.entry_id = e.id),
    'morph', jsonb_build_object(
      'segments', coalesce((select jsonb_agg(m.morpheme_id order by m.position) from lx_entry_morphemes m where m.entry_id = e.id), '[]'::jsonb),
      'forms', coalesce((select jsonb_agg(jsonb_build_object('label', f.label, 'form', f.form, 'ipa', f.ipa, 'rule_id', f.rule_id) order by f.position) from lx_forms f where f.entry_id = e.id), '[]'::jsonb)),
    'collections', coalesce((select jsonb_agg(c.collection_id order by c.collection_id) from lx_collection_entries c where c.entry_id = e.id), '[]'::jsonb)
  ) from lx_entries e where e.id = p_id
$$;
revoke execute on function lx_entry_json(uuid) from public, anon, authenticated;

create or replace function lx_save_entry(p_lang uuid, p_entry jsonb, p_action text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  eid uuid := nullif(p_entry->>'id', '')::uuid; before jsonb; after jsonb; hw text; it jsonb; i int; keep uuid[]; fid text; fdef lx_field_defs; v jsonb;
  changed text[] := '{}'; k text; act text; st text; nid uuid;
begin
  if not lx_can_edit(p_lang) then raise exception 'you cannot edit this language' using errcode = '42501'; end if;
  hw := lx_txt(p_entry, 'headword', 300);
  if hw is null then raise exception 'An entry needs a headword.' using errcode = '22023'; end if;
  st := coalesce(lx_txt(p_entry, 'status', 20), 'draft');
  if st not in ('draft', 'review', 'approved', 'deprecated') then raise exception 'Unknown status: %', st using errcode = '22023'; end if;
  if not lx_same_language(p_lang, 'lx_pos', nullif(p_entry->>'pos', '')::uuid) then raise exception 'That part of speech belongs to another language.' using errcode = '22023'; end if;
  if not lx_same_language(p_lang, 'lx_word_classes', nullif(p_entry->>'cls', '')::uuid) then raise exception 'That word class belongs to another language.' using errcode = '22023'; end if;

  if eid is not null then
    perform 1 from lx_entries where id = eid and language_id = p_lang for update;
    if not found then raise exception 'That entry no longer exists.' using errcode = 'P0002'; end if;
    before := lx_entry_json(eid);
    if p_entry ? 'base' and (before->>'updated_at')::timestamptz <> (p_entry->>'base')::timestamptz then
      raise exception 'This entry was changed by someone else since you opened it. Reload it to see their changes.' using errcode = '40001';
    end if;
    update lx_entries set headword = hw, alt_spellings = coalesce((select array_agg(left(trim(x), 300)) from jsonb_array_elements_text(coalesce(p_entry->'alt', '[]')) x where trim(x) <> ''), '{}'),
      transliteration = lx_txt(p_entry, 'translit', 300), pos_id = nullif(p_entry->>'pos', '')::uuid, class_id = nullif(p_entry->>'cls', '')::uuid,
      status = st, notes = lx_txt(p_entry, 'notes', 20000), updated_at = clock_timestamp(), updated_by = auth.uid()
    where id = eid;
  else
    insert into lx_entries (language_id, headword, alt_spellings, transliteration, pos_id, class_id, status, notes, source, created_at, updated_at)
    values (p_lang, hw, coalesce((select array_agg(left(trim(x), 300)) from jsonb_array_elements_text(coalesce(p_entry->'alt', '[]')) x where trim(x) <> ''), '{}'),
      lx_txt(p_entry, 'translit', 300), nullif(p_entry->>'pos', '')::uuid, nullif(p_entry->>'cls', '')::uuid, st, lx_txt(p_entry, 'notes', 20000),
      case when jsonb_typeof(p_entry->'source') = 'object' then p_entry->'source' end,
      coalesce(nullif(p_entry->>'created_at', '')::timestamptz, clock_timestamp()), coalesce(nullif(p_entry->>'updated_at', '')::timestamptz, clock_timestamp()))
    returning id into eid;
  end if;

  -- definitions
  keep := '{}'; i := 0;
  for it in select value from jsonb_array_elements(coalesce(p_entry->'senses', '[]')) loop
    if coalesce(lx_txt(it, 'definition', 4000), lx_txt(it, 'translation', 1000), lx_txt(it, 'gloss', 200)) is null then continue; end if;
    i := i + 1;
    if nullif(it->>'id', '') is not null and exists (select 1 from lx_senses where id = (it->>'id')::uuid and entry_id = eid) then
      update lx_senses set position = i, definition = lx_txt(it, 'definition', 4000), translation = lx_txt(it, 'translation', 1000), gloss = lx_txt(it, 'gloss', 200),
        context = lx_txt(it, 'context', 1000), usage = lx_txt(it, 'usage', 200) where id = (it->>'id')::uuid;
      keep := keep || (it->>'id')::uuid;
    else
      insert into lx_senses (entry_id, position, definition, translation, gloss, context, usage)
      values (eid, i, lx_txt(it, 'definition', 4000), lx_txt(it, 'translation', 1000), lx_txt(it, 'gloss', 200), lx_txt(it, 'context', 1000), lx_txt(it, 'usage', 200))
      returning id into nid; keep := keep || nid;
    end if;
  end loop;
  delete from lx_senses where entry_id = eid and not (id = any(keep));

  -- pronunciations
  keep := '{}'; i := 0;
  for it in select value from jsonb_array_elements(coalesce(p_entry->'prons', '[]')) loop
    if lx_txt(it, 'ipa', 300) is null then continue; end if;
    i := i + 1;
    if nullif(it->>'id', '') is not null and exists (select 1 from lx_pronunciations where id = (it->>'id')::uuid and entry_id = eid) then
      update lx_pronunciations set position = i, ipa = lx_txt(it, 'ipa', 300), label = lx_txt(it, 'label', 80) where id = (it->>'id')::uuid;
      keep := keep || (it->>'id')::uuid;
    else
      insert into lx_pronunciations (entry_id, position, ipa, label) values (eid, i, lx_txt(it, 'ipa', 300), lx_txt(it, 'label', 80)) returning id into nid;
      keep := keep || nid;
    end if;
  end loop;
  delete from lx_pronunciations where entry_id = eid and not (id = any(keep));

  -- examples
  keep := '{}'; i := 0;
  for it in select value from jsonb_array_elements(coalesce(p_entry->'examples', '[]')) loop
    if lx_txt(it, 'sentence', 2000) is null then continue; end if;
    i := i + 1;
    if nullif(it->>'id', '') is not null and exists (select 1 from lx_examples where id = (it->>'id')::uuid and entry_id = eid) then
      update lx_examples set position = i, sentence = lx_txt(it, 'sentence', 2000), translation = lx_txt(it, 'translation', 2000), gloss = lx_txt(it, 'gloss', 2000), notes = lx_txt(it, 'notes', 2000)
      where id = (it->>'id')::uuid;
      keep := keep || (it->>'id')::uuid;
    else
      insert into lx_examples (entry_id, position, sentence, translation, gloss, notes)
      values (eid, i, lx_txt(it, 'sentence', 2000), lx_txt(it, 'translation', 2000), lx_txt(it, 'gloss', 2000), lx_txt(it, 'notes', 2000)) returning id into nid;
      keep := keep || nid;
    end if;
  end loop;
  delete from lx_examples where entry_id = eid and not (id = any(keep));

  -- tags: only this language's
  if p_entry ? 'tags' then
    delete from lx_entry_tags where entry_id = eid;
    insert into lx_entry_tags (entry_id, tag_id)
      select distinct eid, t.id from jsonb_array_elements_text(coalesce(p_entry->'tags', '[]')) x join lx_tags t on t.id = x::uuid and t.language_id = p_lang;
  end if;

  -- custom fields, checked against each field's kind
  if p_entry ? 'fields' then
    delete from lx_field_values where entry_id = eid;
    for fid, v in select key, value from jsonb_each(coalesce(p_entry->'fields', '{}')) loop
      select * into fdef from lx_field_defs where id = fid::uuid and language_id = p_lang;
      if not found or v is null or v = 'null'::jsonb or v = '""'::jsonb or v = '[]'::jsonb then continue; end if;
      if fdef.kind = 'number' then
        if jsonb_typeof(v) = 'string' and (v #>> '{}') ~ '^\s*-?\d+(\.\d+)?\s*$' then v := to_jsonb((v #>> '{}')::numeric); end if;
        if jsonb_typeof(v) <> 'number' then raise exception '% must be a number.', fdef.name using errcode = '22023'; end if;
      elsif fdef.kind = 'boolean' then
        if jsonb_typeof(v) <> 'boolean' then v := to_jsonb(lower(v #>> '{}') in ('true', 'yes', '1', 'y')); end if;
      elsif fdef.kind = 'choice' then
        if not (fdef.options @> jsonb_build_array(v #>> '{}')) then raise exception '“%” is not one of the choices for %.', v #>> '{}', fdef.name using errcode = '22023'; end if;
        v := to_jsonb(v #>> '{}');
      elsif fdef.kind = 'multichoice' then
        if jsonb_typeof(v) <> 'array' then v := jsonb_build_array(v #>> '{}'); end if;
        if not (fdef.options @> v) then raise exception 'A value is not one of the choices for %.', fdef.name using errcode = '22023'; end if;
      else
        v := to_jsonb(left(v #>> '{}', case when fdef.kind = 'longtext' then 20000 else 2000 end));
      end if;
      insert into lx_field_values (entry_id, field_id, value) values (eid, fdef.id, v);
    end loop;
  end if;

  -- etymology
  if p_entry ? 'ety' then
    it := coalesce(p_entry->'ety', '{}'::jsonb);
    if jsonb_typeof(it) = 'object' and (coalesce(lx_txt(it, 'origin', 300), lx_txt(it, 'source_language', 120), lx_txt(it, 'borrowing', 2000), lx_txt(it, 'sound_changes', 4000),
        lx_txt(it, 'semantic', 4000), lx_txt(it, 'notes', 4000), nullif(it->>'source_entry', '')) is not null or jsonb_array_length(coalesce(it->'forms', '[]')) > 0) then
      if nullif(it->>'source_entry', '') is not null and not lx_can_view(lx_entry_lang((it->>'source_entry')::uuid)) then it := it - 'source_entry'; end if;
      insert into lx_etymologies (entry_id, origin, source_language, source_entry_id, borrowing, forms, sound_changes, semantic, notes)
      values (eid, lx_txt(it, 'origin', 300), lx_txt(it, 'source_language', 120), nullif(it->>'source_entry', '')::uuid, lx_txt(it, 'borrowing', 2000),
        coalesce((select jsonb_agg(jsonb_build_object('form', left(f->>'form', 300), 'label', left(coalesce(f->>'label', ''), 120))) from jsonb_array_elements(coalesce(it->'forms', '[]')) f where coalesce(trim(f->>'form'), '') <> ''), '[]'),
        lx_txt(it, 'sound_changes', 4000), lx_txt(it, 'semantic', 4000), lx_txt(it, 'notes', 4000))
      on conflict (entry_id) do update set origin = excluded.origin, source_language = excluded.source_language, source_entry_id = excluded.source_entry_id,
        borrowing = excluded.borrowing, forms = excluded.forms, sound_changes = excluded.sound_changes, semantic = excluded.semantic, notes = excluded.notes;
    else
      delete from lx_etymologies where entry_id = eid;
    end if;
  end if;

  -- morphology: the morphemes the entry is built from, in order, and its inflected or derived forms
  if p_entry ? 'morph' and jsonb_typeof(p_entry->'morph') = 'object' then
    if (p_entry->'morph') ? 'segments' then
      delete from lx_entry_morphemes where entry_id = eid;
      insert into lx_entry_morphemes (entry_id, position, morpheme_id)
        select eid, x.n, m.id from jsonb_array_elements_text(coalesce(p_entry->'morph'->'segments', '[]')) with ordinality as x(v, n)
        join lx_morphemes m on m.id = x.v::uuid and m.language_id = p_lang
        where x.n <= 40;
    end if;
    if (p_entry->'morph') ? 'forms' then
      delete from lx_forms where entry_id = eid;
      insert into lx_forms (entry_id, position, label, form, ipa, rule_id)
        select eid, x.n, left(nullif(trim(x.v->>'label'), ''), 120), left(trim(x.v->>'form'), 300), left(nullif(trim(x.v->>'ipa'), ''), 300),
          (select r.id from lx_morph_rules r where r.id = nullif(x.v->>'rule_id', '')::uuid and r.language_id = p_lang)
        from jsonb_array_elements(coalesce(p_entry->'morph'->'forms', '[]')) with ordinality as x(v, n)
        where coalesce(trim(x.v->>'form'), '') <> '' and x.n <= 200;
    end if;
  end if;

  -- collections: hand-picked collections of this language
  if p_entry ? 'collections' then
    delete from lx_collection_entries ce using lx_collections c
      where ce.entry_id = eid and c.id = ce.collection_id and not (c.id::text in (select jsonb_array_elements_text(coalesce(p_entry->'collections', '[]'))));
    insert into lx_collection_entries (collection_id, entry_id, position)
      select c.id, eid, coalesce((select max(position) + 1 from lx_collection_entries z where z.collection_id = c.id), 0)
      from lx_collections c where c.language_id = p_lang and c.kind = 'manual' and c.id::text in (select jsonb_array_elements_text(coalesce(p_entry->'collections', '[]')))
      on conflict do nothing;
  end if;

  -- history: what changed, with the previous state
  after := lx_entry_json(eid);
  if before is null then act := coalesce(p_action, 'create');
  else
    foreach k in array array['headword', 'alt', 'translit', 'pos', 'cls', 'status', 'notes', 'senses', 'prons', 'examples', 'tags', 'fields', 'ety', 'morph', 'collections'] loop
      if (before->k) is distinct from (after->k) then changed := changed || k; end if;
    end loop;
    if cardinality(changed) = 0 then return jsonb_build_object('id', eid, 'updated_at', after->'updated_at', 'unchanged', true); end if;
    act := coalesce(p_action, 'update');
  end if;
  insert into lx_changes (language_id, entry_id, headword, action, summary, snapshot)
  values (p_lang, eid, hw, act, case when act = 'update' then array_to_string(changed, ', ') else p_entry->>'summary' end, before);
  update lx_languages set updated_at = now() where id = p_lang and updated_at < now();   -- once per transaction
  return jsonb_build_object('id', eid, 'updated_at', after->'updated_at');
end $$;

create or replace function lx_dictionary(p_lang uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not lx_can_view(p_lang) then raise exception 'language not found' using errcode = '42501'; end if;
  select jsonb_build_object(
    'language', (select to_jsonb(l) - 'legacy' || jsonb_build_object('project_name', p.name, 'parent_name', pl.name, 'has_legacy', l.legacy is not null)
                 from lx_languages l left join projects p on p.id = l.project_id left join lx_languages pl on pl.id = l.parent_id where l.id = p_lang),
    'role', lx_role(p_lang),
    'pos', coalesce((select jsonb_agg(to_jsonb(x) order by x.position, x.name) from lx_pos x where x.language_id = p_lang), '[]'::jsonb),
    'classes', coalesce((select jsonb_agg(to_jsonb(x) order by x.position, x.name) from lx_word_classes x where x.language_id = p_lang), '[]'::jsonb),
    'tags', coalesce((select jsonb_agg(to_jsonb(x) order by lower(x.name)) from lx_tags x where x.language_id = p_lang), '[]'::jsonb),
    'fields', coalesce((select jsonb_agg(to_jsonb(x) order by x.position, x.name) from lx_field_defs x where x.language_id = p_lang), '[]'::jsonb),
    'reltypes', coalesce((select jsonb_agg(to_jsonb(x) order by x.position, x.name) from lx_relation_types x where x.language_id = p_lang), '[]'::jsonb),
    'collections', coalesce((select jsonb_agg(to_jsonb(x) || jsonb_build_object('entries', coalesce((select jsonb_agg(ce.entry_id order by ce.position, ce.added_at) from lx_collection_entries ce where ce.collection_id = x.id), '[]'::jsonb))
                   order by x.position, lower(x.name)) from lx_collections x where x.language_id = p_lang), '[]'::jsonb),
    'morphemes', coalesce((select jsonb_agg(to_jsonb(x) || jsonb_build_object('uses', (select count(*) from lx_entry_morphemes m where m.morpheme_id = x.id))
                   order by x.position, lower(x.form)) from lx_morphemes x where x.language_id = p_lang), '[]'::jsonb),
    'rules', coalesce((select jsonb_agg(to_jsonb(x) order by x.position, lower(x.name)) from lx_morph_rules x where x.language_id = p_lang), '[]'::jsonb),
    'phonemes', coalesce((select jsonb_agg(to_jsonb(x) order by x.position, x.symbol) from lx_phonemes x where x.language_id = p_lang), '[]'::jsonb),
    'phonology', (select to_jsonb(x) from lx_phonology x where x.language_id = p_lang),
    'entries', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id, 'h', e.headword, 'a', to_jsonb(e.alt_spellings), 't', e.transliteration, 'p', e.pos_id, 'c', e.class_id, 's', e.status,
        'i', pr.ipa, 'd', coalesce(sn.d, '[]'::jsonb), 'tr', coalesce(sn.tr, '[]'::jsonb), 'g', coalesce(sn.g, '[]'::jsonb),
        'tg', coalesce(tg.ids, '[]'::jsonb), 'f', coalesce(fv.f, '{}'::jsonb), 'x', ex.txt, 'e', ety.txt, 'r', rel.txt, 'n', e.notes, 'fm', fm.txt, 'mo', coalesce(mo.ids, '[]'::jsonb),
        'ca', e.created_at, 'ua', e.updated_at) order by lower(e.headword), e.created_at)
      from lx_entries e
      left join lateral (select p.ipa from lx_pronunciations p where p.entry_id = e.id order by p.position limit 1) pr on true
      left join lateral (select jsonb_agg(s.definition order by s.position) filter (where s.definition is not null) d,
                                jsonb_agg(s.translation order by s.position) filter (where s.translation is not null) tr,
                                jsonb_agg(s.gloss order by s.position) filter (where s.gloss is not null) g from lx_senses s where s.entry_id = e.id) sn on true
      left join lateral (select jsonb_agg(t.tag_id) ids from lx_entry_tags t where t.entry_id = e.id) tg on true
      left join lateral (select jsonb_object_agg(v.field_id, v.value) f from lx_field_values v where v.entry_id = e.id) fv on true
      left join lateral (select string_agg(concat_ws(' ', x.sentence, x.translation, x.gloss), ' ') txt from lx_examples x where x.entry_id = e.id) ex on true
      left join lateral (select concat_ws(' ', y.origin, y.source_language, y.borrowing, y.semantic, y.sound_changes, (select string_agg(z->>'form', ' ') from jsonb_array_elements(y.forms) as q(z))) txt
                         from lx_etymologies y where y.entry_id = e.id) ety on true
      left join lateral (select string_agg(o.headword, ' ') txt from lx_relations r join lx_entries o on o.id = case when r.from_entry = e.id then r.to_entry else r.from_entry end
                         where r.from_entry = e.id or r.to_entry = e.id) rel on true
      left join lateral (select string_agg(f.form, ' ' order by f.position) txt from lx_forms f where f.entry_id = e.id) fm on true
      left join lateral (select jsonb_agg(m.morpheme_id order by m.position) ids from lx_entry_morphemes m where m.entry_id = e.id) mo on true
      where e.language_id = p_lang), '[]'::jsonb)
  ) into r;
  return r;
end $$;

-- ───────────────────────── etymology ─────────────────────────
-- The history around one entry: entries it descends from, comes from or was borrowed from, and those
-- that descend from it, across every language the person can open, up to p_depth steps away.
create or replace function lx_etym_graph(p_entry uuid, p_depth int default 4) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare lang uuid := lx_entry_lang(p_entry);
begin
  if lang is null or not lx_can_view(lang) then raise exception 'entry not found' using errcode = '42501'; end if;
  return (
    with recursive walk(id, depth) as (
      select p_entry, 0
      union
      select case when r.from_entry = w.id then r.to_entry else r.from_entry end, w.depth + 1
      from walk w join lx_relations r on (r.from_entry = w.id or r.to_entry = w.id)
      where w.depth < least(greatest(coalesce(p_depth, 4), 1), 8)
        and r.kind in ('inherited_from', 'derived_from', 'borrowed_from', 'cognate', 'has_root', 'variant_of', 'dialectal_equivalent')
    ),
    nodes as (
      select distinct on (e.id) e.id, e.headword, e.language_id, l.name as language_name, w.depth,
        (select coalesce(s.definition, s.translation, s.gloss) from lx_senses s where s.entry_id = e.id order by s.position limit 1) as gloss,
        (select p.ipa from lx_pronunciations p where p.entry_id = e.id order by p.position limit 1) as ipa,
        (select jsonb_build_object('origin', y.origin, 'source_language', y.source_language, 'borrowing', y.borrowing, 'forms', y.forms, 'semantic', y.semantic, 'sound_changes', y.sound_changes)
           from lx_etymologies y where y.entry_id = e.id) as ety
      from walk w join lx_entries e on e.id = w.id join lx_languages l on l.id = e.language_id
      where l.deleted_at is null and lx_can_view(l.id)
      order by e.id, w.depth
      limit 300
    )
    select jsonb_build_object(
      'nodes', coalesce((select jsonb_agg(to_jsonb(n) order by n.depth, n.headword) from nodes n), '[]'::jsonb),
      'edges', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'from', r.from_entry, 'to', r.to_entry, 'kind', r.kind, 'note', r.note))
                from lx_relations r where r.from_entry in (select id from nodes) and r.to_entry in (select id from nodes)
                  and r.kind in ('inherited_from', 'derived_from', 'borrowed_from', 'cognate', 'has_root', 'variant_of', 'dialectal_equivalent')), '[]'::jsonb))
  );
end $$;

-- Etymology overview for one language: how many entries have an origin, where loans come from,
-- and which entries have the most descendants.
create or replace function lx_etym_summary(p_lang uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not lx_can_view(p_lang) then raise exception 'language not found' using errcode = '42501'; end if;
  return jsonb_build_object(
    'with_ety', (select count(*) from lx_etymologies y join lx_entries e on e.id = y.entry_id where e.language_id = p_lang),
    'inherited', (select count(distinct r.from_entry) from lx_relations r join lx_entries e on e.id = r.from_entry where e.language_id = p_lang and r.kind = 'inherited_from'),
    'borrowed', (select count(distinct e.id) from lx_entries e where e.language_id = p_lang and (
        exists (select 1 from lx_relations r where r.from_entry = e.id and r.kind = 'borrowed_from')
        or exists (select 1 from lx_etymologies y where y.entry_id = e.id and (y.borrowing is not null or y.source_language is not null)))),
    'sources', coalesce((select jsonb_agg(jsonb_build_object('name', s.name, 'n', s.n) order by s.n desc) from (
        select coalesce(nullif(y.source_language, ''), ol.name) as name, count(distinct e.id) as n
        from lx_entries e
        left join lx_etymologies y on y.entry_id = e.id
        left join lx_relations r on r.from_entry = e.id and r.kind = 'borrowed_from'
        left join lx_entries o on o.id = r.to_entry left join lx_languages ol on ol.id = o.language_id and lx_can_view(ol.id)
        where e.language_id = p_lang and (y.source_language is not null or ol.name is not null)
        group by 1 limit 30) s), '[]'::jsonb),
    'roots', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'headword', x.headword, 'n', x.n) order by x.n desc) from (
        select e.id, e.headword, count(*) as n from lx_entries e join lx_relations r on r.to_entry = e.id and r.kind in ('inherited_from', 'derived_from', 'has_root')
        where e.language_id = p_lang group by e.id, e.headword order by count(*) desc limit 20) x), '[]'::jsonb)
  );
end $$;

revoke execute on function lx_entry_json(uuid) from public, anon, authenticated;
grant execute on function lx_etym_graph(uuid, int), lx_etym_summary(uuid) to authenticated;
revoke execute on function lx_etym_graph(uuid, int), lx_etym_summary(uuid) from anon;

-- ═════════════════ migrations/20261217000016_lexicon_phase3.sql ═════════════════
-- Phase 2 completion and phase 3 of the relational dictionary.
--
-- * Pronunciation audio: a private storage bucket, one recording per pronunciation, readable by
--   whoever can open the language and changed only by its editors.
-- * Imports keep inflected forms.
-- * Sound changes per language and derivation of a daughter language's entries from its source
--   (historical development), each derived entry linked to its ancestor.
-- * Comments on entries, for everyone who can open the language.
-- * Public dictionaries: an owner can publish a language's dictionary at a public address.
--
-- Safe to run more than once. Changes no existing rows and deletes nothing.

-- ───────────────────────── pronunciation audio ─────────────────────────
alter table lx_pronunciations add column if not exists audio_path text check (audio_path is null or length(audio_path) <= 300);

do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public, file_size_limit) values ('lx-audio', 'lx-audio', false, 5242880) on conflict (id) do nothing;
    if exists (select 1 from information_schema.columns where table_schema = 'storage' and table_name = 'buckets' and column_name = 'allowed_mime_types') then
      execute $q$update storage.buckets set allowed_mime_types = array['audio/webm', 'audio/ogg', 'audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/x-wav', 'audio/aac', 'audio/x-m4a'] where id = 'lx-audio'$q$;
    end if;
  end if;
end $$;

-- the first folder of a recording's path is its language
create or replace function lx_try_uuid(p text) returns uuid language plpgsql immutable as $$
begin return p::uuid; exception when others then return null; end $$;

do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'objects') then
    execute 'drop policy if exists "lx audio read" on storage.objects';
    execute 'drop policy if exists "lx audio add" on storage.objects';
    execute 'drop policy if exists "lx audio change" on storage.objects';
    execute 'drop policy if exists "lx audio remove" on storage.objects';
    execute $q$create policy "lx audio read" on storage.objects for select to authenticated
      using (bucket_id = 'lx-audio' and lx_can_view(lx_try_uuid((storage.foldername(name))[1])))$q$;
    execute $q$create policy "lx audio add" on storage.objects for insert to authenticated
      with check (bucket_id = 'lx-audio' and lx_can_edit(lx_try_uuid((storage.foldername(name))[1])))$q$;
    execute $q$create policy "lx audio change" on storage.objects for update to authenticated
      using (bucket_id = 'lx-audio' and lx_can_edit(lx_try_uuid((storage.foldername(name))[1])))$q$;
    execute $q$create policy "lx audio remove" on storage.objects for delete to authenticated
      using (bucket_id = 'lx-audio' and lx_can_edit(lx_try_uuid((storage.foldername(name))[1])))$q$;
  end if;
end $$;

-- attach (or with null, detach) a recording: the file must sit under <language>/<entry>/
create or replace function lx_set_audio(p_pron uuid, p_path text) returns void
language plpgsql security definer set search_path = public as $$
declare eid uuid; lang uuid;
begin
  select p.entry_id into eid from lx_pronunciations p where p.id = p_pron;
  lang := lx_entry_lang(eid);
  if lang is null or not lx_can_edit(lang) then raise exception 'you cannot edit this entry' using errcode = '42501'; end if;
  if p_path is not null and (p_path not like lang::text || '/' || eid::text || '/%' or p_path ~ '\.\.' or length(p_path) > 300) then
    raise exception 'That recording does not belong to this entry.' using errcode = '22023';
  end if;
  update lx_pronunciations set audio_path = p_path where id = p_pron;
  update lx_entries set updated_at = clock_timestamp() where id = eid;
end $$;

-- entries now carry their recordings
create or replace function lx_entry_json(p_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', e.id, 'language_id', e.language_id, 'headword', e.headword, 'alt', to_jsonb(e.alt_spellings), 'translit', e.transliteration,
    'pos', e.pos_id, 'cls', e.class_id, 'status', e.status, 'notes', e.notes, 'source', e.source,
    'created_at', e.created_at, 'updated_at', e.updated_at,
    'senses', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'definition', s.definition, 'translation', s.translation, 'gloss', s.gloss, 'context', s.context, 'usage', s.usage) order by s.position) from lx_senses s where s.entry_id = e.id), '[]'::jsonb),
    'prons', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'ipa', p.ipa, 'label', p.label, 'audio', p.audio_path) order by p.position) from lx_pronunciations p where p.entry_id = e.id), '[]'::jsonb),
    'examples', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'sentence', x.sentence, 'translation', x.translation, 'gloss', x.gloss, 'notes', x.notes) order by x.position) from lx_examples x where x.entry_id = e.id), '[]'::jsonb),
    'tags', coalesce((select jsonb_agg(t.tag_id) from lx_entry_tags t where t.entry_id = e.id), '[]'::jsonb),
    'fields', coalesce((select jsonb_object_agg(v.field_id, v.value) from lx_field_values v where v.entry_id = e.id), '{}'::jsonb),
    'ety', (select jsonb_build_object('origin', y.origin, 'source_language', y.source_language, 'source_entry', y.source_entry_id, 'borrowing', y.borrowing,
              'forms', y.forms, 'sound_changes', y.sound_changes, 'semantic', y.semantic, 'notes', y.notes) from lx_etymologies y where y.entry_id = e.id),
    'morph', jsonb_build_object(
      'segments', coalesce((select jsonb_agg(m.morpheme_id order by m.position) from lx_entry_morphemes m where m.entry_id = e.id), '[]'::jsonb),
      'forms', coalesce((select jsonb_agg(jsonb_build_object('label', f.label, 'form', f.form, 'ipa', f.ipa, 'rule_id', f.rule_id) order by f.position) from lx_forms f where f.entry_id = e.id), '[]'::jsonb)),
    'collections', coalesce((select jsonb_agg(c.collection_id order by c.collection_id) from lx_collection_entries c where c.entry_id = e.id), '[]'::jsonb)
  ) from lx_entries e where e.id = p_id
$$;
revoke execute on function lx_entry_json(uuid) from public, anon, authenticated;

-- imports keep inflected forms ("forms": [{label, form, ipa}])
create or replace function lx_import(p_lang uuid, p_rows jsonb, p_dup text default 'skip', p_new_fields jsonb default '[]') returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb; pid uuid; cid uuid; tids jsonb; tg uuid; tnm text; fmap jsonb := '{}'; f jsonb; existing uuid; e jsonb; created int := 0; updated int := 0; skipped int := 0; nm text; fields jsonb; k text; fd lx_field_defs;
begin
  if not lx_can_edit(p_lang) then raise exception 'you cannot edit this language' using errcode = '42501'; end if;
  if p_dup not in ('skip', 'update', 'add') then raise exception 'unknown duplicate handling' using errcode = '22023'; end if;
  if jsonb_array_length(p_rows) > 5000 then raise exception 'Import at most 5,000 rows per batch.' using errcode = '22023'; end if;
  for f in select value from jsonb_array_elements(coalesce(p_new_fields, '[]')) loop
    insert into lx_field_defs (language_id, name, kind, options, position)
    values (p_lang, left(trim(f->>'name'), 60), coalesce(nullif(f->>'kind', ''), 'text'), coalesce(f->'options', '[]'), 100)
    on conflict (language_id, lower(name)) do nothing;
  end loop;
  select coalesce(jsonb_object_agg(lower(name), id), '{}') into fmap from lx_field_defs where language_id = p_lang;
  for r in select value from jsonb_array_elements(p_rows) loop
    pid := null; cid := null; existing := null; fd := null;
    nm := lx_txt(r, 'pos', 60);
    if nm is not null then
      select id into pid from lx_pos where language_id = p_lang and (lower(name) = lower(nm) or lower(abbr) = lower(nm)) limit 1;
      if pid is null then insert into lx_pos (language_id, name, position) values (p_lang, nm, 100) returning id into pid; end if;
    end if;
    nm := lx_txt(r, 'cls', 60);
    if nm is not null then
      select id into cid from lx_word_classes where language_id = p_lang and lower(name) = lower(nm);
      if cid is null then insert into lx_word_classes (language_id, name, position) values (p_lang, nm, 100) returning id into cid; end if;
    end if;
    tids := '[]';
    for tnm in select distinct left(trim(x), 60) from jsonb_array_elements_text(coalesce(r->'tags', '[]')) x where trim(x) <> '' loop
      tg := null;
      select id into tg from lx_tags where language_id = p_lang and lower(name) = lower(tnm);
      if tg is null then insert into lx_tags (language_id, name) values (p_lang, tnm) returning id into tg; end if;
      tids := tids || to_jsonb(tg);
    end loop;
    fields := '{}';
    for k in select jsonb_object_keys(coalesce(r->'fields', '{}')) loop
      if fmap ? lower(k) then fields := fields || jsonb_build_object(fmap->>lower(k), r->'fields'->k); end if;
    end loop;
    -- a choice field learns new values from the import instead of rejecting them
    for k in select jsonb_object_keys(fields) loop
      select * into fd from lx_field_defs where id = k::uuid;
      if fd.kind in ('choice', 'multichoice') then
        update lx_field_defs set options = (select coalesce(jsonb_agg(distinct x), '[]') from (select jsonb_array_elements_text(options) x union
          select jsonb_array_elements_text(case when jsonb_typeof(fields->k) = 'array' then fields->k else jsonb_build_array(fields->>k) end)) u where x is not null and x <> '')
        where id = fd.id;
      end if;
    end loop;
    e := jsonb_build_object('headword', r->'headword', 'alt', coalesce(r->'alt', '[]'), 'translit', r->'translit', 'pos', pid, 'cls', cid,
      'status', coalesce(nullif(r->>'status', ''), 'draft'), 'notes', r->'notes', 'senses', coalesce(r->'senses', '[]'),
      'prons', case when lx_txt(r, 'ipa', 300) is not null then jsonb_build_array(jsonb_build_object('ipa', r->'ipa')) else '[]' end,
      'examples', coalesce(r->'examples', '[]'), 'tags', tids, 'fields', fields, 'summary', 'Imported');
    if r ? 'ety' then e := e || jsonb_build_object('ety', r->'ety'); end if;
    if jsonb_typeof(r->'forms') = 'array' then e := e || jsonb_build_object('morph', jsonb_build_object('forms', r->'forms')); end if;
    if lx_txt(r, 'headword', 300) is null then raise exception 'Row without a headword.' using errcode = '22023'; end if;
    select id into existing from lx_entries where language_id = p_lang and lower(headword) = lower(trim(r->>'headword')) and pos_id is not distinct from pid limit 1;
    if existing is not null and p_dup = 'skip' then skipped := skipped + 1; continue; end if;
    if existing is not null and p_dup = 'update' then
      -- only what the file provides replaces what is there
      e := lx_entry_json(existing) || jsonb_strip_nulls(jsonb_build_object(
        'translit', r->'translit', 'cls', cid, 'notes', r->'notes',
        'senses', case when jsonb_array_length(coalesce(r->'senses', '[]')) > 0 then r->'senses' end,
        'prons', case when lx_txt(r, 'ipa', 300) is not null then jsonb_build_array(jsonb_build_object('ipa', r->'ipa')) end,
        'examples', case when jsonb_array_length(coalesce(r->'examples', '[]')) > 0 then r->'examples' end,
        'status', nullif(r->>'status', '')));
      e := jsonb_set(e, '{tags}', (select coalesce(jsonb_agg(distinct x), '[]') from (select jsonb_array_elements_text(e->'tags') x union select jsonb_array_elements_text(tids)) u));
      e := jsonb_set(e, '{fields}', (e->'fields') || fields);
      if r ? 'ety' then e := e || jsonb_build_object('ety', r->'ety'); end if;
      if jsonb_typeof(r->'forms') = 'array' and jsonb_array_length(r->'forms') > 0 then e := e || jsonb_build_object('morph', jsonb_build_object('forms', r->'forms')); end if;
      perform lx_save_entry(p_lang, e, 'import');
      updated := updated + 1;
    else
      perform lx_save_entry(p_lang, e, 'import');
      created := created + 1;
    end if;
  end loop;
  return jsonb_build_object('created', created, 'updated', updated, 'skipped', skipped);
end $$;

-- ───────────────────────── sound changes and derivation ─────────────────────────
-- history records derivations as their own kind of change
alter table lx_changes drop constraint if exists lx_changes_action_check;
alter table lx_changes add constraint lx_changes_action_check check (action in ('create', 'update', 'delete', 'import', 'restore', 'derive'));
create table if not exists lx_sound_changes (
  language_id uuid primary key references lx_languages(id) on delete cascade,
  source_id uuid references lx_languages(id) on delete set null,   -- the language its words come from
  config jsonb not null default '{}'::jsonb,                        -- the studio engine's settings: classes, stress, spelling, rules and stages
  updated_at timestamptz not null default now(),
  check (jsonb_typeof(config) = 'object' and length(config::text) <= 400000)
);
alter table lx_sound_changes enable row level security;
drop policy if exists "read" on lx_sound_changes;
drop policy if exists "write" on lx_sound_changes;
create policy "read" on lx_sound_changes for select to authenticated using (lx_can_view(language_id));
create policy "write" on lx_sound_changes for all to authenticated using (lx_can_edit(language_id)) with check (lx_can_edit(language_id) and (source_id is null or lx_can_view(source_id)));

-- Create (or, when asked, update) this language's entries from words of its source language.
-- p_rows: [{parent, headword, ipa, forms: [{label, form}], steps, update}] as computed by the
-- sound-change engine in the browser. Each new entry copies the parent's meanings and part of speech
-- (matched by name), records its earlier forms and the changes, and is linked "inherited from" it.
create or replace function lx_derive(p_lang uuid, p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare it jsonb; par uuid; plang uuid; ex uuid; pj jsonb; e jsonb; created int := 0; updated int := 0; skipped int := 0;
  posname text; newpos uuid; nid uuid; hw text; ipa text; ety jsonb; prons jsonb; proj uuid;
begin
  if not lx_can_edit(p_lang) then raise exception 'you cannot edit this language' using errcode = '42501'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 500 then raise exception 'Derive at most 500 words per batch.' using errcode = '22023'; end if;
  select project_id into proj from lx_languages where id = p_lang;
  for it in select value from jsonb_array_elements(p_rows) loop
    par := lx_try_uuid(it->>'parent');
    plang := lx_entry_lang(par);
    hw := left(trim(coalesce(it->>'headword', '')), 300);
    ipa := nullif(left(trim(coalesce(it->>'ipa', '')), 300), '');
    if plang is null or plang = p_lang or not lx_can_view(plang) or hw = ''
       or not exists (select 1 from lx_languages l where l.id = plang and l.deleted_at is null and (l.project_id = proj or l.owner_id = (select owner_id from lx_languages where id = p_lang))) then
      skipped := skipped + 1; continue;
    end if;
    select r.from_entry into ex from lx_relations r join lx_entries d on d.id = r.from_entry
      where r.to_entry = par and r.kind = 'inherited_from' and d.language_id = p_lang limit 1;
    pj := lx_entry_json(par);
    ety := jsonb_build_object('origin', pj->>'headword',
      'source_language', (select name from lx_languages where id = plang),
      'forms', case when jsonb_typeof(it->'forms') = 'array' then it->'forms' else '[]'::jsonb end,
      'sound_changes', nullif(left(coalesce(it->>'steps', ''), 20000), ''));
    if ex is not null then
      if coalesce((it->>'update')::boolean, false) then
        e := lx_entry_json(ex);
        prons := coalesce(e->'prons', '[]');
        if ipa is not null then
          prons := case when jsonb_array_length(prons) > 0 then jsonb_set(prons, '{0,ipa}', to_jsonb(ipa)) else jsonb_build_array(jsonb_build_object('ipa', ipa)) end;
        end if;
        perform lx_save_entry(p_lang, e || jsonb_build_object('headword', hw, 'prons', prons, 'ety', coalesce(e->'ety', '{}'::jsonb) || ety, 'summary', 'Re-derived by sound changes'), 'derive');
        updated := updated + 1;
      else
        skipped := skipped + 1;
      end if;
      continue;
    end if;
    select name into posname from lx_pos where id = lx_try_uuid(pj->>'pos');
    newpos := null;
    if posname is not null then
      select id into newpos from lx_pos where language_id = p_lang and lower(name) = lower(posname) limit 1;
      if newpos is null then insert into lx_pos (language_id, name, abbr, position) select p_lang, p.name, p.abbr, p.position from lx_pos p where p.id = lx_try_uuid(pj->>'pos') returning id into newpos; end if;
    end if;
    e := jsonb_build_object('headword', hw, 'status', 'draft', 'pos', newpos,
      'senses', coalesce((select jsonb_agg(s - 'id') from jsonb_array_elements(pj->'senses') s), '[]'::jsonb),
      'prons', case when ipa is not null then jsonb_build_array(jsonb_build_object('ipa', ipa)) else '[]'::jsonb end,
      'ety', ety, 'summary', 'Derived by sound changes from ' || (pj->>'headword'));
    nid := (lx_save_entry(p_lang, e, 'derive')->>'id')::uuid;
    insert into lx_relations (from_entry, to_entry, kind, note) values (nid, par, 'inherited_from', 'Derived by sound changes') on conflict do nothing;
    created := created + 1;
  end loop;
  return jsonb_build_object('created', created, 'updated', updated, 'skipped', skipped);
end $$;

-- the source words and, for each, the entry already derived from it here (if any)
create or replace function lx_derive_state(p_lang uuid, p_source uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not lx_can_view(p_lang) or not lx_can_view(p_source) then raise exception 'language not found' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'headword', s.headword,
      'gloss', (select coalesce(x.definition, x.translation, x.gloss) from lx_senses x where x.entry_id = s.id order by x.position limit 1),
      'child', (select jsonb_build_object('id', d.id, 'headword', d.headword) from lx_relations r join lx_entries d on d.id = r.from_entry
                where r.to_entry = s.id and r.kind = 'inherited_from' and d.language_id = p_lang limit 1))
    order by lower(s.headword)) from lx_entries s where s.language_id = p_source), '[]'::jsonb);
end $$;

-- ───────────────────────── comments ─────────────────────────
create table if not exists lx_comments (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references lx_entries(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  body text not null check (length(trim(body)) between 1 and 4000),
  resolved boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists lx_comments_entry_idx on lx_comments(entry_id, created_at);
alter table lx_comments enable row level security;
drop policy if exists "read" on lx_comments;
drop policy if exists "write" on lx_comments;
drop policy if exists "change" on lx_comments;
drop policy if exists "remove" on lx_comments;
create policy "read" on lx_comments for select to authenticated using (lx_can_view(lx_entry_lang(entry_id)));
create policy "write" on lx_comments for insert to authenticated with check (user_id = auth.uid() and lx_can_view(lx_entry_lang(entry_id)));
-- authors edit their words; editors can mark any comment resolved
create policy "change" on lx_comments for update to authenticated using (user_id = auth.uid() or lx_can_edit(lx_entry_lang(entry_id)));
create policy "remove" on lx_comments for delete to authenticated using (user_id = auth.uid() or lx_can_admin(lx_entry_lang(entry_id)));
create or replace function lx_guard_comment() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.entry_id <> old.entry_id or new.user_id <> old.user_id then raise exception 'comments cannot be moved' using errcode = '42501'; end if;
  if new.body <> old.body and old.user_id <> auth.uid() then raise exception 'only the author can edit a comment' using errcode = '42501'; end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists guard on lx_comments;
create trigger guard before update on lx_comments for each row execute function lx_guard_comment();

create or replace function lx_entry_comments(p_entry uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not lx_can_view(lx_entry_lang(p_entry)) then raise exception 'entry not found' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'body', c.body, 'resolved', c.resolved, 'created_at', c.created_at, 'updated_at', c.updated_at,
      'mine', c.user_id = auth.uid(), 'user_name', coalesce(nullif(p.display_name, ''), p.username, 'Someone')) order by c.created_at)
    from lx_comments c left join profiles p on p.id = c.user_id where c.entry_id = p_entry), '[]'::jsonb);
end $$;

-- open comments per entry of a language, for the dictionary
create or replace function lx_comment_counts(p_lang uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when lx_can_view(p_lang) then coalesce((select jsonb_object_agg(x.entry_id, x.n) from (
    select c.entry_id, count(*) n from lx_comments c join lx_entries e on e.id = c.entry_id where e.language_id = p_lang and not c.resolved group by c.entry_id) x), '{}'::jsonb) end
$$;

-- ───────────────────────── public dictionaries ─────────────────────────
alter table lx_languages add column if not exists public_slug text;
alter table lx_languages add column if not exists published_at timestamptz;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'lx_languages_public_slug_check') then
    alter table lx_languages add constraint lx_languages_public_slug_check check (public_slug is null or public_slug ~ '^[a-z0-9](?:[a-z0-9-]{1,58}[a-z0-9])$');
  end if;
end $$;
create unique index if not exists lx_languages_public_slug_idx on lx_languages(public_slug) where public_slug is not null;

-- only the owner publishes or withdraws a dictionary
create or replace function lx_guard_publish() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (new.public_slug, new.published_at) is distinct from (old.public_slug, old.published_at) and not lx_can_admin(old.id) then
    raise exception 'only the owner can publish this dictionary' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists guard_publish on lx_languages;
create trigger guard_publish before update on lx_languages for each row execute function lx_guard_publish();

create or replace function lx_publish(p_lang uuid, p_slug text) returns text
language plpgsql security definer set search_path = public as $$
declare s text := lower(trim(coalesce(p_slug, '')));
begin
  if not lx_can_admin(p_lang) then raise exception 'only the owner can publish this dictionary' using errcode = '42501'; end if;
  if s !~ '^[a-z0-9](?:[a-z0-9-]{1,58}[a-z0-9])$' then raise exception 'Use 3 to 60 lowercase letters, digits and hyphens.' using errcode = '22023'; end if;
  if exists (select 1 from lx_languages where public_slug = s and id <> p_lang) then raise exception 'That address is taken.' using errcode = '23505'; end if;
  update lx_languages set public_slug = s, published_at = coalesce(published_at, now()) where id = p_lang;
  return s;
end $$;
create or replace function lx_unpublish(p_lang uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not lx_can_admin(p_lang) then raise exception 'only the owner can withdraw this dictionary' using errcode = '42501'; end if;
  update lx_languages set public_slug = null, published_at = null where id = p_lang;
end $$;

-- the published dictionary: language, definitions and approved-or-not entries, without notes,
-- history, comments, recordings or anything about the people who made it
create or replace function lx_public_dictionary(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare l lx_languages;
begin
  select * into l from lx_languages where public_slug = lower(p_slug) and deleted_at is null and archived_at is null;
  if not found then return null; end if;
  return jsonb_build_object(
    'language', jsonb_build_object('name', l.name, 'native_name', l.native_name, 'classification', l.classification, 'description', l.description,
      'family', l.family, 'writing_system', l.writing_system, 'phonology_summary', l.phonology_summary, 'published_at', l.published_at, 'slug', l.public_slug),
    'pos', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'abbr', p.abbr) order by p.position, p.name) from lx_pos p where p.language_id = l.id), '[]'::jsonb),
    'classes', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) order by c.position, c.name) from lx_word_classes c where c.language_id = l.id), '[]'::jsonb),
    'phonemes', coalesce((select jsonb_agg(jsonb_build_object('symbol', p.symbol, 'kind', p.kind, 'grapheme', p.grapheme) order by p.position) from lx_phonemes p where p.language_id = l.id), '[]'::jsonb),
    'entries', coalesce((select jsonb_agg(jsonb_build_object(
        'id', e.id, 'h', e.headword, 'a', e.alt_spellings, 'p', e.pos_id, 'c', e.class_id,
        'i', (select p.ipa from lx_pronunciations p where p.entry_id = e.id order by p.position limit 1),
        'd', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('d', s.definition, 't', s.translation, 'g', s.gloss)) order by s.position) from lx_senses s where s.entry_id = e.id), '[]'::jsonb),
        'x', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('s', x.sentence, 't', x.translation)) order by x.position) from (select * from lx_examples x where x.entry_id = e.id order by x.position limit 3) x), '[]'::jsonb),
        'f', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('l', f.label, 'f', f.form)) order by f.position) from lx_forms f where f.entry_id = e.id), '[]'::jsonb),
        'e', (select y.origin from lx_etymologies y where y.entry_id = e.id)
      ) order by lower(e.headword)) from lx_entries e where e.language_id = l.id and e.status <> 'deprecated'), '[]'::jsonb));
end $$;

create or replace function lx_public_list() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('slug', l.public_slug, 'name', l.name, 'native_name', l.native_name, 'description', left(l.description, 300),
      'published_at', l.published_at, 'entries', (select count(*) from lx_entries e where e.language_id = l.id and e.status <> 'deprecated')) order by l.published_at desc), '[]'::jsonb)
  from lx_languages l where l.public_slug is not null and l.deleted_at is null and l.archived_at is null
$$;

grant execute on function lx_public_dictionary(text), lx_public_list() to anon, authenticated;
grant execute on function lx_set_audio(uuid, text), lx_derive(uuid, jsonb), lx_derive_state(uuid, uuid), lx_entry_comments(uuid), lx_comment_counts(uuid), lx_publish(uuid, text), lx_unpublish(uuid) to authenticated;
revoke execute on function lx_set_audio(uuid, text), lx_derive(uuid, jsonb), lx_derive_state(uuid, uuid), lx_entry_comments(uuid), lx_comment_counts(uuid), lx_publish(uuid, text), lx_unpublish(uuid) from public, anon;
grant execute on function lx_set_audio(uuid, text), lx_derive(uuid, jsonb), lx_derive_state(uuid, uuid), lx_entry_comments(uuid), lx_comment_counts(uuid), lx_publish(uuid, text), lx_unpublish(uuid) to authenticated;
-- ═════════════════ migrations/20261218000017_lexicon_part4.sql ═════════════════
-- Glossopoeia lexicon, part 4 (supabase/fix-13.sql runs this file alone).
-- Adds, and changes nothing that exists:
--   * lx_fill_ipa: gives entries without a pronunciation the IPA made by the language's spelling
--     rules, in batches, through lx_save_entry (so every change is in the entry's history);
--   * lx_public_dictionary: published dictionaries also return their inflection tables and
--     alphabetical order (from lx_languages.settings).
-- Safe to run more than once.

create or replace function lx_fill_ipa(p_lang uuid, p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare it jsonb; eid uuid; ipa text; e jsonb; filled int := 0; skipped int := 0;
begin
  if not lx_can_edit(p_lang) then raise exception 'you cannot edit this language' using errcode = '42501'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 500 then raise exception 'Fill at most 500 entries per batch.' using errcode = '22023'; end if;
  for it in select value from jsonb_array_elements(p_rows) loop
    eid := lx_try_uuid(it->>'entry');
    ipa := nullif(left(trim(coalesce(it->>'ipa', '')), 300), '');
    -- only this language's live entries, and only those with no IPA yet
    if eid is null or ipa is null or lx_entry_lang(eid) is distinct from p_lang
       or exists (select 1 from lx_pronunciations p where p.entry_id = eid and coalesce(trim(p.ipa), '') <> '') then
      skipped := skipped + 1; continue;
    end if;
    e := lx_entry_json(eid);
    perform lx_save_entry(p_lang, e || jsonb_build_object(
      'prons', coalesce((select jsonb_agg(case when n = 1 then p || jsonb_build_object('ipa', ipa) else p end) from jsonb_array_elements(e->'prons') with ordinality as t(p, n)), jsonb_build_array(jsonb_build_object('ipa', ipa))),
      'summary', 'IPA from the spelling rules'), 'update');
    filled := filled + 1;
  end loop;
  return jsonb_build_object('filled', filled, 'skipped', skipped);
end $$;

create or replace function lx_public_dictionary(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare l lx_languages;
begin
  select * into l from lx_languages where public_slug = lower(p_slug) and deleted_at is null and archived_at is null;
  if not found then return null; end if;
  return jsonb_build_object(
    'language', jsonb_build_object('name', l.name, 'native_name', l.native_name, 'classification', l.classification, 'description', l.description,
      'family', l.family, 'writing_system', l.writing_system, 'phonology_summary', l.phonology_summary, 'published_at', l.published_at, 'slug', l.public_slug,
      'alphabet', nullif(l.settings->>'alphabet', '')),
    -- inflection tables, so readers see every form of a word
    'tables', case when jsonb_typeof(l.settings->'paradigms') = 'array' then l.settings->'paradigms' else '[]'::jsonb end,
    'pos', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'abbr', p.abbr) order by p.position, p.name) from lx_pos p where p.language_id = l.id), '[]'::jsonb),
    'classes', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) order by c.position, c.name) from lx_word_classes c where c.language_id = l.id), '[]'::jsonb),
    'phonemes', coalesce((select jsonb_agg(jsonb_build_object('symbol', p.symbol, 'kind', p.kind, 'grapheme', p.grapheme) order by p.position) from lx_phonemes p where p.language_id = l.id), '[]'::jsonb),
    'entries', coalesce((select jsonb_agg(jsonb_build_object(
        'id', e.id, 'h', e.headword, 'a', e.alt_spellings, 'p', e.pos_id, 'c', e.class_id,
        'i', (select p.ipa from lx_pronunciations p where p.entry_id = e.id order by p.position limit 1),
        'd', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('d', s.definition, 't', s.translation, 'g', s.gloss)) order by s.position) from lx_senses s where s.entry_id = e.id), '[]'::jsonb),
        'x', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('s', x.sentence, 't', x.translation)) order by x.position) from (select * from lx_examples x where x.entry_id = e.id order by x.position limit 3) x), '[]'::jsonb),
        'f', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('l', f.label, 'f', f.form)) order by f.position) from lx_forms f where f.entry_id = e.id), '[]'::jsonb),
        'e', (select y.origin from lx_etymologies y where y.entry_id = e.id)
      ) order by lower(e.headword)) from lx_entries e where e.language_id = l.id and e.status <> 'deprecated'), '[]'::jsonb));
end $$;

grant execute on function lx_public_dictionary(text) to anon, authenticated;
revoke execute on function lx_fill_ipa(uuid, jsonb) from public, anon;
grant execute on function lx_fill_ipa(uuid, jsonb) to authenticated;

-- ───────────────────────── part 7: creating languages outside a project ─────────────────────────
-- Safe to run more than once. Changes no data.
drop policy if exists "read" on lx_languages;
create policy "read" on lx_languages for select to authenticated using (owner_id = auth.uid() or lx_can_view(id));
