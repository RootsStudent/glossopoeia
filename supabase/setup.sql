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
-- Glossopoeia — server-side operations (RPC)
-- Functions that touch linguistic data run as SECURITY INVOKER so row-level
-- security still applies; only sharing/XP helpers need elevated rights.

-- ───────────────────────── sharing ─────────────────────────
create or replace function accept_invitation(p_token text) returns uuid
language plpgsql security definer set search_path = public as $$
declare inv project_invitations; uemail text;
begin
  if auth.uid() is null then raise exception 'sign in required' using errcode = '42501'; end if;
  select * into inv from project_invitations where token = p_token for update;
  if inv.id is null or inv.accepted_at is not null or inv.expires_at < now() then
    raise exception 'invitation is invalid or has expired' using errcode = 'P0002';
  end if;
  select email into uemail from auth.users where id = auth.uid();
  if inv.email is not null and lower(inv.email::text) <> lower(uemail) then
    raise exception 'this invitation was sent to a different email address' using errcode = '42501';
  end if;
  insert into project_members (project_id, user_id, role) values (inv.project_id, auth.uid(), inv.role)
  on conflict (project_id, user_id) do update set role = greatest(project_members.role, excluded.role);
  update project_invitations set accepted_by = auth.uid(), accepted_at = now() where id = inv.id;
  return inv.project_id;
end $$;

create or replace function join_project_by_link(p_share_token text) returns uuid
language plpgsql security definer set search_path = public as $$
declare pid uuid;
begin
  if auth.uid() is null then raise exception 'sign in required' using errcode = '42501'; end if;
  select id into pid from projects where share_token = p_share_token and visibility in ('link', 'public');
  if pid is null then raise exception 'link is invalid or sharing is off' using errcode = 'P0002'; end if;
  if not exists (select 1 from projects where id = pid and owner_id = auth.uid()) then
    insert into project_members (project_id, user_id, role) values (pid, auth.uid(), 'viewer')
    on conflict do nothing;
  end if;
  return pid;
end $$;

-- ───────────────────────── sound change commit / undo ─────────────────────────
-- The rule engine runs in TypeScript (shared by preview and commit). This
-- function stores its output atomically: one word_form per entry at the
-- sequence's target stage, plus the full derivation trace. Locked (manually
-- edited) forms are never touched. Prior forms are kept for undo.
--
-- p_words:     [{entry_id, form, steps:[{change_id, rule, before, after}]}]
-- p_paradigms: [{paradigm_form_id, form, steps:[…]}]   (source forms at from_stage)
create or replace function commit_sound_change_run(
  p_sequence_id uuid, p_rules jsonb, p_words jsonb default '[]', p_paradigms jsonb default '[]'
) returns jsonb
language plpgsql security invoker set search_path = public as $$
declare
  seq sound_change_sequences; v_run uuid; w jsonb; s jsonb; i int;
  prev word_forms; wf_id uuid; pf paradigm_forms; prevp paradigm_forms; pf_id uuid;
  v_undo jsonb := '[]'; n_written int := 0; n_locked int := 0;
