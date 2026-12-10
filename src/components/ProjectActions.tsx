'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { deleteProject, updateProject } from '@/app/(app)/actions';

type Folder = { id: string; name: string };

/* Edit (rename, description, folder) and Delete for a project card on the dashboard. */
export function ProjectActions({ id, name, description, folderId, folders, left, right }: {
  id: string; name: string; description: string | null; folderId: string | null; folders: Folder[];
  left?: React.ReactNode; right?: React.ReactNode;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<'idle' | 'edit' | 'delete'>('idle');
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(name);
  const [d, setD] = useState(description ?? '');
  const [f, setF] = useState(folderId ?? '');

  function run(fn: () => Promise<void>) {
    setError(null);
    start(async () => {
      try { await fn(); setMode('idle'); router.refresh(); }
      catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong. Try again.'); }
    });
  }

  const buttons = (
    <div className="x-inline" style={{ marginTop: 0 }}>
      <button type="button" onClick={() => setMode(mode === 'edit' ? 'idle' : 'edit')} aria-expanded={mode === 'edit'} className="x-btn x-btn-sm" aria-label={`Edit ${name}`}>Edit</button>
      <button type="button" onClick={() => setMode(mode === 'delete' ? 'idle' : 'delete')} aria-expanded={mode === 'delete'} className="x-btn x-btn-sm x-btn-danger" aria-label={`Delete ${name}`}>Delete</button>
    </div>
  );
  let panel: React.ReactNode = null;

  if (mode === 'edit') {
    panel = (
      <form
        className="x-edit"
        onSubmit={e => {
          e.preventDefault();
          const nn = n.trim();
          if (!nn) { setError('Give the project a name.'); return; }
          run(() => updateProject(id, { name: nn.slice(0, 200), description: d.trim() || null, folder_id: f || null }));
        }}
      >
        <div>
          <label className="x-label" htmlFor={`n-${id}`}>Name</label>
          <input id={`n-${id}`} className="x-input" value={n} onChange={e => setN(e.target.value)} maxLength={200} autoFocus />
        </div>
        <div>
          <label className="x-label" htmlFor={`d-${id}`}>Description</label>
          <textarea id={`d-${id}`} className="x-input" rows={2} value={d} onChange={e => setD(e.target.value)} />
        </div>
        <div>
          <label className="x-label" htmlFor={`f-${id}`}>Folder</label>
          <select id={`f-${id}`} className="x-input" value={f} onChange={e => setF(e.target.value)}>
            <option value="">Not in a folder</option>
            {folders.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </div>
        {error && <p role="alert" className="x-alert">{error}</p>}
        <div className="x-inline">
          <button className="x-btn x-btn-primary x-btn-sm" disabled={pending}>{pending ? 'Saving…' : 'Save'}</button>
          <button type="button" className="x-btn x-btn-sm" onClick={() => { setMode('idle'); setN(name); setD(description ?? ''); setF(folderId ?? ''); setError(null); }}>Cancel</button>
        </div>
      </form>
    );
  }

  if (mode === 'delete') {
    panel = (
      <div role="alertdialog" aria-label={`Delete ${name}?`} className="x-edit">
        <p style={{ margin: 0, fontWeight: 800 }}>Delete “{name}”?</p>
        <p className="x-muted" style={{ margin: 0, fontSize: 14 }}>This permanently deletes the project and every language, word, rule and lesson in it, for everyone it's shared with. It can't be undone.</p>
        {error && <p role="alert" className="x-alert">{error}</p>}
        <div className="x-inline">
          <button type="button" className="x-btn x-btn-sm x-btn-danger" disabled={pending} onClick={() => run(() => deleteProject(id))}>{pending ? 'Deleting…' : 'Delete forever'}</button>
          <button type="button" className="x-btn x-btn-sm" onClick={() => { setMode('idle'); setError(null); }}>Cancel</button>
        </div>
      </div>
    );
  }

  return (
    <div className="foot-wrap">
      <div className="foot">
        {left}
        {buttons}
        <div className="open" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>{right}</div>
      </div>
      {panel}
    </div>
  );
}
