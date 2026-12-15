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
