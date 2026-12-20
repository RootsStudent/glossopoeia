import { requireUser } from '@/lib/supabase/server';
import { Library } from '@/components/Library';
import { LanguageList } from '@/components/LanguageList';
import { loadDrive } from '@/lib/lexicon/workspace';

export const metadata = { title: 'Shared with me' };

/* Shared with me: languages and projects other people have given you access to. */
export default async function Shared() {
  const { supabase, user } = await requireUser();
  const { langs, lib, options, starsReady } = await loadDrive(supabase, user.id);
  const theirs = (langs ?? []).filter(l => !l.mine);
  const projects = lib.projects.filter(p => !p.mine);
  return (
    <div className="dv">
      <header className="dv-head"><h1>Shared with me</h1></header>
      <LanguageList langs={theirs} projects={options} starsReady={starsReady} mode="shared"
        emptyText={<p>Languages other people share with you appear here. Open an invitation or a share link to join a project.</p>} />
      {projects.length > 0 && (
        <Library mode="shared" title="Projects" sub projects={projects} folders={[]} allFolders={lib.folders} path={[]} folderId={null}
          trashReady={lib.trashReady} archiveReady={lib.archiveReady} emptyText="" />
      )}
    </div>
  );
}
