-- Lexicon tests: access, entries, history, relationships, import, studio copy. Any failure aborts.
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
set role authenticated;

-- ── languages: standalone and in a project ──
select pg_temp.as_user(:alice);
insert into projects (id, owner_id, name) values ('99999999-0000-0000-0000-000000000001', :alice, 'Namarai family');
insert into project_members (project_id, user_id, role) values ('99999999-0000-0000-0000-000000000001', :bob, 'editor'), ('99999999-0000-0000-0000-000000000001', :dave, 'viewer');
insert into lx_languages (id, name) values ('aa000000-0000-0000-0000-00000000000a', 'Solo');
insert into lx_languages (id, project_id, name, native_name) values
  ('bb000000-0000-0000-0000-00000000000b', '99999999-0000-0000-0000-000000000001', 'Proto-Namarai', null),
  ('cc000000-0000-0000-0000-00000000000c', '99999999-0000-0000-0000-000000000001', 'Namarai', 'Namaraì');
update lx_languages set parent_id = 'bb000000-0000-0000-0000-00000000000b' where id = 'cc000000-0000-0000-0000-00000000000c';
select pg_temp.check((select count(*) = 3 from lx_languages where owner_id = :alice), 'owner sees standalone and project languages');
reset role;
insert into auth.users (id, email) values ('ffffffff-0000-0000-0000-000000000006', 'fay@example.com');
set role authenticated;
-- a brand-new account creates a language outside any project and gets its id back (insert … returning)
select pg_temp.as_user('ffffffff-0000-0000-0000-000000000006');
insert into lx_languages (name) values ('Fresh') returning id;   -- failed with an RLS error before migration 18
select pg_temp.check((select owner_id = 'ffffffff-0000-0000-0000-000000000006' from lx_languages where name = 'Fresh'), 'a new account creates a standalone language and reads it back');
insert into lx_pos (language_id, name, abbr, position) select id, 'Noun', 'n.', 0 from lx_languages where name = 'Fresh';
select pg_temp.check((select count(*) = 1 from lx_pos p join lx_languages l on l.id = p.language_id where l.name = 'Fresh'), 'and adds its parts of speech');
select pg_temp.as_user(:carol);
select pg_temp.check(not exists (select 1 from lx_languages where name = 'Fresh'), 'nobody else sees it');
select pg_temp.as_user(:alice);
select pg_temp.as_user(:bob);
select pg_temp.check((select count(*) = 2 from lx_languages where project_id = '99999999-0000-0000-0000-000000000001') and not exists (select 1 from lx_languages where name = 'Solo'), 'project editor sees the project''s languages, not standalone ones');
select pg_temp.check(lx_can_edit('cc000000-0000-0000-0000-00000000000c') and not lx_can_admin('cc000000-0000-0000-0000-00000000000c'), 'project editor can edit but not administer');
select pg_temp.fails($$update lx_languages set deleted_at = now() where id = 'cc000000-0000-0000-0000-00000000000c'$$, '42501', 'an editor cannot delete a language');
select pg_temp.fails($$update lx_languages set project_id = null where id = 'cc000000-0000-0000-0000-00000000000c'$$, '42501', 'an editor cannot move a language out of the project');
select pg_temp.as_user(:dave);
select pg_temp.check(lx_can_view('cc000000-0000-0000-0000-00000000000c') and not lx_can_edit('cc000000-0000-0000-0000-00000000000c'), 'viewers read only');
select pg_temp.fails($$insert into lx_tags (language_id, name) values ('cc000000-0000-0000-0000-00000000000c', 'x')$$, null, 'viewers cannot add tags');
select pg_temp.as_user(:carol);
select pg_temp.check((select count(*) = 0 from lx_languages where id in ('aa000000-0000-0000-0000-00000000000a', 'bb000000-0000-0000-0000-00000000000b', 'cc000000-0000-0000-0000-00000000000c')), 'strangers see nothing');
select pg_temp.fails($$insert into lx_languages (project_id, name) values ('99999999-0000-0000-0000-000000000001', 'Intruder')$$, '42501', 'strangers cannot add languages to a project');
select pg_temp.fails($$insert into lx_languages (owner_id, name) values ('aaaaaaaa-0000-0000-0000-000000000001', 'Forged')$$, null, 'nobody creates a language for someone else');
select pg_temp.fails($$select lx_dictionary('cc000000-0000-0000-0000-00000000000c')$$, '42501', 'strangers cannot read a dictionary');

