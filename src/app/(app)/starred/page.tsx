import { requireUser } from '@/lib/supabase/server';
import { Library } from '@/components/Library';
import { LanguageList } from '@/components/LanguageList';
import { loadDrive } from '@/lib/lexicon/workspace';

export const metadata = { title: 'Starred' };

/* Starred: the languages and projects you starred. */
export default async function Starred() {
  const { supabase, user } = await requireUser();
  const { langs, lib, options, starsReady } = await loadDrive(supabase, user.id);
  const stars = (langs ?? []).filter(l => l.starred);
  const projects = lib.projects.filter(p => p.starred);
  return (
    <div className="dv">
      <header className="dv-head"><h1>Starred</h1></header>
      {!starsReady && <p className="w-note">Starring languages isn’t available right now. Starred projects still appear below.</p>}
      <LanguageList langs={stars} projects={options} starsReady={starsReady} mode="starred"
        emptyText={<p>Star the languages you use most and they appear here. Use the star on a language, or <b>Add to Starred</b> in its menu.</p>} />
      {projects.length > 0 && (
        <Library mode="starred" title="Projects" sub projects={projects} folders={[]} allFolders={lib.folders} path={[]} folderId={null}
          trashReady={lib.trashReady} archiveReady={lib.archiveReady} emptyText="" />
      )}
    </div>
  );
}
