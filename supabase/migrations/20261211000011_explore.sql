-- Publishing and Explore: published projects are listed for everyone (signed in or not),
-- can be searched, and can be favourited by signed-in users.

alter table projects add column if not exists published_at timestamptz;

-- published_at follows visibility: set when a project becomes public, cleared when it stops being public
create or replace function set_published_at() returns trigger language plpgsql as $$
begin
  if new.visibility = 'public' then
    if tg_op = 'INSERT' or old.visibility is distinct from 'public' or new.published_at is null then new.published_at := now(); end if;
  else
    new.published_at := null;
  end if;
  return new;
end $$;
drop trigger if exists published on projects;
create trigger published before insert or update on projects for each row execute function set_published_at();
update projects set published_at = coalesce(published_at, updated_at) where visibility = 'public' and published_at is null;
create index if not exists projects_published on projects (published_at desc) where visibility = 'public';

create table if not exists project_favorites (
  user_id    uuid not null references auth.users(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, project_id)
);
create index if not exists project_favorites_project on project_favorites (project_id);
alter table project_favorites enable row level security;
drop policy if exists "own project favorites" on project_favorites;
create policy "own project favorites" on project_favorites for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and can_view(project_id));

-- one row per published project, for Explore and the favourites list
create or replace function explore_projects(p_q text default '', p_sort text default 'popular', p_limit int default 30,
                                            p_offset int default 0, p_only_favorites boolean default false)
returns table (id uuid, name text, description text, owner_name text, owner_avatar text, languages text[], words int,
               favorites int, favorited boolean, published_at timestamptz, updated_at timestamptz, total bigint)
language sql stable security definer set search_path = public as $$
  with q as (
    select '%' || replace(replace(replace(coalesce(trim(p_q), ''), '\', '\\'), '%', '\%'), '_', '\_') || '%' as pat,
           coalesce(trim(p_q), '') = '' as all_
  ), base as (
    select p.id, p.name, p.description, p.published_at, p.updated_at,
           coalesce(nullif(trim(pr.display_name), ''), pr.username, 'A Glossarium user') as owner_name, pr.avatar_path,
           coalesce(array(select l->>'name' from jsonb_array_elements(coalesce(w.data->'langs', '[]'::jsonb)) l where coalesce((l->>'pub')::boolean, false) = false), '{}') as langs,
           coalesce((select sum(jsonb_array_length(coalesce(l->'words', '[]'::jsonb)))::int from jsonb_array_elements(coalesce(w.data->'langs', '[]'::jsonb)) l), 0) as nwords,
           (select count(*)::int from project_favorites f where f.project_id = p.id) as nfav,
           exists (select 1 from project_favorites f where f.project_id = p.id and f.user_id = auth.uid()) as mine
    from projects p
    left join workspaces w on w.project_id = p.id
    left join profiles pr on pr.id = p.owner_id
    where p.visibility = 'public'
  )
  select b.id, b.name, b.description, b.owner_name, b.avatar_path, b.langs, b.nwords, b.nfav, b.mine, b.published_at, b.updated_at,
         count(*) over ()
  from base b, q
  where (not p_only_favorites or b.mine)
    and (q.all_ or b.name ilike q.pat or coalesce(b.description, '') ilike q.pat or b.owner_name ilike q.pat
         or exists (select 1 from unnest(b.langs) x where x ilike q.pat))
  order by case p_sort when 'new' then extract(epoch from b.published_at)
                       when 'words' then b.nwords
                       when 'updated' then extract(epoch from b.updated_at)
                       else b.nfav end desc nulls last,
           b.published_at desc
  limit least(greatest(coalesce(p_limit, 30), 1), 60) offset greatest(coalesce(p_offset, 0), 0)
$$;

-- one published project in detail: its languages, with a short note and word count each
create or replace function explore_project(p_id uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', p.id, 'name', p.name, 'description', p.description, 'published_at', p.published_at, 'updated_at', p.updated_at,
    'public', p.visibility = 'public', 'is_owner', p.owner_id = auth.uid(),
    'owner_name', coalesce(nullif(trim(pr.display_name), ''), pr.username, 'A Glossarium user'), 'owner_avatar', pr.avatar_path,
    'favorites', (select count(*) from project_favorites f where f.project_id = p.id),
    'favorited', exists (select 1 from project_favorites f where f.project_id = p.id and f.user_id = auth.uid()),
    'languages', coalesce((select jsonb_agg(jsonb_build_object(
        'name', l->>'name', 'note', left(coalesce(l->>'note', ''), 400),
        'words', jsonb_array_length(coalesce(l->'words', '[]'::jsonb)),
        'rules', (select count(*) from jsonb_array_elements(coalesce(l->'cfg'->'items', '[]'::jsonb)) it where it->>'t' = 'r'),
        'grammar', jsonb_array_length(coalesce(l->'grammar', '[]'::jsonb)),
        'lessons', jsonb_array_length(coalesce(l->'lessons', '[]'::jsonb)))
      order by ord)
      from jsonb_array_elements(coalesce(w.data->'langs', '[]'::jsonb)) with ordinality as x(l, ord)
      where coalesce((l->>'pub')::boolean, false) = false), '[]'::jsonb))
  from projects p
  left join workspaces w on w.project_id = p.id
  left join profiles pr on pr.id = p.owner_id
  where p.id = p_id and (p.visibility = 'public' or can_view(p.id))
$$;

grant execute on function explore_projects(text, text, int, int, boolean) to anon, authenticated;
grant execute on function explore_project(uuid) to anon, authenticated;
