-- Workbench: spelling rules, manual locks, stored derivations, bulk evolution.
alter type word_origin add value if not exists 'reduplication';

alter table languages add column if not exists spelling_rules text not null default '';
alter table entries add column if not exists is_locked boolean not null default false;
alter table entries add column if not exists derivation jsonb not null default '[]'::jsonb;
alter table entries add column if not exists literal text;
alter table sound_change_sequences add column if not exists default_stress text not null default 'none'
  check (default_stress in ('none', 'initial', 'penultimate', 'final'));
create index if not exists entries_language_ancestor_idx on entries(language_id, ancestor_entry_id);

-- Writes the output of the sound change engine into a daughter language.
-- p_results: [{ancestor_id, ipa, spelling, steps:[{rule, before, after}]}]
-- Existing reflexes are updated unless locked; missing reflexes are created with
-- the ancestor's part of speech and meanings. Runs with the caller's permissions.
create or replace function apply_evolution(p_language_id uuid, p_results jsonb) returns jsonb
language plpgsql security invoker set search_path = public as $$
declare lang languages; n_upd int; n_ins int; n_locked int;
begin
  select * into lang from languages where id = p_language_id;
  if lang.id is null then raise exception 'language not found' using errcode = 'P0002'; end if;
  if not can_edit(lang.project_id) then raise exception 'not allowed' using errcode = '42501'; end if;

  select count(*) into n_locked
  from jsonb_array_elements(p_results) x
  join entries e on e.ancestor_entry_id = (x->>'ancestor_id')::uuid
  where e.language_id = p_language_id and e.is_locked;

  with r as (
    select (x->>'ancestor_id')::uuid aid, x->>'ipa' ipa, coalesce(nullif(x->>'spelling', ''), x->>'ipa') sp,
           coalesce(x->'steps', '[]'::jsonb) steps
    from jsonb_array_elements(p_results) x
  )
  update entries e set ipa = r.ipa, headword = r.sp, derivation = r.steps
  from r
  where e.language_id = p_language_id and e.ancestor_entry_id = r.aid and not e.is_locked
    and (e.ipa is distinct from r.ipa or e.headword is distinct from r.sp or e.derivation is distinct from r.steps);
  get diagnostics n_upd = row_count;

  with r as (
    select (x->>'ancestor_id')::uuid aid, x->>'ipa' ipa, coalesce(nullif(x->>'spelling', ''), x->>'ipa') sp,
           coalesce(x->'steps', '[]'::jsonb) steps
    from jsonb_array_elements(p_results) x
  ), ins as (
    insert into entries (language_id, project_id, headword, ipa, part_of_speech, grammatical_category, noun_class,
                         origin, ancestor_entry_id, tags, derivation, literal, created_by)
    select p_language_id, lang.project_id, r.sp, r.ipa, a.part_of_speech, a.grammatical_category, a.noun_class,
           'inherited', a.id, a.tags, r.steps, a.literal, auth.uid()
    from r join entries a on a.id = r.aid
    where not exists (select 1 from entries e where e.language_id = p_language_id and e.ancestor_entry_id = r.aid)
    returning id, ancestor_entry_id
  ), s as (
    insert into senses (entry_id, project_id, position, definition, gloss, part_of_speech)
    select ins.id, lang.project_id, sn.position, sn.definition, sn.gloss, sn.part_of_speech
    from ins join senses sn on sn.entry_id = ins.ancestor_entry_id
    returning 1
  )
  select count(*) into n_ins from ins;

  return jsonb_build_object('updated', n_upd, 'created', n_ins, 'locked', n_locked);
end $$;
