'use client';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { applyTheme } from './ThemeToggle';
import { Icon, type IconName } from './icons';
import { LANG_PAGES, langHref, langPage } from '@/lib/lexicon/pages';
import { docTitle } from '@/lib/docs-nav';

type Theme = 'light' | 'dark' | 'system';
type User = { name: string; email: string; avatarUrl: string | null };
export interface ShellLang { id: string; name: string; projectId: string | null; projectName: string | null; archived: boolean }

/* The application frame.
   Sidebar: the workspace (Overview, Projects, Languages, Sound changer, Compare); then the language switcher,
   naming the open language, with that language's pages; then More (documentation, help and the rest).
   It folds to icons (Ctrl \) and starts folded on tablets; on phones it is the Menu drawer.
   Top bar: breadcrumb, search, activity and the profile menu (account, theme, sign out). On phones: the
   language switcher, activity and the profile; search and the menu are in the bottom bar.
   The open language is the one in the address (/l/<id>/…). */
export function AppShell({ user, collapsed: collapsed0, languages, children }: { user: User; collapsed: boolean; languages: ShellLang[] | null; children: React.ReactNode }) {
  const path = usePathname();
  const [drawer, setDrawer] = useState(false);
  const [collapsed, setCollapsed] = useState(collapsed0);
  const [last, setLast] = useState<string | null>(null);
  useEffect(() => setDrawer(false), [path]);
  useEffect(() => {
    if (!drawer) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawer(false); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [drawer]);
  const toggle = useCallback(() => setCollapsed(c => {
    const n = !c; document.cookie = `gp_side=${n ? 1 : 0}; path=/; max-age=31536000; samesite=lax`; return n;
  }), []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key === '\\') { e.preventDefault(); toggle(); } };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [toggle]);

  // the active language: from the address, else the last opened
  const m = path.match(/^\/l\/([0-9a-f-]{36})(?:\/([^/]+))?/i);
  const routeLang = m?.[1] ?? null;
  useEffect(() => {
    if (routeLang) {
      try {
        localStorage.setItem('gp.lang', routeLang);
        const r = JSON.parse(localStorage.getItem('gp.recentLangs') ?? '[]') as string[];
        localStorage.setItem('gp.recentLangs', JSON.stringify([routeLang, ...r.filter(x => x !== routeLang)].slice(0, 8)));
      } catch {}
      document.cookie = `gp_lang=${routeLang}; path=/; max-age=31536000; samesite=lax`; setLast(routeLang);
    }
    else { try { setLast(localStorage.getItem('gp.lang')); } catch {} }
  }, [routeLang]);
  // the language list comes with the page: a language made since (or elsewhere) is missing from it until it is
  // reloaded. Inside such a language, it is still the active one, and the list is refreshed once.
  const router = useRouter();
  const refreshed = useRef<string | null>(null);
  const known = (id: string | null) => !!id && (languages ?? []).some(l => l.id === id);
  useEffect(() => {
    const want = routeLang;
    if (want && languages && !known(want) && refreshed.current !== want) { refreshed.current = want; router.refresh(); }
  }, [routeLang, last, languages]); // eslint-disable-line react-hooks/exhaustive-deps
  const [named, setNamed] = useState<Record<string, string>>({});
  useEffect(() => {
    // the dictionary of the open language says its name, so the shell can show it before the list catches up
    const on = (e: Event) => { const d = (e as CustomEvent<{ id: string; name: string }>).detail; if (d?.id) setNamed(n => (n[d.id] === d.name ? n : { ...n, [d.id]: d.name })); };
    window.addEventListener('gp-language', on);
    return () => window.removeEventListener('gp-language', on);
  }, []);
  // the active language is the one in the address: outside a language, nothing is open
  const active = useMemo(() => {
    const id = routeLang;
    const hit = (languages ?? []).find(l => l.id === id);
    if (hit) return named[hit.id] && named[hit.id] !== hit.name ? { ...hit, name: named[hit.id] } : hit;
    if (routeLang) return { id: routeLang, name: named[routeLang] ?? 'This language', projectId: null, projectName: null, archived: false };
    return null;
  }, [languages, routeLang, named]);

  return (
    <div className={'w-shell' + (collapsed ? ' side-collapsed' : '')}>
      <aside className="w-side" aria-label="Main">
        <div className="w-side-top">
          <Link href="/dashboard" className="w-brand" title="Glossopoeia: overview"><Logo /><span className="w-brand-name">Glossopoeia</span></Link>
          <button type="button" className="w-icon w-side-toggle" onClick={toggle} aria-label={collapsed ? 'Expand the sidebar' : 'Collapse the sidebar'} title={(collapsed ? 'Expand' : 'Collapse') + ' the sidebar (Ctrl \\)'}>
            <Icon name={collapsed ? 'expand' : 'collapse'} />
          </button>
        </div>
        <Nav path={path} user={user} collapsed={collapsed} active={active} languages={languages} />
      </aside>
      <header className="w-top">
        <div className="w-only-sm w-top-lang"><LangSwitch active={active} languages={languages} path={path} compact /></div>
        <Crumbs path={path} active={active} routePage={m?.[2] ?? null} />
        <Suspense fallback={<div className="w-search w-hide-sm" />}><SearchBox /></Suspense>
        <div className="w-top-actions">
          <Notifications />
          <ProfileMenu user={user} />
        </div>
      </header>
      <main className="w-main" id="main">
        {languages === null && (
          <p className="w-alert" role="alert">The dictionary isn’t available right now. Your existing projects are untouched; please try again later.</p>
        )}
        {children}
      </main>
      <nav className="w-bottom" aria-label="Sections">
        <BottomLink href="/dashboard" icon="home" cur={path === '/dashboard'}>Overview</BottomLink>
        {active ? <BottomLink href={langHref(active.id)} icon="dictionary" cur={/\/dictionary|\/entry/.test(path)}>Dictionary</BottomLink>
          : <BottomLink href="/languages" icon="languages" cur={path === '/languages'}>Languages</BottomLink>}
        <BottomLink href={active ? langHref(active.id, 'sound-changes') : '/sound-changes'} icon="soundchange" cur={/sound-changes/.test(path)}>Sound changes</BottomLink>
        <BottomLink href="/search" icon="search" cur={path === '/search'}>Search</BottomLink>
        <button type="button" className={drawer ? 'on' : ''} onClick={() => setDrawer(true)} aria-haspopup="dialog" aria-expanded={drawer}><Icon name="menu" /><span>Menu</span></button>
      </nav>
      {drawer && (
        <div className="w-drawer" role="dialog" aria-modal aria-label="Menu">
          <button aria-label="Close menu" className="w-shade" onClick={() => setDrawer(false)} />
          <aside>
            <div className="w-side-top"><Link href="/dashboard" className="w-brand"><Logo /><span className="w-brand-name">Glossopoeia</span></Link>
              <button type="button" className="w-icon" onClick={() => setDrawer(false)} aria-label="Close menu"><Icon name="close" /></button></div>
            <Nav path={path} user={user} collapsed={false} active={active} languages={languages} />
          </aside>
        </div>
      )}
    </div>
  );
}

