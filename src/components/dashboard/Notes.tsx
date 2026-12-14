'use client';
import { useEffect, useMemo, useState, useTransition } from 'react';
import type { DashLanguage, DashNote } from '@/lib/dashboard/types';
import { createNote, deleteNote, pinNote, updateNote, type NoteInput } from '@/app/(app)/dashboard/actions';
import { Icon } from '@/components/icons';
import { ago, langHref, useMounted } from './shared';

const LOCAL = 'gp.notes.local';
type LangOpt = { projectId: string; id: string; name: string; projectName: string };

/* A private scratchpad: ideas, vocabulary, unfinished grammar. A note can be linked to a language.
   Saved to the account; before the database update that adds notes, kept in this browser instead. */
export function NotesPanel({ notes: initial, ready, languages, full, limit = 5 }: {
  notes: DashNote[]; ready: boolean; languages: DashLanguage[]; full?: boolean; limit?: number;
}) {
  const mounted = useMounted();
  const [notes, setNotes] = useState<DashNote[]>(initial);
  const [local, setLocal] = useState<DashNote[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [q, setQ] = useState('');
  const [langF, setLangF] = useState('');
  const [all, setAll] = useState(false);
  useEffect(() => setNotes(initial), [initial]);
  useEffect(() => { try { setLocal(JSON.parse(localStorage.getItem(LOCAL) ?? '[]')); } catch {} }, []);
  const saveLocal = (list: DashNote[]) => { setLocal(list); try { localStorage.setItem(LOCAL, JSON.stringify(list)); } catch {} };

  const opts: LangOpt[] = useMemo(() => languages.map(l => ({ projectId: l.projectId, id: l.id, name: l.name, projectName: l.projectName })), [languages]);
  const list = ready ? notes : local;
  const sorted = useMemo(() => [...list].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt)), [list]);
  const filtered = sorted.filter(n => (!q.trim() || n.body.toLowerCase().includes(q.trim().toLowerCase())) && (!langF || `${n.projectId}|${n.langId}` === langF));
  const visible = full || all ? filtered : filtered.slice(0, limit);

  function run(fn: () => Promise<void>) {
    setError(null);
    start(async () => { try { await fn(); } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong. Try again.'); } });
  }
  const add = (n: NoteInput) => run(async () => {
    if (!ready) { saveLocal([{ id: 'local-' + Date.now(), body: n.body, projectId: n.projectId, langId: n.langId, langName: n.langName, pinned: false, updatedAt: new Date().toISOString() }, ...local]); return; }
    const r = await createNote(n);
    setNotes(x => [{ id: r.id, ...n, pinned: false, updatedAt: r.updatedAt }, ...x]);
  });
  const edit = (id: string, n: NoteInput) => run(async () => {
    if (!ready) { saveLocal(local.map(x => x.id === id ? { ...x, ...n, updatedAt: new Date().toISOString() } : x)); return; }
    const r = await updateNote(id, n);
    setNotes(x => x.map(y => y.id === id ? { ...y, ...n, updatedAt: r.updatedAt } : y));
  });
  const pin = (id: string, on: boolean) => run(async () => {
    if (!ready) { saveLocal(local.map(x => x.id === id ? { ...x, pinned: on } : x)); return; }
    setNotes(x => x.map(y => y.id === id ? { ...y, pinned: on } : y));
    await pinNote(id, on);
  });
  const remove = (id: string) => run(async () => {
    if (!ready) { saveLocal(local.filter(x => x.id !== id)); return; }
    setNotes(x => x.filter(y => y.id !== id));
    await deleteNote(id);
  });
  // notes kept in the browser move into the account once it can hold them
  const migrate = () => run(async () => {
    const moved: DashNote[] = [];
    for (const n of local) { const r = await createNote({ body: n.body, projectId: n.projectId, langId: n.langId, langName: n.langName }); moved.push({ ...n, id: r.id, updatedAt: r.updatedAt }); }
    setNotes(x => [...moved, ...x]); saveLocal([]);
  });

  return (
    <section className={'d-sec d-notes' + (full ? ' full' : '')} aria-labelledby="h-notes" id="notes">
      <div className="d-sec-h"><h2 id="h-notes">{full ? 'Notes' : 'Quick notes'}{full && <span className="d-count">{list.length}</span>}</h2></div>
      <Composer opts={opts} onSave={add} pending={pending} autoFocus={full && mounted && typeof location !== 'undefined' && location.hash === '#new-note'} />
      {error && <p role="alert" className="w-alert">{error}</p>}
      {!ready && <p className="d-foot">Notes are saved in this browser until the latest database update is installed; then they can be moved to your account.</p>}
      {ready && local.length > 0 && (
        <p className="d-migrate">{local.length} {local.length === 1 ? 'note is' : 'notes are'} saved only in this browser. <button type="button" className="d-linkbtn" onClick={migrate} disabled={pending}>Move to my account</button></p>
      )}
      {full && list.length > 0 && (
        <div className="d-toolbar">
          <label className="d-filter-q"><Icon name="search" /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search notes" aria-label="Search notes" /></label>
          <select className="d-select" value={langF} onChange={e => setLangF(e.target.value)} aria-label="Language">
            <option value="">All languages</option>
            {[...new Map(list.filter(n => n.langId).map(n => [`${n.projectId}|${n.langId}`, n.langName ?? n.langId])).entries()].map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
      )}
      {list.length === 0 ? (
        <p className="d-quiet">{full ? 'No notes yet.' : 'Jot down a word, a sound change to try, or a grammatical idea.'}</p>
      ) : (
        <ul className="d-notelist">
          {visible.map(n => <NoteRow key={n.id} n={n} opts={opts} mounted={mounted} pending={pending} onEdit={edit} onPin={pin} onDelete={remove} />)}
        </ul>
      )}
      {!full && filtered.length > limit && <button type="button" className="d-showall" onClick={() => setAll(a => !a)}>{all ? 'Show fewer' : `Show all ${filtered.length} notes`}</button>}
    </section>
  );
}

function Composer({ opts, onSave, pending, initial, onCancel, autoFocus }: {
  opts: LangOpt[]; onSave: (n: NoteInput) => void; pending: boolean; initial?: DashNote; onCancel?: () => void; autoFocus?: boolean;
}) {
  const [body, setBody] = useState(initial?.body ?? '');
  const [link, setLink] = useState(initial?.langId ? `${initial.projectId}|${initial.langId}` : '');
  const save = () => {
    if (!body.trim()) return;
    const o = opts.find(x => `${x.projectId}|${x.id}` === link);
    onSave({ body, projectId: o?.projectId ?? (initial?.projectId && link ? initial.projectId : null), langId: o?.id ?? (link ? initial?.langId ?? null : null), langName: o?.name ?? (link ? initial?.langName ?? null : null) });
    if (!initial) { setBody(''); }
  };
  return (
    <div className={'d-compose' + (initial ? ' editing' : '')}>
      <textarea value={body} onChange={e => setBody(e.target.value)} rows={initial ? 4 : 2} maxLength={20000} autoFocus={autoFocus || !!initial}
        placeholder="A new note… (Ctrl Enter to save)" aria-label={initial ? 'Edit note' : 'New note'}
        onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save(); } else if (e.key === 'Escape' && onCancel) onCancel(); }} />
      <div className="d-compose-bar">
        <select className="d-select" value={link} onChange={e => setLink(e.target.value)} aria-label="Link to a language">
          <option value="">Not linked to a language</option>
          {opts.map(o => <option key={o.projectId + o.id} value={`${o.projectId}|${o.id}`}>{o.name}{opts.filter(x => x.name === o.name).length > 1 ? ` (${o.projectName})` : ''}</option>)}
          {initial?.langId && !opts.some(o => `${o.projectId}|${o.id}` === link) && link && <option value={link}>{initial.langName ?? initial.langId}</option>}
        </select>
        <span className="d-sp" />
        {onCancel && <button type="button" className="w-btn" onClick={onCancel}>Cancel</button>}
        <button type="button" className="w-btn primary" onClick={save} disabled={pending || !body.trim()}>{initial ? 'Save' : 'Add note'}</button>
      </div>
    </div>
  );
}

