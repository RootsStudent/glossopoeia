-- fix-16: the entry editor now saves by itself a moment after each change.
-- This makes those saves one change in an entry's history: edits by the same person within 10 minutes of the
-- previous one are merged into it (what changed is added to its summary, and "Restore the version before this"
-- still brings back the entry as it was before the first of them).
-- Replaces one function. No table or data is changed. Safe to run more than once.

create or replace function lx_save_entry(p_lang uuid, p_entry jsonb, p_action text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  eid uuid := nullif(p_entry->>'id', '')::uuid; before jsonb; after jsonb; hw text; it jsonb; i int; keep uuid[]; fid text; fdef lx_field_defs; v jsonb;
  changed text[] := '{}'; k text; act text; prev_id bigint; prev_sum text; st text; nid uuid;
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
  -- edits saved one after another by the same person (the editor saves by itself as you type) are one change in the
  -- history: the summary grows, and the snapshot stays the version from before the first of them
  if act = 'update' then
    select c.id, c.summary into prev_id, prev_sum from lx_changes c
      where c.id = (select max(z.id) from lx_changes z where z.entry_id = eid)
        and c.action = 'update' and c.user_id is not distinct from auth.uid() and c.at > now() - interval '10 minutes';
  end if;
  if prev_id is not null then
    update lx_changes set headword = hw, at = now(),
      summary = (select string_agg(x, ', ' order by array_position(array['headword', 'alt', 'translit', 'pos', 'cls', 'status', 'notes', 'senses', 'prons', 'examples', 'tags', 'fields', 'ety', 'morph', 'collections'], x))
                 from (select distinct trim(y) x from unnest(string_to_array(coalesce(prev_sum, ''), ',') || changed) y where trim(y) <> '') q)
    where id = prev_id;
  else
    insert into lx_changes (language_id, entry_id, headword, action, summary, snapshot)
    values (p_lang, eid, hw, act, case when act = 'update' then array_to_string(changed, ', ') else p_entry->>'summary' end, before);
  end if;
  update lx_languages set updated_at = now() where id = p_lang and updated_at < now();   -- once per transaction
  return jsonb_build_object('id', eid, 'updated_at', after->'updated_at');
end $$;
