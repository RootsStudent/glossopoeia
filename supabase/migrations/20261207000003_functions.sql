-- Glossopoeia — server-side operations (RPC)
-- Functions that touch linguistic data run as SECURITY INVOKER so row-level
-- security still applies; only sharing/XP helpers need elevated rights.

-- ───────────────────────── sharing ─────────────────────────
create or replace function accept_invitation(p_token text) returns uuid
language plpgsql security definer set search_path = public as $$
declare inv project_invitations; uemail text;
begin
  if auth.uid() is null then raise exception 'sign in required' using errcode = '42501'; end if;
  select * into inv from project_invitations where token = p_token for update;
  if inv.id is null or inv.accepted_at is not null or inv.expires_at < now() then
    raise exception 'invitation is invalid or has expired' using errcode = 'P0002';
  end if;
  select email into uemail from auth.users where id = auth.uid();
  if inv.email is not null and lower(inv.email::text) <> lower(uemail) then
    raise exception 'this invitation was sent to a different email address' using errcode = '42501';
  end if;
  insert into project_members (project_id, user_id, role) values (inv.project_id, auth.uid(), inv.role)
  on conflict (project_id, user_id) do update set role = greatest(project_members.role, excluded.role);
  update project_invitations set accepted_by = auth.uid(), accepted_at = now() where id = inv.id;
  return inv.project_id;
end $$;

create or replace function join_project_by_link(p_share_token text) returns uuid
language plpgsql security definer set search_path = public as $$
declare pid uuid;
begin
  if auth.uid() is null then raise exception 'sign in required' using errcode = '42501'; end if;
  select id into pid from projects where share_token = p_share_token and visibility in ('link', 'public');
  if pid is null then raise exception 'link is invalid or sharing is off' using errcode = 'P0002'; end if;
  if not exists (select 1 from projects where id = pid and owner_id = auth.uid()) then
    insert into project_members (project_id, user_id, role) values (pid, auth.uid(), 'viewer')
    on conflict do nothing;
  end if;
  return pid;
end $$;

-- ───────────────────────── sound change commit / undo ─────────────────────────
-- The rule engine runs in TypeScript (shared by preview and commit). This
-- function stores its output atomically: one word_form per entry at the
-- sequence's target stage, plus the full derivation trace. Locked (manually
-- edited) forms are never touched. Prior forms are kept for undo.
--
-- p_words:     [{entry_id, form, steps:[{change_id, rule, before, after}]}]
-- p_paradigms: [{paradigm_form_id, form, steps:[…]}]   (source forms at from_stage)
create or replace function commit_sound_change_run(
  p_sequence_id uuid, p_rules jsonb, p_words jsonb default '[]', p_paradigms jsonb default '[]'
) returns jsonb
language plpgsql security invoker set search_path = public as $$
declare
  seq sound_change_sequences; v_run uuid; w jsonb; s jsonb; i int;
  prev word_forms; wf_id uuid; pf paradigm_forms; prevp paradigm_forms; pf_id uuid;
  v_undo jsonb := '[]'; n_written int := 0; n_locked int := 0;
