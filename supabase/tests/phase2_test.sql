-- Phase 2 tests: collections, morphology, forms, pronunciation, etymology graph. Any failure aborts.
\set alice '\'aaaaaaaa-0000-0000-0000-000000000001\''
\set bob   '\'bbbbbbbb-0000-0000-0000-000000000002\''
\set carol '\'cccccccc-0000-0000-0000-000000000003\''
\set dave  '\'dddddddd-0000-0000-0000-000000000004\''

create function pg_temp.check(ok boolean, label text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'FAIL: %', label; end if; raise notice 'ok  %', label; end $$;
create function pg_temp.fails(sql text, code text, label text) returns void language plpgsql as $$
declare got text;
begin
  begin execute sql; exception when others then got := sqlstate; end;
  if got is null then raise exception 'FAIL (should fail): %', label; end if;
  if code is not null and got <> code then raise exception 'FAIL (% instead of %): %', got, code, label; end if;
  raise notice 'ok  %', label;
end $$;
create function pg_temp.as_user(u text) returns void language sql as $$ select set_config('request.jwt.claim.sub', u, false) $$;
grant execute on function pg_temp.check(boolean, text), pg_temp.fails(text, text, text), pg_temp.as_user(text) to authenticated;
create temp table t2 (k text primary key, v text);
grant all on t2 to authenticated;
set role authenticated;

-- a project with two languages (alice owns it, bob edits, dave views), and carol's own language
select pg_temp.as_user(:alice);
insert into projects (id, owner_id, name) values ('99999999-0000-0000-0000-0000000000f2', :alice, 'Phase two');
insert into project_members (project_id, user_id, role) values ('99999999-0000-0000-0000-0000000000f2', :bob, 'editor'), ('99999999-0000-0000-0000-0000000000f2', :dave, 'viewer');
insert into lx_languages (id, project_id, name) values ('e1000000-0000-0000-0000-0000000000e1', '99999999-0000-0000-0000-0000000000f2', 'Old Tarn'),
                                                     ('e2000000-0000-0000-0000-0000000000e2', '99999999-0000-0000-0000-0000000000f2', 'Tarn');
insert into lx_pos (id, language_id, name) values ('e2a00000-0000-0000-0000-000000000001', 'e2000000-0000-0000-0000-0000000000e2', 'Noun');
insert into t2 select 'old', lx_save_entry('e1000000-0000-0000-0000-0000000000e1', '{"headword":"*akwa","senses":[{"definition":"water"}]}')->>'id';
insert into t2 select 'aqa', lx_save_entry('e2000000-0000-0000-0000-0000000000e2', '{"headword":"aqa","pos":"e2a00000-0000-0000-0000-000000000001","senses":[{"definition":"water"}],"prons":[{"ipa":"ˈaqa"}]}')->>'id';
insert into t2 select 'ri', lx_save_entry('e2000000-0000-0000-0000-0000000000e2', '{"headword":"ri","senses":[{"definition":"river"}]}')->>'id';
select pg_temp.as_user(:carol);
insert into lx_languages (id, name) values ('e3000000-0000-0000-0000-0000000000e3', 'Carolese');
insert into t2 select 'carol', lx_save_entry('e3000000-0000-0000-0000-0000000000e3', '{"headword":"zo"}')->>'id';

-- ── collections ──
select pg_temp.as_user(:bob);
insert into lx_collections (id, language_id, name, description) values ('c0000000-0000-0000-0000-0000000000c1', 'e2000000-0000-0000-0000-0000000000e2', 'Basic vocabulary', 'Swadesh-like core');
insert into lx_collections (id, language_id, name, kind, filter) values ('c0000000-0000-0000-0000-0000000000c2', 'e2000000-0000-0000-0000-0000000000e2', 'Needs revision', 'smart', '{"q":"","join":"and","conds":[{"col":"s","op":"is","value":"draft"}]}');
insert into lx_collection_entries (collection_id, entry_id, position) select 'c0000000-0000-0000-0000-0000000000c1', v::uuid, 0 from t2 where k = 'ri';
insert into lx_collection_entries (collection_id, entry_id, position) select 'c0000000-0000-0000-0000-0000000000c1', v::uuid, 1 from t2 where k = 'aqa';
select pg_temp.check(jsonb_array_length(c->'entries') = 2 and c->'entries'->>0 = (select v from t2 where k = 'ri'), 'an editor builds a collection, kept in its order')
  from jsonb_array_elements(lx_dictionary('e2000000-0000-0000-0000-0000000000e2')->'collections') c where c->>'name' = 'Basic vocabulary';
update lx_collection_entries set position = 5 where entry_id = (select v::uuid from t2 where k = 'ri');
select pg_temp.check(c->'entries'->>0 = (select v from t2 where k = 'aqa'), 'collections can be reordered')
  from jsonb_array_elements(lx_dictionary('e2000000-0000-0000-0000-0000000000e2')->'collections') c where c->>'name' = 'Basic vocabulary';
select pg_temp.fails($$insert into lx_collection_entries (collection_id, entry_id) select 'c0000000-0000-0000-0000-0000000000c1', v::uuid from t2 where k = 'old'$$, '22023', 'an entry of another language cannot join the collection');
select pg_temp.fails($$insert into lx_collection_entries (collection_id, entry_id) select 'c0000000-0000-0000-0000-0000000000c2', v::uuid from t2 where k = 'ri'$$, '22023', 'smart collections hold no hand-picked entries');
select pg_temp.fails($$insert into lx_collections (language_id, name) values ('e2000000-0000-0000-0000-0000000000e2', 'basic VOCABULARY')$$, '23505', 'collection names are unique per language');
select pg_temp.check((select lx_entry_json(v::uuid)->'collections' ? 'c0000000-0000-0000-0000-0000000000c1' from t2 where k = 'aqa'), 'an entry lists its collections');
select pg_temp.as_user(:dave);
select pg_temp.check((select count(*) = 2 from lx_collection_entries where collection_id = 'c0000000-0000-0000-0000-0000000000c1'), 'viewers see collections');
select pg_temp.fails($$delete from lx_collection_entries where collection_id = 'c0000000-0000-0000-0000-0000000000c1'; select 1/(select count(*) - 2 from lx_collection_entries where collection_id = 'c0000000-0000-0000-0000-0000000000c1')::int$$, null, 'viewers cannot change collections');
select pg_temp.as_user(:carol);
select pg_temp.check((select count(*) = 0 from lx_collections where language_id = 'e2000000-0000-0000-0000-0000000000e2'), 'strangers do not see collections');
select pg_temp.fails($$insert into lx_collection_entries (collection_id, entry_id) select 'c0000000-0000-0000-0000-0000000000c1', v::uuid from t2 where k = 'carol'$$, null, 'strangers cannot add to collections');

-- ── morphology ──
select pg_temp.as_user(:bob);
insert into lx_morphemes (id, language_id, form, kind, gloss) values
  ('d0000000-0000-0000-0000-0000000000a1', 'e2000000-0000-0000-0000-0000000000e2', 'aq', 'root', 'water'),
  ('d0000000-0000-0000-0000-0000000000a2', 'e2000000-0000-0000-0000-0000000000e2', '-a', 'suffix', 'N');
insert into lx_morphemes (id, language_id, form, kind) values ('d0000000-0000-0000-0000-0000000000b1', 'e1000000-0000-0000-0000-0000000000e1', '*akw', 'root');
insert into lx_morph_rules (id, language_id, name, kind, pos_id, pattern) values ('d1000000-0000-0000-0000-000000000001', 'e2000000-0000-0000-0000-0000000000e2', 'Plural', 'inflection', 'e2a00000-0000-0000-0000-000000000001', '{stem}i');
select pg_temp.fails($$insert into lx_morph_rules (language_id, name, pos_id) values ('e1000000-0000-0000-0000-0000000000e1', 'x', 'e2a00000-0000-0000-0000-000000000001')$$, '22023', 'a rule cannot use another language''s part of speech');
select pg_temp.fails($$update lx_morphemes set entry_id = (select v::uuid from t2 where k = 'old') where id = 'd0000000-0000-0000-0000-0000000000a1'$$, '22023', 'a morpheme''s entry is in its own language');
-- segmentation and forms are saved with the entry, with history
select lx_save_entry('e2000000-0000-0000-0000-0000000000e2', lx_entry_json(v::uuid) || '{"morph":{"segments":["d0000000-0000-0000-0000-0000000000a1","d0000000-0000-0000-0000-0000000000a2","d0000000-0000-0000-0000-0000000000b1"],"forms":[{"label":"plural","form":"aqi","rule_id":"d1000000-0000-0000-0000-000000000001"},{"label":"","form":"  "}]}}') from t2 where k = 'aqa';
select pg_temp.check(jsonb_array_length(j->'morph'->'segments') = 2 and jsonb_array_length(j->'morph'->'forms') = 1 and j->'morph'->'forms'->0->>'form' = 'aqi'
  and j->'morph'->'forms'->0->>'rule_id' = 'd1000000-0000-0000-0000-000000000001', 'segments keep only this language''s morphemes; empty forms are dropped')
  from (select lx_entry_json(v::uuid) j from t2 where k = 'aqa') x;
select pg_temp.check((select summary like '%morph%' from lx_changes where entry_id = (select v::uuid from t2 where k = 'aqa') order by id desc limit 1), 'morphology changes are in the edit history');
select pg_temp.check((m->>'uses')::int = 1, 'morpheme use counts') from jsonb_array_elements(lx_dictionary('e2000000-0000-0000-0000-0000000000e2')->'morphemes') m where m->>'form' = 'aq';
select pg_temp.check(r->>'fm' = 'aqi' and r->'mo' ? 'd0000000-0000-0000-0000-0000000000a1', 'dictionary rows carry forms and morphemes for search and filters') from jsonb_array_elements(lx_dictionary('e2000000-0000-0000-0000-0000000000e2')->'entries') r where r->>'h' = 'aqa';
select pg_temp.fails($$insert into lx_forms (entry_id, form) select v::uuid, 'x' from t2 where k = 'aqa'$$, null, 'forms are written only through entries');
-- duplicates and deletion keep it
insert into t2 select 'dup', (lx_duplicate_entries('e2000000-0000-0000-0000-0000000000e2', array[(select v::uuid from t2 where k = 'aqa')]))[1]::text;
select pg_temp.check(jsonb_array_length(j->'morph'->'forms') = 1 and j->'collections' ? 'c0000000-0000-0000-0000-0000000000c1', 'a duplicate keeps forms, morphemes and collections') from (select lx_entry_json(v::uuid) j from t2 where k = 'dup') x;
select lx_delete_entries('e2000000-0000-0000-0000-0000000000e2', array[(select v::uuid from t2 where k = 'dup')]);
insert into t2 select 'restored', lx_restore_change((select max(id) from lx_changes where action = 'delete'))::text;
select pg_temp.check(jsonb_array_length(j->'morph'->'segments') = 2 and j->'collections' ? 'c0000000-0000-0000-0000-0000000000c1', 'restoring a deleted entry brings back its morphology and collections') from (select lx_entry_json(v::uuid) j from t2 where k = 'restored') x;
select pg_temp.as_user(:dave);
select pg_temp.fails($$insert into lx_morphemes (language_id, form) values ('e2000000-0000-0000-0000-0000000000e2', 'x')$$, null, 'viewers cannot add morphemes');
select pg_temp.as_user(:carol);
select pg_temp.check((select count(*) = 0 from lx_forms) and (select count(*) = 0 from lx_morphemes where language_id = 'e2000000-0000-0000-0000-0000000000e2'), 'strangers see no morphology');
insert into t2 select 'zo2', lx_save_entry('e3000000-0000-0000-0000-0000000000e3', '{"headword":"zo2","morph":{"segments":["d0000000-0000-0000-0000-0000000000a1"]},"collections":["c0000000-0000-0000-0000-0000000000c1"]}')->>'id';
select pg_temp.check(jsonb_array_length(j->'morph'->'segments') = 0 and jsonb_array_length(j->'collections') = 0, 'another language''s morphemes and collections are ignored') from (select lx_entry_json(v::uuid) j from t2 where k = 'zo2') x;

-- ── pronunciation ──
select pg_temp.as_user(:bob);
insert into lx_phonemes (language_id, symbol, kind, place, manner, voiced) values ('e2000000-0000-0000-0000-0000000000e2', 'q', 'consonant', 'Uvular', 'Plosive', false),
  ('e2000000-0000-0000-0000-0000000000e2', 'a', 'vowel', null, null, null);
insert into lx_phonology (language_id, syllable, stress) values ('e2000000-0000-0000-0000-0000000000e2', '(C)V(C)', 'initial');
select pg_temp.fails($$insert into lx_phonemes (language_id, symbol) values ('e2000000-0000-0000-0000-0000000000e2', 'q')$$, '23505', 'a phoneme is listed once');
select pg_temp.check(jsonb_array_length(d->'phonemes') = 2 and d->'phonology'->>'stress' = 'initial', 'inventory and phonology load with the dictionary') from (select lx_dictionary('e2000000-0000-0000-0000-0000000000e2') d) x;
select pg_temp.as_user(:dave);
select pg_temp.fails($$update lx_phonology set stress = 'x' where language_id = 'e2000000-0000-0000-0000-0000000000e2'; select 1/(select count(*)::int from lx_phonology where stress = 'x')$$, null, 'viewers cannot change phonology');
select pg_temp.as_user(:carol);
select pg_temp.check((select count(*) = 0 from lx_phonemes) and (select count(*) = 0 from lx_phonology), 'strangers see no inventory');

-- ── etymology ──
select pg_temp.as_user(:bob);
select lx_add_relation((select v::uuid from t2 where k = 'aqa'), (select v::uuid from t2 where k = 'old'), 'inherited_from', null, null);
select lx_add_relation((select v::uuid from t2 where k = 'restored'), (select v::uuid from t2 where k = 'aqa'), 'derived_from', null, null);
select pg_temp.check(jsonb_array_length(g->'nodes') = 3 and jsonb_array_length(g->'edges') = 2, 'the history graph crosses languages in both directions') from (select lx_etym_graph((select v::uuid from t2 where k = 'aqa')) g) x;
select pg_temp.check((s->>'inherited')::int = 1 and s->'roots'->0->>'headword' = 'aqa', 'etymology summary counts inherited words and productive roots') from (select lx_etym_summary('e2000000-0000-0000-0000-0000000000e2') s) x;
-- a viewer of only one language does not see the other in the graph
select pg_temp.as_user(:alice);
update lx_languages set project_id = null where id = 'e1000000-0000-0000-0000-0000000000e1';
select pg_temp.as_user(:bob);
select pg_temp.check(not exists (select 1 from jsonb_array_elements(g->'nodes') n where n->>'language_id' = 'e1000000-0000-0000-0000-0000000000e1') and jsonb_array_length(g->'edges') = 1, 'the graph leaves out languages the person cannot open')
  from (select lx_etym_graph((select v::uuid from t2 where k = 'aqa')) g) x;
select pg_temp.as_user(:carol);
select pg_temp.fails($$select lx_etym_graph((select v::uuid from t2 where k = 'aqa'))$$, '42501', 'strangers cannot read a history graph');
select pg_temp.fails($$select lx_etym_summary('e2000000-0000-0000-0000-0000000000e2')$$, '42501', 'strangers cannot read an etymology summary');
