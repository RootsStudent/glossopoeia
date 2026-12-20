'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Dict, Entry, Ety, Example, FieldDef, Form, Morpheme, MorphKind, Relation, Section, Sense } from '@/lib/lexicon/types';
import { MORPH_KINDS, REL_CHOICES, STATUSES, canEdit, emptyEntry, relLabel } from '@/lib/lexicon/types';
import { applyPattern, morphLabel, segmentation } from '@/lib/lexicon/morph';
import { addComment, addRelation, audioUrl, deleteAudioFile, deleteComment, deleteEntries, duplicateEntries, entryComments, findEntries, insertDef, loadEntry, removeAudio, removeRelation, restoreChange, saveEntry, updateComment, uploadAudio, type Comment } from '@/lib/lexicon/client';
import { EntryInflections, spellingFor } from './PolyglotTools';
import { Icon } from '@/components/icons';
import { useDict } from './DictProvider';
import { Confirm, Popover, fmtTime, useToast } from './ui';
import { ENTRY_SECTIONS, EntryView, MORPH_RELS, sectionFilled } from './EntryView';
import { toRow } from './entryRow';


/** An entry's content, for telling whether anything is left to save: list ids, timestamps and empty rows don't count. */
function canon(e: Entry): string {
  const t = (v: string | null | undefined) => (v ?? '').trim();
  return JSON.stringify({
    h: e.headword.trim(), a: e.alt.filter(x => x.trim()), t: t(e.translit), p: e.pos, c: e.cls, s: e.status, n: t(e.notes),
    se: e.senses.filter(x => t(x.definition) || t(x.translation) || t(x.gloss)).map(x => [t(x.definition), t(x.translation), t(x.gloss), t(x.context), t(x.usage)]),
    pr: e.prons.filter(x => t(x.ipa)).map(x => [t(x.ipa), t(x.label)]),
    ex: e.examples.filter(x => t(x.sentence)).map(x => [t(x.sentence), t(x.translation), t(x.gloss), t(x.notes)]),
    tg: [...e.tags].sort(), f: Object.fromEntries(Object.entries(e.fields).filter(([, v]) => v != null && v !== '' && !(Array.isArray(v) && !v.length)).sort()),
    et: e.ety, m: e.morph,
  });
}
/** a key for a row that lasts while the editor is open, whatever happens to its id */
const rk = () => Math.random().toString(36).slice(2, 10);
const keyed = <T extends { _k?: string }>(a: T[]): T[] => a.map(x => (x._k ? x : { ...x, _k: rk() }));
const full = (e: Entry): Entry => ({ ...emptyEntry(), ...e, senses: keyed(e.senses?.length ? e.senses : [{}]), prons: keyed(e.prons ?? []), examples: keyed(e.examples ?? []), ety: e.ety ?? null });

/** After a save, the server's ids for rows that were new, matched to the rows that were sent (empty rows are not stored). */
function withIds<T extends { id?: string }>(cur: T[], sent: T[], fresh: { id?: string }[], keep: (x: T) => boolean): T[] {
  const ids = new Map<T, string>();
  sent.filter(keep).forEach((x, k) => { const id = fresh[k]?.id; if (!x.id && id) ids.set(x, id); });
  return ids.size ? cur.map(x => (ids.has(x) ? { ...x, id: ids.get(x) } : x)) : cur;
}

type SaveState = 'saved' | 'pending' | 'saving' | 'error';

/**
 * An entry: a reading view, and (with ?edit=1) an editor that saves by itself.
 * New entries are made with the quick form; this page opens them for the details.
 */
export function EntryEditor({ dict, entryId }: { dict: Dict; entryId: string }) {
  const { langId, update } = useDict();
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const editable = canEdit(dict.role);
  const editing = editable && params.get('edit') === '1';
  const target = params.get('s');
  const [entry, setEntry] = useState<Entry | null>(null);
  const [savedCanon, setSavedCanon] = useState('');
  const [state, setState] = useState<SaveState>('saved');
  const [err, setErr] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const entryRef = useRef<Entry | null>(null); entryRef.current = entry;
  const savedRef = useRef(''); savedRef.current = savedCanon;
  const inflight = useRef<Promise<boolean> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    setErr(null); setConflict(false);
    try { const e = full(await loadEntry(entryId)); setEntry(e); setSavedCanon(canon(e)); setState('saved'); }
    catch (x) { setErr((x as Error).message); }
  }, [entryId]);
  useEffect(() => { void load(); }, [load]);

  const dirty = !!entry && canon(entry) !== savedCanon;

  /** Saves what is on screen, if anything changed. Resolves to false when it could not be saved. */
  const saveNow = useCallback(async (): Promise<boolean> => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (inflight.current) await inflight.current;
    const snap = entryRef.current;
    if (!snap || canon(snap) === savedRef.current) { setState(s => (s === 'error' ? s : 'saved')); return true; }
    if (!snap.headword.trim()) { setState('error'); setErr('An entry needs a headword: type one to save the other changes.'); return false; }
    const run = (async () => {
      setState('saving');
      try {
        const r = await saveEntry(langId, { ...snap, base: snap.updated_at });
        const fresh = r.unchanged ? null : await loadEntry(r.id).catch(() => null);
        setEntry(cur => cur && ({
          ...cur, updated_at: r.updated_at, history: fresh?.history ?? cur.history,
          senses: fresh ? withIds(cur.senses, snap.senses, fresh.senses, x => !!((x.definition ?? '').trim() || (x.translation ?? '').trim() || (x.gloss ?? '').trim())) : cur.senses,
          prons: fresh ? withIds(cur.prons, snap.prons, fresh.prons, x => !!x.ipa.trim()) : cur.prons,
          examples: fresh ? withIds(cur.examples, snap.examples, fresh.examples, x => !!x.sentence.trim()) : cur.examples,
        }));
        setSavedCanon(canon(snap));
        update(d => ({ ...d, entries: d.entries.map(x => (x.id === r.id ? toRow(snap, r.id, r.updated_at) : x)) }));
        setErr(null); setConflict(false);
        setState(canon(entryRef.current ?? snap) === canon(snap) ? 'saved' : 'pending');
        return true;
      } catch (x) {
        const m = (x as Error).message;
        setErr(m); setState('error'); if (/changed by someone else|since you opened/i.test(m)) setConflict(true);
        return false;
      }
    })();
    inflight.current = run;
    try { return await run; } finally { inflight.current = null; }
  }, [langId, update]);

  // autosave: a moment after the last change
  useEffect(() => {
    if (!editing || !dirty || conflict) return;
    setState(s => (s === 'saving' ? s : 'pending'));
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { void saveNow(); }, 1200);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [entry, editing, dirty, conflict, saveNow]);
  // save straight away when the page is hidden (switching apps on a phone) and warn only if something is still unsaved
  useEffect(() => {
    if (!editing) return;
    const hide = () => { if (document.visibilityState === 'hidden') void saveNow(); };
    const unload = (e: BeforeUnloadEvent) => { if (entryRef.current && canon(entryRef.current) !== savedRef.current) { void saveNow(); e.preventDefault(); e.returnValue = ''; } };
    document.addEventListener('visibilitychange', hide); window.addEventListener('beforeunload', unload);
    return () => { document.removeEventListener('visibilitychange', hide); window.removeEventListener('beforeunload', unload); };
  }, [editing, saveNow]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (editing) void saveNow(); }
      else if (e.key === 'e' && !editing && editable && !e.ctrlKey && !e.metaKey && !e.altKey && !(e.target as HTMLElement).closest('input, textarea, select, [contenteditable]')) { e.preventDefault(); router.push(editHref()); }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  const base = `/l/${langId}/entry/${entryId}`;
  const editHref = (s?: string) => `${base}?edit=1${s ? `&s=${s}` : ''}`;
  /** leaves the editor (or the page), saving first */
  const go = async (href: string, replace = false) => {
    if (editing && !(await saveNow()) && !confirm('Your latest changes could not be saved. Leave anyway?')) return;
    if (replace) router.replace(href); else router.push(href);
  };
  const done = async () => { if (await saveNow()) { router.replace(base); void load(); } };

  // previous and next through the dictionary's current results
  const nav = useMemo(() => { try { return JSON.parse(sessionStorage.getItem(`gp.nav.${langId}`) ?? '[]') as string[]; } catch { return []; } }, [langId]);
  const at = nav.indexOf(entryId);

  if (err && !entry) return <div className="lx-state" role="alert"><b>This entry could not be opened.</b><p>{err}</p><Link href={`/l/${langId}/dictionary`} className="w-btn">Back to the dictionary</Link></div>;
  if (!entry) return <div className="lx-state" aria-busy="true"><span className="lx-spinner" aria-hidden />Loading the entry…</div>;

  const status = state === 'saving' ? 'Saving…' : state === 'pending' ? 'Unsaved changes' : state === 'error' ? 'Not saved' : 'All changes saved';
  const more = (
    <Popover label="More actions for this entry" align="right" button={<><Icon name="more" /><span className="sr-only">More</span></>}>
      {close => <div className="lx-menu">
        <button type="button" onClick={async () => { close(); if (!(await saveNow())) return; try { const [id] = await duplicateEntries(langId, [entryId]); router.push(`/l/${langId}/entry/${id}?edit=1`); toast({ kind: 'ok', text: 'Duplicated. You are editing the copy.' }); } catch (x) { toast({ kind: 'error', text: (x as Error).message }); } }}><Icon name="copy" />Duplicate</button>
        <button type="button" onClick={() => { close(); void go(`/l/${langId}/dictionary?add=1`); }}><Icon name="plus" />Add another word</button>
        <hr />
        <button type="button" className="danger" onClick={() => { close(); setConfirmDel(true); }}><Icon name="trash" />Delete</button>
      </div>}
    </Popover>
  );

  return (
    <div className={'lx-entry' + (editing ? ' editing' : ' viewing')}>
      <header className="lx-entry-h">
        <div className="lx-entry-nav">
          <button type="button" className="d-linkbtn" onClick={() => go(`/l/${langId}/dictionary`)}>← Dictionary</button>
          {at >= 0 && <span className="lx-entry-pos">
            <button type="button" className="w-icon sm" disabled={at <= 0} onClick={() => go(`/l/${langId}/entry/${nav[at - 1]}${editing ? '?edit=1' : ''}`)} aria-label="Previous entry"><Icon name="chevl" /></button>
            {at + 1} of {nav.length.toLocaleString()}
            <button type="button" className="w-icon sm flip" disabled={at >= nav.length - 1} onClick={() => go(`/l/${langId}/entry/${nav[at + 1]}${editing ? '?edit=1' : ''}`)} aria-label="Next entry"><Icon name="chevl" /></button>
          </span>}
        </div>
        {editing ? (
          <div className="lx-entry-title">
            <h1><span className="d-dim">Editing</span> <span className="lx-serif">{entry.headword.trim() || 'Untitled'}</span></h1>
            <span className={'lx-savestate s-' + state} role="status" aria-live="polite">{status}</span>
          </div>
        ) : <h1 className="sr-only">{entry.headword}</h1>}
        {editable && (
          <div className="lx-entry-acts">
            {editing ? <>
              {state === 'error' && !conflict && <button type="button" className="w-btn" onClick={() => void saveNow()}>Try again</button>}
              <span className={'lx-savestate s-' + state + ' lx-bar-only'} aria-hidden>{status}</span>
              {more}
              <button type="button" className="w-btn primary" onClick={done} disabled={state === 'saving'}>Done</button>
            </> : <>
              {more}
              <Link href={editHref()} className="w-btn primary" title="E"><Icon name="edit" />Edit</Link>
            </>}
          </div>
        )}
      </header>
      {err && <p className="w-alert" role="alert">{err} {conflict && <button type="button" className="d-linkbtn" onClick={load}>Reload the entry (your unsaved changes are dropped)</button>}</p>}

      {editing
        ? <EntryForm dict={dict} entry={entry} setEntry={setEntry} langId={langId} target={target} state={state} onReload={async () => { if (await saveNow()) await load(); }} />
        : <EntryView dict={dict} entry={entry} langId={langId} editable={editable} editHref={editHref} onRestored={load} />}

      {confirmDel && <Confirm title={`Delete “${entry.headword}”?`} action="Delete entry" onClose={() => setConfirmDel(false)}
        body={<p>Its definitions, examples and relationships are removed too. It stays in the language’s history and can be restored from Deleted entries in the language settings.</p>}
        onConfirm={async () => {
          try { if (timer.current) clearTimeout(timer.current); await deleteEntries(langId, [entryId]); update(d => ({ ...d, entries: d.entries.filter(r => r.id !== entryId) })); setSavedCanon(canon(entry)); router.push(`/l/${langId}/dictionary`); toast({ kind: 'ok', text: 'Entry deleted.' }); }
          catch (x) { toast({ kind: 'error', text: (x as Error).message }); setConfirmDel(false); }
        }} />}
    </div>
  );
}

