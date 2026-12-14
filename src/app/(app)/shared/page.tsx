import { requireUser } from '@/lib/supabase/server';
import { loadLibrary } from '@/lib/library';
import { Library } from '@/components/Library';

export const metadata = { title: 'Shared with me' };

export default async function Shared() {
  const { supabase, user } = await requireUser();
  const lib = await loadLibrary(supabase, user.id);
  return (
    <Library mode="shared" title="Shared with me" projects={lib.projects.filter(p => !p.mine)} folders={[]} allFolders={lib.folders}
      path={[]} folderId={null} trashReady={lib.trashReady} archiveReady={lib.archiveReady}
      emptyText="Projects other people share with you appear here. Open an invitation or share link to join one." />
  );
}
