-- Glossopoeia — core schema
-- Every project-scoped table carries project_id so row-level security can be
-- checked with one indexed lookup. project_id is never trusted from the client:
-- triggers copy it from the parent row (see inherit_project_id).

create extension if not exists pgcrypto;
create extension if not exists pg_trgm;
create extension if not exists unaccent;
create extension if not exists citext;

-- ───────────────────────── enums ─────────────────────────
create type project_role      as enum ('viewer', 'editor', 'owner');
create type project_visibility as enum ('private', 'link', 'public');
create type language_kind     as enum ('proto', 'language', 'intermediate', 'dialect', 'subdialect', 'reconstructed_stage');
create type language_status   as enum ('living', 'extinct', 'reconstructed', 'liturgical', 'constructed', 'endangered', 'other');
create type word_origin       as enum ('inherited', 'borrowed', 'compound', 'derivation', 'root', 'irregular', 'analogical', 'coined', 'unknown');
create type form_source       as enum ('reconstructed', 'attested', 'sound_change', 'manual');
create type morph_process     as enum ('compound', 'prefixation', 'suffixation', 'infixation', 'circumfixation', 'reduplication',
                                       'root_combination', 'borrowing', 'conversion', 'root_and_pattern', 'ablaut',
                                       'clitic', 'grammaticalization', 'fusion', 'erosion', 'suppletion', 'analogy', 'irregular', 'other');
create type morpheme_kind     as enum ('root', 'prefix', 'suffix', 'infix', 'circumfix', 'interfix', 'clitic',
                                       'reduplicant', 'pattern', 'ablaut', 'suprafix', 'other');
create type semantic_change_type as enum ('broadening', 'narrowing', 'metaphor', 'metonymy', 'bleaching', 'amelioration',
                                          'pejoration', 'synecdoche', 'calque', 'other');
create type entry_relation_type as enum ('synonym', 'antonym', 'cognate', 'borrowed_from', 'related', 'see_also',
                                         'homophone', 'derived_from', 'compound_member_of');
create type phoneme_kind      as enum ('consonant', 'vowel', 'diphthong', 'triphthong', 'tone', 'other');
create type script_type       as enum ('alphabet', 'abjad', 'abugida', 'syllabary', 'logography', 'featural', 'mixed', 'custom');
create type exercise_type     as enum ('multiple_choice', 'fill_blank', 'translate', 'word_order', 'listen', 'match', 'flashcard', 'free');
create type link_target       as enum ('language', 'entry', 'morpheme', 'sound_change', 'grammar_category', 'paradigm',
                                       'stage', 'sentence', 'note', 'place', 'culture', 'event', 'writing_system');

-- ───────────────────────── helpers ─────────────────────────
create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

-- Copies project_id from a parent row. TG_ARGV[0] = parent table, TG_ARGV[1] = FK column.
create or replace function inherit_project_id() returns trigger
language plpgsql security definer set search_path = public as $$
declare parent_id uuid; pid uuid;
begin
  parent_id := (to_jsonb(new) ->> tg_argv[1])::uuid;
  execute format('select project_id from public.%I where id = $1', tg_argv[0]) into pid using parent_id;
  if pid is null then
    raise exception 'parent % % not found', tg_argv[0], parent_id using errcode = '23503';
  end if;
  new.project_id := pid;
  return new;
end $$;

-- Rejects references that cross project boundaries. TG_ARGV = (table, column) pairs.
create or replace function assert_same_project() returns trigger
language plpgsql security definer set search_path = public as $$
declare i int := 0; ref uuid; pid uuid;
begin
  while i < tg_nargs loop
    ref := (to_jsonb(new) ->> tg_argv[i+1])::uuid;
    if ref is not null then
      execute format('select project_id from public.%I where id = $1', tg_argv[i]) into pid using ref;
      if pid is distinct from new.project_id then
        raise exception '%.% must belong to the same project', tg_table_name, tg_argv[i+1] using errcode = '42501';
      end if;
    end if;
    i := i + 2;
  end loop;
  return new;
end $$;

-- ───────────────────────── accounts ─────────────────────────
create table profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  username     text unique check (username ~ '^[a-z0-9_]{3,32}$'),
  display_name text,
  bio          text,
  avatar_path  text,
  settings     jsonb not null default '{"theme":"system","daily_goal_xp":30}'::jsonb,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table folders (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null references auth.users(id) on delete cascade,
  parent_id  uuid references folders(id) on delete cascade,
  name       text not null check (length(name) between 1 and 120),
  position   int not null default 0,
  created_at timestamptz not null default now()
);