begin
  select * into seq from sound_change_sequences where id = p_sequence_id;
  if seq.id is null then raise exception 'sequence not found' using errcode = 'P0002'; end if;
  if not can_edit(seq.project_id) then raise exception 'not allowed' using errcode = '42501'; end if;
  if seq.to_stage_id is null then raise exception 'sequence has no target stage' using errcode = '22023'; end if;

  insert into sound_change_runs (sequence_id, project_id, run_by, scope, rules_snapshot)
  values (seq.id, seq.project_id, auth.uid(),
          jsonb_build_object('words', jsonb_array_length(p_words), 'paradigm_forms', jsonb_array_length(p_paradigms)),
          p_rules)
  returning id into v_run;

  for w in select * from jsonb_array_elements(p_words) loop
    select * into prev from word_forms where entry_id = (w->>'entry_id')::uuid and stage_id = seq.to_stage_id for update;
    if prev.id is not null and prev.is_locked then n_locked := n_locked + 1; continue; end if;
    v_undo := v_undo || jsonb_build_object('t', 'word', 'entry_id', w->>'entry_id', 'prev', case when prev.id is null then null else to_jsonb(prev) end);
    insert into word_forms (entry_id, stage_id, project_id, form, source, run_id)
    values ((w->>'entry_id')::uuid, seq.to_stage_id, seq.project_id, w->>'form', 'sound_change', v_run)
    on conflict (entry_id, stage_id) do update
      set form = excluded.form, source = 'sound_change', run_id = excluded.run_id, spelling = null
    returning id into wf_id;
    delete from derivation_steps where word_form_id = wf_id;
    i := 0;
    for s in select * from jsonb_array_elements(coalesce(w->'steps', '[]')) loop
      insert into derivation_steps (run_id, project_id, word_form_id, change_id, position, rule, before, after)
      values (v_run, seq.project_id, wf_id, nullif(s->>'change_id','')::uuid, i, s->>'rule', s->>'before', s->>'after');
      i := i + 1;
    end loop;
    n_written := n_written + 1;
  end loop;

  for w in select * from jsonb_array_elements(p_paradigms) loop
    select * into pf from paradigm_forms where id = (w->>'paradigm_form_id')::uuid;
    if pf.id is null then continue; end if;
    select * into prevp from paradigm_forms
      where paradigm_id = pf.paradigm_id and row_slot_id = pf.row_slot_id
        and col_slot_id is not distinct from pf.col_slot_id and stage_id = seq.to_stage_id for update;
    if prevp.id is not null and prevp.is_locked then n_locked := n_locked + 1; continue; end if;
    v_undo := v_undo || jsonb_build_object('t', 'paradigm', 'source_id', pf.id, 'prev', case when prevp.id is null then null else to_jsonb(prevp) end);
    if prevp.id is null then
      insert into paradigm_forms (paradigm_id, project_id, row_slot_id, col_slot_id, stage_id, form, source, run_id, is_irregular)
      values (pf.paradigm_id, pf.project_id, pf.row_slot_id, pf.col_slot_id, seq.to_stage_id, w->>'form', 'sound_change', v_run, pf.is_irregular)
      returning id into pf_id;
    else
      update paradigm_forms set form = w->>'form', source = 'sound_change', run_id = v_run, spelling = null
      where id = prevp.id returning id into pf_id;
    end if;
    delete from derivation_steps where paradigm_form_id = pf_id;
    i := 0;
    for s in select * from jsonb_array_elements(coalesce(w->'steps', '[]')) loop
      insert into derivation_steps (run_id, project_id, paradigm_form_id, change_id, position, rule, before, after)
      values (v_run, seq.project_id, pf_id, nullif(s->>'change_id','')::uuid, i, s->>'rule', s->>'before', s->>'after');
      i := i + 1;
    end loop;
    n_written := n_written + 1;
  end loop;

  update sound_change_runs set undo = v_undo where id = v_run;
  return jsonb_build_object('run_id', v_run, 'written', n_written, 'skipped_locked', n_locked);
end $$;

