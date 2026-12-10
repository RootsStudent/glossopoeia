'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toggleFavorite } from '@/app/explore/actions';

/* A heart with a count. Visitors without an account are sent to sign in. */
export function FavoriteButton({ projectId, favorited, count, signedIn, big }: { projectId: string; favorited: boolean; count: number; signedIn: boolean; big?: boolean }) {
  const [on, setOn] = useState(favorited);
  const [n, setN] = useState(count);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();
  return (
    <span className="inline-flex flex-col items-start">
      <button type="button" disabled={pending} aria-pressed={on}
        aria-label={on ? 'Remove from favourites' : 'Add to favourites'} title={on ? 'Remove from favourites' : 'Add to favourites'}
        onClick={() => {
          if (!signedIn) { router.push('/login?next=' + encodeURIComponent('/explore/' + projectId)); return; }
          const next = !on; setOn(next); setN(x => x + (next ? 1 : -1)); setErr(null);
          start(async () => {
            try { const r = await toggleFavorite(projectId, next); if (r === 'signin') router.push('/login'); }
            catch (e) { setOn(!next); setN(x => x + (next ? -1 : 1)); setErr(e instanceof Error ? e.message : 'Try again'); }
          });
        }}
        className={`inline-flex items-center gap-1.5 rounded-full border px-3 ${big ? 'py-2 text-base' : 'py-1 text-sm'} font-semibold transition ${on ? 'border-accent bg-soft text-accent' : 'border-line text-muted hover:border-accent hover:text-accent'}`}>
        <svg viewBox="0 0 24 24" aria-hidden="true" className={big ? 'h-5 w-5' : 'h-4 w-4'} fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round">
          <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
        </svg>
        <span>{n}</span>{big && <span className="font-normal">{on ? 'Favourited' : 'Favourite'}</span>}
      </button>
      {err && <span role="alert" className="mt-1 text-xs text-danger">{err}</span>}
    </span>
  );
}
