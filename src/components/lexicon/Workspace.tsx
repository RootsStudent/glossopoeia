'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icons';
import { deleteLanguageForever, updateLanguage } from '@/lib/lexicon/client';
import { Confirm, fmtDate } from './ui';

/* Shared types for the language lists, copying studio projects, and deleted languages. */

export interface LangRow {
  id: string; name: string; native_name: string | null; description: string | null; family: string | null; parent_id: string | null; parent_name: string | null;
  status: string; classification?: string | null; project_id: string | null; project_name: string | null; owner_name: string | null; role: string | null; entries: number;
  archived_at: string | null; deleted_at: string | null; created_at: string; updated_at: string; has_legacy: boolean;
}
export interface ProjectOpt { id: string; name: string; canEdit: boolean }
export interface StudioPending { id: string; name: string }
export interface OverviewData {
  languages: number; projects: number; entries: number;
  recent_languages: { id: string; name: string; native_name: string | null; project_name: string | null; entries: number; at: string }[];
  recent_projects: { id: string; name: string; description: string | null; languages: number; at: string }[];
  recent_entries: { id: string; headword: string; language_id: string; language_name: string; action: string; at: string }[];
  activity: { id: number; action: string; headword: string | null; summary: string | null; at: string; entry_id: string | null; language_id: string; language_name: string; user_name: string | null; mine: boolean }[];
}


/* ───────────────────────── copying studio projects ───────────────────────── */

export function StudioCopy({ projectId, label = 'Copy into the dictionary', auto, onDone }: { projectId: string; label?: string; auto?: boolean; onDone?: () => void }) {
  const router = useRouter();
  const [state, setState] = useState<{ busy: boolean; done?: boolean; n: number; total: number; err?: string; totals?: Record<string, number> }>({ busy: false, n: 0, total: 0 });
  const started = useRef(false);
  async function run() {
    setState({ busy: true, n: 0, total: 0 });
    const totals: Record<string, number> = { languages: 0, entries: 0, relations: 0, skipped: 0 };
    let from = 0;
    try {
      for (let guard = 0; guard < 500; guard++) {
        const res = await fetch('/api/lexicon/studio-copy', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ projectId, from }) });
        const j = await res.json().catch(() => ({ error: 'The server did not answer.' }));
        if (!res.ok || j.error) throw new Error(j.error ?? `Error ${res.status}`);
        for (const k of Object.keys(totals)) totals[k] += Number(j.totals?.[k]) || 0;
        from = j.next; setState({ busy: true, n: j.next, total: j.total, totals });
        if (j.done) break;
      }
      setState({ busy: false, done: true, n: from, total: from, totals });
      onDone?.(); router.refresh();
    } catch (e) { setState(s => ({ ...s, busy: false, err: `${(e as Error).message} Nothing is lost: trying again continues where it stopped.` })); }
  }
  useEffect(() => { if (auto && !started.current) { started.current = true; void run(); } }, [auto]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="ws-copy">
      {!state.done && <button type="button" className="w-btn primary" disabled={state.busy} onClick={run}><Icon name="import" />{state.busy ? `Copying… ${state.total ? Math.round((state.n / state.total) * 100) : 0}%` : state.err ? 'Try again' : label}</button>}
      {state.busy && <span className="lx-progress" role="progressbar" aria-valuemin={0} aria-valuemax={state.total || 1} aria-valuenow={state.n}><i style={{ width: `${state.total ? (state.n / state.total) * 100 : 3}%` }} /></span>}
      {state.done && state.totals && <span className="ws-copied" role="status"><Icon name="check" />Copied {state.totals.languages} {state.totals.languages === 1 ? 'language' : 'languages'}, {state.totals.entries.toLocaleString()} entries and {state.totals.relations.toLocaleString()} relationships{state.totals.skipped ? ` (${state.totals.skipped.toLocaleString()} already there)` : ''}.</span>}
      {state.err && <p className="w-alert" role="alert">{state.err}</p>}
    </div>
  );
}

export function StudioBanner({ pending }: { pending: StudioPending[] }) {
  const [open, setOpen] = useState(pending.length <= 3);
  return (
    <section className="ws-banner" aria-label="Projects to copy">
      <div className="ws-banner-h">
        <Icon name="import" />
        <div><b>{pending.length === 1 ? 'One project' : `${pending.length} projects`} from the studio can be copied into the new dictionary</b>
          <p>Copying reads the project and creates its languages and entries as separate, searchable records. The original project stays exactly as it is, and you can keep opening it in the studio.</p></div>
        {pending.length > 3 && <button type="button" className="w-btn sm" onClick={() => setOpen(o => !o)}>{open ? 'Hide' : 'Show'}</button>}
      </div>
      {open && <ul className="ws-pending">{pending.map(p => <li key={p.id}><Link href={`/p/${p.id}`}>{p.name}</Link><StudioCopy projectId={p.id} label="Copy" /></li>)}</ul>}
    </section>
  );
}

/* ───────────────────────── deleted languages ───────────────────────── */

export function LanguageTrash({ langs }: { langs: LangRow[] }) {
  const router = useRouter();
  const [forever, setForever] = useState<LangRow | null>(null), [err, setErr] = useState<string | null>(null);
  if (!langs.length) return null;
  const left = (d: string) => Math.max(0, 30 - Math.floor((Date.now() - new Date(d).getTime()) / 86400000));
  return (
    <section className="ws-sub ws-trash">
      <header className="ws-subhead"><div><h2>Deleted languages</h2><p className="lx-hint">Restored languages come back with all their entries. After 30 days they are deleted for good.</p></div></header>
      {err && <p className="w-alert" role="alert">{err}</p>}
      <div className="d-table-wrap">
        <table className="d-table">
          <thead><tr><th>Language</th><th className="num">Entries</th><th>Deleted</th><th><span className="w-sr">Actions</span></th></tr></thead>
          <tbody>{langs.map(l => (
            <tr key={l.id}>
              <td><b className="lx-serif">{l.name}</b>{l.project_name && <small className="d-dim"> · {l.project_name}</small>}</td>
              <td className="num">{l.entries.toLocaleString()}</td>
              <td className="d-dim">{fmtDate(l.deleted_at)} · {left(l.deleted_at!)} days left</td>
              <td className="ws-acts">
                <button type="button" className="w-btn sm" onClick={async () => { try { await updateLanguage(l.id, { deleted_at: null }); router.refresh(); } catch (e) { setErr((e as Error).message); } }}>Restore</button>
                <button type="button" className="w-btn sm danger" onClick={() => setForever(l)}>Delete forever…</button>
              </td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      {forever && (
        <Confirm title={`Delete ${forever.name} forever?`} action="Delete forever" typed={forever.name}
          body={<p>This permanently deletes the language and its {forever.entries.toLocaleString()} entries, with their senses, examples, etymologies and relationships. It cannot be undone. Export the dictionary first if you might want it back.</p>}
          onConfirm={async () => { try { await deleteLanguageForever(forever.id); setForever(null); router.refresh(); } catch (e) { setErr((e as Error).message); setForever(null); } }} onClose={() => setForever(null)} />
      )}
    </section>
  );
}
