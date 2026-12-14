import { requireUser } from '@/lib/supabase/server';
import { loadDashboard } from '@/lib/dashboard/load';
import { LearningCenter } from '@/components/dashboard/Learning';

export const metadata = { title: 'Learning Center' };

export default async function Learn() {
  const { supabase, user } = await requireUser();
  const data = await loadDashboard(supabase, user);
  return (
    <div className="d-page narrow">
      <header className="d-pagehead">
        <div><h1>Learning Center</h1><p>Study any language in your projects: one you are building, or one you are documenting. Lessons are made from each language’s own dictionary.</p></div>
      </header>
      <LearningCenter learning={data.learning} languages={data.languages} />
    </div>
  );
}
