import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { requireUser } from '@/lib/supabase/server';
import { studioUrl } from '@/lib/studio';
import { Icon } from '@/components/icons';
import { StudioCopy } from '@/components/lexicon/Workspace';
import { LanguageList } from '@/components/LanguageList';
import { loadDrive } from '@/lib/lexicon/workspace';

export const metadata = { title: 'Project' };

/* A project: its languages (each with its own dictionary), its studio data and links to sharing and history.
   Before the dictionary tables are installed, a project opens in the studio as it always did. */
export default async function ProjectPage({ params, searchParams }: { params: Promise<{ projectId: string }>; searchParams: Promise<{ copy?: string }> }) {
  const [{ projectId }, { copy }] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(projectId)) notFound();
  const { supabase, user } = await requireUser();
  const { langs: all, options, starsReady } = await loadDrive(supabase, user.id);
  if (!all) redirect(studioUrl(projectId));
  const { data: project } = await supabase.from('projects').select('id, name, description, owner_id, updated_at, deleted_at').eq('id', projectId).maybeSingle();
  if (!project || project.deleted_at) notFound();
  const [ws, status] = await Promise.all([
    supabase.from('workspaces').select('project_id').eq('project_id', projectId).maybeSingle(),
    supabase.rpc('lx_studio_status', { p_project: projectId }),
  ]);
  const { data: member } = await supabase.from('project_members').select('role').eq('project_id', projectId).eq('user_id', user.id).maybeSingle();
  const canEdit = project.owner_id === user.id || member?.role === 'editor' || member?.role === 'owner' || !!options.find(p => p.id === projectId)?.canEdit;
  const langs = all.filter(l => l.project_id === projectId);
  const copied = ((status.data ?? []) as { lang_key: string; language_id: string; entries: number }[]);
  const hasStudio = !!ws.data;
  return (
    <div className="dv">
      <nav className="dv-crumbs" aria-label="Breadcrumb"><Link href="/projects">Projects</Link><span aria-hidden>›</span><span aria-current="page">{project.name}</span></nav>
      <header className="dv-head">
        <div><h1>{project.name}</h1>{project.description && <p className="dv-desc">{project.description}</p>}</div>
        <div className="dv-headacts">
          {canEdit && <Link href={`/new?project=${projectId}`} className="w-btn"><Icon name="plus" />New language</Link>}
          <Link href={`/p/${projectId}/settings`} className="w-btn"><Icon name="people" />Share</Link>
          <Link href={`/p/${projectId}/history`} className="w-icon" title="Version history" aria-label="Version history"><Icon name="history" /></Link>
        </div>
      </header>
      <LanguageList langs={langs} projects={options} starsReady={starsReady} mode="project"
        emptyText={<><p><b>No languages in this project yet.</b> {canEdit ? 'Create one here, or move a language in from My languages with its menu.' : ''}</p>{canEdit && <Link href={`/new?project=${projectId}`} className="w-btn primary"><Icon name="plus" />New language</Link>}</>} />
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
