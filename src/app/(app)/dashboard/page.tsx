import { requireUser } from '@/lib/supabase/server';
import { loadDashboard } from '@/lib/dashboard/load';
import { loadLibrary } from '@/lib/library';
import { Dashboard } from '@/components/dashboard/Dashboard';
import { Overview, type OverviewData } from '@/components/lexicon/Workspace';
import { pendingStudio, projectOptions } from '@/lib/lexicon/workspace';

export const metadata = { title: 'Overview' };

/* Overview: counts, recent languages, projects and entries, and activity, all read from the dictionary
   tables. Until those tables are installed (supabase/fix-10.sql) the earlier home page is shown. */
export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { supabase, user } = await requireUser();
  const { data, error: e } = await supabase.rpc('lx_overview');
  if (e || !data) {
    const old = await loadDashboard(supabase, user);
    return <>{error && <p role="alert" className="w-alert">{error}</p>}<Dashboard data={old} /></>;
  }
  const [lib, prof] = await Promise.all([loadLibrary(supabase, user.id), supabase.from('profiles').select('display_name, username').eq('id', user.id).maybeSingle()]);
  const pending = await pendingStudio(supabase, await projectOptions(supabase, user.id, lib.projects));
  const name = ((prof.data?.display_name ?? '') as string).trim() || (prof.data?.username as string | undefined) || '';
  return <>{error && <p role="alert" className="w-alert">{error}</p>}<Overview data={data as OverviewData} name={name} pending={pending} /></>;
}
