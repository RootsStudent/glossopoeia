import Link from 'next/link';
import { requireUser } from '@/lib/supabase/server';
import { timeAgo } from '@/lib/format';
import { studioUrl } from '@/lib/studio';
import { createFolder, freshExampleCopy, joinByLink, removeFolder, renameFolder } from '../actions';
import { ensureExampleCopy } from '@/lib/examples';
import { ProjectActions } from '@/components/ProjectActions';
import { myProjects } from '@/lib/data';
import { ExploreCard, type ExploreRow } from '@/components/ExploreCard';

export const metadata = { title: 'Your projects' };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ folder?: string; error?: string }> }) {
  const { folder, error } = await searchParams;
  const { supabase, user } = await requireUser();
  const { data: me } = await supabase.from('profiles').select('settings').eq('id', user.id).single();
  await ensureExampleCopy(supabase, user.id, me?.settings ?? null);
  const [{ data: projects }, { data: folders }, { data: sums }, { data: profile }] = await Promise.all([
    myProjects(supabase, user.id, 'id, name, description, owner_id, folder_id, visibility, updated_at'),
    supabase.from('folders').select('id, name').order('position').order('name'),
    supabase.rpc('workspace_summaries'),
    supabase.from('profiles').select('display_name').eq('id', user.id).single(),
  ]);
  const sum = new Map(((sums ?? []) as { project_id: string; languages: string[]; words: number }[]).map(s => [s.project_id, s]));
  const all = (projects ?? []) as { id: string; name: string; description: string | null; owner_id: string; folder_id: string | null; visibility: string; updated_at: string }[];
  const { data: favData } = await supabase.rpc('explore_projects', { p_q: '', p_sort: 'new', p_limit: 12, p_offset: 0, p_only_favorites: true });
  const favorites = ((favData ?? []) as ExploreRow[]).filter(f => !all.some(p => p.id === f.id));
  const own = all.filter(p => p.owner_id === user.id);
  const fl = folders ?? [];
  const openFolder = folder ? fl.find(f => f.id === folder) ?? null : null;
  const mine = openFolder ? own.filter(p => p.folder_id === openFolder.id) : own.filter(p => !p.folder_id || !fl.some(f => f.id === p.folder_id));
  const shared = all.filter(p => p.owner_id !== user.id);

  const card = (p: (typeof all)[number], showFolder: boolean) => {
    const s = sum.get(p.id);
    return (
      <li key={p.id} className="card flex flex-col p-5 transition hover:border-accent">
        <Link href={studioUrl(p.id)} className="h-serif text-2xl leading-tight hover:text-accent">{p.name}</Link>
        <p className="mt-1 text-muted">
          {s?.languages?.length ? s.languages.join(' · ') : 'No languages yet'}
          {s ? <> · {s.words.toLocaleString()} {s.words === 1 ? 'word' : 'words'}</> : null}
        </p>
        {p.description && <p className="mt-2 line-clamp-2 text-[15px]">{p.description}</p>}
        {p.owner_id === user.id ? (
          <ProjectActions id={p.id} name={p.name} description={p.description ?? null} folderId={p.folder_id} folders={fl}
            left={<><span>{timeAgo(p.updated_at)}</span>{p.visibility !== 'private' && <span className="badge">{p.visibility === 'link' ? 'link' : 'published'}</span>}</>}
            right={<><Link href={`/p/${p.id}/settings`} className="font-semibold text-accent">Share</Link><Link href={studioUrl(p.id)} className="btn-primary px-3 py-1.5 text-sm">Open</Link></>} />
        ) : (
          <div className="mt-auto flex flex-wrap items-center gap-2 pt-4 text-sm text-muted">
            <span>{timeAgo(p.updated_at)}</span>
            <span className="badge">shared with you</span>
            <Link href={studioUrl(p.id)} className="btn-primary ml-auto px-3 py-1.5 text-sm">Open</Link>
          </div>
        )}
      </li>
    );
  };

  return (
    <div className="space-y-10 fade-in">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Welcome back{profile?.display_name ? `, ${profile.display_name}` : ''}</p>
          <h1 className="h-serif text-[34px]">Your projects</h1>
        </div>
        <div className="flex gap-2">
          <Link href="/projects/new" className="btn-primary">New project</Link>
        </div>
      </header>
      {error && <p role="alert" className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-danger">{error}</p>}

      {openFolder ? (
        <section className="space-y-4">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[15px]">
            <Link href="/dashboard" className="font-semibold text-accent">Your projects</Link><span className="text-muted">/</span>
            <span className="flex items-center gap-2 font-semibold"><FolderIcon className="h-5 w-5 text-accent" />{openFolder.name}</span>
          </nav>
          {mine.length === 0 ? (
            <div className="card space-y-2 p-8 text-center">
              <p className="h-serif text-2xl">This folder is empty</p>
              <p className="text-muted">Go back to your projects and use &ldquo;Move to folder&rdquo; on a project to put it here.</p>
            </div>
          ) : <ul className="grid gap-4 sm:grid-cols-2">{mine.map(p => card(p, true))}</ul>}
          <details className="card p-5">
            <summary className="cursor-pointer font-semibold text-accent">Folder settings</summary>
            <form action={renameFolder} className="mt-4 flex flex-wrap gap-2">
              <input type="hidden" name="id" value={openFolder.id} />
              <input name="name" defaultValue={openFolder.name} aria-label="Folder name" className="input flex-1" required maxLength={120} />
              <button className="btn-outline">Rename</button>
            </form>
            <form action={removeFolder} className="mt-4">
              <input type="hidden" name="id" value={openFolder.id} />
              <button className="btn-danger">Delete folder</button>
              <p className="mt-2 text-sm text-muted">The projects inside are kept and move back to Your projects.</p>
            </form>
          </details>
        </section>
      ) : (
        <>
          <section className="space-y-3">
            <h2 className="h-serif text-2xl">Folders</h2>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {fl.map(f => {
                const inside = own.filter(p => p.folder_id === f.id);
                return (
                  <li key={f.id}>
                    <Link href={`/dashboard?folder=${f.id}`} className="card group flex h-full flex-col gap-2 p-4 transition hover:border-accent">
                      <FolderIcon className="h-10 w-10 text-accent" filled />
                      <span className="truncate font-semibold group-hover:text-accent">{f.name}</span>
                      <span className="text-sm text-muted">{inside.length} {inside.length === 1 ? 'project' : 'projects'}</span>
                    </Link>
                  </li>
                );
              })}
              <li>
                <details className="card h-full p-4">
                  <summary className="flex cursor-pointer list-none flex-col gap-2 text-muted [&::-webkit-details-marker]:hidden">
                    <FolderIcon className="h-10 w-10" plus />
                    <span className="font-semibold text-accent">New folder</span>
                  </summary>
                  <form action={createFolder} className="mt-3 space-y-2">
                    <input name="name" placeholder="Folder name" aria-label="Folder name" className="input py-2" required maxLength={120} />
                    <button className="btn-primary w-full py-2">Create</button>
                  </form>
                </details>
              </li>
            </ul>
          </section>
          <section className="space-y-3">
            <h2 className="h-serif text-2xl">{fl.length ? 'Not in a folder' : 'Projects'}</h2>
            {mine.length === 0 ? (
              <div className="card space-y-3 p-8 text-center">
                <p className="h-serif text-2xl">{own.length ? 'Everything is in folders' : 'Start your first language'}</p>
                <p className="text-muted">{own.length ? 'Open a folder above to see its projects.' : 'Create a project, then build its proto-language, sound changes and daughters in the studio. Your Latin to Italian example shows how everything works.'}</p>
                {!own.length && <Link href="/projects/new" className="btn-primary">New project</Link>}
              </div>
            ) : <ul className="grid gap-4 sm:grid-cols-2">{mine.map(p => card(p, true))}</ul>}
          </section>
        </>
      )}

      {shared.length > 0 && (
        <section className="space-y-4">
          <h2 className="h-serif text-2xl">Shared with you</h2>
          <ul className="grid gap-4 sm:grid-cols-2">{shared.map(p => card(p, false))}</ul>
        </section>
      )}

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="h-serif text-2xl">Favourites</h2>
          <Link href="/explore" className="font-semibold text-accent">Explore conlangs</Link>
        </div>
        {favorites.length
          ? <ul className="grid gap-4 sm:grid-cols-2">{favorites.map(f => <ExploreCard key={f.id} p={f} signedIn avatarUrl={null} />)}</ul>
          : <p className="text-muted">Conlangs you favourite on Explore show up here.</p>}
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <form action={joinByLink} className="card space-y-3 p-5">
          <p className="font-semibold">Join a shared project</p>
          <input name="token" className="input" placeholder="Paste a share or invitation link" required />
          <button className="btn-outline">Join</button>
        </form>
        <form action={freshExampleCopy} className="card space-y-3 p-5">
          <p className="font-semibold">Latin to Italian, the example</p>
          <p className="text-sm text-muted">Vulgar Latin becoming Italian through real sound changes, with grammar and lessons. Get a fresh copy any time; it&rsquo;s yours alone.</p>
          <button className="btn-outline">Get a fresh copy</button>
        </form>
      </section>
    </div>
  );
}

function FolderIcon({ className, filled, plus }: { className?: string; filled?: boolean; plus?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round">
      <path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4.3l2 2.2h8.7A1.5 1.5 0 0 1 21 8.7v9.8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z" fill={filled ? 'currentColor' : 'none'} fillOpacity={filled ? 0.14 : 0} />
      {plus && <path d="M12 11v6M9 14h6" />}
    </svg>
  );
}
