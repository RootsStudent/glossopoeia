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
  if (e.code === 'PGRST202' || e.code === '42883' || e.code === 'PGRST205' || e.code === '42P01') return 'This part of the dictionary isn’t available right now. Please try again later.';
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
type Table = 'lx_pos' | 'lx_word_classes' | 'lx_tags' | 'lx_field_defs' | 'lx_relation_types' | 'lx_collections' | 'lx_morphemes' | 'lx_morph_rules' | 'lx_phonemes' | 'lx_grammar_docs';
export const insertDef = <T>(table: Table, row: Record<string, unknown>) => q<T>(db().from(table).insert(row).select().single());
export const updateDef = <T>(table: Table, id: string, patch: Record<string, unknown>) => q<T>(db().from(table).update(patch).eq('id', id).select().single());
export const deleteDef = (table: Table, id: string) => q<null>(db().from(table).delete().eq('id', id));
export async function reorderDefs(table: Table, ids: string[]) {
  await Promise.all(ids.map((id, i) => q(db().from(table).update({ position: i + 1 }).eq('id', id))));
}

/* languages */
export const updateLanguage = (id: string, patch: Record<string, unknown>) => q<null>(db().from('lx_languages').update(patch).eq('id', id));
/** Gives entries without IPA the given IPA, in batches (lx_fill_ipa, database part 4). */
export const fillIpa = (lang: string, rows: { entry: string; ipa: string }[]) => q<{ filled: number; skipped: number }>(db().rpc('lx_fill_ipa', { p_lang: lang, p_rows: rows }));
/** Saves one key of a language's settings, re-reading the others first so concurrent edits to other keys are kept. Returns the new settings. */
export async function saveLanguageSetting(id: string, key: string, value: unknown): Promise<Record<string, unknown>> {
  const cur = await q<{ settings: Record<string, unknown> | null } | null>(db().from('lx_languages').select('settings').eq('id', id).maybeSingle());
  const settings = { ...(cur?.settings ?? {}), [key]: value };
  await q<null>(db().from('lx_languages').update({ settings }).eq('id', id));
  return settings;
}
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

/* collections: hand-picked entries, in order */
export async function addToCollection(collection: string, ids: string[], start: number) {
  if (!ids.length) return;
  await q(db().from('lx_collection_entries').upsert(ids.map((entry_id, i) => ({ collection_id: collection, entry_id, position: start + i })), { onConflict: 'collection_id,entry_id', ignoreDuplicates: true }));
}
export const removeFromCollection = (collection: string, ids: string[]) =>
  q<null>(db().from('lx_collection_entries').delete().eq('collection_id', collection).in('entry_id', ids));
export async function orderCollection(collection: string, ids: string[]) {
  await Promise.all(ids.map((id, i) => q(db().from('lx_collection_entries').update({ position: i }).eq('collection_id', collection).eq('entry_id', id))));
}

/* morphology: which entries use a morpheme */
export const entriesWithMorpheme = (morpheme: string) =>
  q<{ entry_id: string }[]>(db().from('lx_entry_morphemes').select('entry_id').eq('morpheme_id', morpheme).limit(2000));

/* pronunciation */
export const savePhonology = (lang: string, patch: Record<string, unknown>) =>
  q<null>(db().from('lx_phonology').upsert({ language_id: lang, ...patch, updated_at: new Date().toISOString() }, { onConflict: 'language_id' }));
export const legacyConfig = (lang: string) =>
  q<{ legacy: { cfg?: { classes?: string; ipa?: string } } | null } | null>(db().from('lx_languages').select('legacy').eq('id', lang).maybeSingle());

/* etymology */
export interface EtymNode { id: string; headword: string; language_id: string; language_name: string; depth: number; gloss: string | null; ipa: string | null;
  ety: { origin: string | null; source_language: string | null; borrowing: string | null; forms: { form: string; label?: string }[] | null; semantic: string | null; sound_changes: string | null } | null }
export interface EtymEdge { id: string; from: string; to: string; kind: string; note: string | null }
export const etymGraph = (entry: string, depth = 4) => rpc<{ nodes: EtymNode[]; edges: EtymEdge[] }>('lx_etym_graph', { p_entry: entry, p_depth: depth });
export const etymSummary = (lang: string) => rpc<{ with_ety: number; inherited: number; borrowed: number; sources: { name: string; n: number }[]; roots: { id: string; headword: string; n: number }[] }>('lx_etym_summary', { p_lang: lang });

/* grammar */
export interface GrammarDoc { id: string; language_id: string; title: string; body: string; section: string | null; position: number; created_at: string; updated_at: string }
export const grammarDocs = (lang: string) => q<GrammarDoc[]>(db().from('lx_grammar_docs').select('*').eq('language_id', lang).order('position').order('created_at'));

