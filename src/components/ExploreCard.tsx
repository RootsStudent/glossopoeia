import Link from 'next/link';
import { timeAgo } from '@/lib/format';
import { FavoriteButton } from './FavoriteButton';

export interface ExploreRow {
  id: string; name: string; description: string | null; owner_name: string; owner_avatar: string | null;
  languages: string[]; words: number; favorites: number; favorited: boolean; published_at: string | null; updated_at: string; total: number;
}

export function ExploreCard({ p, signedIn, avatarUrl }: { p: ExploreRow; signedIn: boolean; avatarUrl: string | null }) {
  return (
    <li className="card flex flex-col p-5 transition hover:border-accent">
      <Link href={`/explore/${p.id}`} className="h-serif text-2xl leading-tight hover:text-accent">{p.name}</Link>
      <p className="mt-1 flex items-center gap-2 text-sm text-muted">
        {avatarUrl ? <img src={avatarUrl} alt="" className="h-5 w-5 rounded-full object-cover" /> : null}
        <span>by {p.owner_name}</span>
        {p.published_at && <span>· {timeAgo(p.published_at)}</span>}
      </p>
      <p className="mt-2 text-muted">
        {p.languages.length ? p.languages.slice(0, 4).join(' · ') + (p.languages.length > 4 ? ` +${p.languages.length - 4}` : '') : 'No languages yet'}
        {' · '}{p.words.toLocaleString()} {p.words === 1 ? 'word' : 'words'}
      </p>
      {p.description && <p className="mt-2 line-clamp-3 text-[15px]">{p.description}</p>}
      <div className="mt-auto flex items-center gap-2 pt-4">
        <FavoriteButton projectId={p.id} favorited={p.favorited} count={p.favorites} signedIn={signedIn} />
        <Link href={`/explore/${p.id}`} className="btn-primary ml-auto px-3 py-1.5 text-sm">View</Link>
      </div>
    </li>
  );
}
