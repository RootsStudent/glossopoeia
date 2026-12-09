import { requireUser } from '@/lib/supabase/server';
import { createProject } from '../../actions';

export const metadata = { title: 'New project' };

export default async function NewProject() {
  const { supabase } = await requireUser();
  const { data: folders } = await supabase.from('folders').select('id, name').order('name');
  return (
    <div className="mx-auto max-w-xl fade-in">
      <h1 className="h-serif mb-2 text-[32px]">New project</h1>
      <p className="mb-8 text-muted">A project holds one language or a whole family: proto-language, daughters, dictionary, sound changes, grammar and lessons. You set up its first language in the studio.</p>
      <form action={createProject} className="space-y-5">
        <div><label className="label" htmlFor="name">Project name</label><input id="name" name="name" required maxLength={200} className="input" placeholder="e.g. The Kelic languages" autoFocus /></div>
        <div><label className="label" htmlFor="description">Description (optional)</label><textarea id="description" name="description" rows={3} className="input" /></div>
        {(folders ?? []).length > 0 && (
          <div><label className="label" htmlFor="folder_id">Folder</label>
            <select id="folder_id" name="folder_id" className="input"><option value="">None</option>{folders!.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></div>
        )}
        <button className="btn-primary">Create and open the studio</button>
      </form>
    </div>
  );
}