/** The editor. The word itself (headword, pronunciation, part of speech) heads it; the other sections follow,
 *  folded to one line while empty. An index beside the form, or a Sections menu in the word bar on narrow screens, jumps between them. */
function EntryForm({ dict, entry, setEntry, langId, target, onReload, state }: {
  dict: Dict; entry: Entry; setEntry: (f: (e: Entry | null) => Entry | null) => void; langId: string; target: string | null; onReload: () => Promise<void>; state: SaveState;
}) {
  const hidden = new Set(dict.language.settings?.hidden_sections ?? []);
  const sections = ENTRY_SECTIONS.filter(s => !hidden.has(s.key));
  const [open, setOpen] = useState<Set<string>>(() => new Set(['basic', 'meaning', ...sections.filter(s => sectionFilled(s.key, entry, dict) > 0).map(s => s.key), ...(target ? [target] : [])]));
  const [current, setCurrent] = useState(target ?? 'basic');
  const set = (p: Partial<Entry>) => setEntry(e => (e ? { ...e, ...p } : e));
  const setEty = (p: Partial<Ety>) => setEntry(e => (e ? { ...e, ety: { ...(e.ety ?? {}), ...p } } : e));
  const spell = spellingFor(dict);
  const fieldsIn = (s: Section) => dict.fields.filter(f => f.section === s);
  const title = (k: string) => ENTRY_SECTIONS.find(s => s.key === k)!.title;
  const jump = (k: string) => {
    setOpen(o => new Set([...o, k])); setCurrent(k);
    requestAnimationFrame(() => { const el = document.getElementById('sec-' + k); el?.scrollIntoView({ behavior: 'smooth', block: 'start' }); if (k !== 'basic') (el?.querySelector('.lx-esec-b input, .lx-esec-b textarea, .lx-esec-b select') as HTMLElement | null)?.focus({ preventScroll: true }); });
  };
  useEffect(() => { if (target) jump(target); }, [target]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const els = sections.map(s => document.getElementById('sec-' + s.key)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(list => { const v = list.filter(x => x.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]; if (v) setCurrent(v.target.id.slice(4)); }, { rootMargin: '-120px 0px -60% 0px' });
    els.forEach(el => io.observe(el));
    return () => io.disconnect();
  }, [sections.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const count = (k: string) => sectionFilled(k, entry, dict);
  const summary = (k: string) => {
    const n = count(k);
    if (k === 'meaning') return n ? `${n} ${n === 1 ? 'sense' : 'senses'}` : 'None yet';
    if (k === 'usage') { const x = entry.examples.filter(e => e.sentence.trim()).length; return n ? (x ? `${x} ${x === 1 ? 'example' : 'examples'}` : `${n} filled`) : 'None yet'; }
    if (k === 'morphology') { const f = entry.morph?.forms.filter(x => x.form.trim()).length ?? 0, m = entry.morph?.segments.length ?? 0; return n ? [m && `${m} ${m === 1 ? 'morpheme' : 'morphemes'}`, f && `${f} ${f === 1 ? 'form' : 'forms'}`].filter(Boolean).join(', ') || `${n} links` : 'None yet'; }
    if (k === 'relationships') return n ? `${n} ${n === 1 ? 'link' : 'links'}` : 'None yet';
    if (k === 'metadata') return entry.tags.length ? entry.tags.map(t => dict.tags.find(x => x.id === t)?.name).filter(Boolean).join(', ') : n ? 'Notes' : 'None yet';
    return n ? `${n} filled` : 'Not recorded';
  };
  const toggle = (k: string) => setOpen(o => { const n = new Set(o); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const sec = (k: string, body: React.ReactNode) => hidden.has(k) ? null : (
    <section id={'sec-' + k} className={'lx-esec' + (open.has(k) ? '' : ' closed') + (count(k) ? '' : ' empty')} aria-labelledby={'h-' + k}>
      <h2 id={'h-' + k}>
        <button type="button" aria-expanded={open.has(k)} onClick={() => toggle(k)}>
          <Icon name="chev" /><span>{title(k)}</span><small>{summary(k)}</small>
        </button>
      </h2>
      {open.has(k) && <div className="lx-esec-b">{body}</div>}
    </section>
  );
  const posName = dict.pos.find(p => p.id === entry.pos)?.name;
  const ipa0 = entry.prons[0]?.ipa ?? '';
  const setIpa0 = (v: string) => set({ prons: entry.prons.length ? entry.prons.map((p, i) => (i === 0 ? { ...p, ipa: v } : p)) : [{ ipa: v, label: '', _k: rk() }] });
  const noHw = !entry.headword.trim();

  return (
    <div className="lx-eform">
      <nav className="lx-eindex" aria-label="Sections of the entry">
        {sections.map(s => { const n = count(s.key); return (
          <button key={s.key} type="button" className={current === s.key ? 'on' : ''} aria-current={current === s.key ? 'true' : undefined} onClick={() => jump(s.key)}>
            <span>{s.title}</span>{n > 0 && <small>{n}</small>}
          </button>
        ); })}
      </nav>
      <div className="lx-form">
        {/* narrow screens: a slim bar that keeps the word in view, with a menu of sections */}
        <div className="lx-ebar">
          <span className="lx-ebar-w"><b className="lx-serif">{entry.headword.trim() || 'Untitled'}</b>{ipa0.trim() && <span className="lx-ipa">/{ipa0.trim().replace(/^\/|\/$/g, '')}/</span>}{posName && <i>{posName}</i>}</span>
          <span className={'lx-savestate s-' + state} aria-hidden>{state === 'saving' ? 'Saving…' : state === 'pending' ? 'Unsaved' : state === 'error' ? 'Not saved' : 'Saved'}</span>
          <Popover className="lx-ebar-sec" label="Go to a section" align="right" button={<>{title(current)}<Icon name="chev" /></>}>
            {close => <div className="lx-secmenu">
              {sections.map(s => { const n = count(s.key); return (
                <button key={s.key} type="button" className={current === s.key ? 'on' : ''} onClick={() => { close(); jump(s.key); }}><span>{s.title}</span><small>{n ? summary(s.key) : 'Empty'}</small></button>
              ); })}
              <hr />
              <button type="button" onClick={() => { close(); setOpen(new Set(['basic'])); window.scrollTo({ top: 0, behavior: 'smooth' }); }}><span>Fold every section</span></button>
            </div>}
          </Popover>
        </div>

        {/* the word itself */}
        <section id="sec-basic" className="lx-ident" aria-label="The word">
          <input id="f-headword" className={'lx-ident-hw lx-serif' + (noHw ? ' bad' : '')} value={entry.headword} onChange={e => set({ headword: e.target.value })} maxLength={300}
            aria-label="Headword" aria-invalid={noHw || undefined} aria-describedby={noHw ? 'hw-err' : undefined} placeholder="Headword" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
          {noHw && <p id="hw-err" className="lx-fielderr" role="alert">The entry needs a headword before it can be saved.</p>}
          <div className="lx-ident-row">
            <label className="lx-if lx-if-ipa"><span>IPA</span>
              <span className="lx-ipabox"><span aria-hidden>/</span><input className="lx-in lx-ipainput" value={ipa0} onChange={e => setIpa0(e.target.value)} placeholder="ˈompok" maxLength={300} autoCapitalize="off" autoCorrect="off" spellCheck={false} /><span aria-hidden>/</span></span>
              {spell && entry.headword.trim() && spell(entry.headword) !== ipa0.trim() && <button type="button" className="lx-addlink" onClick={() => setIpa0(spell(entry.headword))} title="Make the IPA from the spelling rules">From spelling: /{spell(entry.headword)}/</button>}
            </label>
            {!hidden.has('grammar') && <label className="lx-if"><span>Part of speech</span>
              <select className="lx-in" value={entry.pos ?? ''} onChange={e => set({ pos: e.target.value || null })}><option value="">—</option>{dict.pos.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
            </label>}
            {!hidden.has('grammar') && <div className="lx-if"><span>Word class</span><ClassPicker dict={dict} value={entry.cls} onChange={cls => set({ cls })} editable bare /></div>}
            <label className="lx-if"><span>Status</span>
              <select className="lx-in" value={entry.status} onChange={e => set({ status: e.target.value as Entry['status'] })}>{STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}</select>
            </label>
          </div>
          <div className="lx-props lx-ident-more">
            <Prop label="Romanization"><input className="lx-in" value={entry.translit ?? ''} onChange={e => set({ translit: e.target.value })} maxLength={300} placeholder="Transliteration or transcription" /></Prop>
            <Prop label="Other spellings"><input className="lx-in" placeholder="Separate them with commas" value={entry.alt.join(', ')} onChange={e => set({ alt: e.target.value.split(',').map(x => x.trim()).filter((x, i, a) => x || i === a.length - 1) })} onBlur={() => set({ alt: entry.alt.filter(Boolean) })} /></Prop>
            <FieldProps defs={fieldsIn('basic')} entry={entry} set={set} />
          </div>
          <PronList prons={entry.prons} onChange={prons => set({ prons })} langId={langId} entryId={entry.id ?? null} />
        </section>

        {sec('meaning', <>
          <ol className="lx-dl">
            {entry.senses.map((s, i) => (
              <SenseRow key={s._k ?? s.id ?? 'n' + i} n={i + 1} s={s} total={entry.senses.length}
                put={p => set({ senses: entry.senses.map((x, k) => (k === i ? { ...x, ...p } : x)) })}
                move={d => set({ senses: swap(entry.senses, i, d) })}
                remove={() => set({ senses: entry.senses.length > 1 ? entry.senses.filter((_, k) => k !== i) : [{ _k: rk() }] })} />
            ))}
          </ol>
          <button type="button" className="lx-addlink" onClick={() => set({ senses: [...entry.senses, { _k: rk() }] })}><Icon name="plus" />Add a sense</button>
          <FieldProps defs={fieldsIn('meaning')} entry={entry} set={set} boxed />
        </>)}

        {sec('grammar', <>
          <div className="lx-props">
            <Prop label="Part of speech"><select className="lx-in" value={entry.pos ?? ''} onChange={e => set({ pos: e.target.value || null })}><option value="">—</option>{dict.pos.map(p => <option key={p.id} value={p.id}>{p.name}{p.abbr ? ` (${p.abbr})` : ''}</option>)}</select></Prop>
            <Prop label="Word class" div><ClassPicker dict={dict} value={entry.cls} onChange={cls => set({ cls })} editable bare /></Prop>
            <FieldProps defs={fieldsIn('grammar')} entry={entry} set={set} />
          </div>
          <p className="lx-hint">No grammatical category is assumed. Gender, noun class, animacy, countability or anything this language has are its own fields: <Link href={`/l/${langId}/settings#fields`}>add them in Language settings</Link>, and they appear here.</p>
        </>)}

        {sec('usage', <>
          <ol className="lx-dl">
            {entry.examples.map((x, i) => (
              <ExampleRow key={x._k ?? x.id ?? 'n' + i} n={i + 1} x={x} total={entry.examples.length}
                put={p => set({ examples: entry.examples.map((y, k) => (k === i ? { ...y, ...p } : y)) })}
                move={d => set({ examples: swap(entry.examples, i, d) })}
                remove={() => set({ examples: entry.examples.filter((_, k) => k !== i) })} />
            ))}
          </ol>
          <button type="button" className="lx-addlink" onClick={() => set({ examples: [...entry.examples, { sentence: '', _k: rk() }] })}><Icon name="plus" />Add an example</button>
          <FieldProps defs={fieldsIn('usage')} entry={entry} set={set} boxed />
        </>)}

        {sec('morphology', <>
          <MorphologyForm dict={dict} entry={entry} set={set} editable />
          <div className="lx-sub">Roots, compounds and derivations</div>
          <Relationships entry={entry} dict={dict} langId={langId} editable onChanged={onReload} only="morph" />
        </>)}

        {sec('etymology', <EtymologyForm ety={entry.ety ?? {}} setEty={setEty} langId={langId} sourceHeadword={entry.source_entry_headword ?? null} headword={entry.headword} />)}

        {sec('relationships', <Relationships entry={entry} dict={dict} langId={langId} editable onChanged={onReload} only="other" />)}

        {sec('metadata', <div className="lx-props">
          <Prop label="Tags" div><TagPicker dict={dict} value={entry.tags} onChange={tags => set({ tags })} editable /></Prop>
          <Prop label="Notes"><AutoText className="lx-in" value={entry.notes ?? ''} onChange={v => set({ notes: v })} maxLength={20000} placeholder="Anything else about this word" /></Prop>
          <FieldProps defs={fieldsIn('metadata')} entry={entry} set={set} />
        </div>)}
        {hidden.size > 0 && <p className="lx-hint">Some sections are hidden for this language. <Link href={`/l/${langId}/settings#sections`}>Choose sections</Link></p>}
      </div>
    </div>
  );
}

const swap = <T,>(a: T[], i: number, d: -1 | 1): T[] => { const j = i + d; if (j < 0 || j >= a.length) return a; const b = [...a]; [b[i], b[j]] = [b[j], b[i]]; return b; };

/** a labelled row of a property sheet: the label beside the value on wide screens, above it on phones */
function Prop({ label, children, div, hint }: { label: React.ReactNode; children: React.ReactNode; div?: boolean; hint?: string }) {
  const body = <><span className="lx-prop-l" title={hint}>{label}</span><span className="lx-prop-v">{children}</span></>;
  return div ? <div className="lx-prop">{body}</div> : <label className="lx-prop">{body}</label>;
}

/** a text box that grows with its text */
function AutoText({ value, onChange, className, maxLength, placeholder, min = 1, label }: { value: string; onChange: (v: string) => void; className?: string; maxLength?: number; placeholder?: string; min?: number; label?: string }) {
  const lines = value.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 64)), 0);
  return <textarea className={className} value={value} onChange={e => onChange(e.target.value)} rows={Math.min(14, Math.max(min, lines))} maxLength={maxLength} placeholder={placeholder} aria-label={label} />;
}

/** move up, move down, remove: the same three on every row */
function RowActs({ i, total, move, remove, what }: { i: number; total: number; move: (d: -1 | 1) => void; remove: () => void; what: string }) {
  return (
    <span className="lx-rowacts">
      <button type="button" className="w-icon sm" disabled={i === 0} onClick={() => move(-1)} aria-label={`Move ${what} ${i + 1} up`}><span aria-hidden>↑</span></button>
      <button type="button" className="w-icon sm" disabled={i === total - 1} onClick={() => move(1)} aria-label={`Move ${what} ${i + 1} down`}><span aria-hidden>↓</span></button>
      <button type="button" className="w-icon sm" onClick={remove} aria-label={`Remove ${what} ${i + 1}`}><Icon name="close" /></button>
    </span>
  );
}

/** One sense in the definition list: the definition, its English translation, and a gloss, usage label and context once added. */
function SenseRow({ n, s, total, put, move, remove }: { n: number; s: Sense; total: number; put: (p: Partial<Sense>) => void; move: (d: -1 | 1) => void; remove: () => void }) {
  const filled = (k: 'gloss' | 'usage' | 'context') => !!(s[k] ?? '').trim();
  const [shown, setShown] = useState<Set<string>>(() => new Set((['gloss', 'usage', 'context'] as const).filter(filled)));
  const [fresh, setFresh] = useState<string | null>(null);   // the field just added: it takes the cursor as it appears
  const show = (k: string) => { setShown(x => new Set([...x, k])); setFresh(k); };
  const opt: [key: 'gloss' | 'usage' | 'context', label: string, ph: string, cls?: string][] = [['gloss', 'Gloss', 'river.N', 'mono'], ['usage', 'Usage label', 'poetic, archaic…'], ['context', 'Context', 'Where or how this sense is used']];
  return (
    <li className="lx-dl-i">
      <span className="lx-dl-n" aria-hidden>{n}</span>
      <div className="lx-dl-b">
        <AutoText className="lx-in lx-dl-def" value={s.definition ?? ''} onChange={v => put({ definition: v })} maxLength={4000} placeholder={n === 1 ? 'Definition' : 'Another meaning'} label={`Definition ${n}`} />
        <div className="lx-dl-props">
          <label className="lx-mini"><span>English</span><input className="lx-in" value={s.translation ?? ''} onChange={e => put({ translation: e.target.value })} maxLength={1000} placeholder="short equivalent" /></label>
          {opt.filter(([k]) => shown.has(k) || filled(k)).map(([k, l, ph, c]) => (
            <label key={k} className={'lx-mini' + (k === 'context' ? ' wide' : '')}><span>{l}</span><input id={`s${n}-${k}`} autoFocus={fresh === k} className={'lx-in' + (c ? ' ' + c : '')} value={s[k] ?? ''} onChange={e => put({ [k]: e.target.value })} maxLength={k === 'context' ? 1000 : 200} placeholder={ph} /></label>
          ))}
          {opt.some(([k]) => !shown.has(k) && !filled(k)) && <span className="lx-dl-add">{opt.filter(([k]) => !shown.has(k) && !filled(k)).map(([k, l]) => <button key={k} type="button" className="lx-addlink sm" onClick={() => show(k)}>+ {l}</button>)}</span>}
        </div>
      </div>
      <RowActs i={n - 1} total={total} move={move} remove={remove} what="sense" />
    </li>
  );
}

/** One example: the sentence, its word-by-word gloss and translation, and notes once added. */
function ExampleRow({ n, x, total, put, move, remove }: { n: number; x: Example; total: number; put: (p: Partial<Example>) => void; move: (d: -1 | 1) => void; remove: () => void }) {
  const [notes, setNotes] = useState(!!(x.notes ?? '').trim());
  return (
    <li className="lx-dl-i">
      <span className="lx-dl-n" aria-hidden>{n}</span>
      <div className="lx-dl-b">
        <AutoText className="lx-in lx-serif lx-dl-def" value={x.sentence} onChange={v => put({ sentence: v })} maxLength={2000} placeholder="Sentence in the language" label={`Example ${n}`} />
        <input className="lx-in mono lx-dl-line" value={x.gloss ?? ''} onChange={e => put({ gloss: e.target.value })} placeholder="word-by-word gloss: river flow-PRS" maxLength={2000} autoCapitalize="off" aria-label={`Gloss of example ${n}`} />
        <input className="lx-in lx-dl-line" value={x.translation ?? ''} onChange={e => put({ translation: e.target.value })} placeholder="Translation" maxLength={2000} aria-label={`Translation of example ${n}`} />
        {notes || (x.notes ?? '').trim() ? <input className="lx-in lx-dl-line" value={x.notes ?? ''} onChange={e => put({ notes: e.target.value })} placeholder="Usage notes" maxLength={2000} aria-label={`Notes on example ${n}`} autoFocus={notes && !(x.notes ?? '').trim()} />
          : <span className="lx-dl-add"><button type="button" className="lx-addlink sm" onClick={() => setNotes(true)}>+ Notes</button></span>}
      </div>
      <RowActs i={n - 1} total={total} move={move} remove={remove} what="example" />
    </li>
  );
}

/** Pronunciations: the first is the one shown with the word (its IPA is typed in the word block); each can have a label and a recording. */
function PronList({ prons, onChange, langId, entryId }: { prons: Entry['prons']; onChange: (p: Entry['prons']) => void; langId: string; entryId: string | null }) {
  const put = (i: number, p: Partial<Entry['prons'][number]>) => onChange(prons.map((x, k) => (k === i ? { ...x, ...p } : x)));
  if (!prons.length || !prons[0].ipa.trim()) return null;
  return (
    <div className="lx-prons">
      {prons.map((p, i) => (
        <div key={p._k ?? p.id ?? 'n' + i} className="lx-prow">
          {i === 0 ? <span className="lx-prow-ipa"><span className="lx-ipa">/{p.ipa.trim().replace(/^\/|\/$/g, '')}/</span><small>main</small></span>
            : <span className="lx-ipabox"><span aria-hidden>/</span><input className="lx-in lx-ipainput" value={p.ipa} onChange={e => put(i, { ipa: e.target.value })} placeholder="IPA" aria-label={`Pronunciation ${i + 1}`} maxLength={300} autoCapitalize="off" autoCorrect="off" spellCheck={false} /><span aria-hidden>/</span></span>}
          <input className="lx-in lx-prow-l" value={p.label ?? ''} onChange={e => put(i, { label: e.target.value })} placeholder="Label: dialect, register…" aria-label={`Label of pronunciation ${i + 1}`} maxLength={80} />
          <Audio lang={langId} entryId={entryId} pron={p} editable />
          {i > 0 && <span className="lx-rowacts">
            <button type="button" className="w-icon sm" onClick={() => onChange([p, ...prons.filter((_, k) => k !== i)])} aria-label={`Make pronunciation ${i + 1} the main one`} title="Make it the main pronunciation"><span aria-hidden>↑</span></button>
            <button type="button" className="w-icon sm" onClick={() => onChange(prons.filter((_, k) => k !== i))} aria-label={`Remove pronunciation ${i + 1}`}><Icon name="close" /></button>
          </span>}
        </div>
      ))}
      <button type="button" className="lx-addlink" onClick={() => onChange([...prons, { ipa: '', label: '', _k: rk() }])}><Icon name="plus" />Add another pronunciation</button>
    </div>
  );
}

/* ── custom fields: the language's own properties, as rows of the property sheet, by kind ── */
function FieldProps({ defs, entry, set, boxed }: { defs: FieldDef[]; entry: Entry; set: (p: Partial<Entry>) => void; boxed?: boolean }) {
  if (!defs.length) return null;
  const put = (id: string, v: unknown) => set({ fields: { ...entry.fields, [id]: v } });
  const rows = defs.map(f => {
    const v = entry.fields[f.id];
    const lbl = <>{f.name}{f.description && <small title={f.description}> ⓘ</small>}</>;
    switch (f.kind) {
      case 'longtext': return <Prop key={f.id} label={lbl} hint={f.description ?? undefined}><AutoText className="lx-in" value={String(v ?? '')} onChange={x => put(f.id, x)} /></Prop>;
      case 'number': return <Prop key={f.id} label={lbl}><input className="lx-in" type="number" inputMode="decimal" value={v == null ? '' : String(v)} onChange={e => put(f.id, e.target.value === '' ? null : Number(e.target.value))} /></Prop>;
      case 'choice': return <Prop key={f.id} label={lbl}><select className="lx-in" value={String(v ?? '')} onChange={e => put(f.id, e.target.value || null)}><option value="">—</option>{f.options.map(o => <option key={o}>{o}</option>)}</select></Prop>;
      case 'multichoice': {
        const arr = Array.isArray(v) ? (v as string[]) : [];
        return <Prop key={f.id} label={lbl} div><span className="lx-chips" role="group" aria-label={f.name}>{f.options.map(o => (
          <button key={o} type="button" className={'lx-chip' + (arr.includes(o) ? ' on' : '')} aria-pressed={arr.includes(o)} onClick={() => put(f.id, arr.includes(o) ? arr.filter(x => x !== o) : [...arr, o])}>{o}</button>
        ))}</span></Prop>;
      }
      case 'boolean': return <Prop key={f.id} label={lbl}><span className="lx-check"><input type="checkbox" checked={v === true} onChange={e => put(f.id, e.target.checked)} />{v === true ? 'Yes' : 'No'}</span></Prop>;
      case 'date': return <Prop key={f.id} label={lbl}><input className="lx-in" type="date" value={String(v ?? '')} onChange={e => put(f.id, e.target.value || null)} /></Prop>;
      case 'url': return <Prop key={f.id} label={lbl}><input className="lx-in" type="url" value={String(v ?? '')} onChange={e => put(f.id, e.target.value || null)} placeholder="https://" /></Prop>;
      default: return <Prop key={f.id} label={lbl}><input className="lx-in" value={String(v ?? '')} onChange={e => put(f.id, e.target.value || null)} /></Prop>;
    }
  });
  return boxed ? <div className="lx-props lx-props-after">{rows}</div> : <>{rows}</>;
}

function EtymologyForm({ ety, setEty, langId, sourceHeadword, headword }: { ety: Ety; setEty: (p: Partial<Ety>) => void; langId: string; sourceHeadword: string | null; headword: string }) {
  const forms = ety.forms ?? [];
  const putForm = (i: number, p: Partial<{ form: string; label?: string }>) => setEty({ forms: forms.map((f, k) => (k === i ? { ...f, ...p } : f)) });
  return (
    <>
      <div className="lx-props">
        <Prop label="Root or etymon" hint="A reconstructed or older form, such as *suba"><input className="lx-in lx-serif" value={ety.origin ?? ''} onChange={e => setEty({ origin: e.target.value })} placeholder="*suba" maxLength={300} /></Prop>
        <Prop label="Source language"><input className="lx-in" value={ety.source_language ?? ''} onChange={e => setEty({ source_language: e.target.value })} placeholder="Proto-Veshic, Old Tarn…" maxLength={120} /></Prop>
        <Prop label="Source entry" div><EntryPick langId={langId} label="Source entry" bare value={ety.source_entry ?? null} valueLabel={sourceHeadword} onChange={id => setEty({ source_entry: id })} /></Prop>
        <Prop label="Borrowing"><input className="lx-in" value={ety.borrowing ?? ''} onChange={e => setEty({ borrowing: e.target.value })} placeholder="From where, when and how it was borrowed" maxLength={2000} /></Prop>
      </div>
      <div className="lx-sub">Historical forms, oldest first</div>
      {forms.length > 0 && (
        <ol className="lx-hforms">
          {forms.map((f, i) => (
            <li key={i}>
              <input className="lx-in lx-serif" value={f.form} onChange={e => putForm(i, { form: e.target.value })} placeholder="Form" aria-label={`Historical form ${i + 1}`} maxLength={300} />
              <input className="lx-in" value={f.label ?? ''} onChange={e => putForm(i, { label: e.target.value })} placeholder="Stage or date" aria-label={`Stage of form ${i + 1}`} maxLength={120} />
              <RowActs i={i} total={forms.length} move={d => setEty({ forms: swap(forms, i, d) })} remove={() => setEty({ forms: forms.filter((_, k) => k !== i) })} what="form" />
            </li>
          ))}
        </ol>
      )}
      {forms.some(f => f.form.trim()) && <p className="lx-v-chain lx-chainprev" aria-label="Development">{forms.filter(f => f.form.trim()).map((f, i) => <span key={i}><span className="lx-serif">{f.form}</span><span className="lx-v-arrow" aria-hidden> &gt; </span></span>)}<span className="lx-serif">{headword}</span></p>}
      <button type="button" className="lx-addlink" onClick={() => setEty({ forms: [...forms, { form: '', label: '' }] })}><Icon name="plus" />Add a historical form</button>
      <div className="lx-props lx-props-after">
        <Prop label="Sound changes"><AutoText className="lx-in mono" value={ety.sound_changes ?? ''} onChange={v => setEty({ sound_changes: v })} maxLength={4000} placeholder="The changes from the oldest form to this one" /></Prop>
        <Prop label="Semantic development"><AutoText className="lx-in" value={ety.semantic ?? ''} onChange={v => setEty({ semantic: v })} maxLength={4000} placeholder="How the meaning changed" /></Prop>
        <Prop label="Notes"><AutoText className="lx-in" value={ety.notes ?? ''} onChange={v => setEty({ notes: v })} maxLength={4000} /></Prop>
      </div>
      <p className="lx-hint">Leave it empty when the origin is unknown. Words derived by sound changes fill this in themselves.</p>
    </>
  );
}

/** Finds an entry by headword or definition, in this language and the other languages of its project. */
function EntryPick({ langId, label, value, valueLabel, onChange, exclude, bare }: { langId: string; label: string; value: string | null; valueLabel: string | null; onChange: (id: string | null, headword: string | null) => void; exclude?: string; bare?: boolean }) {
  const [q, setQ] = useState('');
  const [res, setRes] = useState<Awaited<ReturnType<typeof findEntries>>>([]);
  const [chosen, setChosen] = useState<string | null>(valueLabel);
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => setChosen(valueLabel), [valueLabel]);
  useEffect(() => {
    if (t.current) clearTimeout(t.current);
    if (!q.trim()) { setRes([]); return; }
    t.current = setTimeout(() => { findEntries(langId, q).then(r => setRes(r.filter(x => x.id !== exclude)), () => setRes([])); }, 180);
  }, [q, langId, exclude]);
  return (
    <div className={bare ? 'lx-pick' : 'w-label lx-pick'}>
      {!bare && <span>{label}</span>}
      {value ? (
        <span className="lx-picked"><b>{chosen ?? 'Linked entry'}</b><button type="button" className="d-linkbtn" onClick={() => { onChange(null, null); setChosen(null); }}>Remove</button></span>
      ) : (
        <>
          <input className="w-input lx-in" value={q} onChange={e => setQ(e.target.value)} placeholder="Type to find an entry…" aria-label={label} />
          {res.length > 0 && (
            <ul className="lx-pick-res" role="listbox">
              {res.map(r => (
                <li key={r.id}><button type="button" role="option" aria-selected={false} onClick={() => { onChange(r.id, r.headword); setChosen(r.headword); setQ(''); setRes([]); }}>
                  <b>{r.headword}</b><span>{r.definition}</span><small>{r.language_name}</small>
                </button></li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

export function RelLink({ r, langId }: { r: Relation; langId: string }) {
  return <Link href={`/l/${r.other.language_id}/entry/${r.other.id}`} className="lx-rel-a">{r.other.headword}{r.other.language_id !== langId && <small> {r.other.language_name}</small>}</Link>;
}

const MORPH_CHOICES = ['compound_of', 'component_of', 'has_root', 'root_of', 'derived_from', 'derived_into'];
function Relationships({ entry, dict, langId, editable, onChanged, only }: { entry: Entry; dict: Dict; langId: string; editable: boolean; onChanged: () => Promise<void>; only?: 'morph' | 'other' }) {
  const toast = useToast();
  const [kind, setKind] = useState(only === 'morph' ? 'has_root' : 'related');
  const [target, setTarget] = useState<{ id: string; h: string } | null>(null);
  const [note, setNote] = useState('');
  if (!entry.id) return <p className="lx-hint">Save the entry first, then connect it to other entries.</p>;
  const rels = (entry.relations ?? []).filter(r => !only || (only === 'morph') === MORPH_RELS.includes(r.kind));
  const groups = new Map<string, Relation[]>();
  for (const r of rels) { const l = relLabel(r, dict.reltypes); groups.set(l, [...(groups.get(l) ?? []), r]); }
  const choices = [...REL_CHOICES.filter(c => !only || (only === 'morph') === MORPH_CHOICES.includes(c.value)), ...(only === 'morph' ? [] : dict.reltypes).flatMap(t => [{ value: 'custom:' + t.id, label: t.name }, ...(t.inverse_name ? [{ value: 'custom_inverse:' + t.id, label: t.inverse_name }] : [])])];
  return (
    <>
      {rels.length === 0 ? <p className="lx-hint">{only === 'morph' ? 'Link the entries this word is built from: its root, the parts of a compound, the word it is derived from.' : 'No relationships yet.'}</p> : (
        <dl className="lx-relgroups">
          {[...groups.entries()].map(([label, list]) => (
            <div key={label}><dt>{label}</dt><dd>{list.map(r => (
              <span key={r.id} className="lx-rel"><RelLink r={r} langId={langId} />{r.note && <small title={r.note}> ({r.note})</small>}
                {editable && <button type="button" className="w-icon sm" aria-label={`Remove ${label} ${r.other.headword}`} onClick={async () => { try { await removeRelation(r.id); await onChanged(); } catch (x) { toast({ kind: 'error', text: (x as Error).message }); } }}><Icon name="close" /></button>}
              </span>
            ))}</dd></div>
          ))}
        </dl>
      )}
      {editable && (
        <div className="lx-reladd">
          <select className="w-select" value={kind} onChange={e => setKind(e.target.value)} aria-label="Kind of relationship">{choices.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}</select>
          {target ? <span className="lx-picked"><b>{target.h}</b><button type="button" className="d-linkbtn" onClick={() => setTarget(null)}>Change</button></span>
            : <EntryPick langId={langId} label="Entry to link" bare value={null} valueLabel={null} exclude={entry.id} onChange={(id, h) => id && setTarget({ id, h: h ?? '' })} />}
          <input className="w-input lx-in" value={note} onChange={e => setNote(e.target.value)} placeholder="Note (optional)" aria-label="Note" maxLength={1000} />
          <button type="button" className="w-btn primary sm" disabled={!target} onClick={async () => {
            if (!target) return;
            const [k, custom] = kind.includes(':') ? kind.split(':') : [kind, null];
            try { await addRelation(entry.id!, target.id, k, custom, note || null); setTarget(null); setNote(''); await onChanged(); toast({ kind: 'ok', text: 'Relationship added.' }); }
            catch (x) { toast({ kind: 'error', text: (x as Error).message }); }
          }}>Add</button>
        </div>
      )}
      {only !== 'morph' && <p className="lx-hint">Relationships show from both entries. Adding one that exists from the other side does not create a duplicate. Entries of other languages in the same project can be linked too.</p>}
    </>
  );
}

/* a word class, chosen from the language's classes or made here */
function ClassPicker({ dict, value, onChange, editable, bare }: { dict: Dict; value: string | null; onChange: (v: string | null) => void; editable: boolean; bare?: boolean }) {
  const { update } = useDict();
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  async function create() {
    const n = name.trim(); if (!n) return;
    const same = dict.classes.find(c => c.name.toLowerCase() === n.toLowerCase());
    if (same) { onChange(same.id); setAdding(false); setName(''); return; }
    try {
      const c = await insertDef<Dict['classes'][number]>('lx_word_classes', { language_id: dict.language.id, name: n, position: dict.classes.length });
      update(d => ({ ...d, classes: [...d.classes, c] }));
      onChange(c.id); setAdding(false); setName('');
    } catch (x) { toast({ kind: 'error', text: (x as Error).message }); }
  }
  return (
    <div className={bare ? 'lx-classpick' : 'w-label'}>
      {!bare && <span>Word class</span>}
      {adding ? (
        <form className="lx-row" onSubmit={e => { e.preventDefault(); void create(); }}>
          <input className="w-input" autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="New word class, e.g. animate" aria-label="New word class" maxLength={60} />
          <button className="w-btn sm primary" disabled={!name.trim()}>Add</button>
          <button type="button" className="w-btn sm" onClick={() => { setAdding(false); setName(''); }}>Cancel</button>
        </form>
      ) : (
        <select className={bare ? 'lx-in' : 'w-select'} value={value ?? ''} disabled={!editable} onChange={e => { if (e.target.value === '+new') setAdding(true); else onChange(e.target.value || null); }} aria-label="Word class">
          <option value="">—</option>
          {dict.classes.map(c => <option key={c.id} value={c.id}>{c.symbol ? c.symbol + ' ' : ''}{c.name}</option>)}
          {editable && <option value="+new">New word class…</option>}
        </select>
      )}
    </div>
  );
}

/** Tags: the entry's tags as chips; type to find one of the language's tags, or make a new one. */
function TagPicker({ dict, value, onChange, editable }: { dict: Dict; value: string[]; onChange: (v: string[]) => void; editable: boolean }) {
  const { update } = useDict();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const byId = new Map(dict.tags.map(t => [t.id, t]));
  const term = q.trim().toLowerCase();
  const hits = dict.tags.filter(t => !value.includes(t.id) && (!term || t.name.toLowerCase().includes(term))).slice(0, 8);
  const exact = dict.tags.find(t => t.name.toLowerCase() === term);
  const opts: ({ kind: 'tag'; id: string; name: string } | { kind: 'new'; name: string })[] = [...hits.map(t => ({ kind: 'tag' as const, id: t.id, name: t.name })), ...(term && !exact ? [{ kind: 'new' as const, name: q.trim() }] : [])];
  async function pick(o: (typeof opts)[number]) {
    if (o.kind === 'tag') onChange([...value, o.id]);
    else {
      try { const t = await insertDef<Dict['tags'][number]>('lx_tags', { language_id: dict.language.id, name: o.name }); update(d => ({ ...d, tags: [...d.tags, t].sort((a, b) => a.name.localeCompare(b.name)) })); onChange([...value, t.id]); }
      catch (x) { toast({ kind: 'error', text: (x as Error).message }); return; }
    }
    setQ(''); setHi(0);
  }
  return (
    <div className="lx-tags">
      {value.map(id => byId.get(id)).filter(Boolean).map(t => (
        <span key={t!.id} className="lx-chip on">{t!.name}{editable && <button type="button" onClick={() => onChange(value.filter(x => x !== t!.id))} aria-label={`Remove the tag ${t!.name}`}><Icon name="close" /></button>}</span>
      ))}
      {editable && (
        <span className="lx-pick lx-tagadd">
          <input className="lx-in" value={q} placeholder={value.length ? 'Add a tag' : 'Add a tag: type to find or create'} aria-label="Add a tag" maxLength={60}
            role="combobox" aria-expanded={open && opts.length > 0} aria-autocomplete="list"
            onChange={e => { setQ(e.target.value); setOpen(true); setHi(0); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
            onKeyDown={e => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setHi(h => Math.min(opts.length - 1, h + 1)); }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setHi(h => Math.max(0, h - 1)); }
              else if (e.key === 'Enter') { e.preventDefault(); if (exact && !value.includes(exact.id)) void pick({ kind: 'tag', id: exact.id, name: exact.name }); else if (opts[hi]) void pick(opts[hi]); }
              else if (e.key === 'Backspace' && !q && value.length) onChange(value.slice(0, -1));
            }} />
          {open && opts.length > 0 && (
            <ul className="lx-pick-res" role="listbox">
              {opts.map((o, k) => <li key={o.kind === 'tag' ? o.id : 'new'}><button type="button" role="option" aria-selected={k === hi} className={k === hi ? 'on' : ''} onMouseDown={e => e.preventDefault()} onClick={() => void pick(o)}>
                {o.kind === 'tag' ? <b>{o.name}</b> : <span>New tag <b>“{o.name}”</b></span>}
              </button></li>)}
            </ul>
          )}
        </span>
      )}
    </div>
  );
}

const FIELD_NAMES: Record<string, string> = { headword: 'headword', alt: 'alternate spellings', translit: 'transliteration', pos: 'part of speech', cls: 'word class', status: 'status', notes: 'notes', senses: 'meanings', prons: 'pronunciation', examples: 'examples', tags: 'tags', fields: 'custom fields', ety: 'etymology', morph: 'morphology', collections: 'lists' };
const readable = (summary: string) => summary.split(/,\s*/).map(k => FIELD_NAMES[k] ?? k).join(', ');
export function History({ entry, editable, onRestored }: { entry: Entry; editable: boolean; onRestored: () => Promise<void> }) {
  const toast = useToast();
  const h = entry.history ?? [];
  if (!h.length) return null;
  const what = (a: string) => ({ create: 'Created', update: 'Edited', import: 'Imported', restore: 'Restored', delete: 'Deleted', derive: 'Derived by sound changes' } as Record<string, string>)[a] ?? a;
  return (
    <div className="lx-history">
      <div className="lx-sub">Edit history</div>
      <ol>
        {h.map(c => (
          <li key={c.id}>
            <span><b>{what(c.action)}</b>{c.summary && c.action === 'update' ? `: ${readable(c.summary)}` : c.summary ? ` (${c.summary})` : ''}</span>
            <span className="d-dim">{c.user ?? 'Someone'} · {fmtTime(c.at)}</span>
            {editable && c.action === 'update' && <button type="button" className="d-linkbtn" onClick={async () => {
                            try { await restoreChange(c.id); await onRestored(); toast({ kind: 'ok', text: 'Earlier version restored.' }); } catch (x) { toast({ kind: 'error', text: (x as Error).message }); }
            }}>Restore the version before this</button>}
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ── morphology: the morphemes an entry is built from, and its inflected and derived forms ── */
function MorphologyForm({ dict, entry, set, editable }: { dict: Dict; entry: Entry; set: (p: Partial<Entry>) => void; editable: boolean }) {
  const { update, langId } = useDict();
  const toast = useToast();
  const morph = entry.morph ?? { segments: [], forms: [] };
  const byId = new Map((dict.morphemes ?? []).map(m => [m.id, m]));
  const segs = morph.segments.map(id => byId.get(id)).filter(Boolean) as Morpheme[];
  const put = (p: Partial<typeof morph>) => set({ morph: { ...morph, ...p } });
  const [q, setQ] = useState(''), [kind, setKind] = useState<MorphKind>('root'), [open, setOpen] = useState(false);
  const hits = q.trim() ? (dict.morphemes ?? []).filter(m => (m.form + ' ' + (m.gloss ?? '') + ' ' + (m.meaning ?? '')).toLowerCase().includes(q.trim().toLowerCase())).slice(0, 8) : [];
  const add = (m: Morpheme) => { put({ segments: [...morph.segments, m.id] }); setQ(''); setOpen(false); };
  async function create() {
    try {
      const m = await insertDef<Morpheme>('lx_morphemes', { language_id: dict.language.id, form: q.trim(), kind, position: (dict.morphemes ?? []).length });
      update(d => ({ ...d, morphemes: [...(d.morphemes ?? []), { ...m, uses: 0 }] })); add({ ...m, uses: 0 });
    } catch (e) { toast({ kind: 'error', text: (e as Error).message }); }
  }
  const move = (i: number, d: number) => { const a = [...morph.segments]; const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; put({ segments: a }); };
  const seg = segmentation(segs);
  const rules = (dict.rules ?? []).filter(r => (r.kind === 'inflection' || r.kind === 'derivation') && r.pattern && (!r.pos_id || r.pos_id === entry.pos));
  function fill() {
    const have = new Set(morph.forms.map(f => f.rule_id).filter(Boolean));
    const add: Form[] = [];
    for (const r of rules) {
      if (have.has(r.id)) continue;
      const out = applyPattern(r.pattern, entry.headword);
      if (out.form) add.push({ label: r.name, form: out.form, rule_id: r.id });
    }
    if (!add.length) { toast({ kind: 'ok', text: rules.length ? 'Every rule already has a form here.' : 'No rules apply to this part of speech yet.' }); return; }
    put({ forms: [...morph.forms, ...add] });
    toast({ kind: 'ok', text: `Added ${add.length} ${add.length === 1 ? 'form' : 'forms'} from the rules. Check them; they save by themselves.` });
  }
  const setForm = (i: number, p: Partial<Form>) => put({ forms: morph.forms.map((f, k) => (k === i ? { ...f, ...p } : f)) });
  return (
    <>
      <div className="lx-sub">Built from</div>
      {segs.length > 0 ? (
        <div className="lx-segs">
          <ol className="lx-seglist">{segs.map((m, i) => (
            <li key={m.id + i} className={'lx-seg k-' + m.kind}>
              <b className="lx-serif">{morphLabel(m.form, m.kind)}</b>{m.gloss && <small>{m.gloss}</small>}<span className="lx-segkind">{MORPH_KINDS.find(k => k.value === m.kind)?.label}</span>
              {editable && <span className="lx-segacts">
                <button type="button" className="w-icon sm" aria-label={`Move ${m.form} earlier`} onClick={() => move(i, -1)} disabled={i === 0}><span aria-hidden>←</span></button>
                <button type="button" className="w-icon sm" aria-label={`Move ${m.form} later`} onClick={() => move(i, 1)} disabled={i === segs.length - 1}><span aria-hidden>→</span></button>
                <button type="button" className="w-icon sm" aria-label={`Remove ${m.form}`} onClick={() => put({ segments: morph.segments.filter((_, k) => k !== i) })}><Icon name="close" /></button>
              </span>}
            </li>
          ))}</ol>
          <p className="lx-gloss"><span className="lx-serif">{seg.form}</span><span>{seg.gloss}</span></p>
        </div>
      ) : <p className="lx-hint">Not segmented yet. Add its root and affixes in order{(dict.morphemes ?? []).length ? '' : '; morphemes you add here are also listed on the Morphology page'}.</p>}
      {editable && (
        <div className="lx-pick lx-morphadd">
          <input className="w-input" value={q} onChange={e => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
            placeholder="Add a morpheme: type its form or gloss" aria-label="Add a morpheme" maxLength={120}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (hits[0]) add(hits[0]); else if (q.trim()) void create(); } }} />
          {open && q.trim() && (
            <ul className="lx-pick-res" role="listbox">
              {hits.map(m => <li key={m.id}><button type="button" onMouseDown={e => e.preventDefault()} onClick={() => add(m)}><b>{morphLabel(m.form, m.kind)}</b><span>{m.gloss ?? m.meaning ?? ''}</span><small>{MORPH_KINDS.find(k => k.value === m.kind)?.label}</small></button></li>)}
              <li className="lx-pick-new" onMouseDown={e => e.preventDefault()}>
                <span>New morpheme “{q.trim()}” as</span>
                <select className="w-select sm" value={kind} onChange={e => setKind(e.target.value as MorphKind)} aria-label="Kind of the new morpheme">{MORPH_KINDS.map(k => <option key={k.value} value={k.value}>{k.label}</option>)}</select>
                <button type="button" className="w-btn sm" onClick={create}>Create</button>
              </li>
            </ul>
          )}
        </div>
      )}

      <EntryInflections dict={dict} entry={entry} set={set} editable={editable} />
      <div className="lx-sub">Inflected and derived forms</div>
      {morph.forms.length > 0 && (
        <div className="lx-ftable" role="table" aria-label="Inflected and derived forms">
          <div className="lx-ftr lx-fth" role="row"><span role="columnheader">Label</span><span role="columnheader">Form</span><span role="columnheader">IPA</span><span /></div>
          {morph.forms.map((f, i) => (
            <div key={i} className="lx-ftr" role="row">
              <input className="lx-in" value={f.label ?? ''} onChange={e => setForm(i, { label: e.target.value })} placeholder="plural, 1sg past…" aria-label={`Label of form ${i + 1}`} maxLength={120} disabled={!editable} />
              <input className="lx-in lx-serif" value={f.form} onChange={e => setForm(i, { form: e.target.value })} placeholder="Form" aria-label={`Form ${i + 1}`} maxLength={300} disabled={!editable} />
              <input className="lx-in lx-ipainput" value={f.ipa ?? ''} onChange={e => setForm(i, { ipa: e.target.value })} placeholder="IPA, optional" aria-label={`IPA of form ${i + 1}`} maxLength={300} disabled={!editable} />
              {editable ? <RowActs i={i} total={morph.forms.length} move={d => put({ forms: swap(morph.forms, i, d) })} remove={() => put({ forms: morph.forms.filter((_, k) => k !== i) })} what="form" /> : <span />}
            </div>
          ))}
        </div>
      )}
      {editable && <div className="lx-addrow">
        <button type="button" className="lx-addlink" onClick={() => put({ forms: [...morph.forms, { label: '', form: '' }] })}><Icon name="plus" />Add a form</button>
        <button type="button" className="lx-addlink" onClick={fill} disabled={!entry.headword.trim()} title={rules.length ? `${rules.length} ${rules.length === 1 ? 'rule applies' : 'rules apply'}` : 'Define rules on the Morphology page'}><Icon name="spark" />Fill from rules{rules.length ? ` (${rules.length})` : ''}</button>
        <Link href={`/l/${langId}/morphology`} className="lx-addlink">Morphemes and rules</Link>
      </div>}
    </>
  );
}


/* ── a recording for one pronunciation: record in the browser or upload a file; stored privately ── */
export function Audio({ lang, entryId, pron, editable }: { lang: string; entryId: string | null; pron: { id?: string; audio?: string | null; ipa: string }; editable: boolean }) {
  const toast = useToast();
  const [path, setPath] = useState<string | null>(pron.audio ?? null);
  const [url, setUrl] = useState<string | null>(null);
  const [rec, setRec] = useState<MediaRecorder | null>(null);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  useEffect(() => { setPath(pron.audio ?? null); setUrl(null); }, [pron.audio, pron.id]);
  if (!pron.id || !entryId) return path ? null : editable ? <span className="lx-audio-hint">Save to add a recording</span> : null;
  async function play() {
    try { const u = url ?? await audioUrl(path!); setUrl(u); requestAnimationFrame(() => { void audio.current?.play(); }); }
    catch (e) { toast({ kind: 'error', text: (e as Error).message }); }
  }
  async function store(blob: Blob) {
    setBusy(true);
    try { const np = await uploadAudio(lang, entryId!, pron.id!, blob); if (path) await deleteAudioFile(path).catch(() => undefined); setPath(np); setUrl(null); toast({ kind: 'ok', text: 'Recording saved.' }); }
    catch (e) { toast({ kind: 'error', text: (e as Error).message }); }
    setBusy(false);
  }
  async function record() {
    if (rec) { rec.stop(); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream); const chunks: Blob[] = [];
      r.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      r.onstop = () => { stream.getTracks().forEach(t => t.stop()); setRec(null); const b = new Blob(chunks, { type: r.mimeType || 'audio/webm' }); if (b.size) void store(b); };
      r.start(); setRec(r);
      setTimeout(() => { if (r.state === 'recording') r.stop(); }, 30000);
    } catch { toast({ kind: 'error', text: 'The microphone could not be used. Allow it in the browser, or upload a file instead.' }); }
  }
  return (
    <span className="lx-audio">
      {path && <button type="button" className="w-btn sm" onClick={play} aria-label={`Play the recording of ${pron.ipa}`}><span aria-hidden>▶</span>Play</button>}
      {url && <audio ref={audio} src={url} preload="auto" />}
      {editable && <>
        <button type="button" className={'w-btn sm' + (rec ? ' danger' : '')} onClick={record} disabled={busy} aria-pressed={!!rec}>{rec ? <><span className="lx-recdot" aria-hidden />Stop</> : path ? 'Re-record' : 'Record'}</button>
        <button type="button" className="w-btn sm" onClick={() => file.current?.click()} disabled={busy || !!rec}>Upload</button>
        <input ref={file} type="file" accept="audio/*" hidden onChange={e => { const f = e.target.files?.[0]; if (f) void store(f); e.target.value = ''; }} />
        {path && <button type="button" className="w-icon sm" aria-label="Remove the recording" disabled={busy} onClick={async () => { try { await removeAudio(pron.id!, path); setPath(null); setUrl(null); } catch (e) { toast({ kind: 'error', text: (e as Error).message }); } }}><Icon name="trash" /></button>}
      </>}
      {busy && <span className="lx-audio-hint">Saving…</span>}
    </span>
  );
}

/* ── discussion: everyone who can open the language can comment; editors resolve ── */
export function Discussion({ entryId, canModerate }: { entryId: string; canModerate: boolean }) {
  const toast = useToast();
  const [list, setList] = useState<Comment[] | null>(null);
  const [text, setText] = useState('');
  const [showResolved, setShowResolved] = useState(false);
  const [editing, setEditing] = useState<{ id: string; body: string } | null>(null);
  const load = useCallback(() => entryComments(entryId).then(setList, () => setList([])), [entryId]);
  useEffect(() => { void load(); }, [load]);
  const run = async (f: () => Promise<unknown>) => { try { await f(); await load(); } catch (e) { toast({ kind: 'error', text: (e as Error).message }); } };
  const open = (list ?? []).filter(c => !c.resolved), done = (list ?? []).filter(c => c.resolved);
  const shown = showResolved ? list ?? [] : open;
  return (
    <section className="lx-sec lx-discuss" aria-labelledby="sec-discussion">
      <h2 id="sec-discussion"><span className="lx-sec-t"><Icon name="note" />Discussion{open.length > 0 && <span className="lx-count">{open.length}</span>}</span>
        {done.length > 0 && <button type="button" className="d-linkbtn" onClick={() => setShowResolved(s => !s)}>{showResolved ? 'Hide resolved' : `Show ${done.length} resolved`}</button>}</h2>
      <div className="lx-sec-b">
        {list === null ? <p className="lx-hint">Loading…</p> : shown.length === 0 ? <p className="lx-hint">No open comments. Questions and suggestions about this entry go here; everyone who can open the language sees them.</p> : (
          <ol className="lx-comments">{shown.map(c => (
            <li key={c.id} className={c.resolved ? 'resolved' : ''}>
              <div className="lx-comment-h"><b>{c.mine ? 'You' : c.user_name}</b><time dateTime={c.created_at} title={fmtTime(c.created_at)}>{fmtTime(c.created_at)}</time>{c.updated_at !== c.created_at && <span className="d-dim">edited</span>}{c.resolved && <span className="lx-badge s-approved">Resolved</span>}</div>
              {editing?.id === c.id ? (
                <form onSubmit={e => { e.preventDefault(); const b = editing.body.trim(); if (b) void run(() => updateComment(c.id, { body: b })).then(() => setEditing(null)); }}>
                  <textarea className="w-input" rows={2} value={editing.body} onChange={e => setEditing({ id: c.id, body: e.target.value })} maxLength={4000} aria-label="Edit comment" />
                  <div className="lx-row"><button className="w-btn sm primary">Save</button><button type="button" className="w-btn sm" onClick={() => setEditing(null)}>Cancel</button></div>
                </form>
              ) : <p className="lx-comment-b">{c.body}</p>}
              <div className="lx-row lx-comment-acts">
                {(canModerate || c.mine) && <button type="button" className="d-linkbtn" onClick={() => run(() => updateComment(c.id, { resolved: !c.resolved }))}>{c.resolved ? 'Reopen' : 'Resolve'}</button>}
                {c.mine && editing?.id !== c.id && <button type="button" className="d-linkbtn" onClick={() => setEditing({ id: c.id, body: c.body })}>Edit</button>}
                {c.mine && <button type="button" className="d-linkbtn" onClick={() => { if (confirm('Delete this comment?')) void run(() => deleteComment(c.id)); }}>Delete</button>}
              </div>
            </li>
          ))}</ol>
        )}
        <form className="lx-comment-new" onSubmit={e => { e.preventDefault(); const b = text.trim(); if (b) void run(() => addComment(entryId, b)).then(() => setText('')); }}>
          <textarea className="w-input" rows={2} value={text} onChange={e => setText(e.target.value)} placeholder="Add a comment" aria-label="Add a comment" maxLength={4000}
            onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); (e.currentTarget.form as HTMLFormElement).requestSubmit(); } }} />
          <button className="w-btn sm primary" disabled={!text.trim()}>Comment</button>
        </form>
      </div>
    </section>
  );
}
