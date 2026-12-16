-- fix-13: Glossopoeia lexicon, part 4. Run once in the Supabase SQL editor (after fix-12).
-- Same as supabase/migrations/20261218000017_lexicon_part4.sql.
-- Adds, and changes nothing that exists:
--   * lx_fill_ipa: gives entries without a pronunciation the IPA made by the language's spelling
--     rules, in batches, through lx_save_entry (so every change is in the entry's history);
--   * lx_public_dictionary: published dictionaries also return their inflection tables and
--     alphabetical order (from lx_languages.settings).
-- Safe to run more than once.

create or replace function lx_fill_ipa(p_lang uuid, p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare it jsonb; eid uuid; ipa text; e jsonb; filled int := 0; skipped int := 0;
begin
  if not lx_can_edit(p_lang) then raise exception 'you cannot edit this language' using errcode = '42501'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 500 then raise exception 'Fill at most 500 entries per batch.' using errcode = '22023'; end if;
  for it in select value from jsonb_array_elements(p_rows) loop
    eid := lx_try_uuid(it->>'entry');
    ipa := nullif(left(trim(coalesce(it->>'ipa', '')), 300), '');
    -- only this language's live entries, and only those with no IPA yet
    if eid is null or ipa is null or lx_entry_lang(eid) is distinct from p_lang
       or exists (select 1 from lx_pronunciations p where p.entry_id = eid and coalesce(trim(p.ipa), '') <> '') then
      skipped := skipped + 1; continue;
    end if;
    e := lx_entry_json(eid);
    perform lx_save_entry(p_lang, e || jsonb_build_object(
      'prons', coalesce((select jsonb_agg(case when n = 1 then p || jsonb_build_object('ipa', ipa) else p end) from jsonb_array_elements(e->'prons') with ordinality as t(p, n)), jsonb_build_array(jsonb_build_object('ipa', ipa))),
      'summary', 'IPA from the spelling rules'), 'update');
    filled := filled + 1;
  end loop;
  return jsonb_build_object('filled', filled, 'skipped', skipped);
end $$;

create or replace function lx_public_dictionary(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare l lx_languages;
begin
  select * into l from lx_languages where public_slug = lower(p_slug) and deleted_at is null and archived_at is null;
  if not found then return null; end if;
  return jsonb_build_object(
    'language', jsonb_build_object('name', l.name, 'native_name', l.native_name, 'classification', l.classification, 'description', l.description,
      'family', l.family, 'writing_system', l.writing_system, 'phonology_summary', l.phonology_summary, 'published_at', l.published_at, 'slug', l.public_slug,
      'alphabet', nullif(l.settings->>'alphabet', '')),
    -- inflection tables, so readers see every form of a word
    'tables', case when jsonb_typeof(l.settings->'paradigms') = 'array' then l.settings->'paradigms' else '[]'::jsonb end,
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

grant execute on function lx_public_dictionary(text) to anon, authenticated;
revoke execute on function lx_fill_ipa(uuid, jsonb) from public, anon;
grant execute on function lx_fill_ipa(uuid, jsonb) to authenticated;
