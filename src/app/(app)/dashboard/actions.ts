'use server';
import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/supabase/server';

/* Personal notes (the scratchpad on Home and in the Research Library). Private to their author. */

const ID = /^[0-9a-f-]{36}$/i;
const MISSING = 'Notes need the latest database update (supabase/fix-10.sql). Until then they are kept in this browser.';
const missing = (e: { code?: string; message?: string } | null) => !!e && (e.code === '42P01' || e.code === 'PGRST205' || /user_notes/.test(e.message ?? ''));
function refresh() { revalidatePath('/dashboard'); revalidatePath('/research'); }

export interface NoteInput { body: string; projectId: string | null; langId: string | null; langName: string | null }

function clean(n: NoteInput) {
  const body = n.body.replace(/\r\n/g, '\n').slice(0, 20000);
  if (!body.trim()) throw new Error('The note is empty.');
  const projectId = n.projectId && ID.test(n.projectId) ? n.projectId : null;
  return { body, project_id: projectId, lang_id: projectId ? n.langId?.slice(0, 80) || null : null, lang_name: projectId ? n.langName?.slice(0, 200) || null : null };
}

export async function createNote(n: NoteInput): Promise<{ id: string; updatedAt: string }> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from('user_notes').insert(clean(n)).select('id, updated_at').single();
  if (missing(error)) throw new Error(MISSING);
  if (error || !data) throw new Error(error?.message ?? 'Could not save the note.');
  refresh();
  return { id: data.id, updatedAt: data.updated_at };
}

export async function updateNote(id: string, n: NoteInput): Promise<{ updatedAt: string }> {
  if (!ID.test(id)) throw new Error('That note no longer exists.');
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from('user_notes').update(clean(n)).eq('id', id).select('updated_at').single();
  if (error || !data) throw new Error(error?.message ?? 'Could not save the note.');
  refresh();
  return { updatedAt: data.updated_at };
}

export async function pinNote(id: string, pinned: boolean) {
  if (!ID.test(id)) throw new Error('That note no longer exists.');
  const { supabase } = await requireUser();
  const { error } = await supabase.from('user_notes').update({ pinned }).eq('id', id);
  if (error) throw new Error(error.message);
  refresh();
}

export async function deleteNote(id: string) {
  if (!ID.test(id)) throw new Error('That note no longer exists.');
  const { supabase } = await requireUser();
  const { error } = await supabase.from('user_notes').delete().eq('id', id);
  if (error) throw new Error(error.message);
  refresh();
}
