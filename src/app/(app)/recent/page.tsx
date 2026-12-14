import { requireUser } from '@/lib/supabase/server';
import { loadLibrary } from '@/lib/library';
import { Library } from '@/components/Library';

export const metadata = { title: 'Recent projects' };

export default async function Recent() {
  const { supabase, user } = await requireUser();
  const lib = await loadLibrary(supabase, user.id);
  const recent = [...lib.projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 30);
  return <Library mode="recent" title="Recent projects" projects={recent} folders={[]} allFolders={lib.folders} path={[]} folderId={null}
    trashReady={lib.trashReady} archiveReady={lib.archiveReady} emptyText="Projects you or your collaborators edit appear here, newest first." />;
}