/* pronunciation audio: files live in the private "lx-audio" bucket under <language>/<entry>/ */
export async function uploadAudio(lang: string, entry: string, pron: string, blob: Blob) {
  if (blob.size > 5 * 1024 * 1024) throw new Error('Recordings can be at most 5 MB.');
  const ext = /mpeg|mp3/.test(blob.type) ? 'mp3' : /mp4|m4a|aac/.test(blob.type) ? 'm4a' : /wav/.test(blob.type) ? 'wav' : /ogg/.test(blob.type) ? 'ogg' : 'webm';
  const path = `${lang}/${entry}/${crypto.randomUUID()}.${ext}`;
  const { error } = await db().storage.from('lx-audio').upload(path, blob, { contentType: blob.type || 'audio/webm', upsert: false });
  if (error) throw new Error(/bucket/i.test(error.message) ? 'Recordings can’t be saved right now. Please try again later.' : error.message);
  await rpc('lx_set_audio', { p_pron: pron, p_path: path });
  return path;
}
export async function removeAudio(pron: string, path: string) {
  await rpc('lx_set_audio', { p_pron: pron, p_path: null });
  await db().storage.from('lx-audio').remove([path]);
}
export async function deleteAudioFile(path: string) { await db().storage.from('lx-audio').remove([path]); }
export async function audioUrl(path: string) {
  const { data, error } = await db().storage.from('lx-audio').createSignedUrl(path, 3600);
  if (error || !data) throw new Error(error?.message ?? 'The recording could not be opened.');
  return data.signedUrl;
}

/* sound changes and derivation */
export interface SoundConfig {
  /** 'phono': the rules in `code`. Other values mark configurations saved before it (their earlier rules stay in simple, lsc and items). */
  mode?: 'phono' | 'simple' | 'lexurgy' | 'studio';
  /** rules in the phonological notation */
  code?: string;
  /** test words kept with the rules, one per line */
  tests?: string;
  /** earlier rules, kept as they were saved */
  simple?: string;
  lsc?: string;
  classes: string; stress: string; input: string; roman: string; ipa: string; features: string; items: ({ t: 's'; name: string; years?: string } | { t: 'r'; text: string; note?: string; on: boolean })[];
}
export interface SoundChanges { language_id: string; source_id: string | null; config: Partial<SoundConfig>; updated_at: string }
export const loadSoundChanges = (lang: string) => q<SoundChanges | null>(db().from('lx_sound_changes').select('*').eq('language_id', lang).maybeSingle());
export const saveSoundChanges = (lang: string, source: string | null, config: SoundConfig) =>
  q<null>(db().from('lx_sound_changes').upsert({ language_id: lang, source_id: source, config, updated_at: new Date().toISOString() }, { onConflict: 'language_id' }));
export interface DeriveSource { id: string; headword: string; gloss: string | null; child: { id: string; headword: string } | null }
export const deriveState = (lang: string, source: string) => rpc<DeriveSource[]>('lx_derive_state', { p_lang: lang, p_source: source });
export const deriveEntries = (lang: string, rows: unknown[]) => rpc<{ created: number; updated: number; skipped: number }>('lx_derive', { p_lang: lang, p_rows: rows });
export const sourceLegacy = (lang: string) => q<{ legacy: { cfg?: Partial<SoundConfig> } | null } | null>(db().from('lx_languages').select('legacy').eq('id', lang).maybeSingle());

/* comments */
export interface Comment { id: string; body: string; resolved: boolean; created_at: string; updated_at: string; mine: boolean; user_name: string }
export const entryComments = (entry: string) => rpc<Comment[]>('lx_entry_comments', { p_entry: entry });
export const addComment = (entry: string, body: string) => q<null>(db().from('lx_comments').insert({ entry_id: entry, body }));
export const updateComment = (id: string, patch: { body?: string; resolved?: boolean }) => q<null>(db().from('lx_comments').update(patch).eq('id', id));
export const deleteComment = (id: string) => q<null>(db().from('lx_comments').delete().eq('id', id));

/* public dictionaries */
export const publishDictionary = (lang: string, slug: string) => rpc<string>('lx_publish', { p_lang: lang, p_slug: slug });
export const unpublishDictionary = (lang: string) => rpc<null>('lx_unpublish', { p_lang: lang });
export const publicSlug = (lang: string) => q<{ public_slug: string | null; published_at: string | null } | null>(db().from('lx_languages').select('public_slug, published_at').eq('id', lang).maybeSingle());

/* languages the person can open, for pickers */
export const listMyLanguages = () => rpc<{ id: string; name: string; project_id: string | null; project_name: string | null; role: string | null; entries: number }[]>('lx_my_languages', { p_include_deleted: false })
  .then(l => l.map(x => ({ id: x.id, name: x.name, project_id: x.project_id, project_name: x.project_name, role: x.role, entries: x.entries })));
