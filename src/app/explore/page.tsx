import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { ExploreCard, type ExploreRow } from '@/components/ExploreCard';

export const metadata = { title: 'Published work', description: 'Browse, search and favourite constructed languages published on Glossopoeia.' };
const PAGE = 24;
const SORTS: [string, string][] = [['popular', 'Most favourited'], ['new', 'Newest'], ['updated', 'Recently updated'], ['words', 'Most words']];

export default async function Explore({ searchParams }: { searchParams: Promise<{ q?: string; sort?: string; page?: string; tab?: string }> }) {
  const sp = await searchParams;
  const q = (sp.q ?? '').slice(0, 100);
  const sort = SORTS.some(s => s[0] === sp.sort) ? sp.sort! : 'popular';
  const page = Math.max(1, parseInt(sp.page ?? '1', 10) || 1);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const favs = sp.tab === 'favorites' && !!user;
  const { data, error } = await supabase.rpc('explore_projects', { p_q: q, p_sort: sort, p_limit: PAGE, p_offset: (page - 1) * PAGE, p_only_favorites: favs });
  const rows = (data ?? []) as ExploreRow[];
  // published dictionaries (from the relational dictionary; absent until supabase/fix-10.sql (or fix-12.sql) has run)
  type PubDict = { slug: string; name: string; native_name: string | null; description: string | null; entries: number };
  const pubs = !favs && page === 1 ? (((await supabase.rpc('lx_public_list')).data ?? []) as PubDict[])
    .filter(d => !q || (d.name + ' ' + (d.native_name ?? '') + ' ' + (d.description ?? '')).toLowerCase().includes(q.toLowerCase())).slice(0, 12) : [];
  const total = rows[0]?.total ?? 0;
  const pages = Math.max(1, Math.ceil(Number(total) / PAGE));
  const avatar = (path: string | null) => (path ? supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl : null);
  const href = (o: Record<string, string | number | undefined>) => {
    const u = new URLSearchParams();
    const all = { q, sort, tab: favs ? 'favorites' : undefined, ...o };
    Object.entries(all).forEach(([k, v]) => { if (v !== undefined && v !== '' && !(k === 'sort' && v === 'popular') && !(k === 'page' && String(v) === '1')) u.set(k, String(v)); });
    const s = u.toString(); return '/explore' + (s ? '?' + s : '');
  };

  return (
    <div className="fade-in">
      <section className="x-pagehead">
        <h1 className="x-h1">{favs ? 'Your favourites' : 'Published work'}</h1>
        <p className="x-muted" style={{ margin: '4px 0 0' }}>{favs ? 'Conlangs you hearted. Open one to browse it or copy it to build on.' : 'Published constructed languages: browse their lexicons, sound changes and grammars, favourite them, or copy one to build on.'}</p>
        <form action="/explore" className="x-inline" role="search" style={{ marginTop: 16 }}>
          {favs && <input type="hidden" name="tab" value="favorites" />}
          <input name="q" defaultValue={q} placeholder="Search by name, language or author" aria-label="Search conlangs" className="x-input" style={{ flex: '1 1 220px' }} />
          <select name="sort" defaultValue={sort} aria-label="Sort by" className="x-input" style={{ flex: '0 1 190px' }}>
            {SORTS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
          </select>
          <button className="x-btn x-btn-primary">Search</button>
        </form>
      </section>
      {pubs.length > 0 && (
        <section className="x-pubdicts" aria-label="Published dictionaries">
          <h2 className="x-h2">Published dictionaries</h2>
          <ul className="x-pubgrid">{pubs.map(d => (
            <li key={d.slug}><Link href={`/explore/d/${d.slug}`} className="x-pubcard">
              <b>{d.name}</b>{d.native_name && <i> {d.native_name}</i>}
              {d.description && <span>{d.description}</span>}
              <small>{d.entries.toLocaleString()} entries</small>
            </Link></li>
          ))}</ul>
        </section>
      )}

      <div className="x-row-between" style={{ marginTop: 20 }}>
        <span className="x-seg" role="group" aria-label="Show">
          <Link href={href({ tab: undefined, page: 1 })} aria-current={!favs ? 'page' : undefined}>All</Link>
          <Link href={user ? href({ tab: 'favorites', page: 1 }) : '/login?next=/explore?tab=favorites'} aria-current={favs ? 'page' : undefined}>Favourites</Link>
        </span>
        {total > 0 && <span className="x-muted" style={{ fontSize: 14 }}>{Number(total).toLocaleString()} {Number(total) === 1 ? 'conlang' : 'conlangs'}</span>}
      </div>

      {error && <p role="alert" className="x-alert" style={{ marginTop: 16 }}>Published work couldn&rsquo;t load. Try again in a moment.</p>}
      {!error && rows.length === 0 && (
        <div className="x-card x-empty" style={{ marginTop: 16 }}>
          <b>{favs ? 'No favourites yet' : q ? 'Nothing matches' : 'Nothing published yet'}</b>
          <span className="x-muted">{favs ? 'Tap the heart on a conlang to keep it here.' : q ? 'Try another word, or a language name.' : 'Publish one of your conlangs from its Share page and it will appear here.'}</span>
        </div>
      )}
      <ul className="x-grid" style={{ marginTop: 16 }}>
        {rows.map(p => <ExploreCard key={p.id} p={p} signedIn={!!user} avatarUrl={avatar(p.owner_avatar)} />)}
      </ul>

      {pages > 1 && (
        <nav className="x-tools" style={{ justifyContent: 'center', marginTop: 22 }} aria-label="Pages">
          {page > 1 && <Link href={href({ page: page - 1 })} className="x-btn">← Previous</Link>}
          <span className="x-muted" style={{ fontSize: 14 }}>Page {page} of {pages}</span>
          {page < pages && <Link href={href({ page: page + 1 })} className="x-btn">Next →</Link>}
        </nav>
      )}
      {user && <p className="x-muted" style={{ textAlign: 'center', fontSize: 14, marginTop: 22 }}>To publish a conlang, open <b>Share</b> on it and choose <b>Published</b>.</p>}
    </div>
  );
}
