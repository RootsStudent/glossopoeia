-- fix-17: copying a language ("Duplicate an existing language" when creating one).
-- Adds one function. It reads the source with your own permissions (you must be able to open it) and creates
-- the copy as yours (in a project only if you can edit that project). Nothing existing is changed.
-- Copied: the language's details and settings, parts of speech, word classes, tags, custom fields,
-- relationship types, morphemes and morphology rules, sounds, phonology, sound changes, grammar documents,
-- and every entry with its senses, pronunciations, examples, forms, etymology, tags, morphemes, field values
-- and relationships. Not copied: recordings, comments, saved views, edit history, publishing.
-- Safe to run more than once.

create or replace function lx_duplicate_language(p_src uuid, p_name text, p_project uuid default null,
  p_native text default null, p_description text default null, p_classification text default null)
returns uuid language plpgsql security invoker set search_path = public as $$
declare
  src lx_languages%rowtype;
  nid uuid := gen_random_uuid();
begin
  select * into src from lx_languages where id = p_src and deleted_at is null;
  if not found or not lx_can_view(p_src) then raise exception 'language not found' using errcode = '42501'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'a name is needed' using errcode = '22023'; end if;

  insert into lx_languages (id, owner_id, project_id, name, native_name, classification, description, family, parent_id, dialect,
                            writing_system, phonology_summary, status, settings)
  values (nid, auth.uid(), p_project, left(trim(p_name), 120), coalesce(p_native, src.native_name), coalesce(p_classification, src.classification),
          coalesce(p_description, src.description), src.family, src.parent_id, src.dialect, src.writing_system, src.phonology_summary, src.status, src.settings);

  -- new ids for everything that other rows point to
  drop table if exists _dup_map;
  create temp table _dup_map (kind text, old uuid, new uuid, primary key (kind, old)) on commit drop;
  insert into _dup_map select 'pos', id, gen_random_uuid() from lx_pos where language_id = p_src;
  insert into _dup_map select 'cls', id, gen_random_uuid() from lx_word_classes where language_id = p_src;
  insert into _dup_map select 'tag', id, gen_random_uuid() from lx_tags where language_id = p_src;
  insert into _dup_map select 'field', id, gen_random_uuid() from lx_field_defs where language_id = p_src;
  insert into _dup_map select 'rtype', id, gen_random_uuid() from lx_relation_types where language_id = p_src;
  insert into _dup_map select 'entry', id, gen_random_uuid() from lx_entries where language_id = p_src;
  insert into _dup_map select 'morph', id, gen_random_uuid() from lx_morphemes where language_id = p_src;
  insert into _dup_map select 'rule', id, gen_random_uuid() from lx_morph_rules where language_id = p_src;

  -- definitions
  insert into lx_pos (id, language_id, name, abbr, description, position)
    select m.new, nid, x.name, x.abbr, x.description, x.position from lx_pos x join _dup_map m on m.kind = 'pos' and m.old = x.id;
  insert into lx_word_classes (id, language_id, name, description, color, symbol, position)
    select m.new, nid, x.name, x.description, x.color, x.symbol, x.position from lx_word_classes x join _dup_map m on m.kind = 'cls' and m.old = x.id;
  insert into lx_tags (id, language_id, name, description, color)
    select m.new, nid, x.name, x.description, x.color from lx_tags x join _dup_map m on m.kind = 'tag' and m.old = x.id;
  insert into lx_field_defs (id, language_id, name, kind, options, section, description, position)
    select m.new, nid, x.name, x.kind, x.options, x.section, x.description, x.position from lx_field_defs x join _dup_map m on m.kind = 'field' and m.old = x.id;
  insert into lx_relation_types (id, language_id, name, inverse_name, position)
    select m.new, nid, x.name, x.inverse_name, x.position from lx_relation_types x join _dup_map m on m.kind = 'rtype' and m.old = x.id;
  insert into lx_phonemes (language_id, symbol, kind, place, manner, voiced, height, backness, rounded, grapheme, allophones, notes, position)
    select nid, symbol, kind, place, manner, voiced, height, backness, rounded, grapheme, allophones, notes, position from lx_phonemes where language_id = p_src;
  insert into lx_phonology (language_id, syllable, phonotactics, stress, tone, notes)
    select nid, syllable, phonotactics, stress, tone, notes from lx_phonology where language_id = p_src;
  insert into lx_sound_changes (language_id, source_id, config)
    select nid, source_id, config from lx_sound_changes where language_id = p_src;
  insert into lx_grammar_docs (language_id, title, body, position, section)
    select nid, title, body, position, section from lx_grammar_docs where language_id = p_src;
  insert into lx_morph_rules (id, language_id, name, kind, pos_id, pattern, description, examples, position)
    select m.new, nid, x.name, x.kind, (select new from _dup_map where kind = 'pos' and old = x.pos_id), x.pattern, x.description, x.examples, x.position
    from lx_morph_rules x join _dup_map m on m.kind = 'rule' and m.old = x.id;

  -- entries and everything in them
  insert into lx_entries (id, language_id, headword, alt_spellings, transliteration, pos_id, class_id, status, notes, source, created_by, updated_by)
    select m.new, nid, x.headword, x.alt_spellings, x.transliteration,
           (select new from _dup_map where kind = 'pos' and old = x.pos_id), (select new from _dup_map where kind = 'cls' and old = x.class_id),
           x.status, x.notes, x.source, auth.uid(), auth.uid()
    from lx_entries x join _dup_map m on m.kind = 'entry' and m.old = x.id;
  insert into lx_morphemes (id, language_id, form, kind, gloss, meaning, notes, entry_id, position)
    select m.new, nid, x.form, x.kind, x.gloss, x.meaning, x.notes, coalesce((select new from _dup_map where kind = 'entry' and old = x.entry_id), x.entry_id), x.position
    from lx_morphemes x join _dup_map m on m.kind = 'morph' and m.old = x.id;
  insert into lx_senses (entry_id, position, definition, translation, gloss, context, usage)
    select m.new, x.position, x.definition, x.translation, x.gloss, x.context, x.usage from lx_senses x join _dup_map m on m.kind = 'entry' and m.old = x.entry_id;
  insert into lx_pronunciations (entry_id, position, ipa, label)
    select m.new, x.position, x.ipa, x.label from lx_pronunciations x join _dup_map m on m.kind = 'entry' and m.old = x.entry_id;
  insert into lx_examples (entry_id, position, sentence, translation, gloss, notes)
    select m.new, x.position, x.sentence, x.translation, x.gloss, x.notes from lx_examples x join _dup_map m on m.kind = 'entry' and m.old = x.entry_id;
  insert into lx_forms (entry_id, position, label, form, ipa, rule_id)
    select m.new, x.position, x.label, x.form, x.ipa, (select new from _dup_map where kind = 'rule' and old = x.rule_id)
    from lx_forms x join _dup_map m on m.kind = 'entry' and m.old = x.entry_id;
  insert into lx_etymologies (entry_id, origin, source_language, source_entry_id, borrowing, forms, sound_changes, semantic, notes)
    select m.new, x.origin, x.source_language, coalesce((select new from _dup_map where kind = 'entry' and old = x.source_entry_id), x.source_entry_id),
           x.borrowing, x.forms, x.sound_changes, x.semantic, x.notes
    from lx_etymologies x join _dup_map m on m.kind = 'entry' and m.old = x.entry_id;
  insert into lx_entry_tags (entry_id, tag_id)
    select e.new, t.new from lx_entry_tags x join _dup_map e on e.kind = 'entry' and e.old = x.entry_id join _dup_map t on t.kind = 'tag' and t.old = x.tag_id;
  insert into lx_entry_morphemes (entry_id, position, morpheme_id)
    select e.new, x.position, mm.new from lx_entry_morphemes x join _dup_map e on e.kind = 'entry' and e.old = x.entry_id join _dup_map mm on mm.kind = 'morph' and mm.old = x.morpheme_id;
  insert into lx_field_values (entry_id, field_id, value)
    select e.new, f.new, x.value from lx_field_values x join _dup_map e on e.kind = 'entry' and e.old = x.entry_id join _dup_map f on f.kind = 'field' and f.old = x.field_id;
  -- relationships from the language's entries: within the language they link the copies; to other languages they keep their target
  insert into lx_relations (from_entry, to_entry, kind, custom_type_id, note)
    select f.new, coalesce(t.new, x.to_entry), x.kind, coalesce((select new from _dup_map where kind = 'rtype' and old = x.custom_type_id), x.custom_type_id), x.note
    from lx_relations x join _dup_map f on f.kind = 'entry' and f.old = x.from_entry left join _dup_map t on t.kind = 'entry' and t.old = x.to_entry
    on conflict do nothing;

  return nid;
end $$;

grant execute on function lx_duplicate_language(uuid, text, uuid, text, text, text) to authenticated;
