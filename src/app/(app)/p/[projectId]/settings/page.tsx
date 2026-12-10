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
    <div className="mx-auto max-w-3xl space-y-10 fade-in">
      <header>
        <Link href={`/studio/index.html?p=${projectId}`} className="font-semibold text-accent">← Back to {project.name}</Link>
        <h1 className="h-serif mt-1 text-xl">Sharing &amp; members</h1>
      </header>

      <div className="card flex flex-wrap items-center gap-3 p-5">
        <div className="min-w-0 flex-1">
          <p className="font-semibold">See it as others do</p>
          <p className="text-sm text-muted">View mode opens the project exactly as viewers see it: read-only, with nothing you can change.</p>
        </div>
        <Link href={`/studio/index.html?p=${projectId}&view=1`} className="btn-outline">View mode</Link>
      </div>

      {isOwner && <SharingControls projectId={projectId} visibility={project.visibility} shareUrl={`${origin}/join/${project.share_token}`} />}

      <section>
        <h2 className="mb-3 h-serif text-[15px]">Members</h2>
        <ul className="divide-y divide-line rounded-lg border border-line bg-panel">
          <li className="flex items-center gap-3 px-4 py-3"><span className="font-medium">{name(project.owner_id)}</span><span className="ml-auto text-sm text-muted">Owner</span></li>
          {(members ?? []).map(m => (
            <MemberRow key={m.user_id} projectId={projectId} userId={m.user_id} name={name(m.user_id)} role={m.role} canManage={isOwner} isSelf={m.user_id === user.id} />
          ))}
        </ul>
      </section>

      {isOwner && (
        <section>
          <h2 className="mb-1 h-serif text-[15px]">Invite people</h2>
          <p className="mb-3 text-sm text-muted">Creates a private invitation link. If you enter an email, only that account can accept it. Send the link yourself; it expires after 14 days.</p>
          <form action={inviteMember} className="flex flex-wrap gap-2">
            <input type="hidden" name="project_id" value={projectId} />
            <input name="email" type="email" placeholder="Email (optional)" className="input flex-1" />
            <select name="role" className="input w-auto" defaultValue="editor"><option value="editor">Editor</option><option value="viewer">Viewer</option></select>
            <button className="btn-primary">Create invitation</button>
          </form>
          {(invites ?? []).length > 0 && (
            <ul className="mt-4 divide-y divide-line rounded-lg border border-line bg-panel">
              {invites!.map(i => <InvitationRow key={i.id} projectId={projectId} invite={i} url={`${origin}/invite/${i.token}`} />)}
            </ul>
          )}
        </section>
      )}

      <DangerZone projectId={projectId} projectName={project.name} isOwner={isOwner} userId={user.id} />
    </div>
  );
}
