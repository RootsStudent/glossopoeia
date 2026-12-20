import { requireUser } from '@/lib/supabase/server';
import { Library } from '@/components/Library';
import { LanguageList } from '@/components/LanguageList';
import { loadDrive } from '@/lib/lexicon/workspace';

export const metadata = { title: 'Recent' };

/* Recent: the languages you opened, newest first, then recently changed projects. */
export default async function Recent() {
  const { supabase, user } = await requireUser();
  const { langs, lib, options, starsReady } = await loadDrive(supabase, user.id);
  const live = (langs ?? []).filter(l => !l.archived_at);
  const recent = [...live].sort((a, b) => (b.opened_at ?? b.updated_at).localeCompare(a.opened_at ?? a.updated_at)).slice(0, 50);
  const projects = [...lib.projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 20);
  return (
    <div className="dv">
      <header className="dv-head"><h1>Recent</h1></header>
      <LanguageList langs={recent} projects={options} starsReady={starsReady} mode="recent"
        emptyText={<p>Languages you open appear here, newest first.</p>} />
      {projects.length > 0 && (
        <Library mode="recent" title="Projects" sub projects={projects} folders={[]} allFolders={lib.folders} path={[]} folderId={null}
          trashReady={lib.trashReady} archiveReady={lib.archiveReady} emptyText="" />
      )}
    </div>
  );
}