begin
  select * into seq from sound_change_sequences where id = p_sequence_id;
  if seq.id is null then raise exception 'sequence not found' using errcode = 'P0002'; end if;
  if not can_edit(seq.project_id) then raise exception 'not allowed' using errcode = '42501'; end if;
  if seq.to_stage_id is null then raise exception 'sequence has no target stage' using errcode = '22023'; end if;

  insert into sound_change_runs (sequence_id, project_id, run_by, scope, rules_snapshot)
  values (seq.id, seq.project_id, auth.uid(),
          jsonb_build_object('words', jsonb_array_length(p_words), 'paradigm_forms', jsonb_array_length(p_paradigms)),
          p_rules)
  returning id into v_run;

  for w in select * from jsonb_array_elements(p_words) loop
    select * into prev from word_forms where entry_id = (w->>'entry_id')::uuid and stage_id = seq.to_stage_id for update;
    if prev.id is not null and prev.is_locked then n_locked := n_locked + 1; continue; end if;
    v_undo := v_undo || jsonb_build_object('t', 'word', 'entry_id', w->>'entry_id', 'prev', case when prev.id is null then null else to_jsonb(prev) end);
    insert into word_forms (entry_id, stage_id, project_id, form, source, run_id)
    values ((w->>'entry_id')::uuid, seq.to_stage_id, seq.project_id, w->>'form', 'sound_change', v_run)
    on conflict (entry_id, stage_id) do update
      set form = excluded.form, source = 'sound_change', run_id = excluded.run_id, spelling = null
    returning id into wf_id;
    delete from derivation_steps where word_form_id = wf_id;
    i := 0;
    for s in select * from jsonb_array_elements(coalesce(w->'steps', '[]')) loop
      insert into derivation_steps (run_id, project_id, word_form_id, change_id, position, rule, before, after)
      values (v_run, seq.project_id, wf_id, nullif(s->>'change_id','')::uuid, i, s->>'rule', s->>'before', s->>'after');
      i := i + 1;
    end loop;
    n_written := n_written + 1;
  end loop;

  for w in select * from jsonb_array_elements(p_paradigms) loop
    select * into pf from paradigm_forms where id = (w->>'paradigm_form_id')::uuid;
    if pf.id is null then continue; end if;
    select * into prevp from paradigm_forms
      where paradigm_id = pf.paradigm_id and row_slot_id = pf.row_slot_id
        and col_slot_id is not distinct from pf.col_slot_id and stage_id = seq.to_stage_id for update;
    if prevp.id is not null and prevp.is_locked then n_locked := n_locked + 1; continue; end if;
    v_undo := v_undo || jsonb_build_object('t', 'paradigm', 'source_id', pf.id, 'prev', case when prevp.id is null then null else to_jsonb(prevp) end);
    if prevp.id is null then
      insert into paradigm_forms (paradigm_id, project_id, row_slot_id, col_slot_id, stage_id, form, source, run_id, is_irregular)
      values (pf.paradigm_id, pf.project_id, pf.row_slot_id, pf.col_slot_id, seq.to_stage_id, w->>'form', 'sound_change', v_run, pf.is_irregular)
      returning id into pf_id;
    else
      update paradigm_forms set form = w->>'form', source = 'sound_change', run_id = v_run, spelling = null
      where id = prevp.id returning id into pf_id;
    end if;
    delete from derivation_steps where paradigm_form_id = pf_id;
    i := 0;
    for s in select * from jsonb_array_elements(coalesce(w->'steps', '[]')) loop
      insert into derivation_steps (run_id, project_id, paradigm_form_id, change_id, position, rule, before, after)
      values (v_run, seq.project_id, pf_id, nullif(s->>'change_id','')::uuid, i, s->>'rule', s->>'before', s->>'after');
      i := i + 1;
    end loop;
    n_written := n_written + 1;
  end loop;

  update sound_change_runs set undo = v_undo where id = v_run;
  return jsonb_build_object('run_id', v_run, 'written', n_written, 'skipped_locked', n_locked);
end $$;

-- Restores every form a run replaced. Only the most recent un-reverted run of a
-- sequence can be undone, so later runs never see stale state.
create or replace function revert_sound_change_run(p_run_id uuid) returns int
language plpgsql security invoker set search_path = public as $$
declare r sound_change_runs; seq sound_change_sequences; u jsonb; prev jsonb; n int := 0; src paradigm_forms;
begin
  select * into r from sound_change_runs where id = p_run_id for update;
  if r.id is null or r.reverted_at is not null then raise exception 'run not found or already undone' using errcode = 'P0002'; end if;
  if not can_edit(r.project_id) then raise exception 'not allowed' using errcode = '42501'; end if;
  if exists (select 1 from sound_change_runs where sequence_id = r.sequence_id and reverted_at is null and created_at > r.created_at) then
    raise exception 'undo later runs of this sequence first' using errcode = '55000';
  end if;
  select * into seq from sound_change_sequences where id = r.sequence_id;

  for u in select * from jsonb_array_elements(r.undo) loop
    prev := u->'prev';
    if u->>'t' = 'word' then
      if prev is null or jsonb_typeof(prev) = 'null' or prev->>'id' is null then
        delete from word_forms where entry_id = (u->>'entry_id')::uuid and stage_id = seq.to_stage_id and run_id = r.id;
      else
        update word_forms set form = prev->>'form', spelling = prev->>'spelling', source = (prev->>'source')::form_source,
               run_id = nullif(prev->>'run_id','')::uuid, notes = prev->>'notes'
        where id = (prev->>'id')::uuid;
      end if;
    else
      if prev is null or jsonb_typeof(prev) = 'null' or prev->>'id' is null then
        select * into src from paradigm_forms where id = (u->>'source_id')::uuid;
        delete from paradigm_forms where paradigm_id = src.paradigm_id and row_slot_id = src.row_slot_id
          and col_slot_id is not distinct from src.col_slot_id and stage_id = seq.to_stage_id and run_id = r.id;
      else
        update paradigm_forms set form = prev->>'form', spelling = prev->>'spelling', source = (prev->>'source')::form_source,
               run_id = nullif(prev->>'run_id','')::uuid
        where id = (prev->>'id')::uuid;
      end if;
    end if;
    n := n + 1;
  end loop;
  delete from derivation_steps where run_id = r.id;
  update sound_change_runs set reverted_at = now() where id = r.id;
  return n;
