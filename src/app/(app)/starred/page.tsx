import { requireUser } from '@/lib/supabase/server';
import { loadLibrary } from '@/lib/library';
import { Library } from '@/components/Library';

export const metadata = { title: 'Starred' };

export default async function Starred() {
  const { supabase, user } = await requireUser();
  const lib = await loadLibrary(supabase, user.id);
  return (
    <Library mode="starred" title="Starred" projects={lib.projects.filter(p => p.starred)} folders={[]} allFolders={lib.folders}
      path={[]} folderId={null} trashReady={lib.trashReady}
      emptyText="Star the projects you use most to keep them here. Use the star on any project." />
  );
}
