import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { studioUrl } from '@/lib/studio';
import { timeAgo } from '@/lib/format';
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
    <article className="space-y-8 fade-in">
      <Link href="/explore" className="font-semibold text-accent">← Explore</Link>
      {!d.public && (
        <p role="status" className="rounded-xl border border-line bg-soft px-4 py-3">
          This project isn&rsquo;t published, so only you and its members can see this page. {d.is_owner && <Link href={`/p/${d.id}/settings`} className="font-semibold text-accent">Publish it</Link>}
        </p>
      )}
      <header className="space-y-3">
        <h1 className="h-serif text-[38px] leading-tight">{d.name}</h1>
        <p className="flex flex-wrap items-center gap-2 text-muted">
          {avatar && <img src={avatar} alt="" className="h-7 w-7 rounded-full object-cover" />}
          <span>by <b className="text-ink">{d.owner_name}</b></span>
          {d.published_at && <span>· published {timeAgo(d.published_at)}</span>}
          <span>· updated {timeAgo(d.updated_at)}</span>
        </p>
        {d.description && <p className="max-w-3xl whitespace-pre-line text-lg">{d.description}</p>}
        <p className="text-muted">{plural(d.languages.length, 'language', 'languages')} · {plural(words, 'word', 'words')}</p>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Link href={studioUrl(d.id)} className="btn-primary px-6">Open it</Link>
          <FavoriteButton projectId={d.id} favorited={d.favorited} count={d.favorites} signedIn={!!user} big />
          {d.is_owner
            ? <Link href={`/p/${d.id}/settings`} className="btn-outline">Sharing and publishing</Link>
            : <CopyProjectButton projectId={d.id} signedIn={!!user} />}
        </div>
        {!user && <p className="text-sm text-muted">Anyone can open it and look around. <Link href={`/signup?next=/explore/${d.id}`} className="font-semibold text-accent">Create an account</Link> to favourite it or make your own copy.</p>}
      </header>

      <section className="space-y-3">
        <h2 className="h-serif text-2xl">Languages</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {d.languages.map((l, k) => (
            <li key={k} className="card p-4">
              <p className="h-serif text-xl">{l.name}</p>
              <p className="mt-1 text-sm text-muted">
                {[plural(l.words, 'word', 'words'), l.rules ? plural(l.rules, 'sound change', 'sound changes') : '', l.grammar ? plural(l.grammar, 'grammar section', 'grammar sections') : '', l.lessons ? plural(l.lessons, 'lesson', 'lessons') : ''].filter(Boolean).join(' · ')}
              </p>
              {l.note && <p className="mt-2 line-clamp-4 text-[15px]">{l.note}</p>}
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}
