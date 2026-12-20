import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/supabase/server';
import { folderPath, loadLibrary } from '@/lib/library';
import { Library } from '@/components/Library';

export const metadata = { title: 'Projects' };

export default async function MyProjects({ searchParams }: { searchParams: Promise<{ folder?: string }> }) {
  const { folder } = await searchParams;
  const { supabase, user } = await requireUser();
  const lib = await loadLibrary(supabase, user.id);
  const id = folder && lib.folders.some(f => f.id === folder) ? folder : null;
  if (folder && !id) notFound();
  return (
    <Library mode="projects" title="Projects"
      projects={lib.projects.filter(p => p.mine && (id ? p.folderId === id : !p.folderId || !lib.folders.some(f => f.id === p.folderId)))}
      folders={lib.folders.filter(f => (f.parentId ?? null) === id)} allFolders={lib.folders}
      path={folderPath(lib.folders, id)} folderId={id} trashReady={lib.trashReady} archiveReady={lib.archiveReady}
      emptyText={id ? 'This folder is empty. Drag projects here, or use Move to… on a project.' : 'No projects yet. A project groups related languages, such as a family. Use New project to start one.'} />
  );
}
