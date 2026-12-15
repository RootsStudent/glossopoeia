-- Phase 3 tests: audio, imports with forms, derivation, comments, public dictionaries. Any failure aborts.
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
grant execute on function pg_temp.check(boolean, text), pg_temp.fails(text, text, text), pg_temp.as_user(text) to authenticated, anon;
create temp table t3 (k text primary key, v text);
grant all on t3 to authenticated, anon;
grant usage on schema storage to authenticated, anon;
grant select, insert, update, delete on storage.objects to authenticated;
set role authenticated;

select pg_temp.as_user(:alice);
insert into projects (id, owner_id, name) values ('99999999-0000-0000-0000-0000000000f3', :alice, 'Phase three');
insert into project_members (project_id, user_id, role) values ('99999999-0000-0000-0000-0000000000f3', :bob, 'editor'), ('99999999-0000-0000-0000-0000000000f3', :dave, 'viewer');
insert into lx_languages (id, project_id, name) values ('f1000000-0000-0000-0000-0000000000f1', '99999999-0000-0000-0000-0000000000f3', 'Proto-Kel'),
                                                     ('f2000000-0000-0000-0000-0000000000f2', '99999999-0000-0000-0000-0000000000f3', 'Kel');
insert into lx_pos (language_id, name, abbr) values ('f1000000-0000-0000-0000-0000000000f1', 'Noun', 'n.');
insert into t3 select 'p1', lx_save_entry('f1000000-0000-0000-0000-0000000000f1', jsonb_build_object('headword', '*kapa', 'pos', (select id from lx_pos where language_id = 'f1000000-0000-0000-0000-0000000000f1'),
  'senses', '[{"definition":"head"}]'::jsonb, 'prons', '[{"ipa":"ˈkapa"}]'::jsonb))->>'id';
insert into t3 select 'p2', lx_save_entry('f1000000-0000-0000-0000-0000000000f1', '{"headword":"*tiru","senses":[{"definition":"star"}]}')->>'id';
select pg_temp.as_user(:carol);
insert into lx_languages (id, name) values ('f3000000-0000-0000-0000-0000000000f3', 'Carol private');
insert into t3 select 'c1', lx_save_entry('f3000000-0000-0000-0000-0000000000f3', '{"headword":"zo"}')->>'id';

-- ── audio ──
select pg_temp.as_user(:bob);
insert into t3 select 'pron', (lx_entry_json(v::uuid)->'prons'->0->>'id') from t3 where k = 'p1';
select lx_set_audio((select v::uuid from t3 where k = 'pron'), 'f1000000-0000-0000-0000-0000000000f1/' || (select v from t3 where k = 'p1') || '/a.webm');
select pg_temp.check((select lx_entry_json(v::uuid)->'prons'->0->>'audio' like 'f1000000-%/a.webm' from t3 where k = 'p1'), 'a recording is attached to a pronunciation');
select lx_save_entry('f1000000-0000-0000-0000-0000000000f1', lx_entry_json(v::uuid) || '{"notes":"edited"}') from t3 where k = 'p1';
select pg_temp.check((select lx_entry_json(v::uuid)->'prons'->0->>'audio' is not null from t3 where k = 'p1'), 'saving the entry keeps its recording');
select pg_temp.fails($$select lx_set_audio((select v::uuid from t3 where k = 'pron'), 'f3000000-0000-0000-0000-0000000000f3/x/a.webm')$$, '22023', 'a recording path must be the entry''s own folder');
select pg_temp.fails($$select lx_set_audio((select v::uuid from t3 where k = 'pron'), 'f1000000-0000-0000-0000-0000000000f1/' || (select v from t3 where k = 'p1') || '/../x')$$, '22023', 'no climbing out of the folder');
select pg_temp.as_user(:dave);
select pg_temp.fails($$select lx_set_audio((select v::uuid from t3 where k = 'pron'), null)$$, '42501', 'viewers cannot change recordings');
-- storage rules: editors add, viewers read, strangers neither
select pg_temp.as_user(:bob);
insert into storage.objects (bucket_id, name) values ('lx-audio', 'f1000000-0000-0000-0000-0000000000f1/x/a.webm');
select pg_temp.fails($$insert into storage.objects (bucket_id, name) values ('lx-audio', 'f3000000-0000-0000-0000-0000000000f3/x/a.webm')$$, null, 'no recordings in someone else''s language');
select pg_temp.fails($$insert into storage.objects (bucket_id, name) values ('lx-audio', 'not-a-uuid/a.webm')$$, null, 'recording paths start with a language');
select pg_temp.as_user(:dave);
select pg_temp.check((select count(*) = 1 from storage.objects where bucket_id = 'lx-audio'), 'viewers can play recordings');
select pg_temp.fails($$insert into storage.objects (bucket_id, name) values ('lx-audio', 'f1000000-0000-0000-0000-0000000000f1/x/b.webm')$$, null, 'viewers cannot upload recordings');
select pg_temp.as_user(:carol);
select pg_temp.check((select count(*) = 0 from storage.objects where bucket_id = 'lx-audio'), 'strangers cannot see recordings');