end $$;

-- ───────────────────────── branching ─────────────────────────
-- Creates a daughter language from any historical stage of a language. Copies
-- phonology, grammar categories and every word that has a form at that stage.
-- The parent's data is never modified; each daughter entry points back to its
-- ancestor via ancestor_entry_id, so cognate sets and trees fall out of joins.
create or replace function branch_language(p_stage_id uuid, p_name text, p_kind language_kind default 'language')
returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  st historical_stages; parent languages; new_lang uuid; new_stage uuid; first_stage boolean;
  e record; new_entry uuid; c record; new_cat uuid;
begin
  select * into st from historical_stages where id = p_stage_id;
  if st.id is null then raise exception 'stage not found' using errcode = 'P0002'; end if;
  if not can_edit(st.project_id) then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into parent from languages where id = st.language_id;
  first_stage := not exists (select 1 from historical_stages where language_id = st.language_id and position < st.position);

  insert into languages (project_id, family_id, parent_id, branched_from_stage_id, kind, name, divergence_year,
                         typology, status, created_by)
  values (st.project_id, parent.family_id, parent.id, st.id, p_kind, p_name, st.start_year,
          parent.typology, 'constructed', auth.uid())
  returning id into new_lang;

  insert into historical_stages (language_id, project_id, name, start_year, position, description)
  values (new_lang, st.project_id, 'Early ' || p_name, st.start_year, 0, 'Branched from ' || parent.name || ' · ' || st.name)
  returning id into new_stage;

  insert into phonemes (language_id, project_id, symbol, romanization, kind, features, is_custom, is_marginal, allophones, notes, position)
  select distinct on (symbol) new_lang, st.project_id, symbol, romanization, kind, features, is_custom, is_marginal, allophones, notes, position
  from phonemes where language_id = parent.id and (stage_id is null or stage_id = st.id)
  order by symbol, stage_id nulls last;

  insert into natural_classes (language_id, project_id, label, name, members)
  select new_lang, st.project_id, label, name, members from natural_classes where language_id = parent.id;

  for c in select * from grammar_categories where language_id = parent.id and parent_id is null loop
    insert into grammar_categories (language_id, project_id, name, applies_to, description, position)
    values (new_lang, st.project_id, c.name, c.applies_to, c.description, c.position) returning id into new_cat;
    insert into grammar_values (category_id, project_id, name, abbreviation, description, position)
    select new_cat, st.project_id, name, abbreviation, description, position
    from grammar_values where category_id = c.id and merged_into_id is null;
  end loop;

  for e in
    select en.*, wf.form as wf_form, wf.spelling as wf_spelling, wf.meaning as wf_meaning, wf.source as wf_source
    from entries en
    left join word_forms wf on wf.entry_id = en.id and wf.stage_id = st.id
    where en.language_id = parent.id and (wf.id is not null or first_stage)
  loop
    insert into entries (language_id, project_id, headword, ipa, part_of_speech, grammatical_category, noun_class,
                         origin, ancestor_entry_id, tags, created_by)
    values (new_lang, st.project_id,
            coalesce(e.wf_spelling, e.wf_form, e.headword), coalesce(e.wf_form, e.ipa, e.headword),
            e.part_of_speech, e.grammatical_category, e.noun_class, 'inherited', e.id, e.tags, auth.uid())
    returning id into new_entry;

    insert into senses (entry_id, project_id, position, definition, gloss, part_of_speech)
    select new_entry, st.project_id, position, coalesce(e.wf_meaning, definition), gloss, part_of_speech
    from senses where entry_id = e.id and (stage_id is null or stage_id = st.id);

    insert into word_forms (entry_id, project_id, stage_id, form, spelling, source)
    values (new_entry, st.project_id, new_stage, coalesce(e.wf_form, e.ipa, e.headword), e.wf_spelling,
            coalesce(e.wf_source, case when e.is_reconstructed then 'reconstructed' else 'attested' end::form_source));
  end loop;

  return new_lang;
end $$;