function Logo() { return <span className="w-logo" aria-hidden>γ</span>; }

/* ── sidebar ── */
const SECTIONS_KEY = 'gp.nav.closed';
function Nav({ path, collapsed, active, languages }: { path: string; user: User; collapsed: boolean; active: ShellLang | null; languages: ShellLang[] | null }) {
  const [closed, setClosed] = useState<string[]>(['more']);
  useEffect(() => { try { const v = localStorage.getItem(SECTIONS_KEY); if (v) setClosed(JSON.parse(v)); } catch {} }, []);
  const flip = (k: string) => setClosed(c => {
    const n = c.includes(k) ? c.filter(x => x !== k) : [...c, k];
    try { localStorage.setItem(SECTIONS_KEY, JSON.stringify(n)); } catch {}
    return n;
  });
  const lp = (slug: string) => langHref(active!.id, slug);
  const cur = (slug: string) => !!active && path.startsWith(`/l/${active.id}/${slug}`) || (slug === 'dictionary' && !!active && path.startsWith(`/l/${active.id}/entry`));
  const group = (g: string) => LANG_PAGES.filter(p => p.group === g).map(p => (
    <NavLink key={p.slug} href={lp(p.slug)} icon={p.icon} cur={cur(p.slug)} tag={p.phase ? `Phase ${p.phase}` : undefined}>{p.label}</NavLink>
  ));
  const sec = (id: string, title: string, kids: React.ReactNode) => <Section id={id} title={title} open={!closed.includes(id)} onFlip={flip} collapsed={collapsed}>{kids}</Section>;
  const inWorkspace = path === '/dashboard' || path.startsWith('/projects') || path.startsWith('/p/') || ['/recent', '/shared', '/starred', '/archived'].includes(path);
  return (
    <>
      {/* the workspace */}
      <nav className="w-nav w-primary" aria-label="Workspace">
        <NavLink href="/dashboard" icon="home" cur={path === '/dashboard'}>Overview</NavLink>
        <NavLink href="/projects" icon="folder" cur={inWorkspace && path !== '/dashboard'}>Projects</NavLink>
        <NavLink href="/languages" icon="languages" cur={path === '/languages'}>Languages</NavLink>
        <NavLink href="/sound-changes" icon="soundchange" cur={path === '/sound-changes'}>Sound changer</NavLink>
        <NavLink href={active ? `/compare?a=${active.id}` : '/compare'} icon="analysis" cur={path.startsWith('/compare')}>Compare languages</NavLink>
      </nav>

      {/* the open language and its pages */}
      <div className="w-langblock">
        <div className="w-sec-l">Language</div>
        <LangSwitch active={active} languages={languages} path={path} />
        {active && <>
          <nav className="w-nav" aria-label={`${active.name}: dictionary`}>{group('lexicon')}</nav>
          {sec('linguistics', 'Linguistics', group('linguistics'))}
          {sec('analysis', 'Analysis', group('analysis'))}
          {sec('data', 'Data', <>{group('resources')}<NavLink href={lp('settings')} icon="gear" cur={cur('settings')}>Language settings</NavLink></>)}
        </>}
      </div>

      <div className="w-side-foot">
        {sec('more', 'More', <>
          <NavLink href="/docs" icon="docs" cur={path.startsWith('/docs')}>Documentation</NavLink>
          <NavLink href="/help" icon="help" cur={path === '/help'}>Help</NavLink>
          <NavLink href="/learn" icon="cap" cur={path.startsWith('/learn')}>Learning Center</NavLink>
          <NavLink href="/research" icon="note" cur={path.startsWith('/research')}>Research notes</NavLink>
          <NavLink href="/explore" icon="compass" cur={path.startsWith('/explore')}>Published work</NavLink>
          <NavLink href="/trash" icon="trash" cur={path === '/trash'}>Trash</NavLink>
        </>)}
      </div>
    </>
  );
}

