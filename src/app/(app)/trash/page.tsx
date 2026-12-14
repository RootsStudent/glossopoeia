import { requireUser } from '@/lib/supabase/server';
import { loadLibrary } from '@/lib/library';
import { Library } from '@/components/Library';

export const metadata = { title: 'Trash' };

export default async function Trash() {
  const { supabase, user } = await requireUser();
  // projects deleted more than 30 days ago go for good when the Trash is opened
  await supabase.rpc('purge_trash').then(() => null, () => null);
  const lib = await loadLibrary(supabase, user.id);
  return (
    <Library mode="trash" title="Trash" projects={lib.trash} folders={[]} allFolders={lib.folders}
      path={[]} folderId={null} trashReady={lib.trashReady} archiveReady={lib.archiveReady} emptyText="The Trash is empty." />
  );
}
