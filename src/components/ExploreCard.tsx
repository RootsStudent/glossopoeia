import Link from 'next/link';
import { timeAgo } from '@/lib/format';
import { tileColor, tileGradient, tileLetter } from '@/lib/tile';
import { FavoriteButton } from './FavoriteButton';

export interface ExploreRow {
  id: string; name: string; description: string | null; owner_name: string; owner_avatar: string | null;
  languages: string[]; words: number; favorites: number; favorited: boolean; published_at: string | null; updated_at: string; total: number;
}

export function ExploreCard({ p, signedIn, avatarUrl }: { p: ExploreRow; signedIn: boolean; avatarUrl: string | null }) {
  const letters = p.languages.length ? p.languages.map(l => tileLetter(l)).join('') : tileLetter(p.name);
  return (
    <li className="x-pcard">
      <div className="top" style={{ background: tileGradient(p.id) }}>
        <span className="glyphs" aria-hidden>{letters.slice(0, 6)}</span>
        <span className="x-tile" style={{ background: 'rgba(255,255,255,.22)', boxShadow: 'none' }} aria-hidden>{tileLetter(p.name)}</span>
      </div>
      <div className="body">
        <Link href={`/explore/${p.id}`} className="name">{p.name}</Link>
        <span className="x-muted" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13.5 }}>
          {avatarUrl
            ? <img src={avatarUrl} alt="" style={{ width: 20, height: 20, borderRadius: 999, objectFit: 'cover' }} />
            : <span className="x-tile sm" style={{ width: 20, height: 20, fontSize: 11, borderRadius: 999, background: tileColor(p.owner_name) }} aria-hidden>{tileLetter(p.owner_name)}</span>}
          by {p.owner_name}{p.published_at && <> · {timeAgo(p.published_at)}</>}
        </span>
        <div className="langs">
          {p.languages.slice(0, 3).map((l, i) => <span key={i} className="lang">{l}</span>)}
          {p.languages.length > 3 && <span className="lang">+{p.languages.length - 3}</span>}
        </div>
        {p.description && <p className="desc">{p.description}</p>}
        <div className="foot">
          <FavoriteButton projectId={p.id} favorited={p.favorited} count={p.favorites} signedIn={signedIn} />
          <span className="x-words">{p.words.toLocaleString()} words</span>
          <Link href={`/explore/${p.id}`} className="x-btn x-btn-primary x-btn-sm open">View</Link>
        </div>
      </div>
    </li>
  );
}