/* The language switcher: names the open language, and opens any other, the recent ones first.
   Switching keeps the page: from one language's Grammar to the other's Grammar. */
function LangSwitch({ active, languages, path, compact }: { active: ShellLang | null; languages: ShellLang[] | null; path: string; compact?: boolean }) {
  const { open, setOpen, ref } = usePopover();
  const [q, setQ] = useState('');
  const [recent, setRecent] = useState<string[]>([]);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { if (!open) { setQ(''); return; } try { setRecent(JSON.parse(localStorage.getItem('gp.recentLangs') ?? '[]')); } catch {} requestAnimationFrame(() => input.current?.focus()); }, [open]);
  const all = (languages ?? []).filter(l => !l.archived);
  const page = (() => { const m = path.match(/^\/l\/[^/]+\/([^/?]+)/); const slug = m?.[1]; return slug && slug !== 'entry' && (langPage(slug) || slug === 'settings') ? slug : 'dictionary'; })();
  const href = (id: string) => langHref(id, page);
  const t = q.trim().toLowerCase();
  const hits = all.filter(l => !t || l.name.toLowerCase().includes(t) || (l.projectName ?? '').toLowerCase().includes(t));
  const recentLangs = t ? [] : recent.map(id => all.find(l => l.id === id)).filter((l): l is ShellLang => !!l && l.id !== active?.id).slice(0, 4);
  const groups = new Map<string, ShellLang[]>();
  for (const l of hits) { const k = l.projectName ?? ''; groups.set(k, [...(groups.get(k) ?? []), l]); }
  const ordered = [...groups.entries()].sort(([a], [b]) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b)));
  const item = (l: ShellLang) => (
    <Link key={l.id} href={href(l.id)} role="menuitem" className={'w-lsw-i' + (l.id === active?.id ? ' on' : '')} aria-current={l.id === active?.id ? 'true' : undefined} onClick={() => setOpen(false)}>
      <span className="w-lsw-mark" aria-hidden>{l.name.trim()[0]?.toUpperCase()}</span><span className="lx-serif">{l.name}</span>
    </Link>
  );
  return (
    <div className={'w-pop w-lsw' + (compact ? ' compact' : '')} ref={ref}>
      <button type="button" className={'w-lsw-btn' + (active ? '' : ' none')} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(o => !o)}
        title={active ? `${active.name}: switch language` : 'Open a language'}>
        <span className="w-active-mark" aria-hidden>{active ? active.name.trim()[0]?.toUpperCase() : <Icon name="languages" />}</span>
        <span className="w-active-txt">
          {!compact && <small>{active ? active.projectName ?? 'No project' : 'No language open'}</small>}
          <b className={active ? 'lx-serif' : ''}>{active ? active.name : all.length ? 'Open a language' : 'Create a language'}</b>
        </span>
        <Icon name="chev" />
      </button>
      {open && (
        <div className="w-menu w-lsw-panel" role="menu" aria-label="Languages">
          {all.length > 6 && <div className="w-lsw-search"><Icon name="search" /><input ref={input} value={q} onChange={e => setQ(e.target.value)} placeholder="Find a language" aria-label="Find a language"
            onKeyDown={e => { if (e.key === 'Enter' && hits[0]) { e.preventDefault(); location.assign(href(hits[0].id)); } }} /></div>}
          <div className="w-lsw-list">
            {recentLangs.length > 0 && <><div className="w-menu-label">Recent</div>{recentLangs.map(item)}</>}
            {ordered.map(([p, ls]) => <div key={p || '-'}><div className="w-menu-label">{p || 'No project'}</div>{ls.map(item)}</div>)}
            {!hits.length && <p className="w-lsw-none">{all.length ? 'No language matches.' : 'You have no languages yet.'}</p>}
          </div>
          <div className="w-lsw-foot">
            <Link href="/languages" onClick={() => setOpen(false)}><Icon name="languages" />All languages</Link>
            <Link href="/new" onClick={() => setOpen(false)}><Icon name="plus" />New language</Link>
          </div>
        </div>
      )}
    </div>
  );
}

