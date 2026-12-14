import { requireUser } from '@/lib/supabase/server';
import { createProject } from '../../actions';
import { NewConlangView } from '@/components/NewConlangView';
import { INTENTS } from '@/lib/dashboard/intents';

export const metadata = { title: 'New project' };

/* New project, also reached from Create in the top bar with an intent (dictionary, grammar…).
   For work that belongs inside a language, the languages you already have are offered first. */
export default async function NewProject({ searchParams }: { searchParams: Promise<{ start?: string; intent?: string }> }) {
  const { start, intent } = await searchParams;
  const { supabase } = await requireUser();
  const it = intent && INTENTS[intent] ? intent : 'language';
  const inside = ['dictionary', 'grammar', 'sound-changes'].includes(it);
  const [{ data: folders }, langs] = await Promise.all([
    supabase.from('folders').select('id, name').order('name'),
    inside ? supabase.rpc('my_language_summaries') : Promise.resolve({ data: [] }),
  ]);
  type L = { project_id: string; lang_id: string; name: string; updated_at: string };
  const existing = ((langs.data ?? []) as L[]).sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 6)
    .map(l => ({ projectId: l.project_id, id: l.lang_id, name: l.name }));
  const st = start === 'tutorial' || start === 'example' || start === 'examplish' ? start : 'blank';
  return <NewConlangView folders={folders ?? []} action={createProject} start={st} intent={it} existing={existing} />;
}
