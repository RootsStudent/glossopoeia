'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { regenerateShareLink, removeMember, revokeInvitation, setMemberRole, setVisibility } from '@/app/(app)/actions';
import { trashProject } from '@/app/(app)/library-actions';
import type { Invitation, ProjectRole, Visibility } from '@/lib/types';

const VIS: { v: Visibility; t: string; d: string }[] = [
  { v: 'private', t: 'Private', d: 'Only you and invited members.' },
  { v: 'link', t: 'Anyone with the link', d: 'People who open the link can join as viewers.' },
  { v: 'public', t: 'Published', d: 'Listed on Explore. Anyone can find it, view it, favourite it and make their own copy, even without an account.' },
];

function useAction() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => Promise<unknown>) => start(async () => { try { setError(null); await fn(); } catch (e) { setError((e as Error).message); } });
  return { pending, error, run };
}

function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return <button type="button" className="btn-outline shrink-0" onClick={async () => { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); }}>{done ? 'Copied' : 'Copy'}</button>;
}

export function SharingControls({ projectId, visibility, shareUrl }: { projectId: string; visibility: Visibility; shareUrl: string }) {
  const { pending, error, run } = useAction();
  return (
    <section>
      <h2 className="mb-3 font-display text-[15px]">Visibility and publishing</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        {VIS.map(o => (
          <button key={o.v} disabled={pending} onClick={() => run(() => setVisibility(projectId, o.v))}
            className={`card p-4 text-left transition ${visibility === o.v ? 'border-accent ring-2 ring-accent/20' : 'hover:border-muted'}`}>
            <span className="block font-medium">{o.t}</span><span className="mt-1 block text-xs text-muted">{o.d}</span>
          </button>
        ))}
      </div>
      {visibility === 'public' && (
        <p className="mt-4 text-sm">Published. <a href={`/explore/${projectId}`} className="font-semibold text-accent">See its Explore page</a> · <a href="/explore" className="font-semibold text-accent">Browse Explore</a></p>
      )}
      {visibility !== 'private' && (
        <div className="mt-4 flex gap-2">
          <input readOnly value={shareUrl} className="input font-mono text-xs" onFocus={e => e.currentTarget.select()} />
          <CopyButton text={shareUrl} />
          <button className="btn-ghost shrink-0" disabled={pending} onClick={() => run(() => regenerateShareLink(projectId))} title="Old links stop working">Reset link</button>
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
    </section>
  );
}

export function MemberRow({ projectId, userId, name, role, canManage, isSelf }: { projectId: string; userId: string; name: string; role: ProjectRole; canManage: boolean; isSelf: boolean }) {
  const { pending, error, run } = useAction();
  const router = useRouter();
  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3">
      <span className="font-medium">{name}{isSelf && <span className="text-muted"> (you)</span>}</span>
      <span className="ml-auto flex items-center gap-2">
        {canManage ? (
          <select aria-label={`Role for ${name}`} disabled={pending} defaultValue={role} className="input w-auto py-1"
            onChange={e => run(() => setMemberRole(projectId, userId, e.target.value as ProjectRole))}>
            <option value="editor">Editor</option><option value="viewer">Viewer</option>
          </select>
        ) : <span className="text-sm capitalize text-muted">{role}</span>}
        {(canManage || isSelf) && <button className="btn-danger py-1" disabled={pending} onClick={() => run(async () => { const r = await removeMember(projectId, userId); if (r.left) router.push('/dashboard'); })}>{isSelf ? 'Leave' : 'Remove'}</button>}
      </span>
      {error && <p role="alert" className="w-full text-sm text-danger">{error}</p>}
    </li>
  );
}

export function InvitationRow({ projectId, invite, url }: { projectId: string; invite: Invitation; url: string }) {
  const { pending, run } = useAction();
  const expired = new Date(invite.expires_at) < new Date();
  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
      <span>{invite.email ?? 'Anyone with this link'}</span>
      <span className="text-muted capitalize">{invite.role}</span>
      <span className="text-xs text-muted">{invite.accepted_at ? 'accepted' : expired ? 'expired' : 'pending'}</span>
      <span className="ml-auto flex gap-2">
        {!invite.accepted_at && !expired && <CopyButton text={url} />}
        <button className="btn-danger" disabled={pending} onClick={() => run(() => revokeInvitation(invite.id, projectId))}>Revoke</button>
      </span>
    </li>
  );
}

export function DangerZone({ projectId, projectName, isOwner, userId }: { projectId: string; projectName: string; isOwner: boolean; userId: string }) {
  const { pending, error, run } = useAction();
  const [typed, setTyped] = useState('');
  const router = useRouter();
  return (
    <section className="rounded-lg border border-danger/30 p-5">
      <h2 className="font-display text-[15px] text-danger">{isOwner ? 'Delete project' : 'Leave project'}</h2>
      {isOwner ? (
        <>
          <p className="mt-1 text-sm text-muted">Moves the project to your Trash, where it is hidden from everyone it is shared with. You can restore it for 30 days. Type <strong>{projectName}</strong> to confirm.</p>
          <div className="mt-3 flex gap-2">
            <input value={typed} onChange={e => setTyped(e.target.value)} className="input" aria-label="Type the project name to confirm" />
            <button className="btn-danger border border-danger/40" disabled={pending || typed !== projectName} onClick={() => run(async () => { await trashProject(projectId); window.location.assign('/trash'); })}>Move to Trash</button>
          </div>
        </>
      ) : (
        <button className="btn-danger mt-2 border border-danger/40" disabled={pending} onClick={() => run(async () => { await removeMember(projectId, userId); router.push('/dashboard'); })}>Leave this project</button>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
    </section>
  );
}
