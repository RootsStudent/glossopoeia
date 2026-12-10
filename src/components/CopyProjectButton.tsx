'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { copyPublished } from '@/app/explore/actions';

export function CopyProjectButton({ projectId, signedIn }: { projectId: string; signedIn: boolean }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();
  return (
    <span className="inline-flex flex-col">
      <button type="button" className="btn-outline" disabled={pending}
        onClick={() => {
          if (!signedIn) { router.push('/login?next=' + encodeURIComponent('/explore/' + projectId)); return; }
          setErr(null);
          start(async () => { try { await copyPublished(projectId); } catch (e) { if (e && typeof e === 'object' && 'digest' in e && String((e as { digest: string }).digest).startsWith('NEXT_REDIRECT')) throw e; setErr(e instanceof Error ? e.message : 'Could not copy it'); } });
        }}>{pending ? 'Copying…' : 'Make my own copy'}</button>
      {err && <span role="alert" className="mt-1 text-xs text-danger">{err}</span>}
    </span>
  );
}
