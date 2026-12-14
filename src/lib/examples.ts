import example from '../../public/studio/example.json';
import examplish from '../../public/studio/examplish.json';

type Supa = { from: (t: string) => any; rpc: (fn: string, args: Record<string, unknown>) => any };

export const EXAMPLE_NAME = 'Latin to Italian (example)';
const DESCRIPTION = 'Vulgar Latin evolving into Italian through real sound changes. This is your own copy: change anything, nothing you do affects anyone else.';

/* Starter projects. Each copy is a new project owned by the person who made it, with its own
   content: changing it never touches the template or anyone else's copy. */
export type Starter = 'examplish' | 'italian';
export const STARTERS: Record<Starter, { name: string; description: string; category: string; data: unknown }> = {
  examplish: {
    name: 'Examplish', category: 'Language',
    description: 'A small starter language that shows what Glossopoeia does: a lexicon, dated sound changes, inflection tables, a grammar with glossed examples, lessons and a daughter language. This is your own copy.',
    data: examplish,
  },
  italian: { name: EXAMPLE_NAME, category: 'Historical reconstruction', description: DESCRIPTION, data: example },
};

/** Creates a private copy of a starter project for this user. Returns the new project id. */
export async function createStarterCopy(supabase: Supa, userId: string, kind: Starter): Promise<string | null> {
  const st = STARTERS[kind];
  const row: Record<string, unknown> = { owner_id: userId, name: st.name, description: st.description, category: st.category };
  let { data: project, error } = await supabase.from('projects').insert(row).select('id').single();
  // before the database update that adds categories
  if (error && /category/.test(error.message ?? '')) { delete row.category; ({ data: project, error } = await supabase.from('projects').insert(row).select('id').single()); }
  if (error || !project) return null;
  await supabase.rpc('save_workspace', { p_project_id: project.id, p_data: st.data, p_base_version: 0, p_force: false });
  return project.id as string;
}

/** Creates a private copy of the Latin to Italian example. */
export const createExampleCopy = (supabase: Supa, userId: string) => createStarterCopy(supabase, userId, 'italian');

/** Gives each account its example copy once (on the first dashboard visit). */
export async function ensureExampleCopy(supabase: Supa, userId: string, settings: Record<string, unknown> | null) {
  if (settings?.examples_seeded) return;
  await supabase.from('profiles').update({ settings: { ...(settings ?? {}), examples_seeded: true } }).eq('id', userId);
  await createExampleCopy(supabase, userId);
}