create table projects (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references auth.users(id) on delete cascade,
  name        text not null check (length(name) between 1 and 200),
  description text,
  visibility  project_visibility not null default 'private',
  share_token text unique not null default encode(gen_random_bytes(12), 'hex'),
  folder_id   uuid references folders(id) on delete set null,
  cover_path  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index on projects(owner_id);

create table project_members (
  project_id uuid not null references projects(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  role       project_role not null default 'viewer',
  added_at   timestamptz not null default now(),
  primary key (project_id, user_id)
);
create index on project_members(user_id);

create table project_invitations (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  email       citext,
  role        project_role not null default 'viewer' check (role <> 'owner'),
  token       text unique not null default encode(gen_random_bytes(18), 'hex'),
  invited_by  uuid not null references auth.users(id) on delete cascade,
  expires_at  timestamptz not null default now() + interval '14 days',
  accepted_by uuid references auth.users(id),
  accepted_at timestamptz,
  created_at  timestamptz not null default now()
);

create table favorites (
  user_id     uuid not null references auth.users(id) on delete cascade,
  target_type link_target not null,
  target_id   uuid not null,
  project_id  uuid not null references projects(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, target_type, target_id)
);

create table activity (
  id          bigint generated always as identity primary key,
  project_id  uuid not null references projects(id) on delete cascade,
  user_id     uuid references auth.users(id) on delete set null,
  action      text not null,
  target_type link_target,
  target_id   uuid,
  summary     text,
  created_at  timestamptz not null default now()
);
create index on activity(project_id, created_at desc);

-- ───────────────────────── languages ─────────────────────────
create table language_families (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  name        text not null,
  description text,
  created_at  timestamptz not null default now()
);

create table languages (
  id                 uuid primary key default gen_random_uuid(),
  project_id         uuid not null references projects(id) on delete cascade,
  family_id          uuid references language_families(id) on delete set null,
  parent_id          uuid references languages(id) on delete set null,   -- tree edge
  branched_from_stage_id uuid,                                            -- FK added below
  kind               language_kind not null default 'language',
  name               text not null check (length(name) between 1 and 200),
  alt_names          text[] not null default '{}',
  code               text,
  description        text,
  setting            text,
  period             text,
  location           text,
  speakers           text,
  status             language_status default 'constructed',
  divergence_year    int,
  -- typology: phonological/morphological/syntactic type, word order, stress, tone, etc.
  typology           jsonb not null default '{}'::jsonb,
  custom_fields      jsonb not null default '[]'::jsonb,   -- [{key,label,value}]
  notes              text,
  tree_position      jsonb,                                -- manual layout {x,y}
  created_by         uuid references auth.users(id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (project_id, code)
);
create index on languages(project_id);
create index on languages(parent_id);

-- non-tree relations: dialect continua, contact, areal features
create table language_relations (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  from_id     uuid not null references languages(id) on delete cascade,
  to_id       uuid not null references languages(id) on delete cascade,
  kind        text not null default 'contact',   -- contact | continuum | substrate | superstrate | adstrate | custom
  strength    real check (strength between 0 and 1),
  notes       text,
  check (from_id <> to_id)
);

create table historical_stages (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  language_id uuid not null references languages(id) on delete cascade,
  name        text not null,
  start_year  int,
  end_year    int,
  position    int not null,           -- chronological order within the language
  description text,
  major_changes text,
  created_at  timestamptz not null default now(),
  unique (language_id, position)
);
alter table languages add constraint languages_branched_from_stage_fk
  foreign key (branched_from_stage_id) references historical_stages(id) on delete set null;

-- ───────────────────────── phonology ─────────────────────────
create table phonemes (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references projects(id) on delete cascade,
  language_id  uuid not null references languages(id) on delete cascade,
  stage_id     uuid references historical_stages(id) on delete cascade,  -- null = all stages
  symbol       text not null,
  romanization text,
  kind         phoneme_kind not null,
  features     text[] not null default '{}',   -- e.g. {bilabial,plosive,voiced}
  is_custom    boolean not null default false,
  is_marginal  boolean not null default false,
  allophones   jsonb not null default '[]'::jsonb,  -- [{form, environment, notes}]
  notes        text,
  position     int not null default 0,
  unique (language_id, stage_id, symbol)
);

create table natural_classes (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  language_id uuid not null references languages(id) on delete cascade,
  label       text not null check (label ~ '^[A-Z][A-Za-z0-9]*$'),
  name        text,
  members     text[] not null,
  unique (language_id, label)
);

create table phonotactics (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  language_id uuid not null references languages(id) on delete cascade,
  stage_id    uuid references historical_stages(id) on delete cascade,
  kind        text not null,  -- syllable_template | onset_cluster | coda_cluster | initial | final | vowel_sequence | stress | weight | custom
  pattern     text not null,
  allowed     boolean not null default true,
  notes       text,
  position    int not null default 0
);

create table minimal_pairs (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  language_id uuid not null references languages(id) on delete cascade,
  phoneme_a   text not null,
  phoneme_b   text not null,
  word_a      text not null,
  word_b      text not null,
  notes       text
);

-- ───────────────────────── lexicon ─────────────────────────
create table entries (
  id               uuid primary key default gen_random_uuid(),
  project_id       uuid not null references projects(id) on delete cascade,
  language_id      uuid not null references languages(id) on delete cascade,
  dialect_id       uuid references languages(id) on delete set null,
  headword         text not null,
  ipa              text,
  phonetic         text,
  part_of_speech   text,
  grammatical_category text,
  noun_class       text,
  number           text,
  register         text,
  frequency        int check (frequency between 0 and 100),
  usage_notes      text,
  tags             text[] not null default '{}',
  origin           word_origin not null default 'unknown',
  is_reconstructed boolean not null default false,   -- displayed with leading *
  ancestor_entry_id uuid references entries(id) on delete set null,  -- inherited from (in parent language)
  borrowed_from_entry_id uuid references entries(id) on delete set null,
  audio_path       text,
  image_path       text,
  custom_fields    jsonb not null default '[]'::jsonb,
  search           tsvector,
  created_by       uuid references auth.users(id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index on entries(language_id, headword);
create index on entries(ancestor_entry_id);
create index entries_search_idx on entries using gin(search);
create index entries_headword_trgm on entries using gin(headword gin_trgm_ops);

create table senses (
  id             uuid primary key default gen_random_uuid(),
  project_id     uuid not null references projects(id) on delete cascade,
  entry_id       uuid not null references entries(id) on delete cascade,
  position       int not null default 0,
  definition     text not null,
  gloss          text,                -- short gloss for interlinear use
  part_of_speech text,                -- if differs per sense
  stage_id       uuid references historical_stages(id) on delete set null,  -- meaning valid in a period
  dialect_id     uuid references languages(id) on delete set null,
  examples       jsonb not null default '[]'::jsonb  -- quick examples; full ones live in sentences
);
create index on senses(entry_id);

create table entry_relations (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  from_id     uuid not null references entries(id) on delete cascade,
  to_id       uuid not null references entries(id) on delete cascade,
  kind        entry_relation_type not null,
  notes       text,
  unique (from_id, to_id, kind),
  check (from_id <> to_id)
);

-- Etymology: one entry may have several hypotheses; each has ordered components.
-- Components point to other entries or morphemes, which have etymologies of their
-- own, giving unlimited depth.
create table etymologies (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references projects(id) on delete cascade,
  entry_id      uuid not null references entries(id) on delete cascade,
  process       morph_process not null,
  source_form   text,          -- e.g. *makekili
  source_gloss  text,
  is_irregular  boolean not null default false,
  is_preferred  boolean not null default true,
  confidence    text,          -- certain | probable | uncertain
  notes         text,
  position      int not null default 0
);
create index on etymologies(entry_id);

create table etymology_components (
  id               uuid primary key default gen_random_uuid(),
  project_id       uuid not null references projects(id) on delete cascade,
  etymology_id     uuid not null references etymologies(id) on delete cascade,
  position         int not null,
  form             text not null,         -- *make
  gloss            text,                  -- ice
  role             text,                  -- head | modifier | prefix | root | …
  component_entry_id uuid references entries(id) on delete set null,
  morpheme_id      uuid,                  -- FK added after morphemes
  unique (etymology_id, position)
);

create table semantic_changes (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  entry_id    uuid not null references entries(id) on delete cascade,
  position    int not null,
  from_meaning text not null,
  to_meaning  text not null,
  change_type semantic_change_type not null default 'other',
  custom_type text,
  stage_id    uuid references historical_stages(id) on delete set null,
  notes       text
);

create table semantic_fields (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  parent_id   uuid references semantic_fields(id) on delete cascade,
  name        text not null,
  description text
);
create table entry_semantic_fields (
  project_id uuid not null references projects(id) on delete cascade,
  entry_id   uuid not null references entries(id) on delete cascade,
  field_id   uuid not null references semantic_fields(id) on delete cascade,
  primary key (entry_id, field_id)
);

-- ───────────────────────── morphology ─────────────────────────
create table morphemes (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references projects(id) on delete cascade,
  language_id   uuid not null references languages(id) on delete cascade,
  stage_id      uuid references historical_stages(id) on delete set null,
  form          text not null,             -- -ka, ka-, <in>, ka-…-ri, C1aC2iC3
  ipa           text,
  kind          morpheme_kind not null,
  gloss         text,                      -- Leipzig label, e.g. PL, PFV
  meaning       text,
  function      text,
  category      text,
  is_derivational boolean not null default false,
  distribution  text,
  origin_morpheme_id uuid references morphemes(id) on delete set null,
  origin_entry_id    uuid references entries(id) on delete set null,  -- grammaticalized from
  origin_notes  text,
  notes         text
);
create index on morphemes(language_id);
alter table etymology_components add constraint etymology_components_morpheme_fk
  foreign key (morpheme_id) references morphemes(id) on delete set null;

create table allomorphs (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  morpheme_id uuid not null references morphemes(id) on delete cascade,
  form        text not null,
  environment text,
  notes       text
);

create table entry_morphemes (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references projects(id) on delete cascade,
  entry_id     uuid not null references entries(id) on delete cascade,
  morpheme_id  uuid not null references morphemes(id) on delete cascade,
  position     int not null,
  surface_form text,
  unique (entry_id, position)
);

-- ───────────────────────── sound change ─────────────────────────
create table sound_change_sequences (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references projects(id) on delete cascade,
  language_id   uuid not null references languages(id) on delete cascade,   -- target language
  from_stage_id uuid references historical_stages(id) on delete cascade,
  to_stage_id   uuid references historical_stages(id) on delete cascade,
  name          text not null,
  description   text,
  categories    text not null default '',   -- SCA-style "V=aeiou" lines, supplements natural_classes
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table sound_changes (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  sequence_id uuid not null references sound_change_sequences(id) on delete cascade,
  position    int not null,
  name        text,
  description text,
  rule        text not null,                -- p > f / V_V
  change_type text,                         -- lenition, palatalization, …
  enabled     boolean not null default true,
  is_optional boolean not null default false,   -- optional rules apply only to entries listed in sound_change_targets
  created_at  timestamptz not null default now()
);
create index on sound_changes(sequence_id, position);

-- per-entry exceptions (skip) or opt-ins (for optional rules)
create table sound_change_targets (
  project_id  uuid not null references projects(id) on delete cascade,
  change_id   uuid not null references sound_changes(id) on delete cascade,
  entry_id    uuid not null references entries(id) on delete cascade,
  mode        text not null check (mode in ('exclude', 'include')),
  notes       text,
  primary key (change_id, entry_id)
);

create table sound_change_runs (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  sequence_id uuid not null references sound_change_sequences(id) on delete cascade,
  run_by      uuid references auth.users(id) on delete set null,
  scope       jsonb not null default '{}'::jsonb,   -- {entries:[…]} or {all:true}
  rules_snapshot jsonb not null,                    -- exact rules used, for reproducibility
  undo        jsonb not null default '[]'::jsonb,   -- prior word_forms the run replaced
  reverted_at timestamptz,
  created_at  timestamptz not null default now()
);

-- A word's form at a stage. Never overwritten by new stages; one row per (entry, stage).
create table word_forms (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  entry_id    uuid not null references entries(id) on delete cascade,
  stage_id    uuid not null references historical_stages(id) on delete cascade,
  form        text not null,       -- phonemic
  spelling    text,
  meaning     text,
  part_of_speech text,
  source      form_source not null,
  run_id      uuid references sound_change_runs(id) on delete set null,
  is_locked   boolean not null default false,   -- manual override: reruns must not touch it
  notes       text,
  updated_at  timestamptz not null default now(),
  unique (entry_id, stage_id)
);

-- Step-by-step derivation for a word form or paradigm form.
create table derivation_steps (
  id            bigint generated always as identity primary key,
  project_id    uuid not null references projects(id) on delete cascade,
  run_id        uuid not null references sound_change_runs(id) on delete cascade,
  word_form_id  uuid references word_forms(id) on delete cascade,
  paradigm_form_id uuid,                -- FK added below
  change_id     uuid references sound_changes(id) on delete set null,
  position      int not null,
  rule          text not null,
  before        text not null,
  after         text not null,
  check (num_nonnulls(word_form_id, paradigm_form_id) = 1)
);

-- ───────────────────────── grammar ─────────────────────────
create table grammar_categories (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  language_id uuid not null references languages(id) on delete cascade,
  parent_id   uuid references grammar_categories(id) on delete cascade,
  name        text not null,                -- Aspect, Noun class, Evidentiality, …
  applies_to  text[] not null default '{}', -- {noun,verb}
  description text,                          -- rich text (markdown)
  stage_id    uuid references historical_stages(id) on delete set null,
  position    int not null default 0
);

create table grammar_values (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references projects(id) on delete cascade,
  category_id  uuid not null references grammar_categories(id) on delete cascade,
  name         text not null,       -- Perfective
  abbreviation text,                -- PFV
  description  text,
  merged_into_id uuid references grammar_values(id) on delete set null,
  valid_from_stage_id uuid references historical_stages(id) on delete set null,
  valid_to_stage_id   uuid references historical_stages(id) on delete set null,
  position     int not null default 0
);

create table paradigms (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  language_id uuid not null references languages(id) on delete cascade,
  name        text not null,
  kind        text,                         -- conjugation | declension | agreement | pronoun | custom
  description text,
  entry_id    uuid references entries(id) on delete set null,  -- the lexeme, if a specific word
  created_at  timestamptz not null default now()
);

-- Axis cells: rows and columns can combine several grammar values (past + progressive).
create table paradigm_slots (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  paradigm_id uuid not null references paradigms(id) on delete cascade,
  axis        text not null check (axis in ('row', 'col')),
  position    int not null,
  label       text not null,
  value_ids   uuid[] not null default '{}',
  unique (paradigm_id, axis, position)
);

create table paradigm_forms (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  paradigm_id uuid not null references paradigms(id) on delete cascade,
  row_slot_id uuid not null references paradigm_slots(id) on delete cascade,
  col_slot_id uuid references paradigm_slots(id) on delete cascade,
  stage_id    uuid references historical_stages(id) on delete cascade,
  form        text not null,
  spelling    text,
  source      form_source not null default 'manual',
  is_irregular boolean not null default false,
  is_locked   boolean not null default false,
  change_kind text,     -- analogy | suppletion | fusion | merger | loss | innovation
  run_id      uuid references sound_change_runs(id) on delete set null,
  notes       text,
  unique nulls not distinct (paradigm_id, row_slot_id, col_slot_id, stage_id)
);
alter table derivation_steps add constraint derivation_steps_paradigm_form_fk
  foreign key (paradigm_form_id) references paradigm_forms(id) on delete cascade;

create table syntax_rules (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  language_id uuid not null references languages(id) on delete cascade,
  stage_id    uuid references historical_stages(id) on delete set null,
  topic       text not null,     -- word order, relative clauses, questions, …
  rule        text,              -- e.g. "S → NP VP", "Rel-N"
  description text,
  position    int not null default 0
);

-- ───────────────────────── sentences ─────────────────────────
create table sentences (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  language_id uuid not null references languages(id) on delete cascade,
  stage_id    uuid references historical_stages(id) on delete set null,
  dialect_id  uuid references languages(id) on delete set null,
  text        text not null,
  ipa         text,
  translation text,
  literal     text,
  notes       text,
  syntax      jsonb,     -- phrase structure / dependency tree
  audio_path  text,
  created_at  timestamptz not null default now()
);

create table sentence_tokens (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  sentence_id uuid not null references sentences(id) on delete cascade,
  position    int not null,
  surface     text not null,
  entry_id    uuid references entries(id) on delete set null,
  morphs      jsonb not null default '[]'::jsonb,   -- [{form, gloss, morpheme_id}]
  unique (sentence_id, position)
);

-- ───────────────────────── writing systems ─────────────────────────
create table writing_systems (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  language_id uuid not null references languages(id) on delete cascade,
  stage_id    uuid references historical_stages(id) on delete set null,
  derived_from_id uuid references writing_systems(id) on delete set null,
  name        text not null,
  type        script_type not null default 'alphabet',
  direction   text not null default 'ltr' check (direction in ('ltr', 'rtl', 'ttb', 'btt', 'boustrophedon')),
  font_path   text,
  is_romanization boolean not null default false,
  notes       text
);

create table graphemes (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  writing_system_id uuid not null references writing_systems(id) on delete cascade,
  position    int not null default 0,
  glyph       text,              -- Unicode / PUA char
  image_path  text,
  name        text,
  kind        text not null default 'letter',  -- letter | diacritic | punctuation | numeral | logogram | ligature
  sounds      text[] not null default '{}',
  romanization text,
  variants    jsonb not null default '[]'::jsonb,
  notes       text
);

create table orthography_rules (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  writing_system_id uuid not null references writing_systems(id) on delete cascade,
  position    int not null,
  rule        text not null,     -- same notation as sound changes: tʃ > ch
  direction   text not null default 'to_script' check (direction in ('to_script', 'from_script')),
  notes       text
);

-- ───────────────────────── learning ─────────────────────────
create table courses (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  language_id uuid not null references languages(id) on delete cascade,
  title       text not null,
  description text,
  is_published boolean not null default false,
  created_at  timestamptz not null default now()
);
create table lessons (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  course_id   uuid not null references courses(id) on delete cascade,
  position    int not null,
  unit        text,
  title       text not null,
  intro       text,          -- grammar explanation (markdown)
  grammar_category_ids uuid[] not null default '{}'
);
create table lesson_entries (
  project_id uuid not null references projects(id) on delete cascade,
  lesson_id  uuid not null references lessons(id) on delete cascade,
  entry_id   uuid not null references entries(id) on delete cascade,
  primary key (lesson_id, entry_id)
);
create table exercises (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  lesson_id   uuid not null references lessons(id) on delete cascade,
  position    int not null,
  type        exercise_type not null,
  prompt      jsonb not null,
  answer      jsonb not null,
  entry_id    uuid references entries(id) on delete set null,
  sentence_id uuid references sentences(id) on delete set null,
  is_generated boolean not null default false
);

-- Learner data is per user, not per project role: anyone who can view a project can study it.
create table lesson_completions (
  user_id     uuid not null references auth.users(id) on delete cascade,
  lesson_id   uuid not null references lessons(id) on delete cascade,
  project_id  uuid not null references projects(id) on delete cascade,
  score       real,
  completed_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);
create table srs_cards (
  user_id     uuid not null references auth.users(id) on delete cascade,
  entry_id    uuid not null references entries(id) on delete cascade,
  project_id  uuid not null references projects(id) on delete cascade,
  state       text not null default 'new' check (state in ('new', 'learning', 'review', 'relearning')),
  ease        real not null default 2.5,
  interval_days real not null default 0,
  reps        int not null default 0,
  lapses      int not null default 0,
  due_at      timestamptz not null default now(),
  last_reviewed_at timestamptz,
  primary key (user_id, entry_id)
);
create index on srs_cards(user_id, due_at);
create table xp_events (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  project_id uuid references projects(id) on delete set null,
  amount     int not null check (amount between 0 and 1000),
  source     text not null,
  created_at timestamptz not null default now()
);
create index on xp_events(user_id, created_at);
create table achievements (
  user_id    uuid not null references auth.users(id) on delete cascade,
  key        text not null,
  earned_at  timestamptz not null default now(),
  primary key (user_id, key)
);

-- ───────────────────────── docs & worldbuilding ─────────────────────────
create table notes (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  parent_id   uuid references notes(id) on delete cascade,
  language_id uuid references languages(id) on delete set null,
  title       text not null default 'Untitled',
  icon        text,
  content     jsonb not null default '{"type":"doc","content":[]}'::jsonb,  -- block document
  content_text text,           -- plain text for search
  position    int not null default 0,
  created_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table references_ (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  citation    text not null,
  url         text,
  notes       text
);

create table places (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  parent_id   uuid references places(id) on delete set null,
  name        text not null,
  kind        text not null default 'region',   -- country | region | settlement | feature
  description text,
  map_x real, map_y real,
  map_shape   jsonb
);
create table cultures (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  name        text not null,
  description text,
  naming_conventions text
);
create table historical_events (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  name        text not null,
  year        int,
  end_year    int,
  kind        text,       -- migration | contact | conquest | founding | custom
  description text
);

-- Typed cross-links between any two objects (notes ↔ entries, places ↔ languages…)
create table links (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  from_type   link_target not null,
  from_id     uuid not null,
  to_type     link_target not null,
  to_id       uuid not null,
  kind        text,
  notes       text,
  unique (from_type, from_id, to_type, to_id, kind)
);
create index on links(to_type, to_id);
