'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { Icon } from '@/components/icons';
import { ContextMenu, type MenuItem } from '@/components/Library';
import { langHref } from '@/lib/lexicon/pages';
import type { DriveLang } from '@/lib/lexicon/workspace';
import type { ProjectOpt } from '@/components/lexicon/Workspace';
import { archiveLanguages, duplicateLanguage, moveLanguages, renameLanguage, setLanguageStars, trashLanguages } from '@/app/(app)/language-actions';

/* Languages as items in a file browser: compact rows (or tiles) with a star, a menu on every row (its ⋮ button,
   a right-click, or a long press on a phone), selection with bulk actions, and search, filter and sort. */

export type ListMode = 'mine' | 'shared' | 'recent' | 'starred' | 'home' | 'project';
type TouchLike = { touches: ArrayLike<{ clientX: number; clientY: number }>; preventDefault(): void };
type Sort = 'modified' | 'opened' | 'name' | 'entries';
type Dialog = { kind: 'rename'; l: DriveLang } | { kind: 'move'; ids: string[] } | { kind: 'trash'; ids: string[] };

const isAdmin = (r: string | null) => r === 'owner' || r === 'project_owner';
const isEditor = (r: string | null) => isAdmin(r) || r === 'editor';
const plural = (n: number, one: string, many: string) => `${n.toLocaleString()} ${n === 1 ? one : many}`;
export function ago(iso: string | null) {
  if (!iso) return '';
  const d = new Date(iso), s = (Date.now() - d.getTime()) / 1000;
  if (s < 60) return 'Just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) });
}
export function LangMark({ name, big }: { name: string; big?: boolean }) {
  // a steady colour per name, from the same restrained set as projects
  const sw = ['slate', 'blue', 'teal', 'green', 'olive', 'amber', 'rust', 'plum'];
  let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return <span className={'ll-mark c-' + sw[h % sw.length] + (big ? ' big' : '')} aria-hidden>{(name.trim()[0] ?? '·').toUpperCase()}</span>;
}

