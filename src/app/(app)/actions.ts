'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/supabase/server';
import type { ProjectRole, Visibility } from '@/lib/types';
import { createExampleCopy, createStarterCopy, type Starter } from '@/lib/examples';
import { INTENTS } from '@/lib/dashboard/intents';

const str = (f: FormData, k: string) => { const v = String(f.get(k) ?? '').trim(); return v || null; };
function fail(message: string): never { throw new Error(message); }

// ── projects ──
export async function createProject(form: FormData) {
  const { supabase, user } = await requireUser();
  const start = str(form, 'start') ?? 'blank';
  const folder_id = str(form, 'folder_id');
  const intent = INTENTS[str(form, 'intent') ?? ''];
  if (start === 'examplish') {
    const id = await createStarterCopy(supabase, user.id, 'examplish');
    if (!id) fail('Could not create the starter project. Try again.');
    const name = str(form, 'name');
    if (name || folder_id) await supabase.from('projects').update({ ...(name ? { name } : {}), folder_id }).eq('id', id!);
    redirect(`/p/${id}?copy=1`);
  }
  if (start === 'example') {
    const id = await createExampleCopy(supabase, user.id);
    if (!id) fail('Could not create the example. Try again.');
    const name = str(form, 'name');
    if (name || folder_id) await supabase.from('projects').update({ ...(name ? { name } : {}), folder_id }).eq('id', id!);
    redirect(`/p/${id}?copy=1`);
  }
  const name = str(form, 'name') ?? (start === 'tutorial' ? 'My proto-language' : 'Untitled project');
  const color = str(form, 'color');
  const row: Record<string, unknown> = { owner_id: user.id, name, description: str(form, 'description'), folder_id };
  if (color && /^[a-z]{3,12}$/.test(color)) row.color = color;
  const category = (str(form, 'category') ?? intent?.category ?? '').slice(0, 40);
  if (category) row.category = category;
  let { data: project, error } = await supabase.from('projects').insert(row).select('id').single();
  // before the database updates that add categories and colours, create the project without them
  if (error && 'category' in row && /category/.test(error.message)) { delete row.category; ({ data: project, error } = await supabase.from('projects').insert(row).select('id').single()); }
  if (error && 'color' in row && /color/.test(error.message)) { delete row.color; ({ data: project, error } = await supabase.from('projects').insert(row).select('id').single()); }
  if (error || !project) fail(error?.message ?? 'Could not create the project.');
  // the project's first language, in the dictionary, named like the project
  const { data: lang } = await supabase.from('lx_languages').insert({ owner_id: user.id, project_id: project.id, name: name.slice(0, 120), description: str(form, 'description'), classification: 'Constructed' }).select('id').single();
  if (!lang) redirect(`/p/${project.id}`);
  await supabase.from('lx_pos').insert(POS_STARTER.map(([n, abbr], position) => ({ language_id: lang.id, name: n, abbr, position })));
  // the guided set-up opens the guide on the language's pages, starting with its sounds
  if (start === 'tutorial') redirect(`/l/${lang.id}/pronunciation?guide=1`);
  redirect(`/l/${lang.id}/${PAGE_OF_INTENT[intent?.hash ?? ''] ?? 'dictionary'}`);
}
const POS_STARTER: [string, string][] = [['Noun', 'n.'], ['Verb', 'v.'], ['Adjective', 'adj.'], ['Adverb', 'adv.'], ['Pronoun', 'pron.'], ['Preposition', 'prep.'], ['Conjunction', 'conj.'], ['Particle', 'part.'], ['Interjection', 'interj.'], ['Numeral', 'num.']];
const PAGE_OF_INTENT: Record<string, string> = { '#/dict': 'dictionary', '#/grammar': 'grammar', '#/sc': 'sound-changes', '#/langs': 'etymology' };

/** "Make my copy" of a starter project, from Home or the Learning Center. */
export async function copyStarter(form: FormData) {
  const kind = str(form, 'starter') as Starter | null;
  if (kind !== 'examplish' && kind !== 'italian') fail('That starter project does not exist.');
  const { supabase, user } = await requireUser();
  const id = await createStarterCopy(supabase, user.id, kind!);
  if (!id) fail('Could not create your copy. Try again.');
  redirect(`/p/${id}?copy=1`);
}

