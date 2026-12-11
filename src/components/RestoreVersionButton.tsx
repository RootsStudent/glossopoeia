'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { restoreVersion } from '@/app/(app)/library-actions';

export function RestoreVersionButton({ projectId, snapshotId, label }: { projectId: string; snapshotId: number; label: string }) {
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();
  if (!confirm) return <button type="button" className="w-btn" onClick={() => setConfirm(true)}>Restore</button>;
  return (
    <span className="w-inline">
      <button type="button" className="w-btn primary" disabled={pending} aria-label={`Restore the version from ${label}`}
        onClick={() => start(async () => { try { await restoreVersion(projectId, snapshotId); setMsg('Restored'); setConfirm(false); router.refresh(); } catch (e) { setMsg(e instanceof Error ? e.message : 'Could not restore.'); } })}>
        {pending ? 'Restoring…' : 'Restore this version'}
      </button>
      <button type="button" className="w-btn" onClick={() => setConfirm(false)}>Cancel</button>
      {msg && <span role="status" className="w-small">{msg}</span>}
    </span>
  );
}
