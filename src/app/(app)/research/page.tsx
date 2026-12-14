import { requireUser } from '@/lib/supabase/server';
import { loadDashboard } from '@/lib/dashboard/load';
import { NotesPanel } from '@/components/dashboard/Notes';

export const metadata = { title: 'Research Library' };

/* The Research Library holds the person's notes today. Sources, references and texts are planned. */
export default async function Research() {
  const { supabase, user } = await requireUser();
  const data = await loadDashboard(supabase, user);
  return (
    <div className="d-page narrow">
      <header className="d-pagehead">
        <div><h1>Research Library</h1><p>Your notes and ideas, private to you, each optionally linked to a language. Search them here or from the search bar.</p></div>
      </header>
      <NotesPanel notes={data.notes} ready={data.ready.notes} languages={data.languages} full />
      <section className="d-sec d-planned" aria-labelledby="h-planned">
        <h2 id="h-planned">Planned</h2>
        <p>A bibliography of sources, imported texts and field recordings are not built yet. Until then, cite sources in a note or in a grammar section.</p>
      </section>
    </div>
  );
}
