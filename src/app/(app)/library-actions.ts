'use server';
import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/supabase/server';

/* Actions behind the project browser (Home, My projects, Shared, Starred, Trash).
   Each throws an Error with a message a person can act on; the browser shows it. */

const ID = /^[0-9a-f-]{36}$/i;
const COLORS = ['slate', 'blue', 'teal', 'green', 'olive', 'amber', 'rust', 'plum'];
function check(id: string) { if (!ID.test(id)) throw new Error('That item no longer exists.'); }
function refresh() { ['/dashboard', '/projects', '/recent', '/shared', '/starred', '/archived', '/trash', '/languages'].forEach(p => revalidatePath(p)); }
const missingUpdate = (e: { code?: string; message?: string } | null) =>
  !!e && (e.code === '42883' || e.code === 'PGRST202' || /function .* does not exist|Could not find the function/i.test(e.message ?? ''));
const NEEDS_UPDATE = 'The Trash needs the latest database update (supabase/migrations/20261212000012_trash_and_versions.sql). Run it in the Supabase SQL editor, then try again.';

// ── projects ──
export async function renameProject(id: string, patch: { name: string; description: string | null; color: string | null }) {
  check(id);
  const name = patch.name.trim().slice(0, 200);
  if (!name) throw new Error('Give the project a name.');
  const { supabase } = await requireUser();
  const row: Record<string, unknown> = { name, description: patch.description?.trim() || null };
  if (patch.color !== undefined) row.color = patch.color && COLORS.includes(patch.color) ? patch.color : null;
  let { error } = await supabase.from('projects').update(row).eq('id', id);
  if (error && 'color' in row && /color/.test(error.message)) { delete row.color; ({ error } = await supabase.from('projects').update(row).eq('id', id)); }
  if (error) throw new Error(error.message);
  refresh();
}

/** Archive (or bring back) a project: it leaves Home and My projects but stays whole and editable. Owner only. */
export async function archiveProject(id: string, on: boolean) {
  check(id);
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc('archive_project', { p_id: id, p_archive: on });
  if (missingUpdate(error)) throw new Error('Archiving needs the latest database update (supabase/fix-10.sql). Run it in the Supabase SQL editor, then try again.');
  if (error) throw new Error(error.code === '42501' ? 'Only the owner can archive this project.' : error.message);
  refresh();
}

/** A free label for what the project is: "Language", "Research project", "Language family"… */
export async function setCategory(id: string, category: string | null) {
  check(id);
  const { supabase } = await requireUser();
  const { error } = await supabase.from('projects').update({ category: category?.trim().slice(0, 40) || null }).eq('id', id);
  if (error && /category/.test(error.message)) throw new Error('Project categories need the latest database update (supabase/fix-10.sql).');
  if (error) throw new Error(error.message);
  refresh();
}

export async function moveProjects(ids: string[], folderId: string | null) {
  ids.forEach(check); if (folderId) check(folderId);
  const { supabase } = await requireUser();
  const { error } = await supabase.from('projects').update({ folder_id: folderId }).in('id', ids);
  if (error) throw new Error(error.code === '42501' ? 'You can only move your own projects into your own folders.' : error.message);
  refresh();
}

export async function setStar(id: string, on: boolean) {
  check(id);
  const { supabase, user } = await requireUser();
  const { error } = on
    ? await supabase.from('project_favorites').upsert({ user_id: user.id, project_id: id }, { onConflict: 'user_id,project_id', ignoreDuplicates: true })
    : await supabase.from('project_favorites').delete().eq('user_id', user.id).eq('project_id', id);
  if (error) throw new Error(error.message);
  refresh();
}

/** A full copy of the project (name, description, every language and word), in the same folder. */
export async function duplicateProject(id: string): Promise<string> {
  check(id);
  const { supabase, user } = await requireUser();
  const [{ data: p }, { data: ws }] = await Promise.all([
    supabase.from('projects').select('name, description, owner_id, folder_id').eq('id', id).maybeSingle(),
    supabase.from('workspaces').select('data').eq('project_id', id).maybeSingle(),
  ]);
  if (!p) throw new Error('That project no longer exists.');
  const { data: created, error } = await supabase.from('projects')
    .insert({ owner_id: user.id, name: ('Copy of ' + p.name).slice(0, 200), description: p.description, folder_id: p.owner_id === user.id ? p.folder_id : null })
    .select('id').single();
  if (error || !created) throw new Error(error?.message ?? 'Could not copy the project.');
  if (ws?.data) {
    const data = ws.data as { langs?: { pub?: boolean }[] };
    (data.langs ?? []).forEach(l => { delete l.pub; });
    const { error: e2 } = await supabase.rpc('save_workspace', { p_project_id: created.id, p_data: data, p_base_version: 0, p_force: false });
    if (e2) { await supabase.from('projects').delete().eq('id', created.id); throw new Error(e2.message); }
  }
  refresh();
  return created.id as string;
}

