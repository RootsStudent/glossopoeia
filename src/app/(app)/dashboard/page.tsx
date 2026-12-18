import { requireUser } from '@/lib/supabase/server';
import { loadLibrary } from '@/lib/library';
import { Overview, type OverviewData } from '@/components/lexicon/Workspace';
import { loadLangRows, pendingStudio, projectOptions } from '@/lib/lexicon/workspace';

export const metadata = { title: 'Overview' };

/* Overview: projects, then their languages; languages without a project; recent work. */
export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { supabase, user } = await requireUser();
  const { data, error: e } = await supabase.rpc('lx_overview');
  if (e || !data) return <div className="d-page"><p role="alert" className="w-alert">The Overview isn’t available right now. Please try again later.</p></div>;
  const [lib, prof] = await Promise.all([loadLibrary(supabase, user.id), supabase.from('profiles').select('display_name, username').eq('id', user.id).maybeSingle()]);
  const options = await projectOptions(supabase, user.id, lib.projects);
  const [pending, langs] = await Promise.all([pendingStudio(supabase, options), loadLangRows(supabase)]);
  const name = ((prof.data?.display_name ?? '') as string).trim() || (prof.data?.username as string | undefined) || '';
  const projects = lib.projects.map(p => ({ id: p.id, name: p.name, description: p.description, color: p.color, updatedAt: p.updatedAt, mine: p.mine }));
  return <>{error && <p role="alert" className="w-alert">{error}</p>}<Overview data={data as OverviewData} name={name} pending={pending} projects={projects} langs={langs ?? []} options={options} /></>;
}