-- Restores every form a run replaced. Only the most recent un-reverted run of a
-- sequence can be undone, so later runs never see stale state.
create or replace function revert_sound_change_run(p_run_id uuid) returns int
language plpgsql security invoker set search_path = public as $$
declare r sound_change_runs; seq sound_change_sequences; u jsonb; prev jsonb; n int := 0; src paradigm_forms;
begin
  select * into r from sound_change_runs where id = p_run_id for update;
  if r.id is null or r.reverted_at is not null then raise exception 'run not found or already undone' using errcode = 'P0002'; end if;
  if not can_edit(r.project_id) then raise exception 'not allowed' using errcode = '42501'; end if;
  if exists (select 1 from sound_change_runs where sequence_id = r.sequence_id and reverted_at is null and created_at > r.created_at) then
    raise exception 'undo later runs of this sequence first' using errcode = '55000';
  end if;
  select * into seq from sound_change_sequences where id = r.sequence_id;

  for u in select * from jsonb_array_elements(r.undo) loop
    prev := u->'prev';
    if u->>'t' = 'word' then
      if prev is null or jsonb_typeof(prev) = 'null' or prev->>'id' is null then
        delete from word_forms where entry_id = (u->>'entry_id')::uuid and stage_id = seq.to_stage_id and run_id = r.id;
      else
        update word_forms set form = prev->>'form', spelling = prev->>'spelling', source = (prev->>'source')::form_source,
               run_id = nullif(prev->>'run_id','')::uuid, notes = prev->>'notes'
        where id = (prev->>'id')::uuid;
      end if;
    else
      if prev is null or jsonb_typeof(prev) = 'null' or prev->>'id' is null then
        select * into src from paradigm_forms where id = (u->>'source_id')::uuid;
        delete from paradigm_forms where paradigm_id = src.paradigm_id and row_slot_id = src.row_slot_id
          and col_slot_id is not distinct from src.col_slot_id and stage_id = seq.to_stage_id and run_id = r.id;
      else
        update paradigm_forms set form = prev->>'form', spelling = prev->>'spelling', source = (prev->>'source')::form_source,
               run_id = nullif(prev->>'run_id','')::uuid
        where id = (prev->>'id')::uuid;
      end if;
    end if;
    n := n + 1;
  end loop;
  delete from derivation_steps where run_id = r.id;
  update sound_change_runs set reverted_at = now() where id = r.id;
  return n;
end $$;

-- ───────────────────────── branching ─────────────────────────
-- Creates a daughter language from any historical stage of a language. Copies
-- phonology, grammar categories and every word that has a form at that stage.
-- The parent's data is never modified; each daughter entry points back to its
-- ancestor via ancestor_entry_id, so cognate sets and trees fall out of joins.
create or replace function branch_language(p_stage_id uuid, p_name text, p_kind language_kind default 'language')
returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  st historical_stages; parent languages; new_lang uuid; new_stage uuid; first_stage boolean;
  e record; new_entry uuid; c record; new_cat uuid;