-- ───────────────────────── learning ─────────────────────────
create or replace function award_xp(p_project_id uuid, p_amount int, p_source text) returns int
language plpgsql security definer set search_path = public as $$
declare today int;
begin
  if auth.uid() is null then raise exception 'sign in required' using errcode = '42501'; end if;
  if p_project_id is not null and not can_view(p_project_id) then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_amount < 1 or p_amount > 50 then raise exception 'xp out of range' using errcode = '22023'; end if;
  select coalesce(sum(amount), 0) into today from xp_events where user_id = auth.uid() and created_at > now() - interval '1 day';
  if today > 5000 then raise exception 'daily xp limit reached' using errcode = '54000'; end if;
  insert into xp_events (user_id, project_id, amount, source) values (auth.uid(), p_project_id, p_amount, left(p_source, 60));
  return today + p_amount;
end $$;

create or replace function learner_stats(p_tz text default 'UTC') returns jsonb
language sql stable security definer set search_path = public as $$
  with days as (
    select distinct (created_at at time zone p_tz)::date d from xp_events where user_id = auth.uid()
  ), ranked as (
    select d, d - (row_number() over (order by d))::int as grp from days
  ), runs as (
    select max(d) last_day, count(*) len from ranked group by grp
  )
  select jsonb_build_object(
    'total_xp', (select coalesce(sum(amount),0) from xp_events where user_id = auth.uid()),
    'today_xp', (select coalesce(sum(amount),0) from xp_events where user_id = auth.uid()
                   and (created_at at time zone p_tz)::date = (now() at time zone p_tz)::date),
    'streak', coalesce((select len from runs where last_day >= (now() at time zone p_tz)::date - 1
                         order by last_day desc limit 1), 0),
    'due_cards', (select count(*) from srs_cards where user_id = auth.uid() and due_at <= now()),
    'known_words', (select count(*) from srs_cards where user_id = auth.uid() and state = 'review' and interval_days >= 21)
  )
$$;

create or replace function leaderboard(p_project_id uuid, p_days int default 7)
returns table (user_id uuid, display_name text, avatar_path text, xp bigint)
language sql stable security definer set search_path = public as $$
  select x.user_id, p.display_name, p.avatar_path, sum(x.amount)::bigint
  from xp_events x join profiles p on p.id = x.user_id
  where x.project_id = p_project_id and can_view(p_project_id)
    and x.created_at > now() - make_interval(days => p_days)
  group by x.user_id, p.display_name, p.avatar_path
  order by 4 desc limit 50
$$;

-- ───────────────────────── global search ─────────────────────────
create or replace function global_search(q text, p_project_id uuid default null, p_language_id uuid default null,
                                         p_kinds text[] default null, p_limit int default 40)
returns table (kind text, id uuid, project_id uuid, language_id uuid, title text, subtitle text, score real)
language sql stable security invoker set search_path = public as $$
  with hits as (
    select 'entry' kind, e.id, e.project_id, e.language_id,
           case when e.is_reconstructed then '*' else '' end || e.headword title,
           concat_ws(' · ', nullif(e.ipa,''), e.part_of_speech,
             (select string_agg(definition, '; ' order by position) from senses s where s.entry_id = e.id)) subtitle,
           greatest(similarity(e.headword, q), ts_rank(e.search, plainto_tsquery('simple', q))) score
    from entries e where e.headword % q or e.search @@ plainto_tsquery('simple', q) or e.headword ilike q || '%'
    union all
    select 'sense', s.entry_id, s.project_id, e.language_id, e.headword, s.definition, 0.6
    from senses s join entries e on e.id = s.entry_id where s.definition ilike '%' || q || '%' or s.gloss ilike q
    union all
    select 'historical_form', wf.entry_id, wf.project_id, e.language_id, wf.form,
           e.headword || ' · ' || st.name, greatest(similarity(wf.form, q), 0.3)
    from word_forms wf join entries e on e.id = wf.entry_id join historical_stages st on st.id = wf.stage_id
    where wf.form % q or wf.form ilike '%' || q || '%'
    union all
    select 'proto_form', et.entry_id, et.project_id, e.language_id, et.source_form, 'etymon of ' || e.headword, 0.5
    from etymologies et join entries e on e.id = et.entry_id where et.source_form ilike '%' || ltrim(q, '*') || '%'
    union all
    select 'morpheme', m.id, m.project_id, m.language_id, m.form, concat_ws(' · ', m.gloss, m.meaning), 0.5
    from morphemes m where m.form ilike '%' || q || '%' or m.gloss ilike q or m.meaning ilike '%' || q || '%'
    union all
    select 'sound_change', sc.id, sc.project_id, sq.language_id, coalesce(sc.name, sc.rule), sc.rule, 0.4
    from sound_changes sc join sound_change_sequences sq on sq.id = sc.sequence_id
    where sc.name ilike '%' || q || '%' or sc.rule ilike '%' || q || '%' or sc.description ilike '%' || q || '%'
    union all
    select 'grammar', g.id, g.project_id, g.language_id, g.name, left(g.description, 140), 0.4
    from grammar_categories g where g.name ilike '%' || q || '%' or g.description ilike '%' || q || '%'
    union all
    select 'sentence', s.id, s.project_id, s.language_id, s.text, s.translation, 0.4
    from sentences s where s.text ilike '%' || q || '%' or s.translation ilike '%' || q || '%'
    union all
    select 'note', n.id, n.project_id, n.language_id, n.title, left(n.content_text, 140), 0.3
    from notes n where n.title ilike '%' || q || '%' or n.content_text ilike '%' || q || '%'
    union all
    select 'language', l.id, l.project_id, l.id, l.name, l.kind::text, 0.7
    from languages l where l.name ilike '%' || q || '%' or q = any(l.alt_names) or l.code ilike q
  )
  select * from hits h
  where length(trim(q)) > 0
    and (p_project_id is null or h.project_id = p_project_id)
    and (p_language_id is null or h.language_id = p_language_id)
    and (p_kinds is null or h.kind = any(p_kinds))
  order by score desc, title
  limit p_limit