-- ── import keeps forms ──
select pg_temp.as_user(:bob);
select lx_import('f1000000-0000-0000-0000-0000000000f1', '[{"headword":"*mena","senses":[{"definition":"moon"}],"forms":[{"label":"plural","form":"*menai"}]}]');
select pg_temp.check((select lx_entry_json(e.id)->'morph'->'forms'->0->>'form' = '*menai' from lx_entries e where e.headword = '*mena'), 'imports keep inflected forms');

-- ── derivation ──
insert into lx_sound_changes (language_id, source_id, config) values ('f2000000-0000-0000-0000-0000000000f2', 'f1000000-0000-0000-0000-0000000000f1', '{"classes":"V = a e i o u","items":[{"t":"r","text":"p > f","on":true}]}');
select pg_temp.check((select (lx_derive('f2000000-0000-0000-0000-0000000000f2', jsonb_build_array(
    jsonb_build_object('parent', (select v from t3 where k = 'p1'), 'headword', 'kafa', 'ipa', 'ˈkafa', 'forms', '[{"label":"Old Kel","form":"kapa"}]'::jsonb, 'steps', '#1 p > f: kapa → kafa'),
    jsonb_build_object('parent', (select v from t3 where k = 'p2'), 'headword', 'tiru'),
    jsonb_build_object('parent', (select v from t3 where k = 'c1'), 'headword', 'zo'),
    jsonb_build_object('parent', 'nonsense', 'headword', 'x')))->>'created')::int = 2), 'derives entries from the source language, ignoring words it cannot use');
select pg_temp.check(j->>'headword' = 'kafa' and j->'ety'->>'origin' = '*kapa' and j->'ety'->'forms'->0->>'form' = 'kapa' and j->'senses'->0->>'definition' = 'head'
  and j->'prons'->0->>'ipa' = 'ˈkafa' and (select name from lx_pos where id = (j->>'pos')::uuid) = 'Noun', 'a derived entry has its ancestor''s meaning, part of speech, earlier forms and new IPA')
  from (select lx_entry_json(e.id) j from lx_entries e where e.language_id = 'f2000000-0000-0000-0000-0000000000f2' and e.headword = 'kafa') x;
select pg_temp.check((select count(*) = 2 from lx_relations r join lx_entries e on e.id = r.from_entry where e.language_id = 'f2000000-0000-0000-0000-0000000000f2' and r.kind = 'inherited_from'), 'derived entries are linked to their ancestors');
select pg_temp.check((select (lx_derive('f2000000-0000-0000-0000-0000000000f2', jsonb_build_array(jsonb_build_object('parent', (select v from t3 where k = 'p1'), 'headword', 'kava')))->>'skipped')::int = 1), 'derivation does not duplicate');
select lx_derive('f2000000-0000-0000-0000-0000000000f2', jsonb_build_array(jsonb_build_object('parent', (select v from t3 where k = 'p1'), 'headword', 'kava', 'ipa', 'ˈkava', 'update', true)));
select pg_temp.check((select count(*) = 1 from lx_entries e where e.language_id = 'f2000000-0000-0000-0000-0000000000f2' and e.headword = 'kava')
  and not exists (select 1 from lx_entries e where e.language_id = 'f2000000-0000-0000-0000-0000000000f2' and e.headword = 'kafa'), 're-deriving updates the existing entry when asked');
select pg_temp.check(jsonb_array_length(s) = 3 and (select count(*) from jsonb_array_elements(s) x where x->'child' is not null and x->'child' <> 'null'::jsonb) = 2, 'derivation state lists source words and their descendants')
  from (select lx_derive_state('f2000000-0000-0000-0000-0000000000f2', 'f1000000-0000-0000-0000-0000000000f1') s) x;
