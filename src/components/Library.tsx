'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { studioUrl } from '@/lib/studio';
import { Icon, type IconName } from '@/components/icons';
import { timeAgo } from '@/lib/format';
import type { LibFolder, LibProject } from '@/lib/library';
import {
  archiveProject, deleteFolderKeepContents, deleteForever, duplicateProject, emptyTrash, leaveProject, moveFolder, moveProjects,
  newFolder, renameFolderTo, renameProject, restoreProject, setStar, trashProject,
} from '@/app/(app)/library-actions';

export type LibMode = 'home' | 'projects' | 'recent' | 'shared' | 'starred' | 'archived' | 'trash';
type Target = { kind: 'project'; p: LibProject } | { kind: 'folder'; f: LibFolder };
type Dialog =
  | { kind: 'rename'; t: Target } | { kind: 'move'; t: Target } | { kind: 'new-folder' }
  | { kind: 'trash'; p: LibProject } | { kind: 'forever'; p: LibProject } | { kind: 'empty' } | { kind: 'delete-folder'; f: LibFolder };

export const SWATCHES = ['slate', 'blue', 'teal', 'green', 'olive', 'amber', 'rust', 'plum'];

/* The project browser: a list (or grid) of folders and projects with a context menu on every row,
   drag and drop into folders, and dialogs for the few actions that need input. */