function Section({ id, title, open, onFlip, collapsed, children }: { id: string; title: string; open: boolean; onFlip: (k: string) => void; collapsed: boolean; children: React.ReactNode }) {
  const shown = collapsed || open;
  return (
    <div className="w-navsec">
      <button type="button" className="w-sec" aria-expanded={shown} aria-controls={'nav-' + id} onClick={() => onFlip(id)} tabIndex={collapsed ? -1 : 0}>
        <span>{title}</span><Icon name="chev" />
      </button>
      {shown && <nav className="w-nav" id={'nav-' + id} aria-label={title}>{children}</nav>}
    </div>
  );
}
function NavLink({ href, icon, cur, tag, children }: { href: string; icon: IconName; cur?: boolean; tag?: string; children: React.ReactNode }) {
  return (
    <Link href={href} aria-current={cur ? 'page' : undefined} title={typeof children === 'string' ? children + (tag ? ` (${tag.toLowerCase()})` : '') : undefined}>
      <Icon name={icon} /><span className="w-nl">{children}</span>{tag && <span className="w-navtag">{tag}</span>}
    </Link>
  );
}
function BottomLink({ href, icon, cur, children }: { href: string; icon: IconName; cur: boolean; children: React.ReactNode }) {
  return <Link href={href} aria-current={cur ? 'page' : undefined}><Icon name={icon} /><span>{children}</span></Link>;
}