-- ── definitions ──
select pg_temp.as_user(:alice);
insert into lx_pos (id, language_id, name, abbr) values ('a0000000-0000-0000-0000-0000000000a1', 'cc000000-0000-0000-0000-00000000000c', 'Noun', 'n'), ('a0000000-0000-0000-0000-0000000000a2', 'cc000000-0000-0000-0000-00000000000c', 'Verb', 'v');
insert into lx_pos (id, language_id, name) values ('a0000000-0000-0000-0000-0000000000b1', 'bb000000-0000-0000-0000-00000000000b', 'Root');
insert into lx_word_classes (id, language_id, name, color, symbol) values ('c1000000-0000-0000-0000-000000000001', 'cc000000-0000-0000-0000-00000000000c', 'Water class', 'blue', '≈');
insert into lx_tags (id, language_id, name) values ('70000000-0000-0000-0000-000000000001', 'cc000000-0000-0000-0000-00000000000c', 'nature'), ('70000000-0000-0000-0000-000000000002', 'cc000000-0000-0000-0000-00000000000c', 'revise');
insert into lx_tags (id, language_id, name) values ('70000000-0000-0000-0000-000000000009', 'bb000000-0000-0000-0000-00000000000b', 'other-language');
insert into lx_field_defs (id, language_id, name, kind, options) values
  ('f0000000-0000-0000-0000-000000000001', 'cc000000-0000-0000-0000-00000000000c', 'Animacy', 'choice', '["animate","inanimate"]'),
  ('f0000000-0000-0000-0000-000000000002', 'cc000000-0000-0000-0000-00000000000c', 'Frequency', 'number', '[]');
select pg_temp.fails($$insert into lx_pos (language_id, name) values ('cc000000-0000-0000-0000-00000000000c', 'noun')$$, '23505', 'part-of-speech names are unique per language, ignoring case');