export function Library({ mode, title, projects, folders, allFolders, path, folderId, trashReady, archiveReady = false, emptyText, intro, sub }: {
  mode: LibMode; title: string; projects: LibProject[]; folders: LibFolder[]; allFolders: LibFolder[];
  path: LibFolder[]; folderId: string | null; trashReady: boolean; archiveReady?: boolean; emptyText: string; intro?: React.ReactNode;
  /** a section of another page: a plain heading, no page tools */ sub?: boolean;
}) {
  const router = useRouter();
  const [view, setView] = useState<'list' | 'grid'>('list');
  const [sort, setSort] = useState<'modified' | 'name'>('modified');
  useEffect(() => {
    try { const v = localStorage.getItem('gp.lib.view'); if (v === 'grid' || v === 'list') setView(v); const s = localStorage.getItem('gp.lib.sort'); if (s === 'name' || s === 'modified') setSort(s); } catch {}
  }, []);
  const pick = (v: 'list' | 'grid') => { setView(v); try { localStorage.setItem('gp.lib.view', v); } catch {} };
  const pickSort = (s: 'modified' | 'name') => { setSort(s); try { localStorage.setItem('gp.lib.sort', s); } catch {} };

  const [menu, setMenu] = useState<{ x: number; y: number; t: Target } | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [dropOn, setDropOn] = useState<string | null>(null);

  function run(fn: () => Promise<unknown>, done?: string) {
    setError(null); setMenu(null);
    start(async () => {
      try { await fn(); setDialog(null); if (done) setNotice(done); router.refresh(); }
      catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong. Try again.'); }
    });
  }
  useEffect(() => { if (!notice) return; const t = setTimeout(() => setNotice(null), 4000); return () => clearTimeout(t); }, [notice]);
  useEffect(() => {
    if (!menu) return;
    const close = (e: Event) => { if (e.type === 'keydown' && (e as KeyboardEvent).key !== 'Escape') return; setMenu(null); };
    document.addEventListener('keydown', close); window.addEventListener('scroll', close, true); window.addEventListener('resize', close);
    return () => { document.removeEventListener('keydown', close); window.removeEventListener('scroll', close, true); window.removeEventListener('resize', close); };
  }, [menu]);

  const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
  const list = [...projects].sort(sort === 'name' && mode !== 'recent' ? byName : (a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const subFolders = [...folders].sort(byName);
  const canFolders = mode === 'projects' || mode === 'home';
  const openMenu = (e: React.MouseEvent, t: Target) => {
    e.preventDefault(); e.stopPropagation();
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const fromButton = e.type === 'click';
    setMenu({ x: fromButton ? r.right : e.clientX, y: fromButton ? r.bottom + 4 : e.clientY, t });
  };

  // drag a project or folder onto a folder row or a breadcrumb to move it there
  const drag = (e: React.DragEvent, t: Target) => {
    e.dataTransfer.setData('text/x-gp', JSON.stringify(t.kind === 'project' ? { k: 'p', id: t.p.id } : { k: 'f', id: t.f.id }));
    e.dataTransfer.effectAllowed = 'move';
  };
  const dropProps = (target: string | null) => ({
    onDragOver: (e: React.DragEvent) => { if (e.dataTransfer.types.includes('text/x-gp')) { e.preventDefault(); setDropOn(target ?? 'root'); } },
    onDragLeave: () => setDropOn(null),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault(); setDropOn(null);
      try {
        const d = JSON.parse(e.dataTransfer.getData('text/x-gp')) as { k: 'p' | 'f'; id: string };
        if (d.k === 'f' && d.id === target) return;
        const dest = target ? allFolders.find(f => f.id === target)?.name ?? 'the folder' : 'Projects';
        run(() => d.k === 'p' ? moveProjects([d.id], target) : moveFolder(d.id, target), 'Moved to ' + dest);
      } catch { /* not ours */ }
    },
  });

  const header = sub ? <h2 className="dv-h2 w-lib-sub">{title}</h2> : (
    <header className="w-pagehead">
      <nav className="w-crumbs" aria-label="Folder path">
        {mode === 'projects' && path.length > 0 ? (
          <>
            <Link href="/projects" className={dropOn === 'root' ? 'drop' : ''} {...dropProps(null)}>Projects</Link>
            {path.map((f, i) => (
              <span key={f.id} className="w-crumb">
                <span aria-hidden>›</span>
                {i === path.length - 1 ? <h1>{f.name}</h1> : <Link href={`/projects?folder=${f.id}`} className={dropOn === f.id ? 'drop' : ''} {...dropProps(f.id)}>{f.name}</Link>}
              </span>
            ))}
          </>
        ) : <h1>{title}</h1>}
      </nav>
      <div className="w-tools">
        {mode === 'projects' && !folderId && <Link href="/new?what=family" className="w-btn"><Icon name="plus" />New project</Link>}
        {(mode === 'projects' || mode === 'archived') && archiveReady && <Link href={mode === 'archived' ? '/projects' : '/archived'} className="w-btn">{mode === 'archived' ? 'All projects' : 'Archived'}</Link>}
        {canFolders && <button type="button" className="w-btn" onClick={() => setDialog({ kind: 'new-folder' })}>New folder</button>}
        {mode === 'trash' && projects.length > 0 && <button type="button" className="w-btn danger" onClick={() => setDialog({ kind: 'empty' })}>Empty Trash</button>}
        <select className="w-select" value={sort} onChange={e => pickSort(e.target.value as 'modified' | 'name')} aria-label="Sort">
          <option value="modified">Last modified</option><option value="name">Name</option>
        </select>
        <div className="w-seg" role="group" aria-label="Layout">
          <button type="button" aria-pressed={view === 'list'} onClick={() => pick('list')} title="List"><Glyph d="M4 6h16M4 12h16M4 18h16" /></button>
          <button type="button" aria-pressed={view === 'grid'} onClick={() => pick('grid')} title="Grid"><Glyph d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" /></button>
        </div>
      </div>
    </header>
  );

  const projectCells = (p: LibProject) => (
    <>
      <span className="w-name">
        <Mark p={p} />
        <span className="w-nm">
          {mode === 'trash' ? <b>{p.name}</b> : <Link href={`/p/${p.id}`} onClick={e => e.stopPropagation()}>{p.name}</Link>}
          {p.description && <small>{p.description}</small>}
        </span>
        {p.visibility === 'public' && <span className="w-tag">Published</span>}
      </span>
      <span className="w-c num">{p.languages.length} {p.languages.length === 1 ? 'language' : 'languages'}</span>
      <span className="w-c">{mode === 'trash' && p.deletedAt ? `Deleted ${timeAgo(p.deletedAt)}` : timeAgo(p.updatedAt)}</span>
      <span className="w-c">{p.ownerName}</span>
      <span className="w-acts">
        {mode !== 'trash' && <StarButton p={p} onError={setError} />}
        <button type="button" className="w-icon" aria-label={`Actions for ${p.name}`} title="Actions" onClick={e => openMenu(e, { kind: 'project', p })}><Glyph d="M12 6h.01M12 12h.01M12 18h.01" bold /></button>
      </span>
    </>
  );

  const empty = !subFolders.length && !list.length;
  return (
    <div className={'w-lib' + (sub ? ' sub' : '')}>
      {header}
      {intro}
      {mode === 'trash' && <p className="w-note">{trashReady ? 'Projects in the Trash are deleted for good 30 days after they were moved here. Only you can see them until then.' : 'The Trash isn’t available right now.'}</p>}
      {error && <p role="alert" className="w-alert">{error}<button type="button" onClick={() => setError(null)} aria-label="Dismiss">✕</button></p>}
      {empty ? <p className="w-empty">{emptyText}</p> : view === 'list' || sub ? (
        <div className="w-table" role="table" aria-label={title}>
          <div className="w-row head" role="row"><span role="columnheader">Name</span><span role="columnheader">Languages</span><span role="columnheader">{mode === 'trash' ? 'Deleted' : 'Last modified'}</span><span role="columnheader">Owner</span><span /></div>
          {subFolders.map(f => (
            <div key={f.id} role="row" tabIndex={0} draggable className={'w-row folder' + (dropOn === f.id ? ' drop' : '')}
              onDoubleClick={() => router.push(`/projects?folder=${f.id}`)} onKeyDown={e => { if (e.key === 'Enter') router.push(`/projects?folder=${f.id}`); }}
              onContextMenu={e => openMenu(e, { kind: 'folder', f })} onDragStart={e => drag(e, { kind: 'folder', f })} {...dropProps(f.id)}>
              <span className="w-name"><span className="w-fold" aria-hidden><Glyph d="M3.5 6.5A1.5 1.5 0 0 1 5 5h4.3l2 2.2H19a1.5 1.5 0 0 1 1.5 1.5v9.8A1.5 1.5 0 0 1 19 20H5a1.5 1.5 0 0 1-1.5-1.5z" /></span><Link href={`/projects?folder=${f.id}`} className="w-nm"><b>{f.name}</b></Link></span>
              <span className="w-c num">{countIn(f.id, allFolders, projects)}</span><span className="w-c" /><span className="w-c">me</span>
              <span className="w-acts"><button type="button" className="w-icon" aria-label={`Actions for folder ${f.name}`} onClick={e => openMenu(e, { kind: 'folder', f })}><Glyph d="M12 6h.01M12 12h.01M12 18h.01" bold /></button></span>
            </div>
          ))}
          {list.map(p => (
            <div key={p.id} role="row" tabIndex={0} draggable={p.mine && mode !== 'trash'} className="w-row"
              onDoubleClick={() => { if (mode !== 'trash') window.location.assign(`/p/${p.id}`); }}
              onKeyDown={e => { if (e.key === 'Enter' && mode !== 'trash') window.location.assign(`/p/${p.id}`); }}
              onContextMenu={e => openMenu(e, { kind: 'project', p })} onDragStart={e => drag(e, { kind: 'project', p })}>
              {projectCells(p)}
            </div>
          ))}
        </div>
      ) : (
        <ul className="w-grid">
          {subFolders.map(f => (
            <li key={f.id} className={'w-tile folder' + (dropOn === f.id ? ' drop' : '')} draggable onDragStart={e => drag(e, { kind: 'folder', f })} {...dropProps(f.id)} onContextMenu={e => openMenu(e, { kind: 'folder', f })}>
              <span className="w-fold" aria-hidden><Glyph d="M3.5 6.5A1.5 1.5 0 0 1 5 5h4.3l2 2.2H19a1.5 1.5 0 0 1 1.5 1.5v9.8A1.5 1.5 0 0 1 19 20H5a1.5 1.5 0 0 1-1.5-1.5z" /></span>
              <Link href={`/projects?folder=${f.id}`} className="w-nm"><b>{f.name}</b><small>{countIn(f.id, allFolders, projects)}</small></Link>
              <button type="button" className="w-icon" aria-label={`Actions for folder ${f.name}`} onClick={e => openMenu(e, { kind: 'folder', f })}><Glyph d="M12 6h.01M12 12h.01M12 18h.01" bold /></button>
            </li>
          ))}
          {list.map(p => (
            <li key={p.id} className="w-tile" draggable={p.mine && mode !== 'trash'} onDragStart={e => drag(e, { kind: 'project', p })} onContextMenu={e => openMenu(e, { kind: 'project', p })}>
              <Mark p={p} big />
              <span className="w-nm">
                {mode === 'trash' ? <b>{p.name}</b> : <Link href={`/p/${p.id}`}><b>{p.name}</b></Link>}
                <small>{p.languages.length} {p.languages.length === 1 ? 'language' : 'languages'} · {mode === 'trash' && p.deletedAt ? 'deleted ' + timeAgo(p.deletedAt) : timeAgo(p.updatedAt)}{p.mine ? '' : ' · ' + p.ownerName}</small>
              </span>
              <span className="w-acts">
                {mode !== 'trash' && <StarButton p={p} onError={setError} />}
                <button type="button" className="w-icon" aria-label={`Actions for ${p.name}`} onClick={e => openMenu(e, { kind: 'project', p })}><Glyph d="M12 6h.01M12 12h.01M12 18h.01" bold /></button>
              </span>
            </li>
          ))}
        </ul>
      )}

      {menu && (
        <>
          <button type="button" className="w-shade clear" aria-label="Close menu" onClick={() => setMenu(null)} />
          <ContextMenu x={menu.x} y={menu.y} items={menuItems(menu.t)} onClose={() => setMenu(null)} title={menu.t.kind === 'project' ? menu.t.p.name : menu.t.f.name} />
        </>
      )}
      {dialog && <DialogView d={dialog} allFolders={allFolders} folderId={folderId} pending={pending} error={error} onClose={() => { setDialog(null); setError(null); }} run={run} />}
      {notice && <div className="w-toast" role="status">{notice}</div>}
    </div>
  );

  function menuItems(t: Target): MenuItem[] {
    if (t.kind === 'folder') {
      const f = t.f;
      return [
        { label: 'Open', href: `/projects?folder=${f.id}` },
        { label: 'Rename', on: () => setDialog({ kind: 'rename', t }) },
        { label: 'Move to…', on: () => setDialog({ kind: 'move', t }) },
        { sep: true },
        { label: 'Delete folder', danger: true, on: () => setDialog({ kind: 'delete-folder', f }) },
      ];
    }
    const p = t.p;
    if (mode === 'trash') return [
      { label: 'Restore', on: () => run(() => restoreProject(p.id), `“${p.name}” restored`) },
      { sep: true },
      { label: 'Delete forever', danger: true, on: () => setDialog({ kind: 'forever', p }) },
    ];
    return [
      { label: 'Open', href: `/p/${p.id}` },
      { label: 'Open in the studio', href: studioUrl(p.id), hard: true },
      { label: 'Rename and details', on: () => setDialog({ kind: 'rename', t }), hidden: !p.mine },
      { label: 'Duplicate', on: () => run(async () => { await duplicateProject(p.id); }, `Copied “${p.name}”`) },
      { label: 'Move to…', on: () => setDialog({ kind: 'move', t }), hidden: !p.mine },
      { label: p.starred ? 'Remove from Starred' : 'Add to Starred', on: () => run(() => setStar(p.id, !p.starred)) },
      { label: p.archivedAt ? 'Restore from archive' : 'Archive', hidden: !p.mine || !archiveReady,
        on: () => run(() => archiveProject(p.id, !p.archivedAt), p.archivedAt ? `Restored “${p.name}”` : `Archived “${p.name}”. Find it under Archived.`) },
      { sep: true },
      { label: 'Share', href: `/p/${p.id}/settings` },
      { label: 'Version history', href: `/p/${p.id}/history` },
      { label: 'Export (.json)', href: `/api/projects/${p.id}/export`, download: true },
      { sep: true },
      p.mine
        ? { label: 'Move to Trash', danger: true, on: () => setDialog({ kind: 'trash', p }) }
        : { label: 'Leave project', danger: true, on: () => run(() => leaveProject(p.id), `You left “${p.name}”`) },
    ];
  }
}


function countIn(id: string, folders: LibFolder[], projects: LibProject[]) {
  const f = folders.filter(x => x.parentId === id).length, p = projects.filter(x => x.folderId === id).length;
  return [f ? `${f} ${f === 1 ? 'folder' : 'folders'}` : '', p ? `${p} ${p === 1 ? 'project' : 'projects'}` : ''].filter(Boolean).join(', ') || 'Empty';
}

function Mark({ p, big }: { p: LibProject; big?: boolean }) {
  const letter = (p.name.trim()[0] ?? '·').toUpperCase();
  return <span className={'w-mark' + (big ? ' big' : '') + (p.color ? ' c-' + p.color : '')} aria-hidden>{letter}</span>;
}

function StarButton({ p, onError }: { p: LibProject; onError: (m: string) => void }) {
  const [on, setOn] = useState(p.starred);
  const [, start] = useTransition();
  useEffect(() => setOn(p.starred), [p.starred]);
  return (
    <button type="button" className={'w-icon star' + (on ? ' on' : '')} aria-pressed={on} aria-label={on ? `Remove ${p.name} from Starred` : `Add ${p.name} to Starred`} title={on ? 'Remove from Starred' : 'Add to Starred'}
      onClick={e => { e.stopPropagation(); const next = !on; setOn(next); start(async () => { try { await setStar(p.id, next); } catch (x) { setOn(!next); onError(x instanceof Error ? x.message : 'Could not change the star.'); } }); }}>
      <svg viewBox="0 0 24 24" aria-hidden><path d="M12 4l2.4 5 5.4.7-4 3.8 1 5.4L12 16.3 7.2 18.9l1-5.4-4-3.8 5.4-.7z" fill={on ? 'currentColor' : 'none'} /></svg>
    </button>
  );
}

export function Glyph({ d, bold }: { d: string; bold?: boolean }) {
  return <svg viewBox="0 0 24 24" aria-hidden className={'w-glyph' + (bold ? ' bold' : '')}><path d={d} /></svg>;
}

export type MenuItem = { sep: true; hidden?: boolean } | { label: string; icon?: IconName; on?: () => void; href?: string; hard?: boolean; download?: boolean; danger?: boolean; hidden?: boolean; sep?: false };
export function ContextMenu({ x, y, items, onClose, title }: { x: number; y: number; items: MenuItem[]; onClose: () => void; title?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x, top: y });
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const w = el.offsetWidth, h = el.offsetHeight;
    setPos({ left: Math.max(8, Math.min(x - (x > window.innerWidth - w - 8 ? w : 0), window.innerWidth - w - 8)), top: Math.max(8, Math.min(y, window.innerHeight - h - 8)) });
    (el.querySelector('a,button') as HTMLElement | null)?.focus();
  }, [x, y]);
  const vis = items.filter(i => !i.hidden);
  const shown = vis.filter((it, i) => !('sep' in it && it.sep) || (i > 0 && i < vis.length - 1 && !('sep' in vis[i - 1] && vis[i - 1].sep)));
  return (
    <div ref={ref} className="w-menu w-ctx" role="menu" aria-label={title} style={{ left: pos.left, top: pos.top }}
      onKeyDown={e => {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        e.preventDefault();
        const els = Array.from(ref.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
        const i = els.indexOf(document.activeElement as HTMLElement);
        els.at((i + (e.key === 'ArrowDown' ? 1 : -1)) % els.length)?.focus();
      }}>
      {title && <div className="w-ctx-title">{title}</div>}
      {shown.map((it, i) => 'sep' in it && it.sep ? <hr key={i} /> : (() => {
        const m = it as Exclude<MenuItem, { sep: true }>;
        const cls = m.danger ? 'danger' : undefined;
        const inner = <>{m.icon && <Icon name={m.icon} />}{m.label}</>;
        if (m.href) return m.hard || m.download
          ? <a key={i} role="menuitem" className={cls} href={m.href} download={m.download ? '' : undefined} onClick={onClose}>{inner}</a>
          : <Link key={i} role="menuitem" className={cls} href={m.href} onClick={onClose}>{inner}</Link>;
        return <button key={i} type="button" role="menuitem" className={cls} onClick={() => { onClose(); m.on?.(); }}>{inner}</button>;
      })())}
    </div>
  );
}

