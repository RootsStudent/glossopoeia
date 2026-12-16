import { requireUser } from '@/lib/supabase/server';
import { loadLibrary } from '@/lib/library';
import { Library } from '@/components/Library';

export const metadata = { title: 'Archived' };

export default async function Archived() {
  const { supabase, user } = await requireUser();
  const lib = await loadLibrary(supabase, user.id);
  return <Library mode="archived" title="Archived" projects={lib.archived} folders={[]} allFolders={lib.folders} path={[]} folderId={null}
    trashReady={lib.trashReady} archiveReady={lib.archiveReady}
    emptyText={lib.archiveReady ? 'Archived projects leave Home and your project list but stay complete and editable. Archive a project from its menu.' : 'Archiving needs the latest database update (supabase/fix-10.sql).'} />;
}
