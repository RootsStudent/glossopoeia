'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Dict, Entry, Ety, FieldDef, Form, Morpheme, MorphKind, Relation, Section, Sense } from '@/lib/lexicon/types';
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
const full = (e: Entry): Entry => ({ ...emptyEntry(), ...e, senses: e.senses?.length ? e.senses : [{}], ety: e.ety ?? null });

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
        ? <EntryForm dict={dict} entry={entry} setEntry={setEntry} langId={langId} target={target} onReload={async () => { if (await saveNow()) await load(); }} />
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

/** The editor: every section of the entry, with an index to jump between them. */
function EntryForm({ dict, entry, setEntry, langId, target, onReload }: {
  dict: Dict; entry: Entry; setEntry: (f: (e: Entry | null) => Entry | null) => void; langId: string; target: string | null; onReload: () => Promise<void>;
}) {
  const hidden = new Set(dict.language.settings?.hidden_sections ?? []);
  const sections = ENTRY_SECTIONS.filter(s => !hidden.has(s.key));
  // open: the sections with something in them, the word and its meanings, and the one asked for
  const [open, setOpen] = useState<Set<string>>(() => new Set(['basic', 'meaning', ...sections.filter(s => sectionFilled(s.key, entry, dict) > 0).map(s => s.key), ...(target ? [target] : [])]));
  const [current, setCurrent] = useState(target ?? 'basic');
  const set = (p: Partial<Entry>) => setEntry(e => (e ? { ...e, ...p } : e));
  const setEty = (p: Partial<Ety>) => setEntry(e => (e ? { ...e, ety: { ...(e.ety ?? {}), ...p } } : e));
  const spell = spellingFor(dict);
  const fieldsIn = (s: Section) => dict.fields.filter(f => f.section === s);
  const jump = (k: string) => {
    setOpen(o => new Set([...o, k])); setCurrent(k);
    requestAnimationFrame(() => { const el = document.getElementById('sec-' + k); el?.scrollIntoView({ behavior: 'smooth', block: 'start' }); (el?.querySelector('input, textarea, select') as HTMLElement | null)?.focus({ preventScroll: true }); });
  };
  useEffect(() => { if (target) jump(target); }, [target]); // eslint-disable-line react-hooks/exhaustive-deps
  // the index follows the section being read
  useEffect(() => {
    const els = sections.map(s => document.getElementById('sec-' + s.key)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(list => { const v = list.filter(x => x.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]; if (v) setCurrent(v.target.id.slice(4)); }, { rootMargin: '-120px 0px -60% 0px' });
    els.forEach(el => io.observe(el));
    return () => io.disconnect();
  }, [sections.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const summary = (k: string) => {
    const n = sectionFilled(k, entry, dict);
    if (k === 'meaning') { const c = entry.senses.filter(x => (x.definition ?? '').trim() || (x.translation ?? '').trim() || (x.gloss ?? '').trim()).length; return c ? `${c} ${c === 1 ? 'sense' : 'senses'}` : 'None yet'; }
    if (k === 'basic') { const p = entry.prons.find(x => x.ipa.trim()); return p ? '/' + p.ipa.trim().replace(/^\/|\/$/g, '') + '/' : 'No pronunciation yet'; }
    return n ? `${n} ${n === 1 ? 'item' : 'items'}` : 'Not recorded';
  };
  const sec = (k: string, body: React.ReactNode) => hidden.has(k) ? null : (
    <section id={'sec-' + k} className={'lx-esec' + (open.has(k) ? '' : ' closed')} aria-labelledby={'h-' + k}>
      <h2 id={'h-' + k}>
        <button type="button" aria-expanded={open.has(k)} onClick={() => setOpen(o => { const n = new Set(o); if (n.has(k)) n.delete(k); else n.add(k); return n; })}>
          <Icon name="chev" /><span>{ENTRY_SECTIONS.find(s => s.key === k)!.title}</span><small>{summary(k)}</small>
        </button>
      </h2>
      {open.has(k) && <div className="lx-esec-b">{body}</div>}
    </section>
  );

  return (
    <div className="lx-eform">
      <nav className="lx-eindex" aria-label="Sections of the entry">
        {sections.map(s => { const n = sectionFilled(s.key, entry, dict); return (
          <button key={s.key} type="button" className={current === s.key ? 'on' : ''} aria-current={current === s.key ? 'true' : undefined} onClick={() => jump(s.key)}>
            <span>{s.title}</span>{n > 0 && <small>{n}</small>}
          </button>
        ); })}
      </nav>
      <div className="lx-form">
        {sec('basic', <>
          <div className="lx-grid2">
            <label className="w-label span2">Headword<input id="f-headword" className="w-input lx-hwinput lx-serif" value={entry.headword} onChange={e => set({ headword: e.target.value })} maxLength={300} required autoCapitalize="off" autoCorrect="off" spellCheck={false} /></label>
            <label className="w-label">Alternate spellings<input className="w-input" placeholder="Separate them with commas" value={entry.alt.join(', ')} onChange={e => set({ alt: e.target.value.split(',').map(x => x.trim()).filter((x, i, a) => x || i === a.length - 1) })} onBlur={() => set({ alt: entry.alt.filter(Boolean) })} /></label>
            <label className="w-label">Transliteration<input className="w-input" value={entry.translit ?? ''} onChange={e => set({ translit: e.target.value })} maxLength={300} /></label>
            <label className="w-label">Status<select className="w-select" value={entry.status} onChange={e => set({ status: e.target.value as Entry['status'] })}>{STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}</select></label>
          </div>
          <div className="lx-sub">Pronunciations</div>
          <ListEditor items={entry.prons} onChange={prons => set({ prons })} blank={{ ipa: '', label: '' }} addLabel="Add a pronunciation" render={(p, put) => <>
            <input className="w-input lx-ipainput" value={p.ipa} onChange={e => put({ ipa: e.target.value })} placeholder="IPA, e.g. ˈsuvan" aria-label="IPA" maxLength={300} autoCapitalize="off" autoCorrect="off" spellCheck={false} />
            {spell && entry.headword.trim() && <button type="button" className="w-btn sm" title="Make the IPA from the spelling rules on the Pronunciation page" onClick={() => put({ ipa: spell(entry.headword) })}>From spelling</button>}
            <input className="w-input" value={p.label ?? ''} onChange={e => put({ label: e.target.value })} placeholder="Label: dialect, register… (optional)" aria-label="Label" maxLength={80} />
            <Audio lang={langId} entryId={entry.id ?? null} pron={p} editable />
          </>} />
          {entry.prons.length === 0 && spell && entry.headword.trim() && <button type="button" className="w-btn sm" onClick={() => set({ prons: [{ ipa: spell(entry.headword), label: '' }] })}>Add the pronunciation from the spelling: /{spell(entry.headword)}/</button>}
          <Fields defs={fieldsIn('basic')} entry={entry} set={set} />
        </>)}

        {sec('meaning', <>
          <ListEditor items={entry.senses} onChange={senses => set({ senses })} blank={{}} addLabel="Add a sense" numbered render={(s, put) => <SenseEditor s={s} put={put} />} />
          <Fields defs={fieldsIn('meaning')} entry={entry} set={set} />
        </>)}

        {sec('grammar', <>
          <div className="lx-grid2">
            <label className="w-label">Part of speech
              <select className="w-select" value={entry.pos ?? ''} onChange={e => set({ pos: e.target.value || null })}><option value="">—</option>{dict.pos.map(p => <option key={p.id} value={p.id}>{p.name}{p.abbr ? ` (${p.abbr})` : ''}</option>)}</select>
            </label>
            <ClassPicker dict={dict} value={entry.cls} onChange={cls => set({ cls })} editable />
          </div>
          <Fields defs={fieldsIn('grammar')} entry={entry} set={set} />
          <p className="lx-hint">Properties such as gender, noun class, animacy or countability are this language’s own fields: add them in <Link href={`/l/${langId}/settings#fields`}>Language settings</Link>, with the parts of speech. No category is assumed.</p>
        </>)}

        {sec('usage', <>
          <ListEditor items={entry.examples} onChange={examples => set({ examples })} blank={{ sentence: '' }} addLabel="Add an example" numbered render={(x, put) => (
            <div className="lx-sense">
              <label className="w-label">Sentence<input className="w-input lx-serif" value={x.sentence} onChange={e => put({ sentence: e.target.value })} maxLength={2000} /></label>
              <label className="w-label">Word-by-word gloss<input className="w-input mono" value={x.gloss ?? ''} onChange={e => put({ gloss: e.target.value })} placeholder="river flow-PRS" maxLength={2000} autoCapitalize="off" /></label>
              <label className="w-label">Translation<input className="w-input" value={x.translation ?? ''} onChange={e => put({ translation: e.target.value })} maxLength={2000} /></label>
              <label className="w-label">Usage notes<input className="w-input" value={x.notes ?? ''} onChange={e => put({ notes: e.target.value })} maxLength={2000} /></label>
            </div>
          )} />
          <Fields defs={fieldsIn('usage')} entry={entry} set={set} />
        </>)}

        {sec('morphology', <>
          <MorphologyForm dict={dict} entry={entry} set={set} editable />
          <div className="lx-sub">Roots, compounds and derivations</div>
          <Relationships entry={entry} dict={dict} langId={langId} editable onChanged={onReload} only="morph" />
        </>)}

        {sec('etymology', <EtymologyForm ety={entry.ety ?? {}} setEty={setEty} langId={langId} sourceHeadword={entry.source_entry_headword ?? null} />)}

        {sec('relationships', <Relationships entry={entry} dict={dict} langId={langId} editable onChanged={onReload} only="other" />)}

        {sec('metadata', <>
          <TagPicker dict={dict} value={entry.tags} onChange={tags => set({ tags })} editable />
          <label className="w-label">Notes<textarea className="w-input" rows={3} value={entry.notes ?? ''} onChange={e => set({ notes: e.target.value })} maxLength={20000} /></label>
          <Fields defs={fieldsIn('metadata')} entry={entry} set={set} />
        </>)}
        {hidden.size > 0 && <p className="lx-hint">Some sections are hidden for this language. <Link href={`/l/${langId}/settings#sections`}>Choose sections</Link></p>}
      </div>
    </div>
  );
}

/** One sense: the definition and translation, with the gloss, usage label and context a tap away. */
function SenseEditor({ s, put }: { s: Sense; put: (p: Partial<Sense>) => void }) {
  const [more, setMore] = useState(!!((s.gloss ?? '').trim() || (s.usage ?? '').trim() || (s.context ?? '').trim()));
  return (
    <div className="lx-sense">
      <label className="w-label">Definition<textarea className="w-input" rows={Math.min(6, Math.max(1, Math.ceil((s.definition ?? '').length / 70)))} value={s.definition ?? ''} onChange={e => put({ definition: e.target.value })} maxLength={4000} /></label>
      <label className="w-label">English translation<input className="w-input" value={s.translation ?? ''} onChange={e => put({ translation: e.target.value })} maxLength={1000} placeholder="A short equivalent, e.g. river" /></label>
      {more ? (
        <div className="lx-grid3">
          <label className="w-label">Gloss<input className="w-input mono" value={s.gloss ?? ''} onChange={e => put({ gloss: e.target.value })} placeholder="river.N" maxLength={200} autoCapitalize="off" /></label>
          <label className="w-label">Usage label<input className="w-input" value={s.usage ?? ''} onChange={e => put({ usage: e.target.value })} placeholder="poetic, archaic…" maxLength={200} /></label>
          <label className="w-label">Context<input className="w-input" value={s.context ?? ''} onChange={e => put({ context: e.target.value })} placeholder="Where or how this sense is used" maxLength={1000} /></label>
        </div>
      ) : <button type="button" className="d-linkbtn lx-sense-more" onClick={() => setMore(true)}>Add a gloss, usage label or context</button>}
    </div>
  );
}

/* ── repeating rows (senses, pronunciations, examples, forms) with reorder and remove ── */
function ListEditor<T>({ items, onChange, blank, render, addLabel, numbered }: { items: T[]; onChange: (v: T[]) => void; blank: T; render: (it: T, put: (p: Partial<T>) => void) => React.ReactNode; addLabel: string; numbered?: boolean }) {
  const put = (i: number) => (p: Partial<T>) => onChange(items.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const mv = (i: number, d: -1 | 1) => { const a = [...items]; [a[i], a[i + d]] = [a[i + d], a[i]]; onChange(a); };
  return (
    <div className="lx-list">
      {items.map((it, i) => (
        <div className="lx-li" key={i}>
          {numbered && <span className="lx-num">{i + 1}</span>}
          <div className="lx-li-b">{render(it, put(i))}</div>
          <div className="lx-li-acts">
            <button type="button" className="w-icon sm" disabled={i === 0} onClick={() => mv(i, -1)} aria-label="Move up">↑</button>
            <button type="button" className="w-icon sm" disabled={i === items.length - 1} onClick={() => mv(i, 1)} aria-label="Move down">↓</button>
            <button type="button" className="w-icon sm" onClick={() => onChange(items.filter((_, k) => k !== i))} aria-label="Remove"><Icon name="close" /></button>
          </div>
        </div>
      ))}
      <button type="button" className="w-btn sm" onClick={() => onChange([...items, { ...blank }])}><Icon name="plus" />{addLabel}</button>
    </div>
  );
}

/* ── custom fields, rendered by kind ── */
function Fields({ defs, entry, set }: { defs: FieldDef[]; entry: Entry; set: (p: Partial<Entry>) => void }) {
  if (!defs.length) return null;
  const put = (id: string, v: unknown) => set({ fields: { ...entry.fields, [id]: v } });
  return (
    <div className="lx-grid2 lx-fields">
      {defs.map(f => {
        const v = entry.fields[f.id];
        const lbl = <>{f.name}{f.description && <small title={f.description}> ⓘ</small>}</>;
        switch (f.kind) {
          case 'longtext': return <label key={f.id} className="w-label span2">{lbl}<textarea className="w-input" rows={2} value={String(v ?? '')} onChange={e => put(f.id, e.target.value)} /></label>;
          case 'number': return <label key={f.id} className="w-label">{lbl}<input className="w-input" type="number" value={v == null ? '' : String(v)} onChange={e => put(f.id, e.target.value === '' ? null : Number(e.target.value))} /></label>;
          case 'choice': return <label key={f.id} className="w-label">{lbl}<select className="w-select" value={String(v ?? '')} onChange={e => put(f.id, e.target.value || null)}><option value="">—</option>{f.options.map(o => <option key={o}>{o}</option>)}</select></label>;
          case 'multichoice': {
            const arr = Array.isArray(v) ? (v as string[]) : [];
            return <fieldset key={f.id} className="w-label lx-multi"><legend>{lbl}</legend>{f.options.map(o => <label key={o}><input type="checkbox" checked={arr.includes(o)} onChange={e => put(f.id, e.target.checked ? [...arr, o] : arr.filter(x => x !== o))} />{o}</label>)}</fieldset>;
          }
          case 'boolean': return <label key={f.id} className="w-label lx-check"><input type="checkbox" checked={v === true} onChange={e => put(f.id, e.target.checked)} />{lbl}</label>;
          case 'date': return <label key={f.id} className="w-label">{lbl}<input className="w-input" type="date" value={String(v ?? '')} onChange={e => put(f.id, e.target.value || null)} /></label>;
          case 'url': return <label key={f.id} className="w-label">{lbl}<input className="w-input" type="url" value={String(v ?? '')} onChange={e => put(f.id, e.target.value || null)} placeholder="https://" /></label>;
          default: return <label key={f.id} className="w-label">{lbl}<input className="w-input" value={String(v ?? '')} onChange={e => put(f.id, e.target.value || null)} /></label>;
        }
      })}
    </div>
  );
}

function EtymologyForm({ ety, setEty, langId, sourceHeadword }: { ety: Ety; setEty: (p: Partial<Ety>) => void; langId: string; sourceHeadword: string | null }) {
  return (
    <>
      <div className="lx-grid2">
        <label className="w-label">Original root or etymon<input className="w-input lx-serif" value={ety.origin ?? ''} onChange={e => setEty({ origin: e.target.value })} placeholder="e.g. *suba" maxLength={300} /></label>
        <label className="w-label">Source language<input className="w-input" value={ety.source_language ?? ''} onChange={e => setEty({ source_language: e.target.value })} maxLength={120} /></label>
      </div>
      <EntryPick langId={langId} label="Source entry (in this language or another language of the project)" value={ety.source_entry ?? null} valueLabel={sourceHeadword}
        onChange={(id) => setEty({ source_entry: id })} />
      <label className="w-label">Borrowing<input className="w-input" value={ety.borrowing ?? ''} onChange={e => setEty({ borrowing: e.target.value })} placeholder="From where, when and how it was borrowed" maxLength={2000} /></label>
      <div className="lx-sub">Historical forms, oldest first</div>
      <ListEditor items={ety.forms ?? []} onChange={forms => setEty({ forms })} blank={{ form: '', label: '' }} addLabel="Add a historical form" render={(f, put) => <>
        <input className="w-input lx-serif" value={f.form} onChange={e => put({ form: e.target.value })} placeholder="Form" aria-label="Form" maxLength={300} />
        <input className="w-input" value={f.label ?? ''} onChange={e => put({ label: e.target.value })} placeholder="Stage or date" aria-label="Stage" maxLength={120} />
      </>} />
      <label className="w-label">Sound change history<textarea className="w-input mono" rows={3} value={ety.sound_changes ?? ''} onChange={e => setEty({ sound_changes: e.target.value })} maxLength={4000} /></label>
      <label className="w-label">Semantic development<textarea className="w-input" rows={2} value={ety.semantic ?? ''} onChange={e => setEty({ semantic: e.target.value })} maxLength={4000} /></label>
      <label className="w-label">Notes<textarea className="w-input" rows={2} value={ety.notes ?? ''} onChange={e => setEty({ notes: e.target.value })} maxLength={4000} /></label>
      <p className="lx-hint">Leave everything empty when the origin is unknown.</p>
    </>
  );
}

/** Finds an entry by headword or definition, in this language and the other languages of its project. */
function EntryPick({ langId, label, value, valueLabel, onChange, exclude }: { langId: string; label: string; value: string | null; valueLabel: string | null; onChange: (id: string | null, headword: string | null) => void; exclude?: string }) {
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
    <div className="w-label lx-pick">
      <span>{label}</span>
      {value ? (
        <span className="lx-picked"><b>{chosen ?? 'Linked entry'}</b><button type="button" className="d-linkbtn" onClick={() => { onChange(null, null); setChosen(null); }}>Remove</button></span>
      ) : (
        <>
          <input className="w-input" value={q} onChange={e => setQ(e.target.value)} placeholder="Type to find an entry…" aria-label={label} />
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
            : <EntryPick langId={langId} label="Entry" value={null} valueLabel={null} exclude={entry.id} onChange={(id, h) => id && setTarget({ id, h: h ?? '' })} />}
          <input className="w-input" value={note} onChange={e => setNote(e.target.value)} placeholder="Note (optional)" aria-label="Note" maxLength={1000} />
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
function ClassPicker({ dict, value, onChange, editable }: { dict: Dict; value: string | null; onChange: (v: string | null) => void; editable: boolean }) {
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
    <div className="w-label">
      <span>Word class</span>
      {adding ? (
        <form className="lx-row" onSubmit={e => { e.preventDefault(); void create(); }}>
          <input className="w-input" autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="New word class, e.g. animate" aria-label="New word class" maxLength={60} />
          <button className="w-btn sm primary" disabled={!name.trim()}>Add</button>
          <button type="button" className="w-btn sm" onClick={() => { setAdding(false); setName(''); }}>Cancel</button>
        </form>
      ) : (
        <select className="w-select" value={value ?? ''} disabled={!editable} onChange={e => { if (e.target.value === '+new') setAdding(true); else onChange(e.target.value || null); }} aria-label="Word class">
          <option value="">—</option>
          {dict.classes.map(c => <option key={c.id} value={c.id}>{c.symbol ? c.symbol + ' ' : ''}{c.name}</option>)}
          {editable && <option value="+new">New word class…</option>}
        </select>
      )}
    </div>
  );
}

function TagPicker({ dict, value, onChange, editable }: { dict: Dict; value: string[]; onChange: (v: string[]) => void; editable: boolean }) {
  const { update } = useDict();
  const toast = useToast();
  const [name, setName] = useState('');
  return (
    <div className="w-label">
      <span>Tags</span>
      <div className="lx-tagpick">
        {dict.tags.length === 0 && <span className="lx-hint">No tags yet.</span>}
        {dict.tags.map(t => (
          <label key={t.id} className={'lx-tagchk' + (value.includes(t.id) ? ' on' : '')}>
            <input type="checkbox" checked={value.includes(t.id)} onChange={e => onChange(e.target.checked ? [...value, t.id] : value.filter(x => x !== t.id))} />{t.name}
          </label>
        ))}
        {editable && (
          <form className="lx-tagnew" onSubmit={async e => {
            e.preventDefault(); const n = name.trim(); if (!n) return;
            try { const t = await insertDef<Dict['tags'][number]>('lx_tags', { language_id: dict.language.id, name: n }); update(d => ({ ...d, tags: [...d.tags, t].sort((a, b) => a.name.localeCompare(b.name)) })); onChange([...value, t.id]); setName(''); }
            catch (x) { toast({ kind: 'error', text: (x as Error).message }); }
          }}>
            <input className="w-input sm" value={name} onChange={e => setName(e.target.value)} placeholder="New tag" aria-label="New tag" maxLength={60} />
          </form>
        )}
      </div>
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
    toast({ kind: 'ok', text: `Added ${add.length} ${add.length === 1 ? 'form' : 'forms'} from the rules. Check them, then save.` });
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
      <div className="lx-list">
        {morph.forms.map((f, i) => (
          <div key={i} className="lx-li lx-formrow">
            <div className="lx-li-b">
              <input className="w-input" value={f.label ?? ''} onChange={e => setForm(i, { label: e.target.value })} placeholder="Label: plural, 1sg past…" aria-label="Label" maxLength={120} disabled={!editable} />
              <input className="w-input lx-serif" value={f.form} onChange={e => setForm(i, { form: e.target.value })} placeholder="Form" aria-label="Form" maxLength={300} disabled={!editable} />
              <input className="w-input lx-ipainput" value={f.ipa ?? ''} onChange={e => setForm(i, { ipa: e.target.value })} placeholder="IPA (optional)" aria-label="IPA" maxLength={300} disabled={!editable} />
            </div>
            {editable && <div className="lx-li-acts"><button type="button" className="w-icon sm" aria-label="Remove this form" onClick={() => put({ forms: morph.forms.filter((_, k) => k !== i) })}><Icon name="close" /></button></div>}
          </div>
        ))}
        {editable && <div className="lx-row">
          <button type="button" className="w-btn sm" onClick={() => put({ forms: [...morph.forms, { label: '', form: '' }] })}><Icon name="plus" />Add a form</button>
          <button type="button" className="w-btn sm" onClick={fill} disabled={!entry.headword.trim()} title={rules.length ? `${rules.length} ${rules.length === 1 ? 'rule applies' : 'rules apply'}` : 'Define rules on the Morphology page'}><Icon name="spark" />Fill from rules{rules.length ? ` (${rules.length})` : ''}</button>
          <Link href={`/l/${langId}/morphology`} className="d-linkbtn">Morphemes and rules</Link>
        </div>}
      </div>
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