function DialogView({ d, allFolders, folderId, pending, error, onClose, run }: {
  d: Dialog; allFolders: LibFolder[]; folderId: string | null; pending: boolean; error: string | null;
  onClose: () => void; run: (fn: () => Promise<unknown>, done?: string) => void;
}) {
  const t = 'kind' in d && 't' in d ? d.t : null;
  const initName = t ? (t.kind === 'project' ? t.p.name : t.f.name) : '';
  const [name, setName] = useState(initName);
  const [desc, setDesc] = useState(t?.kind === 'project' ? t.p.description ?? '' : '');
  const [color, setColor] = useState<string | null>(t?.kind === 'project' ? t.p.color : null);
  const [dest, setDest] = useState<string>(t?.kind === 'project' ? t.p.folderId ?? '' : t?.kind === 'folder' ? t.f.parentId ?? '' : '');
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k); }, [onClose]);

  let titleText = '', body: React.ReactNode = null, action: React.ReactNode = null;
  const submit = (fn: () => Promise<unknown>, done?: string) => (e: React.FormEvent) => { e.preventDefault(); run(fn, done); };
  let onSubmit: ((e: React.FormEvent) => void) | undefined;

  if (d.kind === 'new-folder') {
    titleText = 'New folder';
    body = <input className="w-input" value={name} onChange={e => setName(e.target.value)} placeholder="Folder name" aria-label="Folder name" autoFocus maxLength={120} />;
    onSubmit = submit(() => newFolder(name, folderId), 'Folder created');
    action = <button className="w-btn primary" disabled={pending || !name.trim()}>Create</button>;
  } else if (d.kind === 'rename' && d.t.kind === 'project') {
    const pid = d.t.p.id;
    titleText = 'Project details';
    body = (
      <>
        <label className="w-label">Name<input className="w-input" value={name} onChange={e => setName(e.target.value)} autoFocus maxLength={200} /></label>
        <label className="w-label">Description<textarea className="w-input" rows={2} value={desc} onChange={e => setDesc(e.target.value)} /></label>
        <span className="w-label">Colour</span>
        <div className="w-swatches" role="radiogroup" aria-label="Colour">
          <button type="button" role="radio" aria-checked={!color} className="w-sw none" onClick={() => setColor(null)} title="None">✕</button>
          {SWATCHES.map(c => <button key={c} type="button" role="radio" aria-checked={color === c} className={'w-sw c-' + c} title={c} aria-label={c} onClick={() => setColor(c)} />)}
        </div>
      </>
    );
    onSubmit = submit(() => renameProject(pid, { name, description: desc, color }), 'Saved');
    action = <button className="w-btn primary" disabled={pending || !name.trim()}>Save</button>;
  } else if (d.kind === 'rename' && d.t.kind === 'folder') {
    const fid = d.t.f.id;
    titleText = 'Rename folder';
    body = <input className="w-input" value={name} onChange={e => setName(e.target.value)} aria-label="Folder name" autoFocus maxLength={120} />;
    onSubmit = submit(() => renameFolderTo(fid, name), 'Renamed');
    action = <button className="w-btn primary" disabled={pending || !name.trim()}>Rename</button>;
  } else if (d.kind === 'move') {
    const mt = d.t;
    titleText = `Move “${initName}”`;
    const blocked = new Set<string>();
    if (mt.kind === 'folder') {   // a folder cannot go into itself or anything inside it
      const add = (id: string) => { blocked.add(id); allFolders.filter(f => f.parentId === id).forEach(f => add(f.id)); };
      add(mt.f.id);
    }
    body = (
      <div className="w-tree" role="radiogroup" aria-label="Destination">
        <label><input type="radio" name="dest" checked={dest === ''} onChange={() => setDest('')} />Projects (top level)</label>
        {treeRows(allFolders, null, 1).filter(r => !blocked.has(r.f.id)).map(r => (
          <label key={r.f.id} style={{ paddingLeft: 8 + r.depth * 18 }}><input type="radio" name="dest" checked={dest === r.f.id} onChange={() => setDest(r.f.id)} />{r.f.name}</label>
        ))}
      </div>
    );
    onSubmit = submit(() => mt.kind === 'project' ? moveProjects([mt.p.id], dest || null) : moveFolder(mt.f.id, dest || null), 'Moved');
    action = <button className="w-btn primary" disabled={pending}>Move here</button>;
  } else if (d.kind === 'trash') {
    const p = d.p;
    titleText = `Move “${p.name}” to the Trash?`;
    body = <p>It disappears for everyone it is shared with. You can restore it from the Trash for 30 days.</p>;
    onSubmit = submit(() => trashProject(p.id), `“${p.name}” moved to the Trash`);
    action = <button className="w-btn danger-fill" disabled={pending}>Move to Trash</button>;
  } else if (d.kind === 'forever') {
    const p = d.p;
    titleText = `Delete “${p.name}” forever?`;
    body = <p>Every language, word, rule and grammar section in it is removed, with its version history. This cannot be undone.</p>;
    onSubmit = submit(() => deleteForever(p.id), 'Deleted');
    action = <button className="w-btn danger-fill" disabled={pending}>Delete forever</button>;
  } else if (d.kind === 'empty') {
    titleText = 'Empty the Trash?';
    body = <p>Every project in the Trash is deleted for good. This cannot be undone.</p>;
    onSubmit = submit(() => emptyTrash(), 'Trash emptied');
    action = <button className="w-btn danger-fill" disabled={pending}>Empty Trash</button>;
  } else if (d.kind === 'delete-folder') {
    const f = d.f;
    titleText = `Delete the folder “${f.name}”?`;
    body = <p>Only the folder is deleted. The projects and folders inside it move up one level.</p>;
    onSubmit = submit(() => deleteFolderKeepContents(f.id), 'Folder deleted');
    action = <button className="w-btn danger-fill" disabled={pending}>Delete folder</button>;
  }
  return (
    <div className="w-dialog-wrap">
      <button type="button" className="w-shade" aria-label="Close" onClick={onClose} />
      <form className="w-dialog" role="dialog" aria-modal aria-label={titleText} onSubmit={onSubmit}>
        <h2>{titleText}</h2>
        {body}
        {error && <p role="alert" className="w-alert">{error}</p>}
        <div className="w-dialog-acts"><button type="button" className="w-btn" onClick={onClose}>Cancel</button>{action}</div>
      </form>
    </div>
  );
}

function treeRows(folders: LibFolder[], parent: string | null, depth: number): { f: LibFolder; depth: number }[] {
  return folders.filter(f => f.parentId === parent).sort((a, b) => a.name.localeCompare(b.name))
    .flatMap(f => [{ f, depth }, ...treeRows(folders, f.id, depth + 1)]);
}
