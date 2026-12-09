'use client';
import { useTransition } from 'react';
import { moveProjectToFolder } from '@/app/(app)/actions';

export function ProjectFolderSelect({ projectId, folderId, folders }: { projectId: string; folderId: string | null; folders: { id: string; name: string }[] }) {
  const [pending, start] = useTransition();
  if (!folders.length) return null;
  return (
    <select aria-label="Folder" disabled={pending} defaultValue={folderId ?? ''} title="Move to folder" className="rounded-lg border border-line bg-panel px-2 py-1 text-sm text-ink"
      onChange={e => start(() => moveProjectToFolder(projectId, e.target.value || null))}>
      <option value="">{folderId ? "Take out of folder" : "Move to folder…"}</option>
      {folders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
    </select>
  );
}
