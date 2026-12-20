import Link from 'next/link';
import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import { requireUser } from '@/lib/supabase/server';
import { inviteMember } from '../../../actions';
import { SharingControls, MemberRow, InvitationRow, DangerZone } from '@/components/SharingControls';

export const metadata = { title: 'Sharing' };

export default async function ProjectSettings({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const { supabase, user } = await requireUser();
  const [{ data: project }, { data: role }, { data: members }, { data: invites }] = await Promise.all([
    supabase.from('projects').select('*').eq('id', projectId).maybeSingle(),
    supabase.rpc('project_role_of', { pid: projectId }),
    supabase.from('project_members').select('user_id, role').eq('project_id', projectId),
    supabase.from('project_invitations').select('id, email, role, token, expires_at, accepted_at').eq('project_id', projectId).order('created_at', { ascending: false }),
  ]);
  if (!project) notFound();
  const ids = [project.owner_id, ...(members ?? []).map(m => m.user_id)];
  const { data: profiles } = await supabase.from('profiles').select('id, display_name, username').in('id', ids);
  const name = (id: string) => { const p = profiles?.find(x => x.id === id); return p?.display_name ?? p?.username ?? 'Unknown user'; };
  const h = await headers();
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? `${h.get('x-forwarded-proto') ?? 'https'}://${h.get('host')}`;
  const isOwner = role === 'owner';

  return (
    <div className="st">
      <nav className="dv-crumbs" aria-label="Breadcrumb"><Link href="/projects">Projects</Link><span aria-hidden>›</span><Link href={`/p/${projectId}`}>{project.name}</Link><span aria-hidden>›</span><span aria-current="page">Share</span></nav>
      <header className="dv-head"><h1>Share “{project.name}”</h1></header>

      {isOwner && <SharingControls projectId={projectId} visibility={project.visibility} shareUrl={`${origin}/join/${project.share_token}`} />}

      <section className="st-sec" aria-labelledby="st-members">
        <h2 id="st-members">People with access</h2>
        <ul className="st-list">
          <li className="st-row"><span className="st-av" aria-hidden>{name(project.owner_id).trim()[0]?.toUpperCase()}</span><span className="st-main"><b>{name(project.owner_id)}</b>{project.owner_id === user.id && <small>You</small>}</span><span className="st-side">Owner</span></li>
          {(members ?? []).map(m => (
            <MemberRow key={m.user_id} projectId={projectId} userId={m.user_id} name={name(m.user_id)} role={m.role} canManage={isOwner} isSelf={m.user_id === user.id} />
          ))}
        </ul>
      </section>

      {isOwner && (
        <section className="st-sec" aria-labelledby="st-invite">
          <h2 id="st-invite">Invite people</h2>
          <p className="st-hint">Creates a private invitation link. With an email, only that account can accept it. Send the link yourself; it expires after 14 days.</p>
          <form action={inviteMember} className="st-inline">
            <input type="hidden" name="project_id" value={projectId} />
            <input name="email" type="email" placeholder="Email (optional)" aria-label="Email (optional)" className="w-input" />
            <select name="role" className="w-select" defaultValue="editor" aria-label="Role"><option value="editor">Editor</option><option value="viewer">Viewer</option></select>
            <button className="w-btn primary">Create invitation</button>
          </form>
          {(invites ?? []).length > 0 && (
            <ul className="st-list">
              {invites!.map(i => <InvitationRow key={i.id} projectId={projectId} invite={i} url={`${origin}/invite/${i.token}`} />)}
            </ul>
          )}
        </section>
      )}

      <section className="st-sec" aria-labelledby="st-view">
        <h2 id="st-view">See it as others do</h2>
        <div className="st-inline"><p className="st-hint">View mode opens the project exactly as viewers see it: read-only, with nothing you can change.</p>
          <Link href={`/studio/index.html?p=${projectId}&view=1`} className="w-btn">View mode</Link></div>
      </section>

      <DangerZone projectId={projectId} projectName={project.name} isOwner={isOwner} userId={user.id} />
    </div>
  );
}