export function LanguageList({ langs, projects, starsReady, mode, limit, emptyText, tool, heading, toolbar = true }: {
  langs: DriveLang[]; projects: ProjectOpt[]; starsReady: boolean; mode: ListMode;
  limit?: number; emptyText: React.ReactNode; tool?: { slug: string; label: string } | null; heading?: React.ReactNode; toolbar?: boolean;
}) {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [proj, setProj] = useState('');
  const [show, setShow] = useState<'active' | 'archived'>('active');
  const [sort, setSort] = useState<Sort>(mode === 'recent' ? 'opened' : 'modified');
  const [view, setView] = useState<'list' | 'grid'>('list');
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [anchor, setAnchor] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; ids: string[] } | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; href?: string } | null>(null);
  const [pending, start] = useTransition();
  const [stars, setStars] = useState<Record<string, boolean>>({});
  useEffect(() => setStars({}), [langs]);
  useEffect(() => {
    try {
      const v = localStorage.getItem('gp.langs.view'); if (v === 'grid' || v === 'list') setView(v);
      const s = localStorage.getItem('gp.langs.sort.' + mode) as Sort | null; if (s && ['modified', 'opened', 'name', 'entries'].includes(s)) setSort(s);
    } catch {}
  }, [mode]);
  const pickView = (v: 'list' | 'grid') => { setView(v); try { localStorage.setItem('gp.langs.view', v); } catch {} };
  const pickSort = (s: Sort) => { setSort(s); try { localStorage.setItem('gp.langs.sort.' + mode, s); } catch {} };
  useEffect(() => { if (!notice) return; const t = setTimeout(() => setNotice(null), 6000); return () => clearTimeout(t); }, [notice]);

  const starred = (l: DriveLang) => stars[l.id] ?? l.starred;
  const archivedCount = langs.filter(l => l.archived_at).length;
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    const key = (l: DriveLang) => sort === 'opened' ? l.opened_at ?? '' : l.updated_at;
    return langs
      .filter(l => (mode !== 'mine' || (show === 'active' ? !l.archived_at : !!l.archived_at)) && (mode === 'mine' || !l.archived_at))
      .filter(l => !proj || (proj === '-' ? !l.project_id : l.project_id === proj))
      .filter(l => !t || [l.name, l.native_name, l.project_name, l.family, l.classification, l.description, l.owner_name].some(x => (x ?? '').toLowerCase().includes(t)))
      .sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) : sort === 'entries' ? b.entries - a.entries : key(b).localeCompare(key(a)));
  }, [langs, q, proj, show, sort, mode]);
  const shown = limit ? list.slice(0, limit) : list;
  const byId = useMemo(() => new Map(langs.map(l => [l.id, l])), [langs]);
  const selected = [...sel].map(id => byId.get(id)).filter((l): l is DriveLang => !!l);
  useEffect(() => { setSel(s => (s.size ? new Set([...s].filter(id => list.some(l => l.id === id))) : s)); }, [list]);

  const open = useCallback((l: DriveLang) => router.push(langHref(l.id, tool?.slug ?? 'dictionary')), [router, tool]);
  function run(fn: () => Promise<unknown>, done?: string | ((r: unknown) => { text: string; href?: string })) {
    setError(null); setMenu(null);
    start(async () => {
      try {
        const r = await fn(); setDialog(null); setSel(new Set());
        if (done) setNotice(typeof done === 'string' ? { text: done } : done(r));
        router.refresh();
      } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong. Try again.'); router.refresh(); }
    });
  }
  function star(ids: string[], on: boolean) {
    setStars(s => ({ ...s, ...Object.fromEntries(ids.map(id => [id, on])) }));
    run(() => setLanguageStars(ids, on), ids.length > 1 ? (on ? `Starred ${ids.length} languages` : `Removed ${ids.length} languages from Starred`) : undefined);
  }

  // ── selection: click selects, Ctrl/⌘ adds, Shift extends; on a phone a long press starts selecting ──
  const select = (e: React.MouseEvent | null, l: DriveLang) => {
    if (e && (e.shiftKey) && anchor) {
      const ids = shown.map(x => x.id), a = ids.indexOf(anchor), b = ids.indexOf(l.id);
      if (a >= 0 && b >= 0) { setSel(new Set(ids.slice(Math.min(a, b), Math.max(a, b) + 1))); return; }
    }
    if (e && (e.metaKey || e.ctrlKey) || sel.size > 0 && !e) { setSel(s => { const n = new Set(s); if (n.has(l.id)) n.delete(l.id); else n.add(l.id); return n; }); setAnchor(l.id); return; }
    setSel(new Set([l.id])); setAnchor(l.id);
  };
  const toggle = (l: DriveLang) => setSel(s => { const n = new Set(s); if (n.has(l.id)) n.delete(l.id); else n.add(l.id); return n; });
  const press = useRef<{ t: ReturnType<typeof setTimeout> | null; fired: boolean; x: number; y: number }>({ t: null, fired: false, x: 0, y: 0 });
  const touch = (l: DriveLang) => ({
    onTouchStart: (e: TouchLike) => {
      const p = press.current; p.fired = false; p.x = e.touches[0].clientX; p.y = e.touches[0].clientY;
      p.t = setTimeout(() => { p.fired = true; toggle(l); try { navigator.vibrate?.(10); } catch {} }, 450);
    },
    onTouchMove: (e: TouchLike) => { const p = press.current; if (p.t && Math.hypot(e.touches[0].clientX - p.x, e.touches[0].clientY - p.y) > 8) { clearTimeout(p.t); p.t = null; } },
    onTouchEnd: (e: TouchLike) => { const p = press.current; if (p.t) clearTimeout(p.t); p.t = null; if (p.fired) e.preventDefault(); },
  });
  const coarse = () => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
  const rowClick = (e: React.MouseEvent, l: DriveLang) => {
    if ((e.target as HTMLElement).closest('a,button,input')) return;
    if (coarse()) { if (sel.size) toggle(l); else open(l); return; }   // a tap opens; with a selection, it selects
    select(e, l);
  };
  const openMenu = (e: React.MouseEvent, l: DriveLang) => {
    e.preventDefault(); e.stopPropagation();
    const ids = sel.has(l.id) && sel.size > 1 ? [...sel] : [l.id];
    if (!sel.has(l.id) && !coarse()) { setSel(new Set([l.id])); setAnchor(l.id); }
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setMenu(e.type === 'click' ? { x: r.right, y: r.bottom + 4, ids } : { x: e.clientX, y: e.clientY, ids });
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && sel.size && !menu && !dialog) setSel(new Set());
      const t = e.target as HTMLElement | null;
      if ((e.key === 'Delete' || e.key === 'Backspace') && sel.size && !dialog && !(t && /INPUT|TEXTAREA|SELECT/.test(t.tagName))) {
        if (selected.every(l => isAdmin(l.role))) { e.preventDefault(); setDialog({ kind: 'trash', ids: [...sel] }); }
      }
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [sel, menu, dialog, selected]);

  function items(ids: string[]): MenuItem[] {
    const ls = ids.map(id => byId.get(id)).filter((l): l is DriveLang => !!l);
    const admin = ls.every(l => isAdmin(l.role));
    const allStarred = ls.every(starred);
    const anyArchived = ls.some(l => l.archived_at);
    if (ls.length > 1) return [
      { label: allStarred ? 'Remove from Starred' : 'Add to Starred', icon: 'star', on: () => star(ids, !allStarred), hidden: !starsReady },
      { label: 'Move to a project…', icon: 'folder', on: () => setDialog({ kind: 'move', ids }), hidden: !admin },
      { label: anyArchived ? 'Restore from archive' : 'Archive', icon: 'archive', hidden: !admin, on: () => run(() => archiveLanguages(ids, !anyArchived), anyArchived ? `Restored ${ids.length} languages` : `Archived ${ids.length} languages`) },
      { sep: true },
      { label: 'Move to Trash', icon: 'trash', danger: true, hidden: !admin, on: () => setDialog({ kind: 'trash', ids }) },
    ];
    const l = ls[0];
    return [
      { label: 'Open', icon: 'dictionary', href: langHref(l.id, tool?.slug ?? 'dictionary') },
      { sep: true },
      { label: 'Rename', icon: 'edit', on: () => setDialog({ kind: 'rename', l }), hidden: !isEditor(l.role) },
      { label: 'Make a copy', icon: 'copy', on: () => run(() => duplicateLanguage(l.id), r => ({ text: `Copied as “Copy of ${l.name}”`, href: langHref(String(r)) })) },
      { label: l.project_id ? 'Move to another project…' : 'Add to a project…', icon: 'folder', on: () => setDialog({ kind: 'move', ids }), hidden: !isAdmin(l.role) },
      { label: starred(l) ? 'Remove from Starred' : 'Add to Starred', icon: 'star', on: () => star(ids, !starred(l)), hidden: !starsReady },
      { sep: true },
      { label: 'Language settings', icon: 'gear', href: langHref(l.id, 'settings'), hidden: !isEditor(l.role) },
      { label: 'Export', icon: 'export', href: langHref(l.id, 'export') },
      ...(l.project_id ? [{ label: 'Open the project', icon: 'folder' as const, href: `/p/${l.project_id}` }] : []),
      { sep: true },
      { label: l.archived_at ? 'Restore from archive' : 'Archive', icon: 'archive', hidden: !isAdmin(l.role), on: () => run(() => archiveLanguages(ids, !l.archived_at), l.archived_at ? `Restored “${l.name}”` : `Archived “${l.name}”`) },
      { label: 'Move to Trash', icon: 'trash', danger: true, hidden: !isAdmin(l.role), on: () => setDialog({ kind: 'trash', ids }) },
    ];
  }

  const when = (l: DriveLang) => (sort === 'opened' || mode === 'recent') && l.opened_at ? l.opened_at : l.updated_at;
  const whenLabel = mode === 'recent' || sort === 'opened' ? 'Opened by me' : 'Last modified';
  const meta = (l: DriveLang) => [mode === 'project' ? null : l.project_name, plural(l.entries, 'entry', 'entries'), ago(when(l))].filter(Boolean).join(' · ');
  const nameCell = (l: DriveLang) => (
    <span className="ll-name">
      <LangMark name={l.name} />
      <span className="ll-nm">
        <span className="ll-title">
          <Link href={langHref(l.id, tool?.slug ?? 'dictionary')} className="lx-serif" onClick={e => { if (sel.size && coarse()) { e.preventDefault(); toggle(l); } }}>{l.name}</Link>
          {l.native_name && <i className="lx-native">{l.native_name}</i>}
          {starred(l) && <Icon name="star" className="ll-starred" />}
        </span>
        <small className="ll-meta">{meta(l)}</small>
      </span>
    </span>
  );
  const acts = (l: DriveLang) => (
    <span className="ll-acts">
      {starsReady && (
        <button type="button" className={'w-icon ll-star' + (starred(l) ? ' on' : '')} aria-pressed={starred(l)} title={starred(l) ? 'Remove from Starred' : 'Add to Starred'}
          aria-label={starred(l) ? `Remove ${l.name} from Starred` : `Add ${l.name} to Starred`} onClick={e => { e.stopPropagation(); star([l.id], !starred(l)); }}>
          <svg viewBox="0 0 24 24" aria-hidden><path d="M12 4l2.4 5 5.4.7-4 3.8 1 5.4L12 16.3 7.2 18.9l1-5.4-4-3.8 5.4-.7z" fill={starred(l) ? 'currentColor' : 'none'} /></svg>
        </button>
      )}
      <button type="button" className="w-icon ll-more" aria-label={`Actions for ${l.name}`} title="More actions" aria-haspopup="menu" onClick={e => openMenu(e, l)}><Icon name="more" /></button>
    </span>
  );

  const bulkAdmin = selected.length > 0 && selected.every(l => isAdmin(l.role));
  const bulkStarred = selected.length > 0 && selected.every(starred);
  const tools = toolbar && (
    <div className={'ll-bar' + (sel.size ? ' sel' : '')}>
      {sel.size > 0 ? (
        <div className="ll-bulk" role="toolbar" aria-label="Selected languages">
          <button type="button" className="w-icon" onClick={() => setSel(new Set())} aria-label="Clear selection" title="Clear selection"><Icon name="close" /></button>
          <b>{sel.size} selected</b>
          <span className="ll-bulk-acts">
            {starsReady && <button type="button" className="w-icon" title={bulkStarred ? 'Remove from Starred' : 'Add to Starred'} aria-label={bulkStarred ? 'Remove from Starred' : 'Add to Starred'} onClick={() => star([...sel], !bulkStarred)}><Icon name="star" /></button>}
            {bulkAdmin && <button type="button" className="w-icon" title="Move to a project" aria-label="Move to a project" onClick={() => setDialog({ kind: 'move', ids: [...sel] })}><Icon name="folder" /></button>}
            {bulkAdmin && <button type="button" className="w-icon" title={show === 'archived' ? 'Restore from archive' : 'Archive'} aria-label={show === 'archived' ? 'Restore from archive' : 'Archive'}
              onClick={() => { const on = !selected.some(l => l.archived_at); run(() => archiveLanguages([...sel], on), on ? `Archived ${plural(sel.size, 'language', 'languages')}` : `Restored ${plural(sel.size, 'language', 'languages')}`); }}><Icon name="archive" /></button>}
            {bulkAdmin && <button type="button" className="w-icon" title="Move to Trash" aria-label="Move to Trash" onClick={() => setDialog({ kind: 'trash', ids: [...sel] })}><Icon name="trash" /></button>}
            <button type="button" className="w-icon" title="More actions" aria-label="More actions" onClick={e => { const r = e.currentTarget.getBoundingClientRect(); setMenu({ x: r.right, y: r.bottom + 4, ids: [...sel] }); }}><Icon name="more" /></button>
          </span>
        </div>
      ) : (
        <div className="ll-filters">
          <label className="ll-find"><Icon name="search" /><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Filter by name or project" aria-label="Filter languages" /></label>
          {projects.length > 0 && mode !== 'home' && mode !== 'project' && (
            <select className="ll-chip" value={proj} onChange={e => setProj(e.target.value)} aria-label="Project">
              <option value="">Any project</option><option value="-">No project</option>{projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          )}
          {mode === 'mine' && archivedCount > 0 && (
            <select className="ll-chip" value={show} onChange={e => setShow(e.target.value as 'active' | 'archived')} aria-label="Show">
              <option value="active">Active</option><option value="archived">Archived ({archivedCount})</option>
            </select>
          )}
          <span className="ll-right">
            <select className="ll-chip ll-sort" value={sort} onChange={e => pickSort(e.target.value as Sort)} aria-label="Sort by">
              <option value="modified">Last modified</option><option value="opened">Opened by me</option><option value="name">Name</option><option value="entries">Most entries</option>
            </select>
            <span className="w-seg ll-views" role="group" aria-label="Layout">
              <button type="button" aria-pressed={view === 'list'} onClick={() => pickView('list')} title="List" aria-label="List"><Icon name="list" /></button>
              <button type="button" aria-pressed={view === 'grid'} onClick={() => pickView('grid')} title="Grid" aria-label="Grid"><Icon name="grid" /></button>
            </span>
          </span>
        </div>
      )}
    </div>
  );

  return (
    <div className="ll">
      {heading}
      {tools}
      {error && <p role="alert" className="w-alert">{error}<button type="button" onClick={() => setError(null)} aria-label="Dismiss">✕</button></p>}
      {langs.length === 0 ? <div className="ll-empty">{emptyText}</div>
        : list.length === 0 ? <p className="ll-none">{q || proj ? 'No language matches.' : show === 'archived' ? 'No archived languages.' : 'Nothing here.'}</p>
          : view === 'list' || !toolbar ? (
            <div className={'ll-table' + (mode === 'project' ? ' noproj' : '')} role="grid" aria-label="Languages" aria-multiselectable>
              <div className="ll-row head" role="row">
                <span role="columnheader" className="ll-ck" />
                <span role="columnheader">Name</span><span role="columnheader">Project</span><span role="columnheader" className="num">Entries</span>
                <span role="columnheader">{whenLabel}</span><span role="columnheader"><span className="w-sr">Actions</span></span>
              </div>
              {shown.map(l => (
                <div key={l.id} role="row" tabIndex={0} aria-selected={sel.has(l.id)} className={'ll-row' + (sel.has(l.id) ? ' on' : '') + (l.archived_at ? ' archived' : '')}
                  onClick={e => rowClick(e, l)} onDoubleClick={() => open(l)} onContextMenu={e => openMenu(e, l)} {...touch(l)}
                  onKeyDown={e => { if (e.key === 'Enter') open(l); else if (e.key === ' ') { e.preventDefault(); toggle(l); } }}>
                  <span className="ll-ck" role="gridcell"><input type="checkbox" checked={sel.has(l.id)} onChange={() => toggle(l)} aria-label={`Select ${l.name}`} onClick={e => e.stopPropagation()} /></span>
                  <span role="gridcell" className="ll-c0">{nameCell(l)}</span>
                  <span role="gridcell" className="ll-c">{l.project_id ? <Link href={`/p/${l.project_id}`} className="ll-proj"><Icon name="folder" />{l.project_name}</Link> : <span className="d-dim">—</span>}</span>
                  <span role="gridcell" className="ll-c num">{l.entries.toLocaleString()}</span>
                  <span role="gridcell" className="ll-c" title={new Date(when(l)).toLocaleString()}>{ago(when(l))}{mode === 'shared' && l.owner_name ? <small className="d-dim"> · {l.owner_name}</small> : null}</span>
                  <span role="gridcell" className="ll-c ll-cacts">{acts(l)}</span>
                </div>
              ))}
            </div>
          ) : (
            <ul className="ll-grid" role="list">
              {shown.map(l => (
                <li key={l.id} className={'ll-tile' + (sel.has(l.id) ? ' on' : '')} onClick={e => rowClick(e, l)} onDoubleClick={() => open(l)} onContextMenu={e => openMenu(e, l)} {...touch(l)}>
                  <LangMark name={l.name} big />
                  <span className="ll-nm">
                    <Link href={langHref(l.id, tool?.slug ?? 'dictionary')} className="lx-serif ll-title">{l.name}</Link>
                    <small className="ll-meta">{meta(l)}</small>
                  </span>
                  {acts(l)}
                </li>
              ))}
            </ul>
          )}
      {limit && list.length > limit && <Link href={mode === 'recent' ? '/recent' : '/languages'} className="ll-all">See all {list.length} languages</Link>}

      {menu && (
        <>
          <button type="button" className="w-shade clear ll-shade" aria-label="Close menu" onClick={() => setMenu(null)} />
          <ContextMenu x={menu.x} y={menu.y} items={items(menu.ids)} onClose={() => setMenu(null)}
            title={menu.ids.length > 1 ? `${menu.ids.length} languages` : byId.get(menu.ids[0])?.name} />
        </>
      )}
      {dialog && <LangDialog d={dialog} byId={byId} projects={projects} pending={pending} error={error} run={run} onClose={() => { setDialog(null); setError(null); }} />}
      {notice && <div className="w-toast" role="status">{notice.text}{notice.href && <Link href={notice.href}>Open</Link>}</div>}
    </div>
  );
}

