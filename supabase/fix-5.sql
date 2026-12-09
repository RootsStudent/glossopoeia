-- Studio workspaces: the whole studio project (families, languages, words, rules, tables,
-- grammar, lessons) as one document per project, with a version number for safe syncing.
create table if not exists workspaces (
  project_id uuid primary key references projects(id) on delete cascade,
  data       jsonb not null,
  version    int not null default 1,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table workspaces enable row level security;
drop policy if exists "viewers read workspace" on workspaces;
drop policy if exists "editors write workspace" on workspaces;
drop policy if exists "editors update workspace" on workspaces;
create policy "viewers read workspace" on workspaces for select using (can_view(project_id));
create policy "editors write workspace" on workspaces for insert to authenticated with check (can_edit(project_id));
create policy "editors update workspace" on workspaces for update to authenticated using (can_edit(project_id)) with check (can_edit(project_id));

-- Saves a workspace only if nobody else saved since base_version (unless forced).
-- Returns the new version, or -current_version when the save was refused.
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
    nv := cur + 1;
    update workspaces set data = p_data, version = nv, updated_by = auth.uid(), updated_at = now() where project_id = p_project_id;
  end if;
  update projects set updated_at = now() where id = p_project_id;
  return nv;
end $$;

-- Light summaries for the dashboard (names and word counts) without sending whole workspaces.
create or replace function workspace_summaries()
returns table (project_id uuid, languages text[], words int, updated_at timestamptz)
language sql stable security invoker set search_path = public as $$
  select w.project_id,
         array(select l->>'name' from jsonb_array_elements(coalesce(w.data->'langs', '[]'::jsonb)) l),
         (select coalesce(sum(jsonb_array_length(coalesce(l->'words', '[]'::jsonb))), 0)::int from jsonb_array_elements(coalesce(w.data->'langs', '[]'::jsonb)) l),
         w.updated_at
  from workspaces w
$$;