export async function freshExampleCopy() {
  const { supabase, user } = await requireUser();
  const id = await createExampleCopy(supabase, user.id);
  if (!id) fail('Could not create the example. Try again.');
  redirect(`/p/${id}?copy=1`);
}

export async function updateProject(projectId: string, patch: { name?: string; description?: string | null; folder_id?: string | null }) {
  const { supabase } = await requireUser();
  const { error } = await supabase.from('projects').update(patch).eq('id', projectId);
  if (error) fail(error.message);
  revalidatePath('/dashboard');
}

export async function deleteProject(projectId: string) {
  const { supabase } = await requireUser();
  const { error } = await supabase.from('projects').delete().eq('id', projectId);
  if (error) fail(error.message);
  revalidatePath('/', 'layout');
}

// ── folders ──
export async function createFolder(form: FormData) {
  const { supabase, user } = await requireUser();
  const name = str(form, 'name') ?? fail('Folder name required.');
  const { error } = await supabase.from('folders').insert({ owner_id: user.id, name });
  if (error) fail(error.message);
  revalidatePath('/dashboard');
}
export async function renameFolder(form: FormData) {
  const { supabase } = await requireUser();
  const id = str(form, 'id') ?? fail('Folder missing.');
  const name = str(form, 'name') ?? fail('Folder name required.');
  const { error } = await supabase.from('folders').update({ name: name.slice(0, 120) }).eq('id', id);
  if (error) fail(error.message);
  revalidatePath('/dashboard');
}
export async function removeFolder(form: FormData) {
  const { supabase } = await requireUser();
  const id = str(form, 'id') ?? fail('Folder missing.');
  await supabase.from('folders').delete().eq('id', id);
  revalidatePath('/dashboard');
  redirect('/dashboard');
}
export async function deleteFolder(id: string) {
  const { supabase } = await requireUser();
  await supabase.from('folders').delete().eq('id', id);
  revalidatePath('/dashboard');
}
export async function moveProjectToFolder(projectId: string, folderId: string | null) {
  await updateProject(projectId, { folder_id: folderId });
}

// ── sharing ──
export async function setVisibility(projectId: string, visibility: Visibility) {
  const { supabase } = await requireUser();
  const { error } = await supabase.from('projects').update({ visibility }).eq('id', projectId);
  if (error) fail(error.message);
  revalidatePath(`/p/${projectId}/settings`);
  revalidatePath('/explore', 'layout');
  revalidatePath('/dashboard');
}
export async function regenerateShareLink(projectId: string) {
  const { supabase } = await requireUser();
  const token = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
  const { error } = await supabase.from('projects').update({ share_token: token }).eq('id', projectId);
  if (error) fail(error.message);
  revalidatePath(`/p/${projectId}/settings`);
}
export async function inviteMember(form: FormData) {
  const { supabase, user } = await requireUser();
  const projectId = str(form, 'project_id') ?? fail('Missing project');
  const role = (str(form, 'role') ?? 'viewer') as ProjectRole;
  const { error } = await supabase.from('project_invitations').insert({
    project_id: projectId, email: str(form, 'email'), role: role === 'owner' ? 'editor' : role, invited_by: user.id,
  });
  if (error) fail(error.message);
  revalidatePath(`/p/${projectId}/settings`);
}
export async function revokeInvitation(id: string, projectId: string) {
  const { supabase } = await requireUser();
  await supabase.from('project_invitations').delete().eq('id', id);
  revalidatePath(`/p/${projectId}/settings`);
}
export async function setMemberRole(projectId: string, userId: string, role: ProjectRole) {
  const { supabase } = await requireUser();
  const { error } = await supabase.from('project_members').update({ role }).match({ project_id: projectId, user_id: userId });
  if (error) fail(error.message);
  revalidatePath(`/p/${projectId}/settings`);
}
export async function removeMember(projectId: string, userId: string) {
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from('project_members').delete().match({ project_id: projectId, user_id: userId });
  if (error) fail(error.message);
  revalidatePath(userId === user.id ? '/' : `/p/${projectId}/settings`, userId === user.id ? 'layout' : 'page');
  return { left: userId === user.id };
}
export async function joinByLink(form: FormData) {
  const { supabase } = await requireUser();
  let token = str(form, 'token') ?? fail('Paste a share link or code.');
  const m = token.match(/\/(join|invite)\/([A-Za-z0-9-]+)/);
  const isInvite = m?.[1] === 'invite';
  if (m) token = m[2];
  const { data, error } = await supabase.rpc(isInvite ? 'accept_invitation' : 'join_project_by_link',
    isInvite ? { p_token: token } : { p_share_token: token });
  if (error) {
    // a bare code could be either kind
    if (!m) {
      const retry = await supabase.rpc('accept_invitation', { p_token: token });
      if (!retry.error) redirect(`/p/${retry.data as string}`);
    }
    redirect('/dashboard?error=' + encodeURIComponent(error.message));
  }
  redirect(`/p/${data as string}`);
}