$$;
-- Glossopoeia — storage buckets
-- avatars/<user_id>/…   public read, owner write
-- media/<project_id>/…  audio, images, glyphs; follows project permissions

insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true) on conflict do nothing;
insert into storage.buckets (id, name, public, file_size_limit) values ('media', 'media', false, 20971520) on conflict do nothing;

create policy "avatar owner writes" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatar owner updates" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatar owner deletes" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "media viewers read" on storage.objects for select
  using (bucket_id = 'media' and public.can_view(((storage.foldername(name))[1])::uuid));
create policy "media editors write" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and public.can_edit(((storage.foldername(name))[1])::uuid));
create policy "media editors update" on storage.objects for update to authenticated
  using (bucket_id = 'media' and public.can_edit(((storage.foldername(name))[1])::uuid));
create policy "media editors delete" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and public.can_edit(((storage.foldername(name))[1])::uuid));
-- Fix: creating a project failed with "new row violates row-level security policy".
-- The read policy only called can_view(), which cannot see a row inserted by the
-- same statement, so INSERT … RETURNING was rejected. Owners now match directly.
drop policy if exists "view projects" on projects;
create policy "view projects" on projects for select using (owner_id = auth.uid() or can_view(id));
-- Fix: profile-picture upload failed with "new row violates row-level security policy".
-- Uploading with upsert also needs SELECT on storage.objects, which avatars lacked.
create policy "avatars readable" on storage.objects for select using (bucket_id = 'avatars');

-- Make the media policies safe for paths whose first folder isn't a project id.
create or replace function public.storage_project_id(name text) returns uuid
language sql immutable as $$
  select case when (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$' then ((storage.foldername(name))[1])::uuid end
$$;
drop policy if exists "media viewers read" on storage.objects;
drop policy if exists "media editors write" on storage.objects;
drop policy if exists "media editors update" on storage.objects;
drop policy if exists "media editors delete" on storage.objects;
create policy "media viewers read" on storage.objects for select
  using (bucket_id = 'media' and public.can_view(public.storage_project_id(name)));
create policy "media editors write" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and public.can_edit(public.storage_project_id(name)));
create policy "media editors update" on storage.objects for update to authenticated
  using (bucket_id = 'media' and public.can_edit(public.storage_project_id(name)));
create policy "media editors delete" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and public.can_edit(public.storage_project_id(name)));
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
-- Phonology settings used by the word generator and automatic IPA.
alter table languages add column if not exists phonology jsonb not null
  default '{"syllables":"CV","stress":"penultimate","minSyllables":2,"maxSyllables":3,"notes":""}'::jsonb;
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
-- Lets a signed-in person delete their own account and everything they own.
-- Projects, folders, memberships and workspaces they own go with it (on delete cascade);
-- invitations they accepted keep existing without them.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'sign in required' using errcode = '42501'; end if;
  update public.project_invitations set accepted_by = null where accepted_by = uid;
  delete from auth.users where id = uid;
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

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
