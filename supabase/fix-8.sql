-- Paste this whole file into the Supabase SQL editor and run it once (same as migrations/20261212000012_trash_and_versions.sql).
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
