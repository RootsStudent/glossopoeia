import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/supabase/server';
import { studioUrl } from '@/lib/studio';
import { RestoreVersionButton } from '@/components/RestoreVersionButton';

export const metadata = { title: 'Version history' };

type Snap = { id: number; version: number; saved_at: string; reason: string; saved_by_name: string | null; languages: number; words: number };
const REASON: Record<string, string> = { autosave: 'Saved', overwrite: 'Replaced by a save from another device', restore: 'Before a restore' };
const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/* Earlier versions of a project's content. Restoring one keeps the current version too, so it can be undone. */
export default async function History({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const { supabase } = await requireUser();
  const [{ data: project }, { data: role }, { data: ws }] = await Promise.all([
    supabase.from('projects').select('name, updated_at').eq('id', projectId).maybeSingle(),
    supabase.rpc('project_role_of', { pid: projectId }),
    supabase.from('workspaces').select('version, updated_at').eq('project_id', projectId).maybeSingle(),
  ]);
  if (!project) notFound();
  const canEdit = role === 'owner' || role === 'editor';
  const { data, error } = canEdit ? await supabase.rpc('workspace_snapshot_list', { p_project_id: projectId }) : { data: [], error: null };
  const snaps = (data ?? []) as Snap[];
  return (
    <div className="w-lib">
      <header className="w-pagehead">
        <nav className="w-crumbs" aria-label="Path"><a href={studioUrl(projectId)}>{project.name}</a><span className="w-crumb"><span aria-hidden>›</span><h1>Version history</h1></span></nav>
      </header>
      <p className="w-note">A copy of the project is kept before it is changed: at most one every 15 minutes while you work, and always before a save from another device replaces it or a version is restored. The newest 25 are kept.</p>
      {!canEdit ? <p className="w-empty">Only editors can see and restore earlier versions.</p>
        : error ? <p className="w-note">Version history needs the latest database update (supabase/migrations/20261212000012_trash_and_versions.sql).</p>
        : (
          <div className="w-table" role="table" aria-label="Versions">
            <div className="w-row head hist" role="row"><span>Saved</span><span>By</span><span>Contents</span><span>Note</span><span /></div>
            {ws && (
              <div className="w-row hist current" role="row"><span><b>Current version</b></span><span className="w-c" /><span className="w-c">version {ws.version}</span><span className="w-c">{when(ws.updated_at)}</span><span className="w-acts"><a className="w-btn" href={studioUrl(projectId)}>Open</a></span></div>
            )}
            {snaps.map(s => (
              <div key={s.id} className="w-row hist" role="row">
                <span><b>{when(s.saved_at)}</b></span>
                <span className="w-c">{s.saved_by_name ?? '—'}</span>
                <span className="w-c num">{s.languages} {s.languages === 1 ? 'language' : 'languages'}, {s.words.toLocaleString()} entries</span>
                <span className="w-c">{REASON[s.reason] ?? s.reason}</span>
                <span className="w-acts"><RestoreVersionButton projectId={projectId} snapshotId={s.id} label={when(s.saved_at)} /></span>
              </div>
            ))}
            {snaps.length === 0 && <p className="w-empty">No earlier versions yet. They appear as you edit.</p>}
          </div>
        )}
      <p className="w-note"><Link href={`/p/${projectId}/settings`}>Sharing and members</Link></p>
    </div>
  );
}