begin
  select * into st from historical_stages where id = p_stage_id;
  if st.id is null then raise exception 'stage not found' using errcode = 'P0002'; end if;
  if not can_edit(st.project_id) then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into parent from languages where id = st.language_id;
  first_stage := not exists (select 1 from historical_stages where language_id = st.language_id and position < st.position);

  insert into languages (project_id, family_id, parent_id, branched_from_stage_id, kind, name, divergence_year,
                         typology, status, created_by)
  values (st.project_id, parent.family_id, parent.id, st.id, p_kind, p_name, st.start_year,
          parent.typology, 'constructed', auth.uid())
  returning id into new_lang;

  insert into historical_stages (language_id, project_id, name, start_year, position, description)
  values (new_lang, st.project_id, 'Early ' || p_name, st.start_year, 0, 'Branched from ' || parent.name || ' · ' || st.name)
  returning id into new_stage;

  insert into phonemes (language_id, project_id, symbol, romanization, kind, features, is_custom, is_marginal, allophones, notes, position)
  select distinct on (symbol) new_lang, st.project_id, symbol, romanization, kind, features, is_custom, is_marginal, allophones, notes, position
  from phonemes where language_id = parent.id and (stage_id is null or stage_id = st.id)
  order by symbol, stage_id nulls last;

  insert into natural_classes (language_id, project_id, label, name, members)
  select new_lang, st.project_id, label, name, members from natural_classes where language_id = parent.id;

  for c in select * from grammar_categories where language_id = parent.id and parent_id is null loop
    insert into grammar_categories (language_id, project_id, name, applies_to, description, position)
    values (new_lang, st.project_id, c.name, c.applies_to, c.description, c.position) returning id into new_cat;
    insert into grammar_values (category_id, project_id, name, abbreviation, description, position)
    select new_cat, st.project_id, name, abbreviation, description, position
    from grammar_values where category_id = c.id and merged_into_id is null;
  end loop;

  for e in
    select en.*, wf.form as wf_form, wf.spelling as wf_spelling, wf.meaning as wf_meaning, wf.source as wf_source
    from entries en
    left join word_forms wf on wf.entry_id = en.id and wf.stage_id = st.id
    where en.language_id = parent.id and (wf.id is not null or first_stage)
  loop
    insert into entries (language_id, project_id, headword, ipa, part_of_speech, grammatical_category, noun_class,
                         origin, ancestor_entry_id, tags, created_by)
    values (new_lang, st.project_id,
            coalesce(e.wf_spelling, e.wf_form, e.headword), coalesce(e.wf_form, e.ipa, e.headword),
            e.part_of_speech, e.grammatical_category, e.noun_class, 'inherited', e.id, e.tags, auth.uid())
    returning id into new_entry;

    insert into senses (entry_id, project_id, position, definition, gloss, part_of_speech)
    select new_entry, st.project_id, position, coalesce(e.wf_meaning, definition), gloss, part_of_speech
    from senses where entry_id = e.id and (stage_id is null or stage_id = st.id);

    insert into word_forms (entry_id, project_id, stage_id, form, spelling, source)
    values (new_entry, st.project_id, new_stage, coalesce(e.wf_form, e.ipa, e.headword), e.wf_spelling,
            coalesce(e.wf_source, case when e.is_reconstructed then 'reconstructed' else 'attested' end::form_source));
  end loop;

  return new_lang;
end $$;

-- ───────────────────────── learning ─────────────────────────
create or replace function award_xp(p_project_id uuid, p_amount int, p_source text) returns int
language plpgsql security definer set search_path = public as $$
declare today int;
begin
  if auth.uid() is null then raise exception 'sign in required' using errcode = '42501'; end if;
  if p_project_id is not null and not can_view(p_project_id) then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_amount < 1 or p_amount > 50 then raise exception 'xp out of range' using errcode = '22023'; end if;
  select coalesce(sum(amount), 0) into today from xp_events where user_id = auth.uid() and created_at > now() - interval '1 day';
  if today > 5000 then raise exception 'daily xp limit reached' using errcode = '54000'; end if;
  insert into xp_events (user_id, project_id, amount, source) values (auth.uid(), p_project_id, p_amount, left(p_source, 60));
  return today + p_amount;
end $$;

create or replace function learner_stats(p_tz text default 'UTC') returns jsonb
language sql stable security definer set search_path = public as $$
  with days as (
    select distinct (created_at at time zone p_tz)::date d from xp_events where user_id = auth.uid()
  ), ranked as (
    select d, d - (row_number() over (order by d))::int as grp from days
  ), runs as (
    select max(d) last_day, count(*) len from ranked group by grp
  )
  select jsonb_build_object(
    'total_xp', (select coalesce(sum(amount),0) from xp_events where user_id = auth.uid()),
    'today_xp', (select coalesce(sum(amount),0) from xp_events where user_id = auth.uid()
                   and (created_at at time zone p_tz)::date = (now() at time zone p_tz)::date),
    'streak', coalesce((select len from runs where last_day >= (now() at time zone p_tz)::date - 1
                         order by last_day desc limit 1), 0),
    'due_cards', (select count(*) from srs_cards where user_id = auth.uid() and due_at <= now()),
    'known_words', (select count(*) from srs_cards where user_id = auth.uid() and state = 'review' and interval_days >= 21)
  )
$$;

