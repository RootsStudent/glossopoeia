-- Paste this whole file into the Supabase SQL editor and run it once, AFTER fix-10.sql.
-- If you have not run fix-10.sql yet, run fix-10.sql instead: it already contains this file.
-- Adds collections, morphology (morphemes, rules, forms), pronunciation (phonemes, phonology) and etymology views.
-- Safe to run more than once. Changes no existing rows and deletes nothing.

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