-- ── entries ──
select pg_temp.fails($$insert into lx_entries (language_id, headword) values ('cc000000-0000-0000-0000-00000000000c', 'direct')$$, null, 'entries cannot be written directly, only through the checked functions');
create temp table t (k text primary key, v text);
grant all on t to authenticated;
insert into t values ('e1', lx_save_entry('cc000000-0000-0000-0000-00000000000c', '{"headword":" sùvan ","pos":"a0000000-0000-0000-0000-0000000000a1","cls":"c1000000-0000-0000-0000-000000000001",
  "senses":[{"definition":"river","translation":"river","gloss":"river"},{"definition":"flow of time","usage":"poetic"},{"definition":""}],
  "prons":[{"ipa":"ˈsuvan"}], "examples":[{"sentence":"sùvan talu","translation":"the river flows","gloss":"river flow"}],
  "tags":["70000000-0000-0000-0000-000000000001","70000000-0000-0000-0000-000000000009"],
  "fields":{"f0000000-0000-0000-0000-000000000001":"inanimate","f0000000-0000-0000-0000-000000000002":"12"},
  "ety":{"origin":"*suba","forms":[{"form":"*suba","label":"Proto-Namarai"},{"form":""}]}}')->>'id');
select pg_temp.check((select headword = 'sùvan' from lx_entries where id = (select v::uuid from t where k = 'e1')), 'headword trimmed');
select pg_temp.check((select count(*) = 2 from lx_senses where entry_id = (select v::uuid from t where k = 'e1')), 'empty definitions are dropped, two senses kept');
select pg_temp.check((select array_agg(tag_id) = '{70000000-0000-0000-0000-000000000001}' from lx_entry_tags where entry_id = (select v::uuid from t where k = 'e1')), 'a tag from another language is ignored');
select pg_temp.check((select value = '12'::jsonb from lx_field_values where field_id = 'f0000000-0000-0000-0000-000000000002'), 'number field stored as a number');
select pg_temp.check((select jsonb_array_length(forms) = 1 from lx_etymologies where entry_id = (select v::uuid from t where k = 'e1')), 'empty historical forms dropped');
select pg_temp.check((select count(*) = 1 and min(action) = 'create' from lx_changes where entry_id = (select v::uuid from t where k = 'e1')), 'creation recorded in history');
select pg_temp.fails($$select lx_save_entry('cc000000-0000-0000-0000-00000000000c', '{"headword":"  "}')$$, '22023', 'a headword is required');
select pg_temp.fails($$select lx_save_entry('cc000000-0000-0000-0000-00000000000c', '{"headword":"x","pos":"a0000000-0000-0000-0000-0000000000b1"}')$$, '22023', 'a part of speech from another language is refused');
select pg_temp.fails($$select lx_save_entry('cc000000-0000-0000-0000-00000000000c', '{"headword":"x","fields":{"f0000000-0000-0000-0000-000000000001":"vegetable"}}')$$, '22023', 'a value outside a choice field is refused');
select pg_temp.fails($$select lx_save_entry('cc000000-0000-0000-0000-00000000000c', '{"headword":"x","fields":{"f0000000-0000-0000-0000-000000000002":"many"}}')$$, '22023', 'a non-number in a number field is refused');
select pg_temp.fails($$select lx_save_entry('cc000000-0000-0000-0000-00000000000c', '{"headword":"x","status":"published"}')$$, '22023', 'unknown status refused');

-- editing: conflicts, history, unchanged saves
do $$ declare e jsonb := lx_entry_json((select v::uuid from t where k = 'e1')); base text := e->>'updated_at'; r jsonb;
begin
  r := lx_save_entry((e->>'language_id')::uuid, e || jsonb_build_object('base', base, 'headword', 'sùvan', 'notes', 'checked'));
  perform pg_temp.check(not (r ? 'unchanged'), 'save with the current base works');
  begin
    perform lx_save_entry((e->>'language_id')::uuid, e || jsonb_build_object('base', base, 'notes', 'stale'));
    raise exception 'FAIL: stale save should conflict';
  exception when serialization_failure then perform pg_temp.check(true, 'a save based on an older version is refused (no lost update)');
  end;
  r := lx_save_entry((e->>'language_id')::uuid, lx_entry_json((e->>'id')::uuid));
  perform pg_temp.check(r ? 'unchanged', 'saving without changes changes nothing');
end $$;
select pg_temp.check((select summary = 'notes' and snapshot->>'notes' is null from lx_changes where entry_id = (select v::uuid from t where k = 'e1') and action = 'update'), 'history names what changed and keeps the previous state');
select pg_temp.as_user(:dave);
select pg_temp.fails($$select lx_save_entry('cc000000-0000-0000-0000-00000000000c', '{"headword":"viewer"}')$$, '42501', 'viewers cannot add entries');
select pg_temp.check((select jsonb_array_length(lx_dictionary('cc000000-0000-0000-0000-00000000000c')->'entries') = 1), 'viewers read the dictionary');
select pg_temp.as_user(:bob);
insert into t values ('e2', lx_save_entry('cc000000-0000-0000-0000-00000000000c', '{"headword":"talu","pos":"a0000000-0000-0000-0000-0000000000a2","senses":[{"definition":"to flow"}]}')->>'id');
insert into t values ('e3', lx_save_entry('cc000000-0000-0000-0000-00000000000c', '{"headword":"mirè","senses":[{"definition":"stone"}]}')->>'id');
insert into t values ('p1', lx_save_entry('bb000000-0000-0000-0000-00000000000b', '{"headword":"*suba","pos":"a0000000-0000-0000-0000-0000000000b1","senses":[{"definition":"water, river"}]}')->>'id');

-- bulk and inline edits
select pg_temp.check(lx_patch_entries('cc000000-0000-0000-0000-00000000000c', array(select v::uuid from t where k in ('e1','e2','e3')), '{"add_tags":["70000000-0000-0000-0000-000000000002"],"status":"review"}') = 3, 'bulk edit reports changed entries');
select pg_temp.check((select count(*) = 3 from lx_entry_tags where tag_id = '70000000-0000-0000-0000-000000000002'), 'bulk tag added');
select pg_temp.check((select count(*) = 1 from lx_entry_tags where tag_id = '70000000-0000-0000-0000-000000000001'), 'existing tags kept by bulk add');
select lx_patch_entries('cc000000-0000-0000-0000-00000000000c', array[(select v::uuid from t where k = 'e3')], '{"definition":"stone, rock","ipa":"miˈrɛ","fields":{"f0000000-0000-0000-0000-000000000001":"inanimate"}}');
select pg_temp.check((select definition = 'stone, rock' from lx_senses where entry_id = (select v::uuid from t where k = 'e3')) and exists (select 1 from lx_pronunciations where entry_id = (select v::uuid from t where k = 'e3') and ipa = 'miˈrɛ'), 'inline edit of definition and IPA');
select lx_patch_entries('cc000000-0000-0000-0000-00000000000c', array(select v::uuid from t where k in ('e1','e2','e3')), '{"remove_tags":["70000000-0000-0000-0000-000000000002"]}');
select pg_temp.check((select count(*) = 0 from lx_entry_tags where tag_id = '70000000-0000-0000-0000-000000000002'), 'bulk tag removed');
select pg_temp.fails($$select lx_patch_entries('bb000000-0000-0000-0000-00000000000b', array[(select v::uuid from t where k = 'e1')], '{"status":"approved"}') / 0$$, null, 'an entry of another language is not touched');

-- relationships
insert into t values ('r1', lx_add_relation((select v::uuid from t where k = 'e1'), (select v::uuid from t where k = 'p1'), 'inherited_from'));
select pg_temp.check(lx_add_relation((select v::uuid from t where k = 'p1'), (select v::uuid from t where k = 'e1'), 'descendant') = (select v::uuid from t where k = 'r1'), 'adding the same connection from the other side finds the existing one');
select pg_temp.check(lx_add_relation((select v::uuid from t where k = 'e2'), (select v::uuid from t where k = 'e1'), 'synonym') = lx_add_relation((select v::uuid from t where k = 'e1'), (select v::uuid from t where k = 'e2'), 'synonym'), 'symmetric relationships are not duplicated');
select pg_temp.check((select count(*) = 2 from lx_relations), 'two relationships stored');
select pg_temp.check((select jsonb_array_length(lx_entry((select v::uuid from t where k = 'p1'))->'relations') = 1 and lx_entry((select v::uuid from t where k = 'p1'))->'relations'->0->>'dir' = 'in'), 'relationships are visible from both ends, with their direction');
select pg_temp.fails($$select lx_add_relation((select v::uuid from t where k = 'e1'), (select v::uuid from t where k = 'e1'), 'synonym')$$, '22023', 'no relationship to itself');
select pg_temp.fails($$select lx_add_relation((select v::uuid from t where k = 'e1'), (select v::uuid from t where k = 'e2'), 'enemy_of')$$, '22023', 'unknown kinds refused');
select pg_temp.as_user(:alice);
insert into t values ('s1', lx_save_entry('aa000000-0000-0000-0000-00000000000a', '{"headword":"solo"}')->>'id');
select pg_temp.fails($$select lx_add_relation((select v::uuid from t where k = 's1'), (select v::uuid from t where k = 'e1'), 'cognate')$$, '22023', 'no relationships between languages outside one project');
insert into lx_relation_types (id, language_id, name, inverse_name) values ('77000000-0000-0000-0000-000000000001', 'cc000000-0000-0000-0000-00000000000c', 'calque of', 'calqued as');
insert into t values ('rc', lx_add_relation((select v::uuid from t where k = 'e3'), (select v::uuid from t where k = 'e2'), 'custom_inverse', '77000000-0000-0000-0000-000000000001'));
select pg_temp.check(exists (select 1 from lx_relations where kind = 'custom' and from_entry = (select v::uuid from t where k = 'e2') and to_entry = (select v::uuid from t where k = 'e3')), 'custom relationship types, added from the inverse side');
select pg_temp.as_user(:dave);
select pg_temp.fails($$select lx_add_relation((select v::uuid from t where k = 'e3'), (select v::uuid from t where k = 'e1'), 'related')$$, '42501', 'viewers cannot relate entries');

-- delete, restore, duplicate
select pg_temp.as_user(:bob);
select pg_temp.check(lx_delete_entries('cc000000-0000-0000-0000-00000000000c', array[(select v::uuid from t where k = 'e1')]) = 1, 'entry deleted');
select pg_temp.check((select count(*) = 0 from lx_relations where from_entry = (select v::uuid from t where k = 'e1') or to_entry = (select v::uuid from t where k = 'e1')), 'no broken relationships left behind');
select pg_temp.check((select count(*) = 0 from lx_senses where entry_id = (select v::uuid from t where k = 'e1')), 'its definitions went with it');
insert into t values ('e1b', lx_restore_change((select id from lx_changes where entry_id = (select v::uuid from t where k = 'e1') and action = 'delete'))::text);
select pg_temp.check((select headword = 'sùvan' from lx_entries where id = (select v::uuid from t where k = 'e1b'))
  and (select count(*) = 2 from lx_senses where entry_id = (select v::uuid from t where k = 'e1b'))
  and (select count(*) = 2 from lx_relations where from_entry = (select v::uuid from t where k = 'e1b') or to_entry = (select v::uuid from t where k = 'e1b')), 'a deleted entry is restored with its definitions and relationships');
insert into t values ('dup', (lx_duplicate_entries('cc000000-0000-0000-0000-00000000000c', array[(select v::uuid from t where k = 'e1b')]))[1]::text);
select pg_temp.check((select count(*) = 2 from lx_entries where headword = 'sùvan'), 'duplicate creates a copy');
select pg_temp.check((select count(*) = 4 from lx_senses s join lx_entries e on e.id = s.entry_id where e.headword = 'sùvan'), 'the copy has its own definitions');

-- import
select pg_temp.check((select (r->>'created')::int = 2 and (r->>'skipped')::int = 0 from (select lx_import('cc000000-0000-0000-0000-00000000000c',
  '[{"headword":"vala","pos":"noun","tags":["nature","new tag"],"senses":[{"definition":"lake"}],"ipa":"ˈvala","fields":{"animacy":"inanimate","Register":"formal"}},
    {"headword":"kesh","pos":"Particle","cls":"Water class"}]', 'skip', '[{"name":"Register","kind":"text"}]') r) x), 'import creates entries');
select pg_temp.check(exists (select 1 from lx_pos where language_id = 'cc000000-0000-0000-0000-00000000000c' and name = 'Particle'), 'import creates missing parts of speech');
select pg_temp.check(exists (select 1 from lx_tags where name = 'new tag') and exists (select 1 from lx_field_defs where name = 'Register'), 'import creates tags and new custom fields');
select pg_temp.check((select (lx_import('cc000000-0000-0000-0000-00000000000c', '[{"headword":"Vala","pos":"Noun"}]', 'skip')->>'skipped')::int = 1), 'duplicates (same headword and part of speech) skipped');
select lx_import('cc000000-0000-0000-0000-00000000000c', '[{"headword":"vala","pos":"n","senses":[{"definition":"lake, pond"}],"tags":["revise"]}]', 'update');
select pg_temp.check((select string_agg(s.definition, ',') = 'lake, pond' from lx_senses s join lx_entries e on e.id = s.entry_id where e.headword = 'vala')
  and (select count(*) = 3 from lx_entry_tags et join lx_entries e on e.id = et.entry_id where e.headword = 'vala')
  and (select count(*) = 1 from lx_pronunciations p join lx_entries e on e.id = p.entry_id where e.headword = 'vala'), 'update fills in an existing entry without losing what the file lacks');

-- reading
select pg_temp.check((select jsonb_array_length(d->'entries') = 6 and jsonb_array_length(d->'pos') = 3 and d->>'role' = 'editor' from (select lx_dictionary('cc000000-0000-0000-0000-00000000000c') d) x), 'dictionary returns every entry and definition');
select pg_temp.check((select count(*) >= 1 from lx_search('flows')) and (select count(*) >= 1 from lx_search('ˈvala')), 'search finds entries by example text and by IPA');
select pg_temp.check((select count(*) = 2 and min(entries) >= 1 from lx_my_languages()), 'language list with entry counts');
select pg_temp.check((select (o->>'entries')::int = 7 and (o->>'languages')::int = 2 from (select lx_overview() o) x), 'overview totals for an editor');
select pg_temp.check((select count(*) >= 3 from lx_find_entries('cc000000-0000-0000-0000-00000000000c', 'a')) and exists (select 1 from lx_find_entries('cc000000-0000-0000-0000-00000000000c', 'suba') where language_name = 'Proto-Namarai'), 'finding entries to link includes the project''s other languages');
select pg_temp.check((select jsonb_array_length(x) = 6 and jsonb_array_length((select e from jsonb_array_elements(x) e where e->>'headword' = 'talu')->'relations') >= 1 from (select lx_export('cc000000-0000-0000-0000-00000000000c') x) y), 'export returns complete entries with relationships');
insert into lx_views (language_id, name, config) values ('cc000000-0000-0000-0000-00000000000c', 'Mine', '{"cols":["h"]}');
select pg_temp.as_user(:alice);
select pg_temp.check((select count(*) = 0 from lx_views), 'saved views are private');

-- trash and project deletion: languages survive their project
update lx_languages set deleted_at = now() where id = 'aa000000-0000-0000-0000-00000000000a';
select pg_temp.fails($$select lx_save_entry('aa000000-0000-0000-0000-00000000000a', '{"headword":"in trash"}')$$, '42501', 'a language in the Trash is read-only');
update lx_languages set deleted_at = null where id = 'aa000000-0000-0000-0000-00000000000a';
select pg_temp.fails($$delete from lx_languages where id = 'aa000000-0000-0000-0000-00000000000a' returning 1/0$$, null, 'only languages already in the Trash can be deleted for good');
delete from projects where id = '99999999-0000-0000-0000-000000000001';
select pg_temp.check((select count(*) = 2 and bool_and(project_id is null) from lx_languages where id in ('bb000000-0000-0000-0000-00000000000b', 'cc000000-0000-0000-0000-00000000000c'))
  and (select count(*) = 6 from lx_entries where language_id = 'cc000000-0000-0000-0000-00000000000c'), 'deleting a project keeps its languages and dictionaries');
select pg_temp.as_user(:bob);
select pg_temp.check(not lx_can_view('cc000000-0000-0000-0000-00000000000c'), 'and former project members lose access');

-- copying a studio project
select pg_temp.as_user(:alice);
insert into projects (id, owner_id, name) values ('99999999-0000-0000-0000-000000000002', :alice, 'Studio project');
select pg_temp.check((select (r->>'languages')::int = 2 and (r->>'entries')::int = 2 from (select lx_import_studio('99999999-0000-0000-0000-000000000002', '{"languages":[
  {"key":"old","name":"Old Test","classification":"Proto-language","pos":[{"key":"N","name":"Noun","abbr":"n"}],"fields":[{"key":"Field","name":"Field","kind":"choice","options":["a","b"]}],
   "entries":[{"key":"1","headword":"aba","pos":"N","tags":["water"],"senses":[{"definition":"water"}],"fields":{"Field":"a"},"created_at":"2025-01-01T00:00:00Z"}],
   "grammar":[{"title":"Nouns","body":"Text"}]},
  {"key":"new","name":"New Test","entries":[{"key":"1","headword":"ava","ety":{"origin":"aba","forms":[{"form":"aba","label":"Old Test"}]}}]}]}') r) x), 'studio project copied, first part');
select pg_temp.check((select (r->>'languages')::int = 0 and (r->>'entries')::int = 1 and (r->>'skipped')::int = 1 and (r->>'relations')::int = 1 from (select lx_import_studio('99999999-0000-0000-0000-000000000002', '{"languages":[
  {"key":"old","name":"Old Test","pos":[{"key":"N","name":"Noun","abbr":"n"}],"entries":[{"key":"1","headword":"aba"},{"key":"2","headword":"tika","senses":[{"definition":"stone"}]}]}],
  "parents":[{"key":"new","parent":"old"}],
  "relations":[{"from_lang":"new","from":"1","to_lang":"old","to":"1","kind":"inherited_from"}]}') r) x), 'a later part continues the same language, skipping what is there');
select pg_temp.check((select parent_id is not null from lx_languages where name = 'New Test') and (select count(*) = 1 from lx_grammar_docs) and (select classification = 'Proto-language' from lx_languages where name = 'Old Test') and
  (select created_at = '2025-01-01T00:00:00Z' from lx_entries where headword = 'aba') and (select count(*) = 1 from lx_field_values v join lx_entries e on e.id = v.entry_id where e.headword = 'aba')
  and (select count(*) = 1 from lx_entry_tags et join lx_entries e on e.id = et.entry_id where e.headword = 'aba'), 'parents, grammar, classification, dates, tags and custom values copied');
select pg_temp.check((select (r->>'relations')::int = 0 from (select lx_import_studio('99999999-0000-0000-0000-000000000002', '{"relations":[{"from_lang":"new","from":"1","to_lang":"old","to":"1","kind":"inherited_from"}]}') r) x)
  and (select count(*) = 3 from lx_studio_status('99999999-0000-0000-0000-000000000002')) is not null, 'repeating a part adds nothing');
select pg_temp.as_user(:carol);
select pg_temp.fails($$select lx_import_studio('99999999-0000-0000-0000-000000000002', '{"languages":[]}')$$, '42501', 'only editors of the project can copy it');
reset role;
