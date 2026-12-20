'use server';
import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/supabase/server';

/* Actions behind the language lists (Home, My languages, Shared with me, Recent, Starred).
   Each acts only where the person is allowed to, and throws an Error with a message a person can act on. */

const ID = /^[0-9a-f-]{36}$/i;
function check(ids: string[]) {
  if (!ids.length || ids.some(id => !ID.test(id))) throw new Error('That language no longer exists.');
}
function refresh() { ['/dashboard', '/languages', '/recent', '/shared', '/starred', '/trash', '/projects'].forEach(p => revalidatePath(p)); }
const plural = (n: number) => (n === 1 ? 'language' : 'languages');

/** Changes the languages the person may change, and says so when some could not be. */
async function patch(ids: string[], values: Record<string, unknown>, what: string) {
  check(ids);
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from('lx_languages').update(values).in('id', ids).select('id');
  if (error) throw new Error(error.message);
  const done = (data ?? []).length;
  refresh();
  if (done < ids.length) {
    throw new Error(done
      ? `${done} of ${ids.length} ${plural(ids.length)} ${what}. You can’t change the others: only their owners can.`
      : `You can’t change ${ids.length === 1 ? 'this language' : 'these languages'}: only ${ids.length === 1 ? 'its owner' : 'their owners'} can.`);
  }
}

export async function setLanguageStars(ids: string[], on: boolean) {
  check(ids);
  const { supabase, user } = await requireUser();
  const { error } = on
    ? await supabase.from('lx_language_stars').upsert(ids.map(language_id => ({ user_id: user.id, language_id })), { onConflict: 'user_id,language_id', ignoreDuplicates: true })
    : await supabase.from('lx_language_stars').delete().eq('user_id', user.id).in('language_id', ids);
  if (error) throw new Error(/lx_language_stars|42P01|PGRST20/.test(`${error.message} ${error.code}`) ? 'Stars aren’t available right now. Please try again later.' : error.message);
  refresh();
}

export async function renameLanguage(id: string, name: string, native: string | null) {
  const n = name.trim();
  if (!n) throw new Error('Give the language a name.');
  if (n.length > 120) throw new Error('The name is too long.');
  await patch([id], { name: n, native_name: native?.trim() || null }, 'renamed');
}

export async function archiveLanguages(ids: string[], on: boolean) {
  await patch(ids, { archived_at: on ? new Date().toISOString() : null }, on ? 'archived' : 'restored');
}

export async function trashLanguages(ids: string[]) {
  await patch(ids, { deleted_at: new Date().toISOString() }, 'moved to the Trash');
}

export async function moveLanguages(ids: string[], projectId: string | null) {
  if (projectId && !ID.test(projectId)) throw new Error('That project no longer exists.');
  await patch(ids, { project_id: projectId }, 'moved');
}

/** A copy of the language, owned by the person, next to the original. Returns the new language's id. */
export async function duplicateLanguage(id: string, name?: string): Promise<string> {
  check([id]);
  const { supabase } = await requireUser();
  const { data: src } = await supabase.from('lx_languages').select('name, project_id').eq('id', id).maybeSingle();
  if (!src) throw new Error('That language no longer exists.');
  const { data, error } = await supabase.rpc('lx_duplicate_language', { p_src: id, p_name: name?.trim() || `Copy of ${src.name}`, p_project: src.project_id ?? null });
  if (error) {
    if (error.code === '42883' || error.code === 'PGRST202' || /does not exist|Could not find the function/i.test(error.message)) throw new Error('Copying languages isn’t available right now. Please try again later.');
    if (/permission|not allowed|row-level/i.test(error.message) && src.project_id) {
      // no right to add to that project: the copy stands alone instead
      const r = await supabase.rpc('lx_duplicate_language', { p_src: id, p_name: name?.trim() || `Copy of ${src.name}` });
      if (r.error) throw new Error(r.error.message);
      refresh(); return r.data as string;
    }
    throw new Error(error.message);
  }
  refresh();
  return data as string;
}
