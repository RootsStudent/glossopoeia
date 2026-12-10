import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { ExploreCard, type ExploreRow } from '@/components/ExploreCard';

export const metadata = { title: 'Explore conlangs', description: 'Browse, search and favourite constructed languages published on Glossarium.' };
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
    <div className="space-y-6 fade-in">
      <header>
        <p className="eyebrow">Published on Glossarium</p>
        <h1 className="h-serif text-[34px]">Explore conlangs</h1>
        <p className="mt-1 max-w-2xl text-muted">Constructed languages people have published: open one to browse its dictionary, sound changes and grammar, favourite it, or make your own copy to build on.</p>
      </header>

      <form action="/explore" className="flex flex-wrap gap-2" role="search">
        {favs && <input type="hidden" name="tab" value="favorites" />}
        <input name="q" defaultValue={q} placeholder="Search by name, language, description or author" aria-label="Search conlangs" className="input min-w-0 flex-1" />
        <select name="sort" defaultValue={sort} aria-label="Sort by" className="input w-auto">
          {SORTS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
        </select>
        <button className="btn-primary">Search</button>
      </form>

      <nav className="flex gap-2" aria-label="Show">
        <Link href={href({ tab: undefined, page: 1 })} aria-current={!favs ? 'page' : undefined} className={`rounded-full border px-4 py-1.5 font-semibold ${!favs ? 'border-accent bg-soft text-accent' : 'border-line text-muted'}`}>All</Link>
        {user
          ? <Link href={href({ tab: 'favorites', page: 1 })} aria-current={favs ? 'page' : undefined} className={`rounded-full border px-4 py-1.5 font-semibold ${favs ? 'border-accent bg-soft text-accent' : 'border-line text-muted'}`}>Your favourites</Link>
          : <Link href="/login?next=/explore?tab=favorites" className="rounded-full border border-line px-4 py-1.5 font-semibold text-muted">Your favourites</Link>}
        {total > 0 && <span className="ml-auto self-center text-sm text-muted">{Number(total).toLocaleString()} {Number(total) === 1 ? 'conlang' : 'conlangs'}</span>}
      </nav>

      {error && <p role="alert" className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-danger">Explore couldn&rsquo;t load. Try again in a moment.</p>}
      {!error && rows.length === 0 && (
        <div className="card space-y-2 p-8 text-center">
          <p className="h-serif text-2xl">{favs ? 'No favourites yet' : q ? 'Nothing matches' : 'Nothing published yet'}</p>
          <p className="text-muted">{favs ? 'Tap the heart on a conlang to keep it here.' : q ? 'Try another word, or a language name.' : 'Publish one of your projects from its Share page and it will appear here.'}</p>
        </div>
      )}
      <ul className="grid gap-4 sm:grid-cols-2">
        {rows.map(p => <ExploreCard key={p.id} p={p} signedIn={!!user} avatarUrl={avatar(p.owner_avatar)} />)}
      </ul>

      {pages > 1 && (
        <nav className="flex items-center justify-center gap-3" aria-label="Pages">
          {page > 1 ? <Link href={href({ page: page - 1 })} className="btn-outline">Previous</Link> : <span />}
          <span className="text-sm text-muted">Page {page} of {pages}</span>
          {page < pages ? <Link href={href({ page: page + 1 })} className="btn-outline">Next</Link> : <span />}
        </nav>
      )}
      {user && <p className="text-center text-sm text-muted">To publish a project, open <b>Share</b> on it and choose <b>Published</b>.</p>}
    </div>
  );
}