select pg_temp.as_user(:dave);
select pg_temp.fails($$select lx_derive('f2000000-0000-0000-0000-0000000000f2', '[]')$$, '42501', 'viewers cannot derive');
select pg_temp.fails($$update lx_sound_changes set config = '{}' where language_id = 'f2000000-0000-0000-0000-0000000000f2'; select 1/(select count(*)::int from lx_sound_changes where config = '{}')$$, null, 'viewers cannot change sound changes');
select pg_temp.check((select count(*) = 1 from lx_sound_changes), 'viewers can read sound changes');
select pg_temp.as_user(:carol);
select pg_temp.check((select count(*) = 0 from lx_sound_changes), 'strangers cannot read sound changes');
select pg_temp.fails($$select lx_derive_state('f2000000-0000-0000-0000-0000000000f2', 'f1000000-0000-0000-0000-0000000000f1')$$, '42501', 'strangers cannot read derivation state');

-- ── comments ──
select pg_temp.as_user(:dave);
insert into lx_comments (entry_id, body) select v::uuid, 'Is this really a noun?' from t3 where k = 'p1';
select pg_temp.as_user(:bob);
insert into lx_comments (entry_id, body) select v::uuid, 'Yes.' from t3 where k = 'p1';
select pg_temp.check(jsonb_array_length(c) = 2 and c->0->>'body' = 'Is this really a noun?' and (c->1->>'mine')::boolean, 'viewers and editors discuss an entry') from (select lx_entry_comments(v::uuid) c from t3 where k = 'p1') x;
update lx_comments set resolved = true where body = 'Is this really a noun?';
select pg_temp.check((select resolved from lx_comments where body = 'Is this really a noun?'), 'editors can resolve comments');
select pg_temp.check((select (lx_comment_counts('f1000000-0000-0000-0000-0000000000f1')->>(select v from t3 where k = 'p1'))::int = 1), 'open comments are counted per entry');
select pg_temp.fails($$update lx_comments set body = 'changed' where body = 'Is this really a noun?'$$, '42501', 'only authors edit their comments');
select pg_temp.as_user(:carol);
select pg_temp.check((select count(*) = 0 from lx_comments), 'strangers do not see comments');
select pg_temp.fails($$insert into lx_comments (entry_id, body) select v::uuid, 'spam' from t3 where k = 'p1'$$, null, 'strangers cannot comment');
select pg_temp.fails($$insert into lx_comments (entry_id, user_id, body) select v::uuid, 'bbbbbbbb-0000-0000-0000-000000000002', 'x' from t3 where k = 'c1'$$, null, 'nobody comments as someone else');

-- ── public dictionaries ──
select pg_temp.as_user(:bob);
select pg_temp.fails($$select lx_publish('f1000000-0000-0000-0000-0000000000f1', 'proto-kel')$$, '42501', 'editors cannot publish');
select pg_temp.fails($$update lx_languages set public_slug = 'proto-kel' where id = 'f1000000-0000-0000-0000-0000000000f1'$$, '42501', 'nor by editing the language');
select pg_temp.as_user(:alice);
select pg_temp.fails($$select lx_publish('f1000000-0000-0000-0000-0000000000f1', 'Bad Slug!')$$, '22023', 'addresses are checked');
select lx_publish('f1000000-0000-0000-0000-0000000000f1', 'proto-kel');
select pg_temp.as_user(:carol);
select pg_temp.fails($$select lx_publish('f3000000-0000-0000-0000-0000000000f3', 'proto-kel')$$, '23505', 'addresses are unique');
reset role;
set role anon;
select pg_temp.check(jsonb_array_length(d->'entries') = 3 and d->'language'->>'name' = 'Proto-Kel' and not (d::text like '%edited%') and not (d::text like '%noun?%') and not (d::text like '%a.webm%'), 'anyone can read a published dictionary, without notes, comments or recordings')
  from (select lx_public_dictionary('proto-kel') d) x;
select pg_temp.check((select lx_public_dictionary('kel') is null), 'unpublished dictionaries stay private');
select pg_temp.check((select jsonb_array_length(lx_public_list()) = 1), 'published dictionaries are listed');
select pg_temp.fails($$select lx_dictionary('f1000000-0000-0000-0000-0000000000f1')$$, null, 'publishing opens nothing else');
reset role;
grant usage on schema storage to authenticated, anon;
grant select, insert, update, delete on storage.objects to authenticated;
set role authenticated;
select pg_temp.as_user(:alice);
select lx_unpublish('f1000000-0000-0000-0000-0000000000f1');
select pg_temp.check((select lx_public_dictionary('proto-kel') is null), 'a dictionary can be withdrawn');
