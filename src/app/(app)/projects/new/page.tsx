import { requireUser } from '@/lib/supabase/server';
import { createProject } from '../../actions';
import { NewConlangView } from '@/components/NewConlangView';

export const metadata = { title: 'New conlang' };

export default async function NewProject({ searchParams }: { searchParams: Promise<{ start?: string }> }) {
  const { start } = await searchParams;
  const { supabase } = await requireUser();
  const { data: folders } = await supabase.from('folders').select('id, name').order('name');
  return <NewConlangView folders={folders ?? []} action={createProject} start={start === 'blank' || start === 'example' ? start : 'tutorial'} />;
}
