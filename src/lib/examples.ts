import examplish from '../../public/studio/examplish.json';

type Supa = { from: (t: string) => any; rpc: (fn: string, args: Record<string, unknown>) => any };

export const EXAMPLE_NAME = 'Examplish (example)';
const DESCRIPTION = 'Three example languages from simple to complex, with two daughters. This is your own copy: change anything, nothing you do affects anyone else.';

/** Creates a private copy of the Examplish project for this user. Returns the new project id. */
export async function createExampleCopy(supabase: Supa, userId: string): Promise<string | null> {
  const { data: project, error } = await supabase.from('projects')
    .insert({ owner_id: userId, name: EXAMPLE_NAME, description: DESCRIPTION }).select('id').single();
  if (error || !project) return null;
  await supabase.rpc('save_workspace', { p_project_id: project.id, p_data: examplish, p_base_version: 0, p_force: false });
  return project.id as string;
}

/** Gives each account its Examplish copy once (on the first dashboard visit). */
export async function ensureExampleCopy(supabase: Supa, userId: string, settings: Record<string, unknown> | null) {
  if (settings?.examples_seeded) return;
  await supabase.from('profiles').update({ settings: { ...(settings ?? {}), examples_seeded: true } }).eq('id', userId);
  await createExampleCopy(supabase, userId);
}
