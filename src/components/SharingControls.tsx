'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { regenerateShareLink, removeMember, revokeInvitation, setMemberRole, setVisibility } from '@/app/(app)/actions';
import { trashProject } from '@/app/(app)/library-actions';
import type { Invitation, ProjectRole, Visibility } from '@/lib/types';

const VIS: { v: Visibility; t: string; d: string }[] = [
  { v: 'private', t: 'Private', d: 'Only you and invited members.' },
  { v: 'link', t: 'Anyone with the link', d: 'People who open the link can join as viewers.' },
  { v: 'public', t: 'Published', d: 'Listed in Published work. Anyone can find it, view it, favourite it and make their own copy, even without an account.' },
];

function useAction() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => Promise<unknown>) => start(async () => { try { setError(null); await fn(); } catch (e) { setError((e as Error).message); } });
  return { pending, error, run };
}

function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return <button type="button" className="w-btn" onClick={async () => { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); }}>{done ? 'Copied' : 'Copy link'}</button>;
}

export function SharingControls({ projectId, visibility, shareUrl }: { projectId: string; visibility: Visibility; shareUrl: string }) {
  const { pending, error, run } = useAction();
  return (
    <section className="st-sec" aria-labelledby="st-vis">
      <h2 id="st-vis">General access</h2>
      <div className="st-choices" role="radiogroup" aria-label="General access">
        {VIS.map(o => (
          <button key={o.v} type="button" role="radio" aria-checked={visibility === o.v} disabled={pending} onClick={() => run(() => setVisibility(projectId, o.v))}
            className={'st-choice' + (visibility === o.v ? ' on' : '')}>
            <b>{o.t}</b><small>{o.d}</small>
          </button>
        ))}
      </div>
      {visibility === 'public' && (
        <p className="st-hint">Published. <a href={`/explore/${projectId}`}>See its public page</a> · <a href="/explore">Browse published work</a></p>
      )}
      {visibility !== 'private' && (
        <div className="st-inline">
          <input readOnly value={shareUrl} className="w-input st-mono" aria-label="Share link" onFocus={e => e.currentTarget.select()} />
          <CopyButton text={shareUrl} />
          <button type="button" className="w-btn" disabled={pending} onClick={() => run(() => regenerateShareLink(projectId))} title="Old links stop working">Reset link</button>
        </div>
      )}
      {error && <p role="alert" className="w-alert">{error}</p>}
    </section>
  );
}

export function MemberRow({ projectId, userId, name, role, canManage, isSelf }: { projectId: string; userId: string; name: string; role: ProjectRole; canManage: boolean; isSelf: boolean }) {
  const { pending, error, run } = useAction();
  const router = useRouter();
  return (
    <li className="st-row">
      <span className="st-av" aria-hidden>{name.trim()[0]?.toUpperCase()}</span>
      <span className="st-main"><b>{name}</b>{isSelf && <small>You</small>}</span>
      <span className="st-side">
        {canManage ? (
          <select aria-label={`Role for ${name}`} disabled={pending} defaultValue={role} className="w-select"
            onChange={e => run(() => setMemberRole(projectId, userId, e.target.value as ProjectRole))}>
            <option value="editor">Editor</option><option value="viewer">Viewer</option>
          </select>
        ) : <span className="st-role">{role === 'editor' ? 'Editor' : role === 'viewer' ? 'Viewer' : role}</span>}
        {(canManage || isSelf) && <button type="button" className="w-btn danger" disabled={pending} onClick={() => run(async () => { const r = await removeMember(projectId, userId); if (r.left) router.push('/dashboard'); })}>{isSelf ? 'Leave' : 'Remove'}</button>}
      </span>
      {error && <p role="alert" className="w-alert st-full">{error}</p>}
    </li>
  );
}

export function InvitationRow({ projectId, invite, url }: { projectId: string; invite: Invitation; url: string }) {
  const { pending, run } = useAction();
  const expired = new Date(invite.expires_at) < new Date();
  return (
    <li className="st-row">
      <span className="st-av ghost" aria-hidden>@</span>
      <span className="st-main"><b>{invite.email ?? 'Anyone with this link'}</b><small>{invite.role === 'editor' ? 'Editor' : 'Viewer'} · {invite.accepted_at ? 'accepted' : expired ? 'expired' : 'waiting'}</small></span>
      <span className="st-side">
        {!invite.accepted_at && !expired && <CopyButton text={url} />}
        <button type="button" className="w-btn danger" disabled={pending} onClick={() => run(() => revokeInvitation(invite.id, projectId))}>Revoke</button>
      </span>
    </li>
  );
}

export function DangerZone({ projectId, projectName, isOwner, userId }: { projectId: string; projectName: string; isOwner: boolean; userId: string }) {
  const { pending, error, run } = useAction();
  const [typed, setTyped] = useState('');
  const router = useRouter();
  return (
    <section className="st-sec st-danger" aria-labelledby="st-del">
      <h2 id="st-del">{isOwner ? 'Delete project' : 'Leave project'}</h2>
      {isOwner ? (
        <>
          <p className="st-hint">Moves the project to your Trash, where it is hidden from everyone it is shared with. You can restore it for 30 days. Type <b>{projectName}</b> to confirm.</p>
          <div className="st-inline">
            <input value={typed} onChange={e => setTyped(e.target.value)} className="w-input" aria-label="Type the project name to confirm" />
            <button type="button" className="w-btn danger-fill" disabled={pending || typed !== projectName} onClick={() => run(async () => { await trashProject(projectId); window.location.assign('/trash'); })}>Move to Trash</button>
          </div>
        </>
      ) : (
        <button type="button" className="w-btn danger" disabled={pending} onClick={() => run(async () => { await removeMember(projectId, userId); router.push('/dashboard'); })}>Leave this project</button>
      )}
      {error && <p role="alert" className="w-alert">{error}</p>}
    </section>
  );
}
