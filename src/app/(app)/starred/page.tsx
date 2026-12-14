import { requireUser } from '@/lib/supabase/server';
import { loadLibrary } from '@/lib/library';
import { Library } from '@/components/Library';

export const metadata = { title: 'Favorites' };

export default async function Starred() {
  const { supabase, user } = await requireUser();
  const lib = await loadLibrary(supabase, user.id);
  return (
    <Library mode="starred" title="Favorites" projects={lib.projects.filter(p => p.starred)} folders={[]} allFolders={lib.folders}
      path={[]} folderId={null} trashReady={lib.trashReady} archiveReady={lib.archiveReady}
      emptyText="Add the projects you use most to your favorites with the star on any project." />
  );
}
