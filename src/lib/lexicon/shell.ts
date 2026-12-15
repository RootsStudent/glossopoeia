import type { ShellLang } from '@/components/AppShell';

type Sb = { from: (t: string) => any };   // eslint-disable-line @typescript-eslint/no-explicit-any

/** Languages for the sidebar and the language selector; null when the dictionary tables are not installed. */
export async function loadShellLanguages(supabase: Sb): Promise<ShellLang[] | null> {
  const { data, error } = await supabase.from('lx_languages').select('id, name, project_id, archived_at, projects(name)').is('deleted_at', null).order('name');
  if (error) return /lx_languages|PGRST205|42P01/.test(error.message + (error.code ?? '')) ? null : [];
  return ((data ?? []) as { id: string; name: string; project_id: string | null; archived_at: string | null; projects: { name: string } | { name: string }[] | null }[]).map(r => ({
    id: r.id, name: r.name, projectId: r.project_id, archived: !!r.archived_at,
    projectName: (Array.isArray(r.projects) ? r.projects[0]?.name : r.projects?.name) ?? null,
  }));
}