function LangDialog({ d, byId, projects, pending, error, run, onClose }: {
  d: Dialog; byId: Map<string, DriveLang>; projects: ProjectOpt[]; pending: boolean; error: string | null;
  run: (fn: () => Promise<unknown>, done?: string) => void; onClose: () => void;
}) {
  const one = d.kind === 'rename' ? d.l : byId.get(d.ids[0]);
  const ids = d.kind === 'rename' ? [d.l.id] : d.ids;
  const [name, setName] = useState(d.kind === 'rename' ? d.l.name : '');
  const [native, setNative] = useState(d.kind === 'rename' ? d.l.native_name ?? '' : '');
  const [to, setTo] = useState(ids.length === 1 ? one?.project_id ?? '' : '');
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k); }, [onClose]);
  const what = ids.length === 1 ? `“${one?.name ?? 'this language'}”` : `${ids.length} languages`;
  let title = '', body: React.ReactNode = null, action: React.ReactNode = null, submit: () => void = () => {};
  if (d.kind === 'rename') {
    title = 'Rename';
    body = <>
      <label className="w-label">Name<input className="w-input lx-serif" value={name} onChange={e => setName(e.target.value)} autoFocus maxLength={120} onFocus={e => e.currentTarget.select()} /></label>
      <label className="w-label">Name in the language <span>(optional)</span><input className="w-input lx-serif" value={native} onChange={e => setNative(e.target.value)} maxLength={120} /></label>
    </>;
    submit = () => run(() => renameLanguage(d.l.id, name, native), 'Renamed');
    action = <button className="w-btn primary" disabled={pending || !name.trim()}>Rename</button>;
  } else if (d.kind === 'move') {
    title = `Move ${what}`;
    const choices = projects.filter(p => p.canEdit);
    body = <>
      <div className="w-tree" role="radiogroup" aria-label="Project">
        <label><input type="radio" name="dest" checked={to === ''} onChange={() => setTo('')} />No project (stands alone)</label>
        {choices.map(p => <label key={p.id}><input type="radio" name="dest" checked={to === p.id} onChange={() => setTo(p.id)} /><Icon name="folder" />{p.name}</label>)}
      </div>
      <p className="lx-hint">Everyone who can open the project can open its languages. Entries are not changed.</p>
    </>;
    submit = () => run(() => moveLanguages(ids, to || null), to ? `Moved to ${choices.find(p => p.id === to)?.name}` : 'Moved out of the project');
    action = <button className="w-btn primary" disabled={pending || (ids.length === 1 && to === (one?.project_id ?? ''))}>Move</button>;
  } else {
    title = `Move ${what} to the Trash?`;
    const n = ids.reduce((s, id) => s + (byId.get(id)?.entries ?? 0), 0);
    body = <p>{ids.length === 1 ? 'The language and its' : 'The languages and their'} {plural(n, 'entry', 'entries')} stay in the Trash for 30 days, where you can restore {ids.length === 1 ? 'it' : 'them'}.</p>;
    submit = () => run(() => trashLanguages(ids), `${ids.length === 1 ? `“${one?.name}”` : `${ids.length} languages`} moved to the Trash`);
    action = <button className="w-btn danger-fill" disabled={pending}>Move to Trash</button>;
  }
  return (
    <div className="w-dialog-wrap">
      <button type="button" className="w-shade" aria-label="Close" onClick={onClose} />
      <form className="w-dialog" role="dialog" aria-modal aria-label={title} onSubmit={e => { e.preventDefault(); submit(); }}>
        <h2>{title}</h2>
        {body}
        {error && <p role="alert" className="w-alert">{error}</p>}
        <div className="w-dialog-acts"><button type="button" className="w-btn" onClick={onClose}>Cancel</button>{action}</div>
      </form>
    </div>
  );
}
