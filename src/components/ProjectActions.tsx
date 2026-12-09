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
    <div className="flex gap-1">
      <button type="button" onClick={() => setMode(mode === 'edit' ? 'idle' : 'edit')} aria-expanded={mode === 'edit'} className="rounded-lg px-2.5 py-1.5 font-semibold text-accent hover:bg-soft" aria-label={`Edit ${name}`}>Edit</button>
      <button type="button" onClick={() => setMode(mode === 'delete' ? 'idle' : 'delete')} aria-expanded={mode === 'delete'} className="rounded-lg px-2.5 py-1.5 font-semibold text-danger hover:bg-danger/10" aria-label={`Delete ${name}`}>Delete</button>
    </div>
  );
  let panel: React.ReactNode = null;

  if (mode === 'edit') {
    panel = (
      <form
        className="mt-3 space-y-3 border-t border-line pt-4"
        onSubmit={e => {
          e.preventDefault();
          const nn = n.trim();
          if (!nn) { setError('Give the project a name.'); return; }
          run(() => updateProject(id, { name: nn.slice(0, 200), description: d.trim() || null, folder_id: f || null }));
        }}
      >
        <div>
          <label className="label" htmlFor={`n-${id}`}>Name</label>
          <input id={`n-${id}`} className="input" value={n} onChange={e => setN(e.target.value)} maxLength={200} autoFocus />
        </div>
        <div>
          <label className="label" htmlFor={`d-${id}`}>Description</label>
          <textarea id={`d-${id}`} className="input" rows={2} value={d} onChange={e => setD(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor={`f-${id}`}>Folder</label>
          <select id={`f-${id}`} className="input" value={f} onChange={e => setF(e.target.value)}>
            <option value="">Not in a folder</option>
            {folders.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </div>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="flex gap-2">
          <button className="btn-primary px-4 py-2 text-sm" disabled={pending}>{pending ? 'Saving…' : 'Save'}</button>
          <button type="button" className="btn-outline px-4 py-2 text-sm" onClick={() => { setMode('idle'); setN(name); setD(description ?? ''); setF(folderId ?? ''); setError(null); }}>Cancel</button>
        </div>
      </form>
    );
  }

  if (mode === 'delete') {
    panel = (
      <div role="alertdialog" aria-label={`Delete ${name}?`} className="mt-3 space-y-3 rounded-xl border border-danger/40 bg-danger/5 p-4">
        <p className="font-semibold">Delete “{name}”?</p>
        <p className="text-sm text-muted">This permanently deletes the project and every language, word, rule and lesson in it, for everyone it's shared with. It can't be undone.</p>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="flex gap-2">
          <button type="button" className="btn-danger px-4 py-2 text-sm" disabled={pending} onClick={() => run(() => deleteProject(id))}>{pending ? 'Deleting…' : 'Delete forever'}</button>
          <button type="button" className="btn-outline px-4 py-2 text-sm" onClick={() => { setMode('idle'); setError(null); }}>Cancel</button>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-auto pt-4">
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
        {left}
        {buttons}
        <div className="ml-auto flex items-center gap-2">{right}</div>
      </div>
      {panel}
    </div>
  );
}
