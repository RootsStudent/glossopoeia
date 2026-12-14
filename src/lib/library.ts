import { myProjects } from './data';

type Sb = { from: (t: string) => any; rpc: (fn: string, args?: Record<string, unknown>) => any };   // eslint-disable-line @typescript-eslint/no-explicit-any

export interface LibProject {
  id: string; name: string; description: string | null; ownerId: string; ownerName: string; mine: boolean;
  folderId: string | null; visibility: string; updatedAt: string; deletedAt: string | null; color: string | null;
  languages: string[]; words: number; starred: boolean; archivedAt: string | null; category: string | null;
}
export interface LibFolder { id: string; name: string; parentId: string | null }
export interface Library { projects: LibProject[]; archived: LibProject[]; trash: LibProject[]; folders: LibFolder[]; trashReady: boolean; archiveReady: boolean }

const BASE = 'id, name, description, owner_id, folder_id, visibility, updated_at';

/**
 * Everything the project browser shows: projects you own or are a member of, your folders,
 * stars, owners' names and language counts. Works before and after the database update that
 * adds the Trash: without it, nothing is in the Trash and deleting stays unavailable.
 */
export async function loadLibrary(supabase: Sb, userId: string): Promise<Library> {
  // newest database first; each older one lacks a few columns (archive and category, then Trash and colour)
  let trashReady = true, archiveReady = true;
  let res = await myProjects(supabase, userId, BASE + ', deleted_at, color, archived_at, category');
  if (res.error) { archiveReady = false; res = await myProjects(supabase, userId, BASE + ', deleted_at, color'); }
  if (res.error) { trashReady = false; res = await myProjects(supabase, userId, BASE); }
  const rows = (res.data ?? []) as { id: string; name: string; description: string | null; owner_id: string; folder_id: string | null; visibility: string; updated_at: string; deleted_at?: string | null; color?: string | null; archived_at?: string | null; category?: string | null }[];
  const owners = [...new Set(rows.map(r => r.owner_id))];
  const [{ data: folders }, { data: sums }, { data: stars }, { data: profiles }] = await Promise.all([
    supabase.from('folders').select('id, name, parent_id').eq('owner_id', userId).order('name'),
    supabase.rpc('workspace_summaries'),
    supabase.from('project_favorites').select('project_id').eq('user_id', userId),
    owners.length ? supabase.from('profiles').select('id, display_name, username').in('id', owners) : Promise.resolve({ data: [] }),
  ]);
  const sum = new Map(((sums ?? []) as { project_id: string; languages: string[]; words: number }[]).map(s => [s.project_id, s]));
  const starred = new Set(((stars ?? []) as { project_id: string }[]).map(s => s.project_id));
  const who = new Map(((profiles ?? []) as { id: string; display_name: string | null; username: string | null }[])
    .map(p => [p.id, (p.display_name ?? '').trim() || p.username || 'Unknown']));
  const all: LibProject[] = rows.map(r => ({
    id: r.id, name: r.name, description: r.description, ownerId: r.owner_id, mine: r.owner_id === userId,
    ownerName: r.owner_id === userId ? 'me' : who.get(r.owner_id) ?? 'Unknown',
    folderId: r.owner_id === userId ? r.folder_id : null, visibility: r.visibility, updatedAt: r.updated_at,
    deletedAt: r.deleted_at ?? null, color: r.color ?? null,
    languages: sum.get(r.id)?.languages ?? [], words: sum.get(r.id)?.words ?? 0, starred: starred.has(r.id),
    archivedAt: r.archived_at ?? null, category: r.category ?? null,
  }));
  return {
    projects: all.filter(p => !p.deletedAt && !p.archivedAt),
    archived: all.filter(p => !p.deletedAt && p.archivedAt),
    trash: all.filter(p => p.deletedAt && p.mine),
    folders: ((folders ?? []) as { id: string; name: string; parent_id: string | null }[]).map(f => ({ id: f.id, name: f.name, parentId: f.parent_id })),
    trashReady, archiveReady,
  };
}

/** The chain of folders from the top down to `id` (for breadcrumbs). */
export function folderPath(folders: LibFolder[], id: string | null): LibFolder[] {
  const out: LibFolder[] = [];
  const byId = new Map(folders.map(f => [f.id, f]));
  let cur = id ? byId.get(id) : undefined;
  for (let guard = 0; cur && guard < 50; guard++) { out.unshift(cur); cur = cur.parentId ? byId.get(cur.parentId) : undefined; }
  return out;
}
