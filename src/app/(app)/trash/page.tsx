import { requireUser } from '@/lib/supabase/server';
import { loadLibrary } from '@/lib/library';
import { Library } from '@/components/Library';
import { LanguageTrash } from '@/components/lexicon/Workspace';
import { loadLangRows } from '@/lib/lexicon/workspace';

export const metadata = { title: 'Trash' };

export default async function Trash() {
  const { supabase, user } = await requireUser();
  // projects and languages deleted more than 30 days ago go for good when the Trash is opened
  await Promise.all([supabase.rpc('purge_trash').then(() => null, () => null), supabase.rpc('lx_purge_languages').then(() => null, () => null)]);
  const [lib, langs] = await Promise.all([loadLibrary(supabase, user.id), loadLangRows(supabase, true).catch(() => null)]);
  const deleted = (langs ?? []).filter(l => l.deleted_at);
  return (
    <>
      <Library mode="trash" title="Trash" projects={lib.trash} folders={[]} allFolders={lib.folders}
        path={[]} folderId={null} trashReady={lib.trashReady} archiveReady={lib.archiveReady} emptyText={deleted.length ? 'No deleted projects.' : 'The Trash is empty.'} />
      <div className="w-lib"><LanguageTrash langs={deleted} /></div>
    </>
  );
}
