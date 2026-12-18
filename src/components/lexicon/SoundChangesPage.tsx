'use client';
/* The Sound changes page: the rules editor (phonological notation), and derivation of this language's words from a source language. */
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import type { Dict } from '@/lib/lexicon/types';
import { canEdit } from '@/lib/lexicon/types';
import { compileAny, defaultConfig, normalize, type Development, type Runner } from '@/lib/lexicon/sound/engine';
import { earlierRules } from '@/lib/lexicon/sound/phono/convert';
import { deriveEntries, deriveState, listMyLanguages, loadSoundChanges, saveSoundChanges, sourceLegacy, type DeriveSource, type SoundConfig } from '@/lib/lexicon/client';
import { Icon } from '@/components/icons';
import { useDict } from './DictProvider';
import { PageHead } from './LangPages';
import { Confirm, useToast } from './ui';
import { PhonoWorkspace } from './PhonoWorkspace';

/* ═════════════════════════ Sound changes and historical development ═════════════════════════ */

export function SoundChangesPage({ dict }: { dict: Dict }) {
  const { langId, reload } = useDict();
  const toast = useToast();
  const editable = canEdit(dict.role);
  const [loaded, setLoaded] = useState(false);
  const [cfg, setCfg] = useState<SoundConfig>(defaultConfig());
  const [saved, setSaved] = useState('');
  const [source, setSource] = useState<string | null>(dict.language.parent_id ?? null);
  const [savedSource, setSavedSource] = useState<string | null>(null);
  const [earlier, setEarlier] = useState<{ kind: 'simple' | 'advanced' | 'list'; text: string } | null>(null);
  const [langs, setLangs] = useState<{ id: string; name: string; project_id: string | null; project_name: string | null; role: string | null }[]>([]);
  const [replace, setReplace] = useState<{ text: string; why: string } | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const [sc, lg] = await Promise.all([loadSoundChanges(langId), sourceLegacy(langId).catch(() => null)]);
        if (!live) return;
        const raw = sc?.config ?? null;
        // rules written in an earlier notation stay stored with the language; the editor offers to carry them over
        const c = { ...normalize(raw), mode: 'phono' as const };
        setCfg(c); setSaved(JSON.stringify(c));
        const src = sc ? sc.source_id : dict.language.parent_id ?? null;
        setSource(src); setSavedSource(sc ? sc.source_id : null);
        const lc = lg?.legacy?.cfg as Partial<SoundConfig> | undefined;
        setEarlier(raw ? earlierRules(raw) : lc && Array.isArray(lc.items) && lc.items.length ? earlierRules({ ...lc, mode: 'studio' }) : null);
      } catch (e) { toast({ kind: 'error', text: (e as Error).message }); }
      setLoaded(true);
    })();
    listMyLanguages().then(l => { if (live) setLangs(l); }).catch(() => undefined);
    return () => { live = false; };
  }, [langId]); // eslint-disable-line react-hooks/exhaustive-deps

  // the derivation preview runs every source word: let it wait until typing pauses
  const [settled, setSettled] = useState(cfg);
  useEffect(() => { const t = setTimeout(() => setSettled(cfg), 700); return () => clearTimeout(t); }, [cfg]);
  const deriveRunner = useMemo(() => compileAny(settled).runner, [settled]);
  const dirty = JSON.stringify(cfg) !== saved || source !== savedSource;
  const put = (p: Partial<SoundConfig>) => setCfg(c => ({ ...c, ...p }));

  async function save() {
    try { await saveSoundChanges(langId, source, cfg); setSaved(JSON.stringify(cfg)); setSavedSource(source); toast({ kind: 'ok', text: 'Sound changes saved.' }); }
    catch (e) { toast({ kind: 'error', text: (e as Error).message }); }
  }
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && editable) { e.preventDefault(); void save(); } };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });

  /** replaces the rules in the editor, asking first if there are rules to lose */
  const replaceCode = (t: string, why: string) => {
    if ((cfg.code ?? '').trim() && cfg.code !== t) setReplace({ text: t, why });
    else put({ code: t });
  };
  async function openFile(f: File) {
    if (f.size > 2_000_000) { toast({ kind: 'error', text: 'That file is larger than 2 MB.' }); return; }
    replaceCode(await f.text(), `the contents of ${f.name}`);
  }
  function download() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([cfg.code ?? ''], { type: 'text/plain;charset=utf-8' }));
    a.download = `${(dict.language.name || 'sound-changes').replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'sound-changes'} sound changes.txt`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // a source can be any language in the same project, or (for the owner) any other language they own: the same rule derivation checks
  const own = dict.role === 'owner';
  const candidates = langs.filter(l => l.id !== langId && ((!!dict.language.project_id && l.project_id === dict.language.project_id) || (own && l.role === 'owner') || l.id === source || l.id === dict.language.parent_id));
  const groups = [...new Set(candidates.map(l => l.project_name ?? ''))].sort((a, b) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b)));
  const listed = (id: string | null) => !!id && candidates.some(l => l.id === id);
  if (!loaded) return <div className="lx-state" aria-busy="true"><span className="lx-spinner" aria-hidden />Loading…</div>;
  const showEarlier = earlier && editable && !(cfg.code ?? '').includes(earlier.text.split('\n')[0]);
  return (
    <div className="lx-page lx-scpage">
      <PageHead dict={dict} title="Sound changes" lede="The regular changes that turn words of an earlier language into this one. Write them in the editor, test them on any words, then derive this dictionary’s inherited words from the source language.">
        {editable && <button type="button" className="w-btn primary" onClick={save} disabled={!dirty}>{dirty ? 'Save' : 'Saved'}</button>}
      </PageHead>

      <section className="lx-block lx-scsource">
        <div className="lx-row">
          <label className="w-label lx-inline">Source language
            <select className="w-select" value={source ?? ''} onChange={e => setSource(e.target.value || null)} disabled={!editable} aria-label="Source language">
              <option value="">None chosen</option>
              {groups.map(g => (
                <optgroup key={g || '-'} label={g || 'No project'}>
                  {candidates.filter(l => (l.project_name ?? '') === g).map(l => <option key={l.id} value={l.id}>{l.name}{l.id === dict.language.parent_id ? ' (parent)' : ''}</option>)}
                </optgroup>
              ))}
              {source && !listed(source) && <option value={source}>{source === dict.language.parent_id ? dict.language.parent_name ?? 'Parent language' : 'The current source'}</option>}
            </select>
          </label>
          {dict.language.parent_id && source !== dict.language.parent_id && <button type="button" className="d-linkbtn" onClick={() => setSource(dict.language.parent_id)}>Use the parent language ({dict.language.parent_name})</button>}
          <span className="lx-hint">Words are derived from the headwords of the source: a language in the same project{own ? ', or any other language you own' : ''}.</span>
        </div>
      </section>

      {showEarlier && (
        <div className="ws-banner"><div className="ws-banner-h"><Icon name="import" /><div>
          <b>This language has sound changes written before the current notation</b>
          <p>{earlier!.kind === 'advanced' ? 'They can’t be converted automatically; carrying them over adds them to the editor as comments to rewrite.' : 'Carrying them over writes them into the editor in the current notation, with anything that needs rewriting marked.'} The earlier rules stay stored with the language either way.</p></div>
          <button type="button" className="w-btn sm primary" onClick={() => replaceCode(((cfg.code ?? '').trim() ? (cfg.code ?? '').trimEnd() + '\n\n' : '') + earlier!.text, 'your current rules followed by the earlier ones')}>Carry them over</button></div></div>
      )}

      <PhonoWorkspace code={cfg.code ?? ''} tests={cfg.tests ?? ''} onCode={v => put({ code: v })} onTests={v => put({ tests: v })} editable={editable}
        head={<>
          <h2 className="ph-title">Rules</h2>
          {editable && <label className="w-btn sm" title="Open a rule file"><Icon name="import" />Open<input type="file" accept=".txt,text/plain" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void openFile(f); }} /></label>}
          <button type="button" className="w-btn sm" onClick={download} disabled={!(cfg.code ?? '').trim()} title="Download the rules as a text file"><Icon name="export" />Download</button>
        </>} />

      {source && deriveRunner && <Derive dict={dict} source={source} runner={deriveRunner} dirty={dirty} editable={editable} onDone={reload} />}
      {source && !deriveRunner && <p className="lx-hint">Fix the errors in the rules to preview derived words.</p>}
      {!source && <p className="lx-hint">Choose a source language to derive words.</p>}
      {replace && <Confirm title="Replace the rules in the editor?" action="Replace" danger={false} onClose={() => setReplace(null)}
        body={<p>The rules in the editor are replaced by {replace.why}. Nothing is saved until you press Save; until then, reloading the page brings the saved rules back.</p>}
        onConfirm={() => { put({ code: replace.text }); setReplace(null); }} />}
    </div>
  );
}

