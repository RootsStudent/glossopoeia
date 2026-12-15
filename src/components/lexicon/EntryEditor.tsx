'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Dict, Entry, Ety, FieldDef, Relation, Row, Section } from '@/lib/lexicon/types';
import { REL_CHOICES, STATUSES, canEdit, emptyEntry, relLabel } from '@/lib/lexicon/types';
import { addRelation, deleteEntries, duplicateEntries, findEntries, insertDef, loadEntry, removeRelation, restoreChange, saveEntry } from '@/lib/lexicon/client';
import { Icon } from '@/components/icons';
import { useDict } from './DictProvider';
import { Confirm, fmtDate, fmtTime, useToast } from './ui';

const COLLAPSE_KEY = 'gp.entry.collapsed';

/** The compact row the dictionary keeps for an entry, rebuilt after a save. */
function toRow(e: Entry, id: string, ua: string): Row {
  const ety = e.ety;
  return {
    id, h: e.headword.trim(), a: e.alt, t: e.translit || null, p: e.pos, c: e.cls, s: e.status, i: e.prons[0]?.ipa?.trim() || null,
    d: e.senses.map(s => s.definition?.trim()).filter(Boolean) as string[], tr: e.senses.map(s => s.translation?.trim()).filter(Boolean) as string[],
    g: e.senses.map(s => s.gloss?.trim()).filter(Boolean) as string[], tg: e.tags, f: Object.fromEntries(Object.entries(e.fields).filter(([, v]) => v != null && v !== '' && !(Array.isArray(v) && !v.length))),
    x: e.examples.map(x => [x.sentence, x.translation, x.gloss].filter(Boolean).join(' ')).join(' ') || null,
    e: ety ? [ety.origin, ety.source_language, ety.borrowing, ety.semantic, ety.sound_changes, ...(ety.forms ?? []).map(f => f.form)].filter(Boolean).join(' ') || null : null,
    r: (e.relations ?? []).map(r => r.other.headword).join(' ') || null, n: e.notes || null, ca: e.created_at ?? new Date().toISOString(), ua,
  };
}
const strip = (e: Entry) => JSON.stringify({ ...e, relations: undefined, history: undefined, updated_at: undefined, created_at: undefined, source_entry_headword: undefined });