export async function trashProject(id: string) {
  check(id);
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc('trash_project', { p_id: id });
  if (missingUpdate(error)) throw new Error(NEEDS_UPDATE);
  if (error) throw new Error(error.code === '42501' ? 'Only the owner can delete a project. You can leave it instead.' : error.message);
  refresh();
}

export async function restoreProject(id: string) {
  check(id);
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc('restore_project', { p_id: id });
  if (error) throw new Error(missingUpdate(error) ? NEEDS_UPDATE : error.message);
  refresh();
}

/** Only from the Trash: removes the project and everything in it for good. */
export async function deleteForever(id: string) {
  check(id);
  const { supabase } = await requireUser();
  const { data: p } = await supabase.from('projects').select('deleted_at').eq('id', id).maybeSingle();
  if (!p) throw new Error('That project no longer exists.');
  if (!p.deleted_at) throw new Error('Move the project to the Trash first.');
  const { error } = await supabase.from('projects').delete().eq('id', id);
  if (error) throw new Error(error.message);
  refresh();
}

export async function emptyTrash() {
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from('projects').delete().eq('owner_id', user.id).not('deleted_at', 'is', null);
  if (error) throw new Error(error.message);
  refresh();
}

export async function leaveProject(id: string) {
  check(id);
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from('project_members').delete().eq('project_id', id).eq('user_id', user.id);
  if (error) throw new Error(error.message);
  refresh();
}

// ── folders ──
export async function newFolder(name: string, parentId: string | null) {
  if (parentId) check(parentId);
  const n = name.trim().slice(0, 120);
  if (!n) throw new Error('Give the folder a name.');
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from('folders').insert({ owner_id: user.id, name: n, parent_id: parentId });
  if (error) throw new Error(error.message);
  refresh();
}

export async function renameFolderTo(id: string, name: string) {
  check(id);
  const n = name.trim().slice(0, 120);
  if (!n) throw new Error('Give the folder a name.');
  const { supabase } = await requireUser();
  const { error } = await supabase.from('folders').update({ name: n }).eq('id', id);
  if (error) throw new Error(error.message);
  refresh();
}

/** Moves a folder (and everything in it) into another folder, or to the top level. */
export async function moveFolder(id: string, parentId: string | null) {
  check(id); if (parentId) check(parentId);
  const { supabase, user } = await requireUser();
  const { data: all } = await supabase.from('folders').select('id, parent_id').eq('owner_id', user.id);
  const parent = new Map(((all ?? []) as { id: string; parent_id: string | null }[]).map(f => [f.id, f.parent_id]));
  for (let cur: string | null | undefined = parentId, guard = 0; cur && guard < 100; cur = parent.get(cur), guard++) {
    if (cur === id) throw new Error('A folder cannot go inside itself.');
  }
  const { error } = await supabase.from('folders').update({ parent_id: parentId }).eq('id', id);
  if (error) throw new Error(error.message);
  refresh();
}

/** Deletes a folder but keeps what was in it: its projects and folders move up one level. */
export async function deleteFolderKeepContents(id: string) {
  check(id);
  const { supabase, user } = await requireUser();
  const { data: f } = await supabase.from('folders').select('parent_id').eq('id', id).eq('owner_id', user.id).maybeSingle();
  if (!f) throw new Error('That folder no longer exists.');
  const up = f.parent_id as string | null;
  const r1 = await supabase.from('projects').update({ folder_id: up }).eq('folder_id', id).eq('owner_id', user.id);
  if (r1.error) throw new Error(r1.error.message);
  const r2 = await supabase.from('folders').update({ parent_id: up }).eq('parent_id', id);
  if (r2.error) throw new Error(r2.error.message);
  const r3 = await supabase.from('folders').delete().eq('id', id);
  if (r3.error) throw new Error(r3.error.message);
  refresh();
}

// ── version history ──
export async function restoreVersion(projectId: string, snapshotId: number) {
  check(projectId);
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc('restore_workspace_snapshot', { p_project_id: projectId, p_snapshot_id: snapshotId });
  if (error) throw new Error(missingUpdate(error) ? NEEDS_UPDATE : error.code === '42501' ? 'Only editors can restore a version.' : error.message);
  revalidatePath(`/p/${projectId}/settings`);
}