/* ── breadcrumb ── */
const PLACES: Record<string, string> = {
  '/dashboard': 'Overview', '/projects': 'Projects', '/languages': 'Languages', '/search': 'Search', '/compare': 'Compare languages', '/sound-changes': 'Sound changes', '/docs': 'Documentation', '/settings': 'Settings', '/help': 'Help',
  '/recent': 'Recent projects', '/shared': 'Shared with me', '/starred': 'Favorites', '/archived': 'Archived', '/trash': 'Trash',
  '/learn': 'Learning Center', '/research': 'Research notes', '/explore': 'Published work', '/new': 'Create',
};
function Crumbs({ path, active, routePage }: { path: string; active: ShellLang | null; routePage: string | null }) {
  let items: { label: string; href?: string }[];
  if (path.startsWith('/l/') && active) {
    items = [
      { label: 'Overview', href: '/dashboard' },
      ...(active.projectId ? [{ label: active.projectName ?? 'Project', href: `/p/${active.projectId}` }] : []),
      { label: active.name, href: langHref(active.id) },
      { label: routePage === 'entry' ? 'Entry' : routePage === 'settings' ? 'Language settings' : langPage(routePage ?? '')?.label ?? 'Dictionary' },
    ];
  } else if (/^\/projects\/[0-9a-f-]{36}/.test(path)) items = [{ label: 'Projects', href: '/projects' }, { label: 'Project' }];
  else if (path.startsWith('/docs/')) items = [{ label: 'Documentation', href: '/docs' }, { label: docTitle(path.slice(6)) ?? 'Page' }];
  else items = [{ label: PLACES[path] ?? (path.startsWith('/explore') ? 'Published work' : path.startsWith('/p/') ? 'Project' : 'Glossopoeia') }];
  return (
    <nav className="w-crumbs" aria-label="Breadcrumb">
      <ol>
        {items.map((c, i) => (
          <li key={i} aria-current={i === items.length - 1 ? 'page' : undefined}>
            {c.href && i < items.length - 1 ? <Link href={c.href}>{c.label}</Link> : <span>{c.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}


/* ── search ── */
function SearchBox() {
  const sp = useSearchParams();
  const path = usePathname();
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if ((e.key === '/' && !(t && /INPUT|TEXTAREA|SELECT/.test(t.tagName) || t?.isContentEditable)) || (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey))) { e.preventDefault(); ref.current?.focus(); }
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, []);
  return (
    <form action="/search" className="w-search" role="search">
      <Icon name="search" />
      <input ref={ref} name="q" defaultValue={path === '/search' ? sp.get('q') ?? '' : ''} aria-label="Search all dictionaries" placeholder="Search" autoComplete="off" />
      <kbd className="w-hide-sm">/</kbd>
    </form>
  );
}

function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); (ref.current?.querySelector('button') as HTMLElement | null)?.focus(); } };
    const c = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('keydown', k); document.addEventListener('mousedown', c);
    return () => { document.removeEventListener('keydown', k); document.removeEventListener('mousedown', c); };
  }, [open]);
  return { open, setOpen, ref };
}

