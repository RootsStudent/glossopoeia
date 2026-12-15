'use client';
import { createClient } from '@/lib/supabase/client';
import type { Dict, Entry } from './types';

/* Browser calls to the dictionary database. Reads and writes go straight to Supabase: every function
   there checks the signed-in person's access itself, so nothing here is trusted for authorization.
   (Large dictionaries are also too big to pass through a server function.) */

let sb: ReturnType<typeof createClient> | null = null;
const db = () => (sb ??= createClient());

type PgErr = { code?: string; message?: string; details?: string } | null;
/** A message a person can act on, from a database error. */
export function explain(e: PgErr): string {
  if (!e) return 'Something went wrong.';
  const m = e.message ?? '';
  if (e.code === '40001') return m || 'Someone else changed this since you opened it. Reload to see their changes.';
  if (e.code === '42501') return /cannot|only/.test(m) ? m.charAt(0).toUpperCase() + m.slice(1) + '.' : 'You do not have permission to do that.';
  if (e.code === '23505') return 'Something with that name already exists here.';
  if (e.code === 'PGRST202' || e.code === '42883' || e.code === 'PGRST205' || e.code === '42P01') return 'The dictionary needs the latest database update (supabase/fix-10.sql).';
  if (e.code === '22023' || e.code === 'P0002' || e.code === '23514') return m.replace(/^.*violates check constraint.*$/, 'A value is too long or not allowed.');
  return m || 'Something went wrong.';
}
async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await db().rpc(fn, args);
  if (error) throw new Error(explain(error));
  return data as T;
}
async function q<T>(p: PromiseLike<{ data: unknown; error: PgErr }>): Promise<T> {
  const { data, error } = await p;
  if (error) throw new Error(explain(error));
  return data as T;
}

export const loadDictionary = (lang: string) => rpc<Dict>('lx_dictionary', { p_lang: lang });
export const loadEntry = (id: string) => rpc<Entry>('lx_entry', { p_id: id });
export const saveEntry = (lang: string, e: Entry & { base?: string }) => rpc<{ id: string; updated_at: string; unchanged?: boolean }>('lx_save_entry', { p_lang: lang, p_entry: e, p_action: null });
export const patchEntries = (lang: string, ids: string[], patch: Record<string, unknown>) => rpc<number>('lx_patch_entries', { p_lang: lang, p_ids: ids, p_patch: patch });
export const deleteEntries = (lang: string, ids: string[]) => rpc<number>('lx_delete_entries', { p_lang: lang, p_ids: ids });
export const duplicateEntries = (lang: string, ids: string[]) => rpc<string[]>('lx_duplicate_entries', { p_lang: lang, p_ids: ids });
export const restoreChange = (id: number) => rpc<string>('lx_restore_change', { p_change: id });
export const addRelation = (from: string, to: string, kind: string, custom: string | null, note: string | null) =>
  rpc<string>('lx_add_relation', { p_from: from, p_to: to, p_kind: kind, p_custom: custom, p_note: note });
export const removeRelation = (id: string) => rpc<void>('lx_remove_relation', { p_id: id });
export const findEntries = (lang: string, text: string) =>
  rpc<{ id: string; headword: string; language_id: string; language_name: string; definition: string | null }[]>('lx_find_entries', { p_lang: lang, p_q: text, p_limit: 20 });
export const importRows = (lang: string, rows: unknown[], dup: 'skip' | 'update' | 'add', newFields: { name: string; kind: string }[]) =>
  rpc<{ created: number; updated: number; skipped: number }>('lx_import', { p_lang: lang, p_rows: rows, p_dup: dup, p_new_fields: newFields });
export const deletedEntries = (lang: string) =>
  q<{ id: number; entry_id: string; headword: string; at: string }[]>(db().from('lx_changes').select('id, entry_id, headword, at').eq('language_id', lang).eq('action', 'delete').order('id', { ascending: false }).limit(100));

/* definitions: parts of speech, word classes, tags, fields, relationship types */
type Table = 'lx_pos' | 'lx_word_classes' | 'lx_tags' | 'lx_field_defs' | 'lx_relation_types';
export const insertDef = <T>(table: Table, row: Record<string, unknown>) => q<T>(db().from(table).insert(row).select().single());
export const updateDef = <T>(table: Table, id: string, patch: Record<string, unknown>) => q<T>(db().from(table).update(patch).eq('id', id).select().single());
export const deleteDef = (table: Table, id: string) => q<null>(db().from(table).delete().eq('id', id));
export async function reorderDefs(table: Table, ids: string[]) {
  await Promise.all(ids.map((id, i) => q(db().from(table).update({ position: i + 1 }).eq('id', id))));
}

/* languages */
export const updateLanguage = (id: string, patch: Record<string, unknown>) => q<null>(db().from('lx_languages').update(patch).eq('id', id));
export const createLanguage = (row: Record<string, unknown>) => q<{ id: string }>(db().from('lx_languages').insert(row).select('id').single());
export const deleteLanguageForever = (id: string) => q<null>(db().from('lx_languages').delete().eq('id', id));

/* saved views */
export interface SavedView { id: string; name: string; config: Record<string, unknown>; is_default: boolean }
export const listViews = (lang: string) => q<SavedView[]>(db().from('lx_views').select('id, name, config, is_default').eq('language_id', lang).order('name'));
export const saveView = (lang: string, name: string, config: unknown) => q<SavedView>(db().from('lx_views').insert({ language_id: lang, name, config }).select('id, name, config, is_default').single());
export const updateView = (id: string, patch: Record<string, unknown>) => q<null>(db().from('lx_views').update(patch).eq('id', id));
export const deleteView = (id: string) => q<null>(db().from('lx_views').delete().eq('id', id));
export const touchRecent = (kind: 'language' | 'project', id: string) => db().rpc('lx_touch_recent', { p_kind: kind, p_id: id }).then(() => null, () => null);
export const exportEntries = (lang: string, ids: string[] | null) => rpc<(Entry & { relations: { kind: string; custom_type_id: string | null; note: string | null; dir: 'out' | 'in'; headword: string; language: string; language_id: string }[] })[]>('lx_export', { p_lang: lang, p_ids: ids });