export function EntryEditor({ dict, entryId }: { dict: Dict; entryId: string }) {
  const { langId, update } = useDict();
  const router = useRouter();
  const toast = useToast();
  const isNew = entryId === 'new';
  const editable = canEdit(dict.role);
  const [entry, setEntry] = useState<Entry | null>(isNew ? emptyEntry() : null);
  const [saved, setSaved] = useState<string>(isNew ? strip(emptyEntry()) : '');
  const [err, setErr] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [collapsed, setCollapsed] = useState<string[]>([]);
  useEffect(() => { try { setCollapsed(JSON.parse(localStorage.getItem(COLLAPSE_KEY) ?? '[]')); } catch {} }, []);
  const flip = (k: string) => setCollapsed(c => { const n = c.includes(k) ? c.filter(x => x !== k) : [...c, k]; try { localStorage.setItem(COLLAPSE_KEY, JSON.stringify(n)); } catch {} return n; });

  const load = useCallback(async () => {
    if (isNew) return;
    setErr(null); setConflict(false);
    try {
      const e = await loadEntry(entryId);
      const full: Entry = { ...emptyEntry(), ...e, senses: e.senses.length ? e.senses : [{}], ety: e.ety ?? null };
      setEntry(full); setSaved(strip(full));
    } catch (x) { setErr((x as Error).message); }
  }, [entryId, isNew]);
  useEffect(() => { void load(); }, [load]);

  const dirty = !!entry && strip(entry) !== saved;
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);
  const leave = (href: string) => { if (!dirty || confirm('Leave without saving your changes?')) router.push(href); };

  const set = (p: Partial<Entry>) => setEntry(e => (e ? { ...e, ...p } : e));
  const setEty = (p: Partial<Ety>) => setEntry(e => (e ? { ...e, ety: { ...(e.ety ?? {}), ...p } } : e));

  async function save(then?: 'new') {
    if (!entry || busy) return;
    if (!entry.headword.trim()) { setErr('An entry needs a headword.'); document.getElementById('f-headword')?.focus(); return; }
    setBusy(true); setErr(null);
    try {
      const payload = { ...entry, base: isNew ? undefined : entry.updated_at };
      const r = await saveEntry(langId, payload);
      const fresh = isNew ? null : await loadEntry(r.id).catch(() => null);
      const next: Entry = fresh ? { ...emptyEntry(), ...fresh, senses: fresh.senses.length ? fresh.senses : [{}] } : { ...entry, id: r.id, updated_at: r.updated_at };
      const row = toRow(next, r.id, r.updated_at);
      update(d => ({ ...d, entries: isNew ? [...d.entries, row] : d.entries.map(x => (x.id === r.id ? row : x)) }));
      toast({ kind: 'ok', text: r.unchanged ? 'No changes to save.' : `Saved “${entry.headword.trim()}”.` });
      if (then === 'new') { const blank = emptyEntry(); setEntry(blank); setSaved(strip(blank)); if (!isNew) router.push(`/l/${langId}/entry/new`); return; }
      if (isNew) { setSaved(strip(next)); router.replace(`/l/${langId}/entry/${r.id}`); return; }
      setEntry(next); setSaved(strip(next));
    } catch (x) {
      const m = (x as Error).message;
      setErr(m); if (/changed by someone else|since you opened/i.test(m)) setConflict(true);
    } finally { setBusy(false); }
  }
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); void save(); } };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  // previous and next through the dictionary's current results
  const nav = useMemo(() => { try { return JSON.parse(sessionStorage.getItem(`gp.nav.${langId}`) ?? '[]') as string[]; } catch { return []; } }, [langId]);
  const at = nav.indexOf(entryId);

  if (err && !entry) return <div className="lx-state" role="alert"><b>This entry could not be opened.</b><p>{err}</p><Link href={`/l/${langId}/dictionary`} className="w-btn">Back to the dictionary</Link></div>;
  if (!entry) return <div className="lx-state" aria-busy="true"><span className="lx-spinner" aria-hidden />Loading the entry…</div>;

  const hidden = new Set(dict.language.settings?.hidden_sections ?? []);
  const fieldsIn = (s: Section) => dict.fields.filter(f => f.section === s);
  const sec = (key: string, title: string, body: React.ReactNode, extra?: React.ReactNode) => hidden.has(key) ? null : (
    <section className={'lx-sec' + (collapsed.includes(key) ? ' closed' : '')} aria-labelledby={'sec-' + key}>
      <h2 id={'sec-' + key}><button type="button" aria-expanded={!collapsed.includes(key)} onClick={() => flip(key)}><Icon name="chev" />{title}</button>{extra}</h2>
      {!collapsed.includes(key) && <div className="lx-sec-b">{body}</div>}
    </section>
  );
  const ro = !editable;

  return (
    <div className="lx-entry">
      <header className="lx-entry-h">
        <div className="lx-entry-nav">
          <button type="button" className="d-linkbtn" onClick={() => leave(`/l/${langId}/dictionary`)}>← Dictionary</button>
          {at >= 0 && <span className="lx-entry-pos">
            <button type="button" className="w-icon sm" disabled={at <= 0} onClick={() => leave(`/l/${langId}/entry/${nav[at - 1]}`)} aria-label="Previous entry"><Icon name="chevl" /></button>
            {at + 1} of {nav.length.toLocaleString()}
            <button type="button" className="w-icon sm flip" disabled={at >= nav.length - 1} onClick={() => leave(`/l/${langId}/entry/${nav[at + 1]}`)} aria-label="Next entry"><Icon name="chevl" /></button>
          </span>}
        </div>
        <div className="lx-entry-title">
          <h1>{entry.headword.trim() || (isNew ? 'New entry' : 'Untitled')}</h1>
          {entry.prons[0]?.ipa && <span className="lx-ipa">/{entry.prons[0].ipa.replace(/^\/|\/$/g, '')}/</span>}
          <span className={'lx-badge s-' + entry.status}>{STATUSES.find(s => s.value === entry.status)?.label}</span>
          {dirty && <span className="lx-dirty">Unsaved changes</span>}
        </div>
        {editable && (
          <div className="lx-entry-acts">
            {!isNew && <button type="button" className="w-btn sm" onClick={async () => { try { const [id] = await duplicateEntries(langId, [entryId]); router.push(`/l/${langId}/entry/${id}`); toast({ kind: 'ok', text: 'Duplicated. You are editing the copy.' }); } catch (x) { toast({ kind: 'error', text: (x as Error).message }); } }}><Icon name="copy" />Duplicate</button>}
            {!isNew && <button type="button" className="w-btn sm danger" onClick={() => setConfirmDel(true)}><Icon name="trash" />Delete</button>}
            <button type="button" className="w-btn" onClick={() => save('new')} disabled={busy}>Save and add another</button>
            <button type="button" className="w-btn primary" onClick={() => save()} disabled={busy || (!dirty && !isNew)} title="Ctrl+S">{busy ? 'Saving…' : 'Save'}</button>
          </div>
        )}
      </header>
      {err && <p className="w-alert" role="alert">{err} {conflict && <button type="button" className="d-linkbtn" onClick={load}>Reload the entry</button>}</p>}
      {ro && <p className="lx-ro">You can view this entry but not change it.</p>}

      <fieldset className="lx-form" disabled={ro}>
        {sec('basic', 'Basic information', <>
          <div className="lx-grid2">
            <label className="w-label">Headword<input id="f-headword" className="w-input lx-hwinput" value={entry.headword} onChange={e => set({ headword: e.target.value })} maxLength={300} required autoFocus={isNew} /></label>
            <label className="w-label">Status<select className="w-select" value={entry.status} onChange={e => set({ status: e.target.value as Entry['status'] })}>{STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}</select></label>
            <label className="w-label">Alternate spellings <span>(comma-separated)</span><input className="w-input" value={entry.alt.join(', ')} onChange={e => set({ alt: e.target.value.split(',').map(x => x.trim()).filter((x, i, a) => x || i === a.length - 1) })} onBlur={() => set({ alt: entry.alt.filter(Boolean) })} /></label>
            <label className="w-label">Transliteration<input className="w-input" value={entry.translit ?? ''} onChange={e => set({ translit: e.target.value })} maxLength={300} /></label>
          </div>
          <div className="lx-sub">Pronunciation</div>
          <ListEditor items={entry.prons} onChange={prons => set({ prons })} blank={{ ipa: '', label: '' }} addLabel="Add a pronunciation" render={(p, put) => <>
            <input className="w-input lx-ipainput" value={p.ipa} onChange={e => put({ ipa: e.target.value })} placeholder="IPA, e.g. ˈsuvan" aria-label="IPA" maxLength={300} />
            <input className="w-input" value={p.label ?? ''} onChange={e => put({ label: e.target.value })} placeholder="Label (dialect, register…), optional" aria-label="Label" maxLength={80} />
          </>} />
          <p className="lx-planned"><Icon name="clock" />Audio recordings are planned; they are not available yet.</p>
          <p className="lx-meta-line">Language: <b>{dict.language.name}</b>{dict.language.project_name && <> · {dict.language.project_name}</>}</p>
          <Fields defs={fieldsIn('basic')} entry={entry} set={set} />
        </>)}

        {sec('meaning', 'Meaning', <>
          <ListEditor items={entry.senses} onChange={senses => set({ senses })} blank={{}} addLabel="Add a sense" numbered render={(s, put) => (
            <div className="lx-sense">
              <label className="w-label">Definition<textarea className="w-input" rows={2} value={s.definition ?? ''} onChange={e => put({ definition: e.target.value })} maxLength={4000} /></label>
              <div className="lx-grid3">
                <label className="w-label">English translation<input className="w-input" value={s.translation ?? ''} onChange={e => put({ translation: e.target.value })} maxLength={1000} /></label>
                <label className="w-label">Gloss<input className="w-input mono" value={s.gloss ?? ''} onChange={e => put({ gloss: e.target.value })} placeholder="e.g. river.N" maxLength={200} /></label>
                <label className="w-label">Usage label<input className="w-input" value={s.usage ?? ''} onChange={e => put({ usage: e.target.value })} placeholder="poetic, archaic…" maxLength={200} /></label>
              </div>
              <label className="w-label">Context<input className="w-input" value={s.context ?? ''} onChange={e => put({ context: e.target.value })} maxLength={1000} /></label>
            </div>
          )} />
          <Fields defs={fieldsIn('meaning')} entry={entry} set={set} />
        </>)}

        {sec('grammar', 'Grammar', <>
          <div className="lx-grid2">
            <label className="w-label">Part of speech
              <select className="w-select" value={entry.pos ?? ''} onChange={e => set({ pos: e.target.value || null })}><option value="">—</option>{dict.pos.map(p => <option key={p.id} value={p.id}>{p.name}{p.abbr ? ` (${p.abbr})` : ''}</option>)}</select>
            </label>
            <label className="w-label">Word class
              <select className="w-select" value={entry.cls ?? ''} onChange={e => set({ cls: e.target.value || null })}><option value="">—</option>{dict.classes.map(c => <option key={c.id} value={c.id}>{c.symbol ? c.symbol + ' ' : ''}{c.name}</option>)}</select>
            </label>
          </div>
          <Fields defs={fieldsIn('grammar')} entry={entry} set={set} />
          <p className="lx-hint">Grammatical properties such as gender, number, case, noun class or aspect are defined for this language in <Link href={`/l/${langId}/settings#fields`}>Language settings</Link>; parts of speech and word classes there and on the <Link href={`/l/${langId}/word-classes`}>Word classes</Link> page.</p>
        </>)}

        {sec('usage', 'Usage', <>
          <ListEditor items={entry.examples} onChange={examples => set({ examples })} blank={{ sentence: '' }} addLabel="Add an example" numbered render={(x, put) => (
            <div className="lx-sense">
              <label className="w-label">Sentence<input className="w-input lx-serif" value={x.sentence} onChange={e => put({ sentence: e.target.value })} maxLength={2000} /></label>
              <label className="w-label">Word-by-word gloss<input className="w-input mono" value={x.gloss ?? ''} onChange={e => put({ gloss: e.target.value })} placeholder="river flow-PRS" maxLength={2000} /></label>
              <label className="w-label">Translation<input className="w-input" value={x.translation ?? ''} onChange={e => put({ translation: e.target.value })} maxLength={2000} /></label>
              <label className="w-label">Usage notes<input className="w-input" value={x.notes ?? ''} onChange={e => put({ notes: e.target.value })} maxLength={2000} /></label>
            </div>
          )} />
          <Fields defs={fieldsIn('usage')} entry={entry} set={set} />
        </>)}

        {sec('morphology', 'Morphology', <>
          {(() => {
            const morph = (entry.relations ?? []).filter(r => ['compound_of', 'has_root', 'derived_from'].includes(r.kind));
            return morph.length ? <ul className="lx-rels">{morph.map(r => <li key={r.id}><span>{relLabel(r, dict.reltypes)}</span><RelLink r={r} langId={langId} /></li>)}</ul>
              : <p className="lx-hint">Roots, compound parts and derivations are recorded as relationships (below).</p>;
          })()}
          <p className="lx-planned"><Icon name="clock" />Affixes, stems and inflected forms per entry come with the Morphology workspace (phase 2).</p>
        </>, <span className="w-navtag">Phase 2</span>)}

        {sec('etymology', 'Etymology', <EtymologyForm ety={entry.ety ?? {}} setEty={setEty} langId={langId} sourceHeadword={entry.source_entry_headword ?? null} />)}

        {sec('relationships', 'Relationships', <Relationships entry={entry} dict={dict} langId={langId} editable={editable} onChanged={load} />)}

        {sec('metadata', 'Metadata', <>
          <TagPicker dict={dict} value={entry.tags} onChange={tags => set({ tags })} editable={editable} />
          <p className="lx-planned"><Icon name="clock" />Collections are planned (phase 2).</p>
          <label className="w-label">Notes<textarea className="w-input" rows={3} value={entry.notes ?? ''} onChange={e => set({ notes: e.target.value })} maxLength={20000} /></label>
          <Fields defs={fieldsIn('metadata')} entry={entry} set={set} />
          {!isNew && <p className="lx-meta-line">Created {fmtDate(entry.created_at)} · Last modified {entry.updated_at ? fmtTime(entry.updated_at) : ''}</p>}
          {!isNew && <History entry={entry} editable={editable} onRestored={load} />}
        </>)}
      </fieldset>
      {hidden.size > 0 && <p className="lx-hint">Some sections are hidden for this language. <Link href={`/l/${langId}/settings#sections`}>Choose sections</Link></p>}

      {confirmDel && <Confirm title={`Delete “${entry.headword}”?`} action="Delete entry" onClose={() => setConfirmDel(false)}
        body={<p>Its definitions, examples and relationships are removed too. It stays in the language’s history and can be restored from the Trash section of the language settings.</p>}
        onConfirm={async () => {
          try { await deleteEntries(langId, [entryId]); update(d => ({ ...d, entries: d.entries.filter(r => r.id !== entryId) })); setSaved(strip(entry)); router.push(`/l/${langId}/dictionary`); toast({ kind: 'ok', text: 'Entry deleted.' }); }
          catch (x) { toast({ kind: 'error', text: (x as Error).message }); setConfirmDel(false); }
        }} />}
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

function RelLink({ r, langId }: { r: Relation; langId: string }) {
  return <Link href={`/l/${r.other.language_id}/entry/${r.other.id}`} className="lx-rel-a">{r.other.headword}{r.other.language_id !== langId && <small> {r.other.language_name}</small>}</Link>;
}

function Relationships({ entry, dict, langId, editable, onChanged }: { entry: Entry; dict: Dict; langId: string; editable: boolean; onChanged: () => Promise<void> }) {
  const toast = useToast();
  const [kind, setKind] = useState('related');
  const [target, setTarget] = useState<{ id: string; h: string } | null>(null);
  const [note, setNote] = useState('');
  if (!entry.id) return <p className="lx-hint">Save the entry first, then connect it to other entries.</p>;
  const rels = entry.relations ?? [];
  const groups = new Map<string, Relation[]>();
  for (const r of rels) { const l = relLabel(r, dict.reltypes); groups.set(l, [...(groups.get(l) ?? []), r]); }
  const choices = [...REL_CHOICES, ...dict.reltypes.flatMap(t => [{ value: 'custom:' + t.id, label: t.name }, ...(t.inverse_name ? [{ value: 'custom_inverse:' + t.id, label: t.inverse_name }] : [])])];
  return (
    <>
      {rels.length === 0 ? <p className="lx-hint">No relationships yet.</p> : (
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
      <p className="lx-hint">Relationships show from both entries. Adding one that exists from the other side does not create a duplicate. Entries of other languages in the same project can be linked too.</p>
    </>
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

function History({ entry, editable, onRestored }: { entry: Entry; editable: boolean; onRestored: () => Promise<void> }) {
  const toast = useToast();
  const h = entry.history ?? [];
  if (!h.length) return null;
  const what = (a: string) => ({ create: 'Created', update: 'Edited', import: 'Imported', restore: 'Restored', delete: 'Deleted' } as Record<string, string>)[a] ?? a;
  return (
    <div className="lx-history">
      <div className="lx-sub">Edit history</div>
      <ol>
        {h.map(c => (
          <li key={c.id}>
            <span><b>{what(c.action)}</b>{c.summary && c.action === 'update' ? `: ${c.summary}` : c.summary ? ` (${c.summary})` : ''}</span>
            <span className="d-dim">{c.user ?? 'Someone'} · {fmtTime(c.at)}</span>
            {editable && c.action === 'update' && <button type="button" className="d-linkbtn" onClick={async () => {
              if (!confirm('Bring back the entry as it was before this change? The current version stays in the history.')) return;
              try { await restoreChange(c.id); await onRestored(); toast({ kind: 'ok', text: 'Earlier version restored.' }); } catch (x) { toast({ kind: 'error', text: (x as Error).message }); }
            }}>Restore the version before this</button>}
          </li>
        ))}
      </ol>
    </div>
  );
}
