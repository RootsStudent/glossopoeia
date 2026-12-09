-- Glossopoeia — integrity triggers and row-level security

-- ───────────────────────── project_id inheritance ─────────────────────────
do $$
declare r record;
begin
  for r in select * from (values
    ('language_relations','languages','from_id'),
    ('historical_stages','languages','language_id'),
    ('phonemes','languages','language_id'),
    ('natural_classes','languages','language_id'),
    ('phonotactics','languages','language_id'),
    ('minimal_pairs','languages','language_id'),
    ('entries','languages','language_id'),
    ('senses','entries','entry_id'),
    ('entry_relations','entries','from_id'),
    ('etymologies','entries','entry_id'),
    ('etymology_components','etymologies','etymology_id'),
    ('semantic_changes','entries','entry_id'),
    ('entry_semantic_fields','entries','entry_id'),
    ('morphemes','languages','language_id'),
    ('allomorphs','morphemes','morpheme_id'),
    ('entry_morphemes','entries','entry_id'),
    ('sound_change_sequences','languages','language_id'),
    ('sound_changes','sound_change_sequences','sequence_id'),
    ('sound_change_targets','sound_changes','change_id'),
    ('sound_change_runs','sound_change_sequences','sequence_id'),
    ('word_forms','entries','entry_id'),
    ('derivation_steps','sound_change_runs','run_id'),
    ('grammar_categories','languages','language_id'),
    ('grammar_values','grammar_categories','category_id'),
    ('paradigms','languages','language_id'),
    ('paradigm_slots','paradigms','paradigm_id'),
    ('paradigm_forms','paradigms','paradigm_id'),
    ('syntax_rules','languages','language_id'),
    ('sentences','languages','language_id'),
    ('sentence_tokens','sentences','sentence_id'),
    ('writing_systems','languages','language_id'),
    ('graphemes','writing_systems','writing_system_id'),
    ('orthography_rules','writing_systems','writing_system_id'),
    ('courses','languages','language_id'),
    ('lessons','courses','course_id'),
    ('lesson_entries','lessons','lesson_id'),
    ('exercises','lessons','lesson_id'),
    ('lesson_completions','lessons','lesson_id'),
    ('srs_cards','entries','entry_id')
  ) as t(tbl, parent, col)
  loop
    execute format('create trigger a_inherit_project before insert or update on %I
                    for each row execute function inherit_project_id(%L, %L)', r.tbl, r.parent, r.col);
  end loop;
end $$;

-- cross-project reference guards (run after inheritance: trigger names sort alphabetically)
create trigger b_same_project before insert or update on languages
  for each row execute function assert_same_project('language_families','family_id','languages','parent_id','historical_stages','branched_from_stage_id');
create trigger b_same_project before insert or update on language_relations
  for each row execute function assert_same_project('languages','to_id');
create trigger b_same_project before insert or update on entries
  for each row execute function assert_same_project('languages','dialect_id','entries','ancestor_entry_id','entries','borrowed_from_entry_id');
create trigger b_same_project before insert or update on senses
  for each row execute function assert_same_project('historical_stages','stage_id','languages','dialect_id');
create trigger b_same_project before insert or update on entry_relations
  for each row execute function assert_same_project('entries','to_id');
create trigger b_same_project before insert or update on etymology_components
  for each row execute function assert_same_project('entries','component_entry_id','morphemes','morpheme_id');
create trigger b_same_project before insert or update on entry_semantic_fields
  for each row execute function assert_same_project('semantic_fields','field_id');
create trigger b_same_project before insert or update on morphemes
  for each row execute function assert_same_project('morphemes','origin_morpheme_id','entries','origin_entry_id');
create trigger b_same_project before insert or update on entry_morphemes
  for each row execute function assert_same_project('morphemes','morpheme_id');
create trigger b_same_project before insert or update on sound_change_sequences
  for each row execute function assert_same_project('historical_stages','from_stage_id','historical_stages','to_stage_id');
create trigger b_same_project before insert or update on sound_change_targets
  for each row execute function assert_same_project('entries','entry_id');
create trigger b_same_project before insert or update on word_forms
  for each row execute function assert_same_project('historical_stages','stage_id');
create trigger b_same_project before insert or update on paradigm_forms
  for each row execute function assert_same_project('historical_stages','stage_id');
create trigger b_same_project before insert or update on sentence_tokens
  for each row execute function assert_same_project('entries','entry_id');
create trigger b_same_project before insert or update on lesson_entries
  for each row execute function assert_same_project('entries','entry_id');
create trigger b_same_project before insert or update on notes
  for each row execute function assert_same_project('notes','parent_id','languages','language_id');

-- ───────────────────────── updated_at / search ─────────────────────────
create trigger touch before update on profiles for each row execute function touch_updated_at();
create trigger touch before update on projects for each row execute function touch_updated_at();
create trigger touch before update on languages for each row execute function touch_updated_at();
create trigger touch before update on entries for each row execute function touch_updated_at();
create trigger touch before update on word_forms for each row execute function touch_updated_at();
create trigger touch before update on notes for each row execute function touch_updated_at();
create trigger touch before update on sound_change_sequences for each row execute function touch_updated_at();

create or replace function entries_search_update() returns trigger language plpgsql as $$
begin
  new.search :=
    setweight(to_tsvector('simple', unaccent(coalesce(new.headword, ''))), 'A') ||
    setweight(to_tsvector('simple', coalesce(new.ipa, '')), 'B') ||
    setweight(to_tsvector('simple', array_to_string(new.tags, ' ')), 'C') ||
    setweight(to_tsvector('simple', coalesce(new.usage_notes, '')), 'D');
  return new;
end $$;
create trigger c_search before insert or update on entries for each row execute function entries_search_update();

-- ───────────────────────── accounts ─────────────────────────
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- ───────────────────────── access helpers ─────────────────────────
create or replace function project_role_of(pid uuid) returns project_role
language sql stable security definer set search_path = public as $$
  select case when p.owner_id = auth.uid() then 'owner'::project_role else m.role end
  from projects p
  left join project_members m on m.project_id = p.id and m.user_id = auth.uid()
  where p.id = pid
$$;

create or replace function can_view(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from projects p
    where p.id = pid and (
      p.visibility = 'public' or p.owner_id = auth.uid()
      or exists (select 1 from project_members m where m.project_id = p.id and m.user_id = auth.uid())
    )
  )
$$;

create or replace function can_edit(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(project_role_of(pid) >= 'editor', false)
$$;

create or replace function is_owner(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(project_role_of(pid) = 'owner', false)
$$;

-- Only the owner may change ownership, visibility or the share link.
create or replace function guard_project_update() returns trigger language plpgsql as $$
begin
  if (new.owner_id, new.visibility, new.share_token) is distinct from (old.owner_id, old.visibility, old.share_token)
     and not is_owner(old.id) then
    raise exception 'only the project owner can change sharing settings' using errcode = '42501';
  end if;
  if new.folder_id is distinct from old.folder_id and new.folder_id is not null
     and not exists (select 1 from folders f where f.id = new.folder_id and f.owner_id = auth.uid()) then
    raise exception 'folder not found' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger guard before update on projects for each row execute function guard_project_update();

-- ───────────────────────── RLS ─────────────────────────
alter table profiles enable row level security;
create policy "profiles readable by signed-in users" on profiles for select to authenticated using (true);
create policy "update own profile" on profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

alter table folders enable row level security;
create policy "own folders" on folders for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

alter table projects enable row level security;
create policy "view projects" on projects for select using (can_view(id));
create policy "create own projects" on projects for insert to authenticated with check (owner_id = auth.uid());
create policy "editors update projects" on projects for update to authenticated using (can_edit(id)) with check (can_edit(id));
create policy "owners delete projects" on projects for delete to authenticated using (owner_id = auth.uid());

alter table project_members enable row level security;
create policy "members visible to project viewers" on project_members for select using (can_view(project_id));
create policy "owners add members" on project_members for insert to authenticated with check (is_owner(project_id) and role <> 'owner');
create policy "owners change roles" on project_members for update to authenticated using (is_owner(project_id)) with check (role <> 'owner');
create policy "owners remove, members leave" on project_members for delete to authenticated
  using (is_owner(project_id) or user_id = auth.uid());

alter table project_invitations enable row level security;
create policy "owners manage invitations" on project_invitations for all to authenticated
  using (is_owner(project_id)) with check (is_owner(project_id) and invited_by = auth.uid());

alter table favorites enable row level security;
create policy "own favorites" on favorites for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and can_view(project_id));

alter table activity enable row level security;
create policy "view activity" on activity for select using (can_view(project_id));

-- Learner tables: private to the learner; project must be viewable to study it.
do $$
declare t text;
begin
  foreach t in array array['lesson_completions','srs_cards'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "own learning data" on %I for all to authenticated
                    using (user_id = auth.uid()) with check (user_id = auth.uid() and can_view(project_id))', t);
  end loop;
end $$;
alter table xp_events enable row level security;
create policy "read own xp" on xp_events for select to authenticated using (user_id = auth.uid());
-- inserts only through award_xp()
alter table achievements enable row level security;
create policy "read own achievements" on achievements for select to authenticated using (user_id = auth.uid());

-- All linguistic content: viewers read, editors write.
do $$
declare t text;
begin
  foreach t in array array[
    'language_families','languages','language_relations','historical_stages','phonemes','natural_classes',
    'phonotactics','minimal_pairs','entries','senses','entry_relations','etymologies','etymology_components',
    'semantic_changes','semantic_fields','entry_semantic_fields','morphemes','allomorphs','entry_morphemes',
    'sound_change_sequences','sound_changes','sound_change_targets','sound_change_runs','word_forms',
    'derivation_steps','grammar_categories','grammar_values','paradigms','paradigm_slots','paradigm_forms',
    'syntax_rules','sentences','sentence_tokens','writing_systems','graphemes','orthography_rules',
    'courses','lessons','lesson_entries','exercises','notes','references_','places','cultures',
    'historical_events','links']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "viewers read" on %I for select using (can_view(project_id))', t);
    execute format('create policy "editors insert" on %I for insert to authenticated with check (can_edit(project_id))', t);
    execute format('create policy "editors update" on %I for update to authenticated using (can_edit(project_id)) with check (can_edit(project_id))', t);
    execute format('create policy "editors delete" on %I for delete to authenticated using (can_edit(project_id))', t);
  end loop;
end $$;

-- ───────────────────────── activity log ─────────────────────────
create or replace function log_activity() returns trigger
language plpgsql security definer set search_path = public as $$
declare rec jsonb := to_jsonb(coalesce(new, old));
begin
  insert into activity (project_id, user_id, action, target_type, target_id, summary)
  values ((rec ->> 'project_id')::uuid, auth.uid(), lower(tg_op), tg_argv[0]::link_target, (rec ->> 'id')::uuid,
          coalesce(rec ->> 'headword', rec ->> 'name', rec ->> 'title'));
  return null;
end $$;
create trigger log after insert or update on languages for each row execute function log_activity('language');
create trigger log after insert on entries for each row execute function log_activity('entry');
create trigger log after insert on sound_change_runs for each row execute function log_activity('sound_change');
create trigger log after insert on notes for each row execute function log_activity('note');

-- A manual edit detaches a form from the run that produced it, so undoing that
-- run can never discard the user's own work.
create or replace function detach_manual_form() returns trigger language plpgsql as $$
begin
  if new.source = 'manual' then new.run_id := null; end if;
  return new;
end $$;
create trigger d_detach before insert or update on word_forms for each row execute function detach_manual_form();
create trigger d_detach before insert or update on paradigm_forms for each row execute function detach_manual_form();
