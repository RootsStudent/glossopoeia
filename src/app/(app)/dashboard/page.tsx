import Link from 'next/link';
import { requireUser } from '@/lib/supabase/server';
import { loadLibrary } from '@/lib/library';
import { studioUrl } from '@/lib/studio';
import { timeAgo } from '@/lib/format';
import { Library } from '@/components/Library';

export const metadata = { title: 'Home' };

/* Home: get back into recent work, then the top level of your projects and folders. */
export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { supabase, user } = await requireUser();
  const lib = await loadLibrary(supabase, user.id);
  const recent = [...lib.projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 5);
  const intro = (<>{error && <p role="alert" className="w-alert">{error}</p>}{recent.length > 0 && (
    <section className="w-recent" aria-label="Recent projects">
      <h2>Recent</h2>
      <ol>
        {recent.map(p => (
          <li key={p.id}>
            <a href={studioUrl(p.id)}><span className={'w-mark' + (p.color ? ' c-' + p.color : '')} aria-hidden>{(p.name.trim()[0] ?? '·').toUpperCase()}</span><b>{p.name}</b></a>
            <small>{p.languages.slice(0, 3).join(', ')}{p.languages.length > 3 ? ` +${p.languages.length - 3}` : ''}{p.languages.length ? ' · ' : ''}{timeAgo(p.updatedAt)}{p.mine ? '' : ' · ' + p.ownerName}</small>
          </li>
        ))}
      </ol>
      <h2 className="w-sub">My projects <Link href="/projects">Open the full list</Link></h2>
    </section>
  )}</>);
  return (
    <Library mode="home" title="Home" intro={intro}
      projects={lib.projects.filter(p => p.mine && !p.folderId)} folders={lib.folders.filter(f => !f.parentId)}
      allFolders={lib.folders} path={[]} folderId={null} trashReady={lib.trashReady}
      emptyText="No projects yet. Use New project to start a language or a family." />
  );
}
