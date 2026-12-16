-- Part 4 tests: bulk IPA from spelling rules, inflection tables on published dictionaries. Any failure aborts.
\set alice '\'aaaaaaaa-0000-0000-0000-000000000001\''
\set bob   '\'bbbbbbbb-0000-0000-0000-000000000002\''
\set carol '\'cccccccc-0000-0000-0000-000000000003\''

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
create temp table t4 (k text primary key, v text);
grant all on t4 to authenticated, anon;
set role authenticated;

select pg_temp.as_user(:alice);
insert into projects (id, owner_id, name) values ('99999999-0000-0000-0000-0000000000f4', :alice, 'Part four');
insert into project_members (project_id, user_id, role) values ('99999999-0000-0000-0000-0000000000f4', :bob, 'viewer');
insert into lx_languages (id, project_id, name, settings) values ('f4000000-0000-0000-0000-0000000000f4', '99999999-0000-0000-0000-0000000000f4', 'Shel',
  '{"alphabet":"a b sh","paradigms":[{"id":"n","name":"Noun","pos":null,"dims":[{"name":"Number","values":["sg","pl"]}],"rules":[{"id":"r","cells":["pl"],"find":"$","replace":"en"}]}]}');
insert into t4 select 'a', lx_save_entry('f4000000-0000-0000-0000-0000000000f4', '{"headword":"shab","senses":[{"definition":"stone"}]}')->>'id';
insert into t4 select 'b', lx_save_entry('f4000000-0000-0000-0000-0000000000f4', '{"headword":"bas","senses":[{"definition":"water"}],"prons":[{"ipa":"bas"}]}')->>'id';
insert into t4 select 'c', lx_save_entry('f4000000-0000-0000-0000-0000000000f4', '{"headword":"ab"}')->>'id';
insert into lx_languages (id, name) values ('f5000000-0000-0000-0000-0000000000f5', 'Other');
insert into t4 select 'o', lx_save_entry('f5000000-0000-0000-0000-0000000000f5', '{"headword":"zo"}')->>'id';

-- ── bulk IPA ──
select pg_temp.as_user(:bob);
select pg_temp.fails($$select lx_fill_ipa('f4000000-0000-0000-0000-0000000000f4', '[]')$$, '42501', 'a viewer cannot fill IPA');
select pg_temp.as_user(:alice);
insert into t4 select 'r', lx_fill_ipa('f4000000-0000-0000-0000-0000000000f4', jsonb_build_array(
  jsonb_build_object('entry', (select v from t4 where k = 'a'), 'ipa', 'ʃab'),
  jsonb_build_object('entry', (select v from t4 where k = 'b'), 'ipa', 'WRONG'),
  jsonb_build_object('entry', (select v from t4 where k = 'c'), 'ipa', 'ab'),
  jsonb_build_object('entry', (select v from t4 where k = 'o'), 'ipa', 'zo'),
  jsonb_build_object('entry', 'not-a-uuid', 'ipa', 'x')))::text;
select pg_temp.check((select v::jsonb->>'filled' from t4 where k = 'r') = '2', 'two entries filled');
select pg_temp.check((select v::jsonb->>'skipped' from t4 where k = 'r') = '3', 'existing IPA, another language and bad ids skipped');
select pg_temp.check(lx_entry_json((select v::uuid from t4 where k = 'a'))->'prons'->0->>'ipa' = 'ʃab', 'IPA added');
select pg_temp.check(lx_entry_json((select v::uuid from t4 where k = 'b'))->'prons'->0->>'ipa' = 'bas', 'existing IPA kept');
select pg_temp.check(lx_entry_json((select v::uuid from t4 where k = 'c'))->'prons'->0->>'ipa' = 'ab', 'second entry filled');
select pg_temp.check(lx_entry_json((select v::uuid from t4 where k = 'o'))->'prons' = '[]'::jsonb, 'the other language is untouched');
select pg_temp.check((select count(*) from lx_changes where entry_id = (select v::uuid from t4 where k = 'a') and action = 'update') = 1, 'the change is in the entry history');
select pg_temp.fails($$select lx_fill_ipa('f4000000-0000-0000-0000-0000000000f4', (select jsonb_agg('{}'::jsonb) from generate_series(1, 501)))$$, '22023', 'batches are limited');

-- ── public tables ──
select lx_publish('f4000000-0000-0000-0000-0000000000f4', 'shel');
select pg_temp.as_user(''); reset role; set role anon;
select pg_temp.check(jsonb_array_length(lx_public_dictionary('shel')->'tables') = 1, 'published dictionaries include inflection tables');
select pg_temp.check(lx_public_dictionary('shel')->'language'->>'alphabet' = 'a b sh', 'and the alphabetical order');
select pg_temp.fails($$select lx_fill_ipa('f4000000-0000-0000-0000-0000000000f4', '[]')$$, null, 'anonymous visitors cannot fill IPA');
