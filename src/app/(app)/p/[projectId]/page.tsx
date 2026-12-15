import { Suspense } from 'react';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { requireUser } from '@/lib/supabase/server';
import { studioUrl } from '@/lib/studio';
import { loadLibrary } from '@/lib/library';
import { Icon } from '@/components/icons';
import { LanguagesManager, StudioCopy } from '@/components/lexicon/Workspace';
import { loadLangRows, projectOptions } from '@/lib/lexicon/workspace';

export const metadata = { title: 'Project' };

/* A project: its languages (each with its own dictionary), its studio data and links to sharing and history.
   Before the dictionary tables are installed, a project opens in the studio as it always did. */
export default async function ProjectPage({ params, searchParams }: { params: Promise<{ projectId: string }>; searchParams: Promise<{ copy?: string }> }) {
  const [{ projectId }, { copy }] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(projectId)) notFound();
  const { supabase, user } = await requireUser();
  const all = await loadLangRows(supabase);
  if (!all) redirect(studioUrl(projectId));
  const { data: project } = await supabase.from('projects').select('id, name, description, owner_id, updated_at, deleted_at').eq('id', projectId).maybeSingle();
  if (!project || project.deleted_at) notFound();
  const lib = await loadLibrary(supabase, user.id);
  const [options, ws, status] = await Promise.all([
    projectOptions(supabase, user.id, lib.projects.some(p => p.id === projectId) ? lib.projects : [...lib.projects, { id: projectId, name: project.name, mine: project.owner_id === user.id } as never]),
    supabase.from('workspaces').select('project_id').eq('project_id', projectId).maybeSingle(),
    supabase.rpc('lx_studio_status', { p_project: projectId }),
  ]);
  const me = options.find(p => p.id === projectId);
  const canEdit = !!me?.canEdit;
  const langs = all.filter(l => l.project_id === projectId);
  const copied = ((status.data ?? []) as { lang_key: string; language_id: string; entries: number }[]);
  const hasStudio = !!ws.data;
  return (
    <div className="d-page ws-page">
      <header className="d-pagehead">
        <div><h1>{project.name}</h1><p>{project.description || 'A project groups related languages: a family, a world, a course.'}</p></div>
        <div className="lx-row">
          <Link href={`/p/${projectId}/history`} className="w-btn"><Icon name="history" />History</Link>
          <Link href={`/p/${projectId}/settings`} className="w-btn"><Icon name="people" />{project.owner_id === user.id ? 'Share and settings' : 'Sharing'}</Link>
        </div>
      </header>
      <Suspense><LanguagesManager langs={langs} projects={options} pending={[]} projectId={canEdit ? projectId : undefined} title="Languages in this project" /></Suspense>
      {hasStudio && (
        <section className="ws-sub ws-studio">
          <header className="ws-subhead"><div><h2>Studio data</h2>
            <p className="lx-hint">This project also has a studio workspace: the sound-change engine, phonology, lessons and the earlier lexicon. {copied.length
              ? `It has been copied into the dictionary (${copied.length} ${copied.length === 1 ? 'language' : 'languages'}, ${copied.reduce((n, c) => n + c.entries, 0).toLocaleString()} entries). Copying again adds only what is new in the studio; edits made in the dictionary are kept.`
              : 'Its languages have not been copied into the dictionary yet. Copying leaves the studio project unchanged.'}</p></div>
            <a href={studioUrl(projectId)} className="w-btn"><Icon name="soundchange" />Open in the studio</a>
          </header>
          {canEdit && <StudioCopy projectId={projectId} auto={copy === '1' && !copied.length} label={copied.length ? 'Copy what is new' : 'Copy into the dictionary'} />}
        </section>
      )}
    </div>
  );
}