create or replace function leaderboard(p_project_id uuid, p_days int default 7)
returns table (user_id uuid, display_name text, avatar_path text, xp bigint)
language sql stable security definer set search_path = public as $$
  select x.user_id, p.display_name, p.avatar_path, sum(x.amount)::bigint
  from xp_events x join profiles p on p.id = x.user_id
  where x.project_id = p_project_id and can_view(p_project_id)
    and x.created_at > now() - make_interval(days => p_days)
  group by x.user_id, p.display_name, p.avatar_path
  order by 4 desc limit 50
$$;

-- ───────────────────────── global search ─────────────────────────
create or replace function global_search(q text, p_project_id uuid default null, p_language_id uuid default null,
                                         p_kinds text[] default null, p_limit int default 40)
returns table (kind text, id uuid, project_id uuid, language_id uuid, title text, subtitle text, score real)
language sql stable security invoker set search_path = public as $$
  with hits as (
    select 'entry' kind, e.id, e.project_id, e.language_id,
           case when e.is_reconstructed then '*' else '' end || e.headword title,
           concat_ws(' · ', nullif(e.ipa,''), e.part_of_speech,
             (select string_agg(definition, '; ' order by position) from senses s where s.entry_id = e.id)) subtitle,
           greatest(similarity(e.headword, q), ts_rank(e.search, plainto_tsquery('simple', q))) score
    from entries e where e.headword % q or e.search @@ plainto_tsquery('simple', q) or e.headword ilike q || '%'
    union all
    select 'sense', s.entry_id, s.project_id, e.language_id, e.headword, s.definition, 0.6
    from senses s join entries e on e.id = s.entry_id where s.definition ilike '%' || q || '%' or s.gloss ilike q
    union all
    select 'historical_form', wf.entry_id, wf.project_id, e.language_id, wf.form,
           e.headword || ' · ' || st.name, greatest(similarity(wf.form, q), 0.3)
    from word_forms wf join entries e on e.id = wf.entry_id join historical_stages st on st.id = wf.stage_id
    where wf.form % q or wf.form ilike '%' || q || '%'
    union all
    select 'proto_form', et.entry_id, et.project_id, e.language_id, et.source_form, 'etymon of ' || e.headword, 0.5
    from etymologies et join entries e on e.id = et.entry_id where et.source_form ilike '%' || ltrim(q, '*') || '%'
    union all
    select 'morpheme', m.id, m.project_id, m.language_id, m.form, concat_ws(' · ', m.gloss, m.meaning), 0.5
    from morphemes m where m.form ilike '%' || q || '%' or m.gloss ilike q or m.meaning ilike '%' || q || '%'
    union all
    select 'sound_change', sc.id, sc.project_id, sq.language_id, coalesce(sc.name, sc.rule), sc.rule, 0.4
    from sound_changes sc join sound_change_sequences sq on sq.id = sc.sequence_id
    where sc.name ilike '%' || q || '%' or sc.rule ilike '%' || q || '%' or sc.description ilike '%' || q || '%'
    union all
    select 'grammar', g.id, g.project_id, g.language_id, g.name, left(g.description, 140), 0.4
    from grammar_categories g where g.name ilike '%' || q || '%' or g.description ilike '%' || q || '%'
    union all
    select 'sentence', s.id, s.project_id, s.language_id, s.text, s.translation, 0.4
    from sentences s where s.text ilike '%' || q || '%' or s.translation ilike '%' || q || '%'
    union all
    select 'note', n.id, n.project_id, n.language_id, n.title, left(n.content_text, 140), 0.3
    from notes n where n.title ilike '%' || q || '%' or n.content_text ilike '%' || q || '%'
    union all
    select 'language', l.id, l.project_id, l.id, l.name, l.kind::text, 0.7
    from languages l where l.name ilike '%' || q || '%' or q = any(l.alt_names) or l.code ilike q
  )
  select * from hits h
  where length(trim(q)) > 0
    and (p_project_id is null or h.project_id = p_project_id)
    and (p_language_id is null or h.language_id = p_language_id)
    and (p_kinds is null or h.kind = any(p_kinds))
  order by score desc, title
  limit p_limit
$$;
