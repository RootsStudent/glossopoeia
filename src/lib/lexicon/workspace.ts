import type { LangRow, ProjectOpt, StudioPending } from '@/components/lexicon/Workspace';
import type { LibProject } from '@/lib/library';

type Sb = { from: (t: string) => any; rpc: (fn: string, args?: Record<string, unknown>) => any };   // eslint-disable-line @typescript-eslint/no-explicit-any
const missing = (e: { message?: string; code?: string } | null) => !!e && /lx_|PGRST20[25]|42P01|42883/.test(`${e.message ?? ''} ${e.code ?? ''}`);

/** Languages the person can open (and, with deleted, their own deleted ones); null when the dictionary tables are not installed. */
export async function loadLangRows(supabase: Sb, deleted = false): Promise<LangRow[] | null> {
  const { data, error } = await supabase.rpc('lx_my_languages', { p_include_deleted: deleted });
  if (error) { if (missing(error)) return null; throw new Error(error.message); }
  return (data ?? []) as LangRow[];
}

/** Projects as choices for a language, with whether the person may add languages to them. */
export async function projectOptions(supabase: Sb, userId: string, projects: LibProject[]): Promise<ProjectOpt[]> {
  const { data } = await supabase.from('project_members').select('project_id, role').eq('user_id', userId);
  const roles = new Map(((data ?? []) as { project_id: string; role: string }[]).map(r => [r.project_id, r.role]));
  return projects.map(p => ({ id: p.id, name: p.name, canEdit: p.mine || roles.get(p.id) === 'editor' || roles.get(p.id) === 'owner' }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Studio projects the person can edit that have content and have not been copied into the dictionary yet. */
export async function pendingStudio(supabase: Sb, options: ProjectOpt[]): Promise<StudioPending[]> {
  const editable = options.filter(p => p.canEdit);
  if (!editable.length) return [];
  const [ws, copied] = await Promise.all([
    supabase.from('workspaces').select('project_id').in('project_id', editable.map(p => p.id)),
    supabase.from('lx_languages').select('source').not('source', 'is', null),
  ]);
  if (ws.error || copied.error) return [];
  const has = new Set(((ws.data ?? []) as { project_id: string }[]).map(r => r.project_id));
  const done = new Set(((copied.data ?? []) as { source: { project?: string } }[]).map(r => r.source?.project).filter(Boolean));
  return editable.filter(p => has.has(p.id) && !done.has(p.id)).map(p => ({ id: p.id, name: p.name }));
}

export interface DriveLang extends LangRow { starred: boolean; opened_at: string | null; mine: boolean }

/** Everything the language lists need: the languages with the person's stars and when they last opened each,
    the projects, and which projects languages can be moved into. starsReady is false until stars can be stored. */
export async function loadDrive(supabase: Sb, userId: string) {
  const { loadLibrary } = await import('@/lib/library');
  const [rows, lib, stars, opened] = await Promise.all([
    loadLangRows(supabase),
    loadLibrary(supabase, userId),
    supabase.from('lx_language_stars').select('language_id').eq('user_id', userId),
    supabase.from('recent_items').select('item_id, opened_at').eq('user_id', userId).eq('kind', 'language').order('opened_at', { ascending: false }).limit(200),
  ]);
  const starsReady = !stars.error;
  const starred = new Set(((stars.data ?? []) as { language_id: string }[]).map(s => s.language_id));
  const at = new Map(((opened.data ?? []) as { item_id: string; opened_at: string }[]).map(r => [r.item_id, r.opened_at]));
  const langs: DriveLang[] | null = rows && rows.map(l => ({ ...l, starred: starred.has(l.id), opened_at: at.get(l.id) ?? null, mine: l.role === 'owner' || l.role === 'project_owner' }));
  const options = await projectOptions(supabase, userId, lib.projects);
  return { langs, lib, options, starsReady };
}
