-- Access control and historical-operation tests. Any failed assertion aborts.
\set alice '\'aaaaaaaa-0000-0000-0000-000000000001\''
\set bob   '\'bbbbbbbb-0000-0000-0000-000000000002\''
\set carol '\'cccccccc-0000-0000-0000-000000000003\''
\set dave  '\'dddddddd-0000-0000-0000-000000000004\''

insert into auth.users (id, email) values
  (:alice, 'alice@example.com'), (:bob, 'bob@example.com'),
  (:carol, 'carol@example.com'), (:dave, 'dave@example.com');

create function pg_temp.expect_denied(sql text, label text) returns void language plpgsql as $$
begin
  begin execute sql;
  exception when insufficient_privilege or check_violation or foreign_key_violation or no_data_found then return;
  end;
  raise exception 'FAIL (should be denied): %', label;
end $$;
create function pg_temp.check(ok boolean, label text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'FAIL: %', label; end if; raise notice 'ok  %', label; end $$;
grant execute on function pg_temp.expect_denied(text, text), pg_temp.check(boolean, text) to authenticated;

select pg_temp.check((select count(*) = 4 from profiles), 'profiles created for new users');

-- ── Alice builds a project ──
set role authenticated;
select set_config('request.jwt.claim.sub', :alice, false);

insert into projects (id, owner_id, name) values ('11111111-0000-0000-0000-000000000001', :alice, 'Kelic family');
insert into languages (id, project_id, name, kind) values
  ('22222222-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 'Proto-Kelic', 'proto');
insert into historical_stages (id, language_id, project_id, name, start_year, position) values
  ('33333333-0000-0000-0000-000000000001', '22222222-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'Proto', 0, 0),
  ('33333333-0000-0000-0000-000000000002', '22222222-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'Late Proto', 400, 1);
select pg_temp.check((select bool_and(project_id = '11111111-0000-0000-0000-000000000001') from historical_stages),
  'project_id inherited from parent (client value ignored)');

insert into phonemes (language_id, project_id, symbol, kind, features) values
  ('22222222-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 'p', 'consonant', '{bilabial,plosive}'),
  ('22222222-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 'a', 'vowel', '{open,front}');

insert into entries (id, language_id, project_id, headword, ipa, part_of_speech, is_reconstructed, origin) values
  ('44444444-0000-0000-0000-000000000001', '22222222-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 'makekili', 'makekili', 'noun', true, 'compound'),
  ('44444444-0000-0000-0000-000000000002', '22222222-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 'make', 'make', 'noun', true, 'root'),
  ('44444444-0000-0000-0000-000000000003', '22222222-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 'kili', 'kili', 'noun', true, 'root'),
  ('44444444-0000-0000-0000-000000000004', '22222222-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 'pak', 'pak', 'verb', true, 'root');
insert into senses (entry_id, project_id, definition, gloss) values
  ('44444444-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 'frost', 'frost'),
  ('44444444-0000-0000-0000-000000000002', '11111111-0000-0000-0000-000000000001', 'ice', 'ice'),
  ('44444444-0000-0000-0000-000000000003', '11111111-0000-0000-0000-000000000001', 'skin, bark', 'skin');
insert into etymologies (id, entry_id, project_id, process, source_form) values
  ('55555555-0000-0000-0000-000000000001', '44444444-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 'compound', '*makekili');
insert into etymology_components (etymology_id, project_id, position, form, gloss, component_entry_id) values
  ('55555555-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 0, '*make', 'ice', '44444444-0000-0000-0000-000000000002'),
  ('55555555-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 1, '*kili', 'skin, bark', '44444444-0000-0000-0000-000000000003');
select pg_temp.check((select count(*) = 2 from etymology_components), 'etymology components stored');

select pg_temp.check((select count(*) >= 5 from activity where project_id = '11111111-0000-0000-0000-000000000001'), 'activity logged');
select pg_temp.check((select count(*) > 0 from global_search('maki', '11111111-0000-0000-0000-000000000001')), 'fuzzy search finds makekili');
select pg_temp.check((select count(*) > 0 from global_search('frost') where kind = 'sense'), 'search finds definitions');

-- ── Carol, a stranger, sees and changes nothing ──
select set_config('request.jwt.claim.sub', :carol, false);
select pg_temp.check((select count(*) = 0 from projects), 'stranger cannot see private project');
select pg_temp.check((select count(*) = 0 from entries), 'stranger cannot see entries');
select pg_temp.check((select count(*) = 0 from global_search('make')), 'stranger search returns nothing');
update entries set headword = 'hacked';
select pg_temp.expect_denied($$insert into entries (language_id, project_id, headword)
  values ('22222222-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 'x')$$, 'stranger insert entry');
select pg_temp.expect_denied($$select join_project_by_link((select share_token from projects limit 1))$$, 'cannot read share token');
-- Carol tries to reference Alice's entry from her own project
insert into projects (id, owner_id, name) values ('11111111-0000-0000-0000-000000000009', :carol, 'Carol''s');
insert into languages (id, project_id, name) values ('22222222-0000-0000-0000-000000000009', '11111111-0000-0000-0000-000000000009', 'C');
select pg_temp.expect_denied($$insert into entries (language_id, project_id, headword, ancestor_entry_id)
  values ('22222222-0000-0000-0000-000000000009', '11111111-0000-0000-0000-000000000009', 'x', '44444444-0000-0000-0000-000000000001')$$,
  'cross-project reference blocked');
select pg_temp.expect_denied($$insert into projects (owner_id, name) values ('aaaaaaaa-0000-0000-0000-000000000001', 'spoof')$$,
  'cannot create project for another user');

reset role;
select pg_temp.check((select count(*) = 0 from entries where headword = 'hacked'), 'stranger update had no effect');

-- ── Invitation: Alice invites Bob as editor ──
set role authenticated;
select set_config('request.jwt.claim.sub', :alice, false);
insert into project_invitations (project_id, email, role, invited_by, token)
values ('11111111-0000-0000-0000-000000000001', 'bob@example.com', 'editor', :alice, 'invite-bob');
insert into project_invitations (project_id, email, role, invited_by, token)
values ('11111111-0000-0000-0000-000000000001', 'someone@example.com', 'editor', :alice, 'invite-other');

select set_config('request.jwt.claim.sub', :bob, false);
select pg_temp.expect_denied($$select accept_invitation('invite-other')$$, 'invitation bound to email');
select accept_invitation('invite-bob');
select pg_temp.check((select project_role_of('11111111-0000-0000-0000-000000000001') = 'editor'), 'bob is editor');
insert into entries (language_id, project_id, headword) values ('22222222-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 'bobword');
select pg_temp.expect_denied($$update projects set visibility = 'public' where id = '11111111-0000-0000-0000-000000000001'$$,
  'editor cannot change visibility');
select pg_temp.expect_denied($$insert into project_members values ('11111111-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000003', 'editor')$$,
  'editor cannot add members');

-- ── Link sharing: Dave joins as viewer ──
select set_config('request.jwt.claim.sub', :alice, false);
update projects set visibility = 'link', share_token = 'share-me' where id = '11111111-0000-0000-0000-000000000001';
select set_config('request.jwt.claim.sub', :dave, false);
select join_project_by_link('share-me');
select pg_temp.check((select count(*) = 5 from entries), 'viewer can read entries');
select pg_temp.expect_denied($$insert into entries (language_id, project_id, headword)
  values ('22222222-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 'x')$$, 'viewer cannot write');
-- viewers can still study: own SRS card + XP
insert into srs_cards (user_id, entry_id, project_id) values (:dave, '44444444-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000');
select award_xp('11111111-0000-0000-0000-000000000001', 10, 'lesson');
select award_xp('11111111-0000-0000-0000-000000000001', 5, 'review');
select pg_temp.check((select (learner_stats()->>'total_xp')::int = 15 and (learner_stats()->>'streak')::int = 1), 'xp and streak');
select pg_temp.expect_denied($$insert into xp_events (user_id, amount, source) values ('dddddddd-0000-0000-0000-000000000004', 999, 'cheat')$$,
  'xp only via award_xp');
select pg_temp.check((select count(*) = 1 from leaderboard('11111111-0000-0000-0000-000000000001')), 'leaderboard');

-- ── Sound change commit / lock / undo ──
select set_config('request.jwt.claim.sub', :alice, false);
insert into sound_change_sequences (id, language_id, project_id, name, from_stage_id, to_stage_id) values
  ('66666666-0000-0000-0000-000000000001', '22222222-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001',
   'Proto → Late', '33333333-0000-0000-0000-000000000001', '33333333-0000-0000-0000-000000000002');
insert into sound_changes (id, sequence_id, project_id, position, rule) values
  ('77777777-0000-0000-0000-000000000001', '66666666-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 0, 'p > f / #_');

select commit_sound_change_run('66666666-0000-0000-0000-000000000001', '[{"rule":"p > f / #_"}]',
  '[{"entry_id":"44444444-0000-0000-0000-000000000004","form":"fak","steps":[{"change_id":"77777777-0000-0000-0000-000000000001","rule":"p > f / #_","before":"pak","after":"fak"}]},
    {"entry_id":"44444444-0000-0000-0000-000000000002","form":"make","steps":[]}]');
select pg_temp.check((select form = 'fak' from word_forms where entry_id = '44444444-0000-0000-0000-000000000004'), 'run wrote late form');
select pg_temp.check((select count(*) = 1 from derivation_steps), 'derivation trace stored');

-- Manual override is locked: a second run must not touch it
update word_forms set form = 'fakk', is_locked = true, source = 'manual' where entry_id = '44444444-0000-0000-0000-000000000004';
select pg_temp.check((select (commit_sound_change_run('66666666-0000-0000-0000-000000000001', '[]',
  '[{"entry_id":"44444444-0000-0000-0000-000000000004","form":"zzz","steps":[]}]')->>'skipped_locked')::int = 1), 'locked form skipped');
select pg_temp.check((select form = 'fakk' from word_forms where entry_id = '44444444-0000-0000-0000-000000000004'), 'manual form preserved');

-- Undo order is enforced and restores prior state
update word_forms set is_locked = false where entry_id = '44444444-0000-0000-0000-000000000004';
do $$ declare first_run uuid; begin
  select id into first_run from sound_change_runs order by created_at limit 1;
  begin perform revert_sound_change_run(first_run); raise exception 'FAIL: out-of-order undo allowed';
  exception when object_not_in_prerequisite_state then null; end;
end $$;
select revert_sound_change_run((select id from sound_change_runs order by created_at desc limit 1));
select revert_sound_change_run((select id from sound_change_runs order by created_at limit 1));
select pg_temp.check((select count(*) = 0 from word_forms where run_id is not null), 'undo removed run-created forms');
select pg_temp.check((select form = 'fakk' from word_forms where entry_id = '44444444-0000-0000-0000-000000000004'), 'pre-existing manual form survived undo');

-- ── Branching a daughter language from an intermediate stage ──
select commit_sound_change_run('66666666-0000-0000-0000-000000000001', '[]',
  '[{"entry_id":"44444444-0000-0000-0000-000000000002","form":"mäke","steps":[]},
    {"entry_id":"44444444-0000-0000-0000-000000000003","form":"kili","steps":[]}]');
select branch_language('33333333-0000-0000-0000-000000000002', 'Western Kelic') as west \gset
select pg_temp.check((select parent_id = '22222222-0000-0000-0000-000000000001' from languages where id = :'west'), 'daughter linked to parent');
select pg_temp.check((select count(*) = 3 from entries where language_id = :'west'), 'daughter inherits words with forms at that stage');
select pg_temp.check((select count(*) = 2 from phonemes where language_id = :'west'), 'phonemes copied');
select pg_temp.check((select headword = 'mäke' and ancestor_entry_id = '44444444-0000-0000-0000-000000000002'
  from entries where language_id = :'west' and ipa = 'mäke'), 'inherited form + ancestor link');
select pg_temp.check((select count(*) = 1 from senses s join entries e on e.id = s.entry_id
  where e.language_id = :'west' and s.definition = 'ice'), 'senses copied');
select pg_temp.check((select count(*) = 4 from entries where language_id = '22222222-0000-0000-0000-000000000001' and headword <> 'bobword'),
  'parent untouched');

-- ── Bob leaves; Alice deletes the project; everything cascades ──
select set_config('request.jwt.claim.sub', :bob, false);
delete from project_members where user_id = :bob;
select pg_temp.check((select count(*) = 0 from entries), 'after leaving, bob sees nothing');
select set_config('request.jwt.claim.sub', :alice, false);
delete from projects where id = '11111111-0000-0000-0000-000000000001';
reset role;
select pg_temp.check((select count(*) = 0 from entries where project_id = '11111111-0000-0000-0000-000000000001'), 'cascade delete');

-- ── Regression: creating a project and reading it back in one statement (what the app does) ──
set role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', false);
insert into projects (owner_id, name) values ('aaaaaaaa-0000-0000-0000-000000000001', 'Returning test') returning id;
reset role;
select pg_temp.check(true, 'insert … returning on projects');

-- ── Workbench: bulk evolution into a daughter ──
set role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', false);
insert into projects (id, owner_id, name) values ('11111111-0000-0000-0000-0000000000b1', 'aaaaaaaa-0000-0000-0000-000000000001', 'Testlang');
insert into languages (id, project_id, name, kind) values ('22222222-0000-0000-0000-0000000000b1', '11111111-0000-0000-0000-0000000000b1', 'Testlang', 'proto');
insert into languages (id, project_id, name, parent_id) values ('22222222-0000-0000-0000-0000000000b2', '11111111-0000-0000-0000-0000000000b1', 'Was', '22222222-0000-0000-0000-0000000000b1');
insert into entries (id, language_id, project_id, headword, part_of_speech, origin, is_reconstructed) values
  ('44444444-0000-0000-0000-0000000000b1', '22222222-0000-0000-0000-0000000000b1', '11111111-0000-0000-0000-0000000000b1', 'awako', 'noun', 'compound', true),
  ('44444444-0000-0000-0000-0000000000b2', '22222222-0000-0000-0000-0000000000b1', '11111111-0000-0000-0000-0000000000b1', 'aka', 'noun', 'root', true);
insert into senses (entry_id, project_id, definition) values ('44444444-0000-0000-0000-0000000000b1', '11111111-0000-0000-0000-0000000000b1', 'spring (of water)');
select pg_temp.check((apply_evolution('22222222-0000-0000-0000-0000000000b2',
  '[{"ancestor_id":"44444444-0000-0000-0000-0000000000b1","ipa":"əˈvaʔə","spelling":"ăva''ă","steps":[{"rule":"k > ʔ","before":"awako","after":"awaʔo"}]},
    {"ancestor_id":"44444444-0000-0000-0000-0000000000b2","ipa":"ˈaʔə","spelling":"a''ă","steps":[]}]')->>'created')::int = 2, 'evolution creates reflexes');
select pg_temp.check((select count(*) = 1 from senses s join entries e on e.id = s.entry_id where e.language_id = '22222222-0000-0000-0000-0000000000b2' and s.definition = 'spring (of water)'), 'reflex gets meaning');
update entries set headword = 'mine', is_locked = true where ancestor_entry_id = '44444444-0000-0000-0000-0000000000b2';
select pg_temp.check((select r->>'updated' = '1' and r->>'locked' = '1' from (select apply_evolution('22222222-0000-0000-0000-0000000000b2',
  '[{"ancestor_id":"44444444-0000-0000-0000-0000000000b1","ipa":"əˈvaʔ","spelling":"ăva''","steps":[]},
    {"ancestor_id":"44444444-0000-0000-0000-0000000000b2","ipa":"x","spelling":"x","steps":[]}]') r) q), 'rerun updates, respects lock');
select pg_temp.check((select headword = 'mine' from entries where ancestor_entry_id = '44444444-0000-0000-0000-0000000000b2'), 'locked word kept');
select set_config('request.jwt.claim.sub', 'cccccccc-0000-0000-0000-000000000003', false);
select pg_temp.expect_denied($$select apply_evolution('22222222-0000-0000-0000-0000000000b2', '[]')$$, 'stranger cannot evolve');
reset role;

-- ── Studio workspaces: versioned saves and sharing ──
set role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', false);
insert into projects (id, owner_id, name) values ('11111111-0000-0000-0000-0000000000d1', 'aaaaaaaa-0000-0000-0000-000000000001', 'Studio');
select pg_temp.check(save_workspace('11111111-0000-0000-0000-0000000000d1', '{"v":2,"langs":[]}', 0) = 1, 'first save creates version 1');
select pg_temp.check(save_workspace('11111111-0000-0000-0000-0000000000d1', '{"v":2,"langs":[1]}', 1) = 2, 'save on current version');
select pg_temp.check(save_workspace('11111111-0000-0000-0000-0000000000d1', '{"v":2,"langs":[9]}', 1) = -2, 'stale save refused');
select pg_temp.check(save_workspace('11111111-0000-0000-0000-0000000000d1', '{"v":2,"langs":[3]}', 1, true) = 3, 'forced save wins');
insert into project_members values ('11111111-0000-0000-0000-0000000000d1', 'dddddddd-0000-0000-0000-000000000004', 'viewer');
select set_config('request.jwt.claim.sub', 'dddddddd-0000-0000-0000-000000000004', false);
select pg_temp.check((select data->'langs'->>0 = '3' from workspaces where project_id = '11111111-0000-0000-0000-0000000000d1'), 'viewer reads workspace');
select pg_temp.expect_denied($$select save_workspace('11111111-0000-0000-0000-0000000000d1', '{}', 3)$$, 'viewer cannot save');
select set_config('request.jwt.claim.sub', 'cccccccc-0000-0000-0000-000000000003', false);
select pg_temp.check((select count(*) = 0 from workspaces where project_id = '11111111-0000-0000-0000-0000000000d1'), 'stranger sees no workspace');
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', false);
select save_workspace('11111111-0000-0000-0000-0000000000d1', '{"v":2,"langs":[{"name":"Testlang","words":[{"proto":"aka"},{"proto":"awako"}]}]}', 3);
select pg_temp.check((select words = 2 and languages = '{"Testlang"}' from workspace_summaries() where project_id = '11111111-0000-0000-0000-0000000000d1'), 'dashboard summary');
reset role;

-- ── deleting an account ──
reset role;
create temp table others as select count(*) n from projects;
insert into auth.users (id, email) values ('eeeeeeee-0000-0000-0000-000000000005', 'erin@example.com');
set role authenticated;
select set_config('request.jwt.claim.sub', 'eeeeeeee-0000-0000-0000-000000000005', false);
insert into projects (id, owner_id, name) values ('11111111-0000-0000-0000-0000000000e1', 'eeeeeeee-0000-0000-0000-000000000005', 'Erin project');
select delete_my_account();
reset role;
select pg_temp.check((select count(*) = 0 from auth.users where id = 'eeeeeeee-0000-0000-0000-000000000005'), 'account deleted');
select pg_temp.check((select count(*) = 0 from projects where id = '11111111-0000-0000-0000-0000000000e1'), 'their projects deleted with it');
select pg_temp.check((select count(*) from projects) = (select n from others) and (select n from others) > 0, 'other people''s projects untouched');


-- ── publishing, Explore and favourites ──
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', false);
insert into projects (id, owner_id, name, description) values ('11111111-0000-0000-0000-0000000000f1', 'aaaaaaaa-0000-0000-0000-000000000001', 'Zarvic', 'A desert language');
select save_workspace('11111111-0000-0000-0000-0000000000f1', '{"v":2,"langs":[{"name":"Old Zarvic","note":"Desert speech","words":[{"proto":"ka"}],"cfg":{"items":[{"t":"r"},{"t":"s"}]}}]}', 0);
select pg_temp.check((select published_at is null from projects where id = '11111111-0000-0000-0000-0000000000f1'), 'not published yet');
select pg_temp.check((select count(*) = 0 from explore_projects('zarvic')), 'unpublished projects are not listed');
update projects set visibility = 'public' where id = '11111111-0000-0000-0000-0000000000f1';
select pg_temp.check((select published_at is not null from projects where id = '11111111-0000-0000-0000-0000000000f1'), 'publishing sets the date');
reset role;
set role anon;
select set_config('request.jwt.claim.sub', '', false);
select pg_temp.check((select count(*) = 1 from explore_projects('desert')), 'anyone finds it by description');
select pg_temp.check((select count(*) = 1 from explore_projects('old zar')), 'and by language name');
select pg_temp.check((select words = 1 and favorites = 0 and not favorited from explore_projects('zarvic')), 'listing shows counts');
select pg_temp.check((select (explore_project('11111111-0000-0000-0000-0000000000f1')->'languages'->0->>'rules')::int = 1), 'detail counts rules');
select pg_temp.check((select data is not null from workspaces where project_id = '11111111-0000-0000-0000-0000000000f1'), 'anyone can read a published workspace');
select pg_temp.check((select explore_project('11111111-0000-0000-0000-0000000000d1') is null), 'no detail for a private project');
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', 'cccccccc-0000-0000-0000-000000000003', false);
insert into project_favorites (user_id, project_id) values ('cccccccc-0000-0000-0000-000000000003', '11111111-0000-0000-0000-0000000000f1');
select pg_temp.check((select favorites = 1 and favorited from explore_projects('zarvic')), 'favourite counted and marked');
select pg_temp.check((select count(*) = 1 from explore_projects('', 'popular', 30, 0, true)), 'favourites list');
select pg_temp.expect_denied($$insert into project_favorites (user_id, project_id) values ('cccccccc-0000-0000-0000-000000000003', '11111111-0000-0000-0000-0000000000d1')$$, 'cannot favourite a private project');
select pg_temp.expect_denied($$insert into project_favorites (user_id, project_id) values ('bbbbbbbb-0000-0000-0000-000000000002', '11111111-0000-0000-0000-0000000000f1')$$, 'cannot favourite for someone else');
update projects set visibility = 'private' where id = '11111111-0000-0000-0000-0000000000f1';
select pg_temp.check((select count(*) = 1 from explore_projects('zarvic')), 'only the owner can unpublish');
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', false);
update projects set visibility = 'private' where id = '11111111-0000-0000-0000-0000000000f1';
select pg_temp.check((select published_at is null from projects where id = '11111111-0000-0000-0000-0000000000f1'), 'unpublishing clears the date');
select set_config('request.jwt.claim.sub', 'cccccccc-0000-0000-0000-000000000003', false);
select pg_temp.check((select count(*) = 0 from explore_projects('zarvic')), 'unpublished project leaves Explore');
reset role;

-- ── Trash and version history ──
set role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', false);
insert into projects (id, owner_id, name, visibility) values ('11111111-0000-0000-0000-0000000000e1', 'aaaaaaaa-0000-0000-0000-000000000001', 'Trashlang', 'public');
select save_workspace('11111111-0000-0000-0000-0000000000e1', '{"v":2,"langs":[{"name":"Trashic","words":[{"proto":"ta"}]}]}', 0);
insert into project_members values ('11111111-0000-0000-0000-0000000000e1', 'bbbbbbbb-0000-0000-0000-000000000002', 'editor');
-- version history: a save keeps what it replaces, at most one autosave per 15 minutes
select save_workspace('11111111-0000-0000-0000-0000000000e1', '{"v":2,"langs":[{"name":"Trashic","words":[{"proto":"ta"},{"proto":"ka"}]}]}', 1);
select save_workspace('11111111-0000-0000-0000-0000000000e1', '{"v":2,"langs":[{"name":"Trashic","words":[]}]}', 2);
select pg_temp.check((select count(*) = 1 from workspace_snapshot_list('11111111-0000-0000-0000-0000000000e1')), 'one autosave snapshot within 15 minutes');
select pg_temp.check((select words = 1 and version = 1 from workspace_snapshot_list('11111111-0000-0000-0000-0000000000e1')), 'snapshot holds the replaced content');
select save_workspace('11111111-0000-0000-0000-0000000000e1', '{"v":2,"langs":[]}', 1, true);
select pg_temp.check((select count(*) = 2 from workspace_snapshot_list('11111111-0000-0000-0000-0000000000e1')), 'an overwrite is always kept');
select pg_temp.check((select reason = 'overwrite' from workspace_snapshot_list('11111111-0000-0000-0000-0000000000e1') limit 1), 'marked as an overwrite');
select pg_temp.check(restore_workspace_snapshot('11111111-0000-0000-0000-0000000000e1', (select id from workspace_snapshot_list('11111111-0000-0000-0000-0000000000e1') order by id limit 1)) = 5, 'restore makes a new version');
select pg_temp.check((select jsonb_array_length(data->'langs'->0->'words') = 1 from workspaces where project_id = '11111111-0000-0000-0000-0000000000e1'), 'restored content is back');
select pg_temp.check((select count(*) = 3 from workspace_snapshot_list('11111111-0000-0000-0000-0000000000e1')), 'the restore can itself be undone');
select pg_temp.expect_denied($$insert into workspace_snapshots (project_id, data, version, saved_at) values ('11111111-0000-0000-0000-0000000000e1', '{}', 1, now())$$, 'nobody writes snapshots directly');
select set_config('request.jwt.claim.sub', 'cccccccc-0000-0000-0000-000000000003', false);
select pg_temp.check((select count(*) = 0 from workspace_snapshot_list('11111111-0000-0000-0000-0000000000e1')), 'strangers see no history');
select pg_temp.expect_denied($$select restore_workspace_snapshot('11111111-0000-0000-0000-0000000000e1', 1)$$, 'strangers cannot restore');
-- trash
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-000000000002', false);
select pg_temp.expect_denied($$select trash_project('11111111-0000-0000-0000-0000000000e1')$$, 'an editor cannot delete the project');
select pg_temp.expect_denied($$update projects set deleted_at = now() where id = '11111111-0000-0000-0000-0000000000e1'$$, 'nor by setting the column');
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', false);
select trash_project('11111111-0000-0000-0000-0000000000e1');
select pg_temp.check((select deleted_at is not null from projects where id = '11111111-0000-0000-0000-0000000000e1'), 'owner moves it to the Trash');
select pg_temp.check((select count(*) = 0 from explore_projects('trashlang')), 'trashed project leaves Explore');
select pg_temp.expect_denied($$select save_workspace('11111111-0000-0000-0000-0000000000e1', '{"v":2,"langs":[]}', 5)$$, 'nobody edits a trashed project');
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-000000000002', false);
select pg_temp.check((select count(*) = 0 from projects where id = '11111111-0000-0000-0000-0000000000e1'), 'members no longer see it');
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', false);
select pg_temp.check((select purge_trash() = 0), 'recent trash is not purged');
select restore_project('11111111-0000-0000-0000-0000000000e1');
select pg_temp.check((select deleted_at is null from projects where id = '11111111-0000-0000-0000-0000000000e1'), 'restored');
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-000000000002', false);
select pg_temp.check((select count(*) = 1 from projects where id = '11111111-0000-0000-0000-0000000000e1'), 'members see it again');
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', false);
reset role;
update projects set deleted_at = now() - interval '31 days' where id = '11111111-0000-0000-0000-0000000000e1';
set role authenticated;
select pg_temp.check((select purge_trash() = 1), 'old trash is purged');
select pg_temp.check((select count(*) = 0 from workspace_snapshots where project_id = '11111111-0000-0000-0000-0000000000e1'), 'with its history');
reset role;

-- ── search across your own projects ──
set role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', false);
insert into projects (id, owner_id, name) values ('11111111-0000-0000-0000-0000000000a9', 'aaaaaaaa-0000-0000-0000-000000000001', 'Searchable');
select save_workspace('11111111-0000-0000-0000-0000000000a9', '{"v":2,"langs":[{"id":"qel","name":"Qelish","note":"river tongue","words":[{"uid":"w1","proto":"tamu","gloss":"river"},{"uid":"w2","proto":"kiri","gloss":"stone","f":{"Class":"VII agreement"}}],"cfg":{"items":[{"t":"r","text":"p > b / V_V","on":true},{"t":"s","name":"Old"},{"t":"r","text":"t > s / _i","on":false},{"t":"r","text":"k > x / _river","on":true}]},"grammar":[{"id":"g1","title":"Rivers","body":"The word [[tamu]] means river."}]}]}', 0);
select pg_temp.check((select count(*) = 4 from search_my_content('river')), 'finds language, entry, rule and grammar');
select pg_temp.check((select label = 'tamu' and item = 'qel.mw1' from search_my_content('river') where kind = 'entry'), 'entry carries its studio id');
select pg_temp.check((select item = '2' from search_my_content('river') where kind = 'rule'), 'rule number counts enabled rules only');
select pg_temp.check((select count(*) = 1 from search_my_content('VII agreement')), 'custom field values are searched');
select pg_temp.check((select count(*) = 0 from search_my_content('r')), 'one letter finds nothing');
select set_config('request.jwt.claim.sub', 'cccccccc-0000-0000-0000-000000000003', false);
select pg_temp.check((select count(*) = 0 from search_my_content('river')), 'nobody else finds it');
reset role;

-- ── home dashboard: archive, activity, notes, summaries, invitations ──
set role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', false);
insert into projects (id, owner_id, name) values ('11111111-0000-0000-0000-00000000dab1', 'aaaaaaaa-0000-0000-0000-000000000001', 'Dash');
insert into project_members (project_id, user_id, role) values
  ('11111111-0000-0000-0000-00000000dab1', 'bbbbbbbb-0000-0000-0000-000000000002', 'editor'),
  ('11111111-0000-0000-0000-00000000dab1', 'dddddddd-0000-0000-0000-000000000004', 'viewer');
select save_workspace('11111111-0000-0000-0000-00000000dab1', '{"v":2,"families":[{"id":"f1","name":"Examplic"}],"learn":{"streak":3,"last":"2026-12-14","done":{"ex:l1":{"best":90,"n":1}}},"langs":[{"id":"ex","name":"Examplish","native":"Eksamplis","kind":"Constructed language","script":"Latin","fam":"f1","words":[{"uid":"1","proto":"ta"},{"uid":"2","proto":"ki"}],"cfg":{"classes":"V = a i","items":[{"t":"s","name":"Old"},{"t":"r","text":"t > d"}]},"grammar":[{"id":"g1","title":"Nouns","body":""}],"paradigms":[],"lessons":[{"id":"l1","title":"Basics","items":[]},{"id":"l2","title":"More","items":[]}]},{"id":"lo","name":"Low Examplish","parent":{"id":"ex","rule":1},"words":[],"cfg":{"items":[]}}]}', 0);
select pg_temp.check((select count(*) = 2 from my_language_summaries() where project_id = '11111111-0000-0000-0000-00000000dab1'), 'one summary row per language');
select pg_temp.check((select native = 'Eksamplis' and kind = 'Constructed language' and script = 'Latin' and family = 'Examplic' and entries = 2 and rules = 1 and stages = 1 and grammar = 1 and lessons = 2 and phonology
  from my_language_summaries() where lang_id = 'ex'), 'summary carries metadata and sizes');
select pg_temp.check((select parent = 'Examplish' and family is null and not phonology and native is null from my_language_summaries() where lang_id = 'lo'), 'missing metadata comes back empty, parent resolved');
select pg_temp.check((select (learn->>'streak')::int = 3 and jsonb_array_length(courses) = 1 and jsonb_array_length(courses->0->'lessons') = 2 from my_learning() where project_id = '11111111-0000-0000-0000-00000000dab1'), 'learning summary');
-- activity: recorded by editors, merged within 20 minutes, readable by members
select pg_temp.check(record_activity('11111111-0000-0000-0000-00000000dab1', '[{"kind":"entry.add","lang":"ex","langName":"Examplish","n":2,"sample":["ta","ki"],"target":"#/e/ex.m2","area":"#/dict?lang=ex"}]') = 1, 'activity recorded');
select record_activity('11111111-0000-0000-0000-00000000dab1', '[{"kind":"entry.add","lang":"ex","langName":"Examplish","n":1,"sample":["mu","ta"]},{"kind":"bad kind","n":1},{"kind":"rule.edit","lang":"ex","n":"x"}]');
select pg_temp.check((select count(*) = 2 from activity where project_id = '11111111-0000-0000-0000-00000000dab1' and detail is not null), 'same kind merged, malformed skipped');
select pg_temp.check((select (detail->>'n')::int = 3 and detail->'sample' = '["mu","ta","ki"]'::jsonb from activity where project_id = '11111111-0000-0000-0000-00000000dab1' and action = 'entry.add'), 'merged count and newest names first');
select pg_temp.check((select (detail->>'n')::int = 1 from activity where project_id = '11111111-0000-0000-0000-00000000dab1' and action = 'rule.edit'), 'non-numeric count defaults to 1');
select set_config('request.jwt.claim.sub', 'dddddddd-0000-0000-0000-000000000004', false);
select pg_temp.check(record_activity('11111111-0000-0000-0000-00000000dab1', '[{"kind":"entry.add","n":1}]') = 0, 'viewers cannot record activity');
select pg_temp.check((select count(*) = 2 from my_activity() where project_id = '11111111-0000-0000-0000-00000000dab1'), 'members read the activity');
select pg_temp.expect_denied($$insert into activity (project_id, action) values ('11111111-0000-0000-0000-00000000dab1', 'entry.add')$$, 'nobody writes activity directly');
select set_config('request.jwt.claim.sub', 'cccccccc-0000-0000-0000-000000000003', false);
select pg_temp.check((select count(*) = 0 from my_activity() where project_id = '11111111-0000-0000-0000-00000000dab1') and (select count(*) = 0 from my_language_summaries() where project_id = '11111111-0000-0000-0000-00000000dab1'), 'strangers see no activity or languages');
select pg_temp.check(record_activity('11111111-0000-0000-0000-00000000dab1', '[{"kind":"entry.add","n":1}]') = 0, 'strangers cannot record activity');
-- notes are private
insert into user_notes (body) values ('carol''s idea');
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-000000000002', false);
insert into user_notes (body, project_id, lang_id, lang_name) values ('ergative marking for Examplish?', '11111111-0000-0000-0000-00000000dab1', 'ex', 'Examplish');
select pg_temp.check((select count(*) = 1 from user_notes), 'you see only your own notes');
select pg_temp.check((select count(*) = 1 from search_my_content('ergative') where kind = 'note'), 'search finds your notes');
select pg_temp.expect_denied($$insert into user_notes (user_id, body) values ('aaaaaaaa-0000-0000-0000-000000000001', 'forged')$$, 'cannot write notes as someone else');
select pg_temp.expect_denied($$insert into user_notes (body, project_id) values ('x', '11111111-0000-0000-0000-0000000000e1')$$, 'cannot link a note to a project you cannot see');
update user_notes set user_id = 'cccccccc-0000-0000-0000-000000000003' where body like 'carol%';
select set_config('request.jwt.claim.sub', 'cccccccc-0000-0000-0000-000000000003', false);
select pg_temp.check((select count(*) = 1 from user_notes), 'others cannot touch your notes');
-- archive: owner only; archived projects leave the summaries but keep their data
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-000000000002', false);
select pg_temp.expect_denied($$select archive_project('11111111-0000-0000-0000-00000000dab1')$$, 'an editor cannot archive');
select pg_temp.expect_denied($$update projects set archived_at = now() where id = '11111111-0000-0000-0000-00000000dab1'$$, 'nor by editing the row');
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', false);
select archive_project('11111111-0000-0000-0000-00000000dab1');
select pg_temp.check((select count(*) = 0 from my_language_summaries() where project_id = '11111111-0000-0000-0000-00000000dab1'), 'archived projects leave the dashboard');
select pg_temp.check((select count(*) = 1 from workspaces where project_id = '11111111-0000-0000-0000-00000000dab1'), 'archiving keeps the content');
select pg_temp.check(save_workspace('11111111-0000-0000-0000-00000000dab1', '{"v":2,"langs":[]}', 1) = 2, 'archived projects stay editable');
select archive_project('11111111-0000-0000-0000-00000000dab1', false);
select pg_temp.check((select archived_at is null from projects where id = '11111111-0000-0000-0000-00000000dab1'), 'unarchived');
update projects set category = 'Research project' where id = '11111111-0000-0000-0000-00000000dab1';
select pg_temp.expect_denied($$update projects set category = repeat('x', 41) where id = '11111111-0000-0000-0000-00000000dab1'$$, 'category length is limited');
-- invitations addressed to you
insert into project_invitations (project_id, email, role, invited_by) values ('11111111-0000-0000-0000-00000000dab1', 'Carol@Example.com', 'editor', 'aaaaaaaa-0000-0000-0000-000000000001');
select set_config('request.jwt.claim.sub', 'cccccccc-0000-0000-0000-000000000003', false);
select pg_temp.check((select count(*) = 1 and min(project_name) = 'Dash' from my_invitations()), 'you see invitations to your address');
select set_config('request.jwt.claim.sub', 'dddddddd-0000-0000-0000-000000000004', false);
select pg_temp.check((select count(*) = 0 from my_invitations()), 'and nobody else does');
reset role;
