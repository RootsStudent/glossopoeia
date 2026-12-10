import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { studioUrl } from '@/lib/studio';
import { timeAgo } from '@/lib/format';
import { tileColor, tileGradient, tileLetter } from '@/lib/tile';
import { FavoriteButton } from '@/components/FavoriteButton';
import { CopyProjectButton } from '@/components/CopyProjectButton';

interface Detail {
  id: string; name: string; description: string | null; published_at: string | null; updated_at: string; public: boolean; is_owner: boolean;
  owner_name: string; owner_avatar: string | null; favorites: number; favorited: boolean;
  languages: { name: string; note: string; words: number; rules: number; grammar: number; lessons: number }[];
}

async function load(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase.rpc('explore_project', { p_id: id });
  return { supabase, d: data as Detail | null };
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const r = await load((await params).id);
  if (!r?.d) return { title: 'Not found' };
  return { title: r.d.name, description: r.d.description ?? `A constructed language by ${r.d.owner_name}, published on Glossarium.` };
}

export default async function ExploreProject({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await load(id);
  if (!r?.d) notFound();
  const { supabase, d } = r;
  const { data: { user } } = await supabase.auth.getUser();
  const avatar = d.owner_avatar ? supabase.storage.from('avatars').getPublicUrl(d.owner_avatar).data.publicUrl : null;
  const words = d.languages.reduce((a, l) => a + l.words, 0);
  const plural = (n: number, one: string, many: string) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

  return (
    <article className="fade-in">
      <Link href="/explore" className="x-link">← Explore</Link>
      {!d.public && (
        <p role="status" className="x-card" style={{ padding: '12px 16px', marginTop: 12 }}>
          This conlang isn&rsquo;t published, so only you and its members can see this page. {d.is_owner && <Link href={`/p/${d.id}/settings`} className="x-link">Publish it</Link>}
        </p>
      )}
      <header className="x-hero" style={{ marginTop: 12, background: tileGradient(d.id) }}>
        <h1>{d.name}</h1>
        <p style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
          {avatar && <img src={avatar} alt="" style={{ width: 26, height: 26, borderRadius: 999, objectFit: 'cover' }} />}
          <span>by <b>{d.owner_name}</b></span>
          {d.published_at && <span>· published {timeAgo(d.published_at)}</span>}
          <span>· updated {timeAgo(d.updated_at)}</span>
        </p>
        {d.description && <p style={{ whiteSpace: 'pre-line', fontSize: 17, maxWidth: 760 }}>{d.description}</p>}
        <div className="x-stats">
          <div className="x-stat"><b>{d.languages.length}</b><span>{d.languages.length === 1 ? 'language' : 'languages'}</span></div>
          <div className="x-stat"><b>{words.toLocaleString()}</b><span>words</span></div>
          <div className="x-stat"><b>{d.favorites.toLocaleString()}</b><span>favourites</span></div>
        </div>
      </header>
      <div className="x-inline" style={{ marginTop: 16, alignItems: 'center' }}>
        <Link href={studioUrl(d.id)} className="x-btn x-btn-primary">Open it</Link>
        <FavoriteButton projectId={d.id} favorited={d.favorited} count={d.favorites} signedIn={!!user} big />
        {d.is_owner
          ? <Link href={`/p/${d.id}/settings`} className="x-btn">Sharing and publishing</Link>
          : <CopyProjectButton projectId={d.id} signedIn={!!user} />}
      </div>
      {!user && <p className="x-muted" style={{ fontSize: 14 }}>Anyone can open it and look around. <Link href={`/signup?next=/explore/${d.id}`} className="x-link">Create an account</Link> to favourite it or make your own copy.</p>}

      <section className="x-section">
        <div className="x-row-between"><h2 className="x-h2">Languages</h2></div>
        <ul className="x-grid">
          {d.languages.map((l, k) => (
            <li key={k} className="x-card" style={{ padding: 16, display: 'flex', gap: 12 }}>
              <span className="x-tile" style={{ background: tileColor(d.id + l.name) }} aria-hidden>{tileLetter(l.name)}</span>
              <div style={{ minWidth: 0 }}>
                <b style={{ font: '700 1.15rem var(--x-head)' }}>{l.name}</b>
                <p className="x-muted" style={{ margin: '2px 0 0', fontSize: 13.5 }}>
                  {[plural(l.words, 'word', 'words'), l.rules ? plural(l.rules, 'sound change', 'sound changes') : '', l.grammar ? plural(l.grammar, 'grammar section', 'grammar sections') : '', l.lessons ? plural(l.lessons, 'lesson', 'lessons') : ''].filter(Boolean).join(' · ')}
                </p>
                {l.note && <p style={{ margin: '6px 0 0', fontSize: 14.5, display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{l.note}</p>}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}