interface Notice { id: string; kind: 'invite' | 'share' | 'activity'; text: string; detail?: string; href: string; at: string }
function Notifications() {
  const { open, setOpen, ref } = usePopover();
  const [items, setItems] = useState<Notice[] | null>(null);
  const [seen, setSeen] = useState<string>('');
  const load = useCallback(() => {
    fetch('/api/notifications', { cache: 'no-store' }).then(r => (r.ok ? r.json() : { items: [] })).then(o => setItems(o.items ?? []), () => setItems([]));
  }, []);
  useEffect(() => { try { setSeen(localStorage.getItem('gp.notif.seen') ?? ''); } catch {} load(); }, [load]);
  useEffect(() => {
    if (!open) return;
    load();
    const now = new Date().toISOString();
    try { localStorage.setItem('gp.notif.seen', now); } catch {}
    return () => setSeen(now);
  }, [open, load]);
  const unread = (items ?? []).filter(i => !seen || i.at > seen).length;
  return (
    <div className="w-pop" ref={ref}>
      <button type="button" className="w-icon w-bell" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(o => !o)}
        aria-label={unread ? `Activity, ${unread} new` : 'Activity'} title="Activity">
        <Icon name="bell" />{unread > 0 && <span className="w-dot" aria-hidden>{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="w-menu right w-notif" role="dialog" aria-label="Activity">
          <div className="w-notif-h"><b>Activity</b><small>Invitations, sharing and changes by collaborators</small></div>
          {items == null ? <p className="w-notif-empty">Loading…</p>
            : items.length === 0 ? <p className="w-notif-empty">Nothing new. Invitations to projects and changes collaborators make appear here; your own changes are on the Overview.</p>
              : <ul>{items.map(n => (
                <li key={n.id} className={!seen || n.at > seen ? 'new' : ''}>
                  <Link href={n.href} onClick={() => setOpen(false)}>
                    <span className="w-mi-ic"><Icon name={n.kind === 'invite' ? 'mail' : n.kind === 'share' ? 'people' : 'edit'} /></span>
                    <span><b>{n.text}</b>{n.detail && <small>{n.detail}</small>}<time dateTime={n.at}>{ago(n.at)}</time></span>
                  </Link>
                </li>))}</ul>}
        </div>
      )}
    </div>
  );
}
function ago(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now'; if (s < 3600) return `${Math.floor(s / 60)} min ago`; if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

function ProfileMenu({ user }: { user: User }) {
  const { open, setOpen, ref } = usePopover();
  const [theme, setTheme] = useState<Theme>('system');
  useEffect(() => { try { setTheme((localStorage.getItem('theme') as Theme) ?? 'system'); } catch {} }, [open]);
  const initial = (user.name.trim()[0] ?? '?').toUpperCase();
  return (
    <div className="w-pop w-profile" ref={ref}>
      <button type="button" className="w-avatar" aria-haspopup="menu" aria-expanded={open} aria-label={`Account: ${user.name}`} onClick={() => setOpen(o => !o)}>
        {user.avatarUrl ? <img src={user.avatarUrl} alt="" /> : initial}
      </button>
      {open && (
        <div className="w-menu right" role="menu">
          <div className="w-who"><b>{user.name}</b><small>{user.email}</small></div>
          <hr />
          <Link role="menuitem" href="/settings">Account settings</Link>
          <Link role="menuitem" href="/docs" className="w-only-sm">Documentation</Link>
          <div className="w-menu-row" role="group" aria-label="Appearance">
            <span>Theme</span>
            <div className="w-seg">
              {(['light', 'dark', 'system'] as Theme[]).map(t => (
                <button key={t} type="button" aria-pressed={theme === t} onClick={() => { setTheme(t); applyTheme(t); }}>{t === 'system' ? 'Auto' : t[0].toUpperCase() + t.slice(1)}</button>
              ))}
            </div>
          </div>
          <hr />
          <form action="/auth/signout" method="post"><button role="menuitem" className="danger">Sign out</button></form>
        </div>
      )}
    </div>
  );
}

export { Icon };