function Derive({ dict, source, runner, dirty, editable, onDone }: { dict: Dict; source: string; runner: Runner; dirty: boolean; editable: boolean; onDone: () => Promise<void> | void }) {
  const { langId } = useDict();
  const toast = useToast();
  const [state, setState] = useState<DeriveSource[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [show, setShow] = useState<'new' | 'changed' | 'same' | 'all'>('new');
  const [busy, setBusy] = useState<{ done: number; total: number } | null>(null);
  const [confirmUpd, setConfirmUpd] = useState(false);
  const load = () => deriveState(langId, source).then(setState, e => setErr((e as Error).message));
  useEffect(() => { setState(null); setErr(null); void load(); }, [source]); // eslint-disable-line react-hooks/exhaustive-deps
  const rows = useMemo(() => (state ?? []).map(s => {
    let d: Development | null = null;
    try { d = runner.develop(s.headword); } catch { d = null; }
    const kind = !s.child ? 'new' : d && s.child.headword !== d.headword ? 'changed' : 'same';
    return { s, d, kind } as const;
  }), [state, runner]);
  if (err) return <p className="w-alert" role="alert">{err}</p>;
  if (!state) return <div className="lx-state" aria-busy="true"><span className="lx-spinner" aria-hidden />Reading the source language…</div>;
  const counts = { new: rows.filter(r => r.kind === 'new').length, changed: rows.filter(r => r.kind === 'changed').length, same: rows.filter(r => r.kind === 'same').length };
  const shown = rows.filter(r => show === 'all' || r.kind === show);

  async function run(kind: 'new' | 'changed') {
    const list = rows.filter(r => r.kind === kind && r.d && r.d.headword);
    const B = 200; setBusy({ done: 0, total: list.length });
    const sum = { created: 0, updated: 0, skipped: 0 };
    try {
      for (let i = 0; i < list.length; i += B) {
        const res = await deriveEntries(langId, list.slice(i, i + B).map(r => ({ parent: r.s.id, headword: r.d!.headword, ipa: r.d!.ipa || null, forms: r.d!.forms, steps: r.d!.steps.join('\n'), update: kind === 'changed' })));
        sum.created += res.created; sum.updated += res.updated; sum.skipped += res.skipped;
        setBusy({ done: Math.min(list.length, i + B), total: list.length });
      }
      toast({ kind: 'ok', text: kind === 'new' ? `Derived ${sum.created.toLocaleString()} new entries.` : `Updated ${sum.updated.toLocaleString()} entries.` });
      await onDone(); await load();
    } catch (e) { toast({ kind: 'error', text: `${(e as Error).message} Entries before the failing batch were saved.` }); }
    setBusy(null);
  }
  return (
    <section className="lx-block">
      <h2>Derive from {state.length.toLocaleString()} source {state.length === 1 ? 'word' : 'words'}</h2>
      {dirty && <p className="lx-dirty">The preview uses your unsaved rules. Save them first so the rules and the derived words match.</p>}
      <div className="w-seg" role="group" aria-label="Show">
        <button type="button" aria-pressed={show === 'new'} onClick={() => setShow('new')}>Not derived yet ({counts.new})</button>
        <button type="button" aria-pressed={show === 'changed'} onClick={() => setShow('changed')}>Would change ({counts.changed})</button>
        <button type="button" aria-pressed={show === 'same'} onClick={() => setShow('same')}>Up to date ({counts.same})</button>
        <button type="button" aria-pressed={show === 'all'} onClick={() => setShow('all')}>All</button>
      </div>
      {editable && <div className="lx-row lx-derive-acts">
        <button type="button" className="w-btn primary" disabled={!!busy || !counts.new || dirty} onClick={() => run('new')}>{busy ? `Working… ${busy.done}/${busy.total}` : `Create ${counts.new.toLocaleString()} new ${counts.new === 1 ? 'entry' : 'entries'}`}</button>
        {counts.changed > 0 && <button type="button" className="w-btn" disabled={!!busy || dirty} onClick={() => setConfirmUpd(true)}>Update {counts.changed.toLocaleString()} changed</button>}
      </div>}
      {shown.length === 0 ? <p className="lx-hint">Nothing here.</p> : (
        <div className="d-table-wrap lx-preview">
          <table className="d-table">
            <thead><tr><th>Source</th><th>Meaning</th><th>Derived</th><th>IPA</th><th>Now in the dictionary</th><th>Changes</th></tr></thead>
            <tbody>{shown.slice(0, 300).map(({ s, d, kind }) => (
              <tr key={s.id} className={kind === 'changed' ? 'lx-warnrow' : ''}>
                <td className="lx-serif">{s.headword}</td><td className="d-dim">{s.gloss}</td>
                <td><b className="lx-serif">{d?.headword ?? '—'}</b></td><td className="lx-ipa">{d?.ipa}</td>
                <td>{s.child ? <Link href={`/l/${langId}/entry/${s.child.id}`} className="lx-serif">{s.child.headword}</Link> : <span className="d-dim">—</span>}</td>
                <td className="d-dim lx-stepcell">{d?.steps.length ? `${d.steps.length} ${d.steps.length === 1 ? 'change' : 'changes'}` : 'none'}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {shown.length > 300 && <p className="lx-hint">The first 300 of {shown.length.toLocaleString()} are listed; all of them are derived.</p>}
      <p className="lx-hint">New entries copy the source word’s meanings and part of speech, start as drafts, record their earlier forms and changes in Etymology, and are linked “Inherited from” the source word. Updating changes only the headword, the first IPA and the etymology of entries derived before; definitions and everything else you edited stay.</p>
      {confirmUpd && <Confirm title={`Update ${counts.changed} derived entries?`} action="Update entries" onClose={() => setConfirmUpd(false)}
        body={<p>Their headwords, first IPA and etymology are replaced by the result of the current rules. Each change is kept in the entry’s history and can be restored.</p>}
        onConfirm={async () => { setConfirmUpd(false); await run('changed'); }} />}
    </section>
  );
}
