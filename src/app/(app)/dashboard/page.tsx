import { requireUser } from '@/lib/supabase/server';
import { loadDashboard } from '@/lib/dashboard/load';
import { Dashboard } from '@/components/dashboard/Dashboard';

export const metadata = { title: 'Home' };

/* Home: the person's workspace. All figures come from their own projects (see lib/dashboard/load.ts). */
export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { supabase, user } = await requireUser();
  const data = await loadDashboard(supabase, user);
  return (
    <>
      {error && <p role="alert" className="w-alert">{error}</p>}
      <Dashboard data={data} />
    </>
  );
}