function NoteRow({ n, opts, mounted, pending, onEdit, onPin, onDelete }: {
  n: DashNote; opts: LangOpt[]; mounted: boolean; pending: boolean;
  onEdit: (id: string, n: NoteInput) => void; onPin: (id: string, on: boolean) => void; onDelete: (id: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => { if (!confirm) return; const t = setTimeout(() => setConfirm(false), 4000); return () => clearTimeout(t); }, [confirm]);
  if (editing) return <li className="d-note"><Composer opts={opts} initial={n} pending={pending} onCancel={() => setEditing(false)} onSave={x => { onEdit(n.id, x); setEditing(false); }} /></li>;
  return (
    <li className={'d-note' + (n.pinned ? ' pinned' : '')}>
      <p className="d-note-body">{n.body}</p>
      <div className="d-note-m">
        {n.pinned && <span className="d-pinned"><Icon name="pin" />Pinned</span>}
        {n.langId && n.projectId ? <a href={langHref({ projectId: n.projectId, id: n.langId })} className="d-tag">{n.langName ?? n.langId}</a> : null}
        <span className="d-dim">{mounted ? ago(n.updatedAt) : ''}</span>
        <span className="d-sp" />
        <button type="button" className="w-icon sm" onClick={() => onPin(n.id, !n.pinned)} aria-pressed={n.pinned} aria-label={n.pinned ? 'Unpin' : 'Pin to the top'} title={n.pinned ? 'Unpin' : 'Pin to the top'}><Icon name="pin" /></button>
        <button type="button" className="w-icon sm" onClick={() => setEditing(true)} aria-label="Edit note" title="Edit"><Icon name="edit" /></button>
        <button type="button" className={'w-icon sm' + (confirm ? ' danger' : '')} onClick={() => (confirm ? onDelete(n.id) : setConfirm(true))} aria-label={confirm ? 'Click again to delete' : 'Delete note'} title={confirm ? 'Click again to delete' : 'Delete'}>
          {confirm ? <span className="d-confirm">Delete?</span> : <Icon name="trash" />}
        </button>
      </div>
    </li>
  );
}