// ── profile ──
export async function saveProfile(form: FormData) {
  const { supabase, user } = await requireUser();
  const username = str(form, 'username')?.toLowerCase() ?? null;
  const { error } = await supabase.from('profiles').update({
    display_name: str(form, 'display_name'), username, bio: str(form, 'bio'),
  }).eq('id', user.id);
  if (error) redirect('/settings?error=' + encodeURIComponent(error.code === '23505' ? 'That username is taken.' :
    error.code === '23514' ? 'Usernames use 3–32 lowercase letters, digits or underscores.' : error.message));
  // the Supabase Users list (and the account itself) keep the name given at sign-up; keep it in step
  const dn = str(form, 'display_name');
  if (dn !== ((user.user_metadata as { display_name?: string } | null)?.display_name ?? null)) {
    await supabase.auth.updateUser({ data: { display_name: dn, full_name: dn } }).catch(() => null);
  }
  revalidatePath('/', 'layout');
  redirect('/settings?saved=1');
}
export async function saveAvatarPath(path: string | null) {
  const { supabase, user } = await requireUser();
  await supabase.from('profiles').update({ avatar_path: path }).eq('id', user.id);
  revalidatePath('/', 'layout');
}
export async function saveSettings(settings: Record<string, unknown>) {
  const { supabase, user } = await requireUser();
  const { data } = await supabase.from('profiles').select('settings').eq('id', user.id).single();
  await supabase.from('profiles').update({ settings: { ...(data?.settings ?? {}), ...settings } }).eq('id', user.id);
}
export async function changePassword(form: FormData) {
  const { supabase } = await requireUser();
  const pw = String(form.get('password') ?? '');
  if (pw.length < 8) redirect('/settings/password?error=' + encodeURIComponent('Use at least 8 characters.'));
  if (pw !== String(form.get('confirm') ?? '')) redirect('/settings/password?error=' + encodeURIComponent('Passwords do not match.'));
  const { error } = await supabase.auth.updateUser({ password: pw });
  if (error) redirect('/settings/password?error=' + encodeURIComponent(error.message));
  redirect('/settings?saved=1');
}

// ── account ──
export async function deleteAccount(form: FormData) {
  const { supabase, user } = await requireUser();
  if (String(form.get('confirm') ?? '').trim().toUpperCase() !== 'DELETE') redirect('/settings?error=' + encodeURIComponent('Type DELETE to confirm.'));
  const { data: files } = await supabase.storage.from('avatars').list(user.id);
  if (files?.length) await supabase.storage.from('avatars').remove(files.map(f => `${user.id}/${f.name}`));
  const { error } = await supabase.rpc('delete_my_account');
  if (error) redirect('/settings?error=' + encodeURIComponent(/function|does not exist/i.test(error.message) ? 'Account deletion isn’t available right now. Please try again later.' : error.message));
  await supabase.auth.signOut();
  redirect('/?deleted=1');
}
