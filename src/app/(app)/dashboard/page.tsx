import { requireUser } from '@/lib/supabase/server';
import { Home } from '@/components/Home';
import type { OverviewData } from '@/components/lexicon/Workspace';
import { loadDrive, pendingStudio } from '@/lib/lexicon/workspace';

export const metadata = { title: 'Home' };

/* Home: what you were working on, your starred items, and recent languages, projects and entries. */
export default async function HomePage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { supabase, user } = await requireUser();
  const [{ langs, lib, options, starsReady }, ov] = await Promise.all([loadDrive(supabase, user.id), supabase.rpc('lx_overview')]);
  if (!langs) return <div className="dv"><p role="alert" className="w-alert">Your languages aren’t available right now. Please try again later.</p></div>;
  const pending = await pendingStudio(supabase, options);
  const entries = ((ov.data ?? null) as OverviewData | null)?.recent_entries ?? [];
  return <>{error && <p role="alert" className="w-alert">{error}</p>}<Home langs={langs} projects={lib.projects} options={options} starsReady={starsReady} entries={entries} pending={pending} /></>;
}
