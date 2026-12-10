import { requireUser } from '@/lib/supabase/server';
import { createFolder, freshExampleCopy, joinByLink, removeFolder, renameFolder } from '../actions';
import { ensureExampleCopy } from '@/lib/examples';
import { myProjects } from '@/lib/data';
import type { ExploreRow } from '@/components/ExploreCard';
import { DashboardView, type DashProject } from '@/components/DashboardView';

export const metadata = { title: 'Home' };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ folder?: string; error?: string; q?: string; view?: string; sort?: string }> }) {
  const { folder, error, q: q0, view, sort } = await searchParams;
  const q = (q0 ?? '').trim().slice(0, 100);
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
  const withSum = (p: (typeof all)[number]): DashProject => {
    const s = sum.get(p.id);
    return { ...p, languages: s?.languages ?? [], words: s?.words ?? 0 };
  };
  const ql = q.toLowerCase();
  const hit = (p: DashProject) => !ql || p.name.toLowerCase().includes(ql) || (p.description ?? '').toLowerCase().includes(ql) || p.languages.some(l => l.toLowerCase().includes(ql));
  const order = (a: DashProject, b: DashProject) => sort === 'name' ? a.name.localeCompare(b.name) : b.updated_at.localeCompare(a.updated_at);
  const ownS = own.map(withSum);
  const mine = (q ? ownS : openFolder ? ownS.filter(p => p.folder_id === openFolder.id) : ownS.filter(p => !p.folder_id || !fl.some(f => f.id === p.folder_id))).filter(hit).sort(order);
  const shared = all.filter(p => p.owner_id !== user.id).map(withSum).filter(hit).sort(order);
  const allS = [...ownS, ...all.filter(p => p.owner_id !== user.id).map(withSum)];

  return (
    <DashboardView
      userId={user.id} name={profile?.display_name ?? null} error={error}
      folders={fl.map(f => ({ id: f.id, name: f.name, count: own.filter(p => p.folder_id === f.id).length }))}
      openFolder={openFolder} mine={mine} shared={shared} favorites={q ? [] : favorites}
      totals={{
        projects: own.length,
        languages: allS.reduce((n, p) => n + p.languages.length, 0),
        words: allS.reduce((n, p) => n + p.words, 0),
        published: own.filter(p => p.visibility === 'public').length,
        favourites: (favData ?? []).length,
      }}
      view={view === 'list' ? 'list' : 'grid'} sort={sort === 'name' ? 'name' : 'recent'} q={q}
      actions={{ createFolder, renameFolder, removeFolder, joinByLink, freshExampleCopy }}
    />
  );
}
