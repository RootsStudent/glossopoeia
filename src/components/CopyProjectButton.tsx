'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { copyPublished } from '@/app/explore/actions';

export function CopyProjectButton({ projectId, signedIn }: { projectId: string; signedIn: boolean }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();
  return (
    <span style={{ display: 'inline-flex', flexDirection: 'column' }}>
      <button type="button" className="x-btn" disabled={pending}
        onClick={() => {
          if (!signedIn) { router.push('/login?next=' + encodeURIComponent('/explore/' + projectId)); return; }
          setErr(null);
          start(async () => { try { await copyPublished(projectId); } catch (e) { if (e && typeof e === 'object' && 'digest' in e && String((e as { digest: string }).digest).startsWith('NEXT_REDIRECT')) throw e; setErr(e instanceof Error ? e.message : 'Could not copy it'); } });
        }}>{pending ? 'Copying…' : 'Make my own copy'}</button>
      {err && <span role="alert" className="x-alert" style={{ marginTop: 4, fontSize: 12 }}>{err}</span>}
    </span>
  );
}
