import Link from 'next/link';
import { timeAgo } from '@/lib/format';
import { tileColor, tileLetter } from '@/lib/tile';
import { FavoriteButton } from './FavoriteButton';

export interface ExploreRow {
  id: string; name: string; description: string | null; owner_name: string; owner_avatar: string | null;
  languages: string[]; words: number; favorites: number; favorited: boolean; published_at: string | null; updated_at: string; total: number;
}

export function ExploreCard({ p, signedIn, avatarUrl }: { p: ExploreRow; signedIn: boolean; avatarUrl: string | null }) {
  return (
    <li className="x-pcard">
      <Link href={`/explore/${p.id}`} className="thumb" aria-hidden tabIndex={-1}>
        {p.languages.length ? p.languages.slice(0, 4).map((l, i) => <span key={i} className="tl"><i style={{ background: tileColor(p.id + l) }} />{l}</span>) : <span className="tl empty">No languages yet</span>}
      </Link>
      <div className="body">
        <div className="titlerow">
          <span className="x-tile sm" style={{ background: tileColor(p.id) }} aria-hidden>{tileLetter(p.name)}</span>
          <Link href={`/explore/${p.id}`} className="name">{p.name}</Link>
        </div>
        <span className="x-muted" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13.5 }}>
          {avatarUrl
            ? <img src={avatarUrl} alt="" style={{ width: 20, height: 20, borderRadius: 999, objectFit: 'cover' }} />
            : <span className="x-tile sm" style={{ width: 20, height: 20, fontSize: 11, borderRadius: 999, background: tileColor(p.owner_name) }} aria-hidden>{tileLetter(p.owner_name)}</span>}
          by {p.owner_name}{p.published_at && <> · {timeAgo(p.published_at)}</>}
        </span>
        {p.description && <p className="desc">{p.description}</p>}
        <div className="foot">
          <FavoriteButton projectId={p.id} favorited={p.favorited} count={p.favorites} signedIn={signedIn} />
          <span className="x-words">{p.words.toLocaleString()} lexemes</span>
          <Link href={`/explore/${p.id}`} className="x-btn x-btn-primary x-btn-sm open">View</Link>
        </div>
      </div>
    </li>
  );
}
