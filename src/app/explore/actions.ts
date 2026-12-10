'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { studioUrl } from '@/lib/studio';

const ID = /^[0-9a-f-]{36}$/i;

/** Favourite or unfavourite a published project. Returns the new state, or 'signin' for visitors. */
export async function toggleFavorite(projectId: string, on: boolean): Promise<'on' | 'off' | 'signin'> {
  if (!ID.test(projectId)) throw new Error('Not found');
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return 'signin';
  if (on) {
    const { error } = await supabase.from('project_favorites').upsert({ user_id: user.id, project_id: projectId }, { onConflict: 'user_id,project_id', ignoreDuplicates: true });
    if (error) throw new Error(error.code === '42501' ? 'This conlang is no longer published.' : error.message);
  } else {
    const { error } = await supabase.from('project_favorites').delete().eq('user_id', user.id).eq('project_id', projectId);
    if (error) throw new Error(error.message);
  }
  revalidatePath('/explore', 'layout');
  revalidatePath('/dashboard');
  return on ? 'on' : 'off';
}

/** Copy a published project into the signed-in user's own projects, then open it. */
export async function copyPublished(projectId: string) {
  if (!ID.test(projectId)) throw new Error('Not found');
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login?next=' + encodeURIComponent('/explore/' + projectId));
  const [{ data: info }, { data: ws }] = await Promise.all([
    supabase.rpc('explore_project', { p_id: projectId }),
    supabase.from('workspaces').select('data').eq('project_id', projectId).maybeSingle(),
  ]);
  const p = info as { name: string; owner_name: string; public: boolean } | null;
  if (!p || !ws?.data) throw new Error('This conlang is no longer published.');
  const { data: created, error } = await supabase.from('projects')
    .insert({ owner_id: user.id, name: (p.name + ' (copy)').slice(0, 200), description: `Copied from “${p.name}” by ${p.owner_name}.` })
    .select('id').single();
  if (error || !created) throw new Error(error?.message ?? 'Could not copy it');
  const data = ws.data as { langs?: { pub?: boolean }[] };
  // a copy is the user's own: drop any read-only marks
  (data.langs ?? []).forEach(l => { delete l.pub; });
  const { error: e2 } = await supabase.rpc('save_workspace', { p_project_id: created.id, p_data: data, p_base_version: 0, p_force: false });
  if (e2) throw new Error(e2.message);
  revalidatePath('/dashboard');
  redirect(studioUrl(created.id));
}
