-- Paste this whole file into the Supabase SQL editor and run it once, AFTER fix-11.sql.
-- If you have not run fix-10.sql yet, run fix-10.sql instead: it already contains this file (and fix-11).
-- Adds pronunciation recordings, sound changes and derivation, comments and public dictionaries.
-- Safe to run more than once. Changes no existing rows and deletes nothing.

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
