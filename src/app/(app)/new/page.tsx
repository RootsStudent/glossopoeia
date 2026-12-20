import { requireUser } from '@/lib/supabase/server';
import { loadLibrary } from '@/lib/library';
import { loadLangRows, projectOptions } from '@/lib/lexicon/workspace';
import { CreateFlow } from '@/components/CreateFlow';

export const metadata = { title: 'Create' };

/* The one place where languages and projects are created. Links can choose beforehand:
   ?what=family|proto|daughter…, ?project=<id>, ?parent=<language>, ?start=guided|import|duplicate, ?from=<language>. */
export default async function New({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const { supabase, user } = await requireUser();
  const lib = await loadLibrary(supabase, user.id);
  const [options, rows] = await Promise.all([projectOptions(supabase, user.id, lib.projects), loadLangRows(supabase)]);
  const langs = (rows ?? []).filter(l => !l.deleted_at).sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .map(l => ({ id: l.id, name: l.name, projectId: l.project_id, projectName: l.project_name }));
  const projects = options.filter(p => p.canEdit).map(p => ({ id: p.id, name: p.name }));
  return <CreateFlow langs={langs} projects={projects} initial={{ what: sp.what, project: sp.project, parent: sp.parent, start: sp.start, from: sp.from }} />;
}
