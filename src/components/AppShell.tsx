'use client';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { applyTheme } from './ThemeToggle';
import { Icon, type IconName } from './icons';
import { LANG_PAGES, langHref, langPage } from '@/lib/lexicon/pages';

type Theme = 'light' | 'dark' | 'system';
type User = { name: string; email: string; avatarUrl: string | null };
export interface ShellLang { id: string; name: string; projectId: string | null; projectName: string | null; archived: boolean }

/* The application frame.
   Sidebar: Workspace, Lexicon, Linguistics, Analysis, Resources and Account, with the active language at
   the top. It folds to icons (Ctrl \) and starts folded on tablets; on phones it is a drawer.
   Top bar: breadcrumb, language selector, search, activity and the profile menu.
   The active language is the one in the address (/l/<id>/…) or, elsewhere, the last one opened. */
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
    if (routeLang) { try { localStorage.setItem('gp.lang', routeLang); } catch {} document.cookie = `gp_lang=${routeLang}; path=/; max-age=31536000; samesite=lax`; setLast(routeLang); }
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
        <button className="w-icon w-only-sm" aria-label="Menu" onClick={() => setDrawer(true)}><Icon name="menu" /></button>
        <Crumbs path={path} active={active} routePage={m?.[2] ?? null} />
        <Suspense fallback={<div className="w-search" />}><SearchBox /></Suspense>
        <div className="w-top-actions">
          <LangSelect languages={languages} active={active} path={path} />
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
        <BottomLink href="/languages" icon="languages" cur={path.startsWith('/languages')}>Languages</BottomLink>
        {active ? <BottomLink href={langHref(active.id)} icon="dictionary" cur={/\/dictionary|\/entry/.test(path)}>Dictionary</BottomLink>
          : <BottomLink href="/sound-changes" icon="soundchange" cur={path === '/sound-changes'}>Sound changes</BottomLink>}
        <BottomLink href="/projects" icon="folder" cur={path.startsWith('/projects')}>Projects</BottomLink>
        <BottomLink href="/search" icon="search" cur={path === '/search'}>Search</BottomLink>
      </nav>
      {drawer && (
        <div className="w-drawer" role="dialog" aria-modal aria-label="Menu">
          <button aria-label="Close menu" className="w-shade" onClick={() => setDrawer(false)} />
          <aside>
            <div className="w-side-top"><Link href="/dashboard" className="w-brand"><Logo /><span className="w-brand-name">Glossopoeia</span></Link></div>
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
function Nav({ path, user, collapsed, active, languages }: { path: string; user: User; collapsed: boolean; active: ShellLang | null; languages: ShellLang[] | null }) {
  const [closed, setClosed] = useState<string[]>([]);
  useEffect(() => { try { setClosed(JSON.parse(localStorage.getItem(SECTIONS_KEY) ?? '[]')); } catch {} }, []);
  const flip = (k: string) => setClosed(c => {
    const n = c.includes(k) ? c.filter(x => x !== k) : [...c, k];
    try { localStorage.setItem(SECTIONS_KEY, JSON.stringify(n)); } catch {}
    return n;
  });
  // language pages need a language; without one they lead to the language list to pick one
  const lp = (slug: string) => langHref(active!.id, slug);
  const cur = (slug: string) => !!active && path.startsWith(`/l/${active.id}/${slug}`) || (slug === 'dictionary' && !!active && path.startsWith(`/l/${active.id}/entry`));
  const group = (g: string) => LANG_PAGES.filter(p => p.group === g).map(p => (
    <NavLink key={p.slug} href={lp(p.slug)} icon={p.icon} cur={cur(p.slug)} tag={p.phase ? `Phase ${p.phase}` : undefined}>{p.label}</NavLink>
  ));
  const sec = (id: string, title: string, kids: React.ReactNode) => <Section id={id} title={title} open={!closed.includes(id)} onFlip={flip} collapsed={collapsed}>{kids}</Section>;
  return (
    <>
      <Link href={active ? langHref(active.id, 'settings') : '/languages'} className={'w-active' + (active ? '' : ' none')} title={active ? `${active.name}: language settings` : 'Choose a language'}>
        <span className="w-active-mark" aria-hidden>{active ? active.name.trim()[0]?.toUpperCase() : '?'}</span>
        <span className="w-active-txt"><small>{active ? (active.projectName ?? 'Standalone language') : 'No language open'}</small><b>{active ? active.name : languages?.length ? 'Choose a language' : 'Create a language'}</b></span>
      </Link>
      {sec('workspace', 'Workspace', <>
        <NavLink href="/dashboard" icon="home" cur={path === '/dashboard'}>Overview</NavLink>
        <NavLink href="/projects" icon="folder" cur={path.startsWith('/projects') || ['/recent', '/shared', '/starred', '/archived', '/trash'].includes(path)}>Projects</NavLink>
        <NavLink href="/languages" icon="languages" cur={path.startsWith('/languages')}>Languages</NavLink>
      </>)}
      {active ? <>
        {sec('lexicon', 'Lexicon', group('lexicon'))}
        {sec('linguistics', 'Linguistics', group('linguistics'))}
        {sec('analysis', 'Analysis', <>{group('analysis')}<NavLink href={`/compare?a=${active.id}`} icon="languages" cur={path.startsWith('/compare')}>Compare languages</NavLink></>)}
        {sec('resources', 'Resources', <>{group('resources')}<NavLink href="/docs" icon="docs" cur={false}>Documentation</NavLink><NavLink href="/help" icon="help" cur={path === '/help'}>Help</NavLink></>)}
      </> : <>
        {/* outside a language: only what works without one */}
        {sec('tools', 'Tools', <>
          <NavLink href="/sound-changes" icon="soundchange" cur={path === '/sound-changes'}>Sound changes</NavLink>
          <NavLink href="/compare" icon="languages" cur={path.startsWith('/compare')}>Compare languages</NavLink>
        </>)}
        {sec('resources', 'Resources', <><NavLink href="/docs" icon="docs" cur={false}>Documentation</NavLink><NavLink href="/help" icon="help" cur={path === '/help'}>Help</NavLink></>)}
      </>}
      {sec('account', 'Account', <>
        <NavLink href="/settings#profile" icon="user" cur={false}>Profile</NavLink>
        <NavLink href="/settings" icon="gear" cur={path.startsWith('/settings')}>Settings</NavLink>
      </>)}
      <div className="w-side-foot">
        <Link href="/settings#profile" className="w-me" title={user.email}>
          <span className="w-avatar sm" aria-hidden>{user.avatarUrl ? <img src={user.avatarUrl} alt="" /> : (user.name.trim()[0] ?? '?').toUpperCase()}</span>
          <span className="w-me-txt"><b>{user.name}</b><small>{user.email}</small></span>
        </Link>
      </div>
    </>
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
  '/dashboard': 'Overview', '/projects': 'Projects', '/languages': 'Languages', '/search': 'Search', '/compare': 'Compare languages', '/sound-changes': 'Sound changes', '/settings': 'Settings', '/help': 'Help',
  '/recent': 'Recent projects', '/shared': 'Shared with me', '/starred': 'Favorites', '/archived': 'Archived', '/trash': 'Trash',
  '/learn': 'Learning Center', '/research': 'Research notes', '/explore': 'Published work', '/projects/new': 'New project', '/languages/new': 'New language',
};
function Crumbs({ path, active, routePage }: { path: string; active: ShellLang | null; routePage: string | null }) {
  let items: { label: string; href?: string }[];
  if (path.startsWith('/l/') && active) {
    items = [
      active.projectId ? { label: active.projectName ?? 'Project', href: `/p/${active.projectId}` } : { label: 'Languages', href: '/languages' },
      { label: active.name, href: langHref(active.id) },
      { label: routePage === 'entry' ? 'Entry' : routePage === 'settings' ? 'Language settings' : langPage(routePage ?? '')?.label ?? 'Dictionary' },
    ];
  } else if (/^\/projects\/[0-9a-f-]{36}/.test(path)) items = [{ label: 'Projects', href: '/projects' }, { label: 'Project' }];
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

/* ── language selector: switches the active language, keeping the current page ── */
function LangSelect({ languages, active, path }: { languages: ShellLang[] | null; active: ShellLang | null; path: string }) {
  const { open, setOpen, ref } = usePopover();
  const router = useRouter();
  const [q, setQ] = useState('');
  const inp = useRef<HTMLInputElement>(null);
  useEffect(() => { if (open) { setQ(''); setTimeout(() => inp.current?.focus(), 0); } }, [open]);
  if (!languages) return null;
  const page = path.match(/^\/l\/[0-9a-f-]{36}\/([^/]+)/)?.[1];
  const target = (id: string) => langHref(id, page && page !== 'entry' ? page : 'dictionary');
  const list = languages.filter(l => !l.archived && (!q.trim() || (l.name + ' ' + (l.projectName ?? '')).toLowerCase().includes(q.trim().toLowerCase())));
  const groups = new Map<string, ShellLang[]>();
  for (const l of list) { const k = l.projectName ?? ''; groups.set(k, [...(groups.get(k) ?? []), l]); }
  return (
    <div className="w-pop" ref={ref}>
      <button type="button" className="w-langsel" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(o => !o)} title="Current language">
        <Icon name="languages" /><span className="w-hide-sm">{active ? active.name : 'Choose a language'}</span><Icon name="chev" />
      </button>
      {open && (
        <div className="w-menu right w-langmenu" role="dialog" aria-label="Choose a language">
          <input ref={inp} className="w-langq" value={q} onChange={e => setQ(e.target.value)} placeholder="Find a language" aria-label="Find a language"
            onKeyDown={e => { if (e.key === 'Enter' && list[0]) { setOpen(false); router.push(target(list[0].id)); } }} />
          <div className="w-langlist">
            {list.length === 0 && <p className="w-notif-empty">{languages.length ? 'No match.' : 'No languages yet.'}</p>}
            {[...groups.entries()].map(([g, ls]) => (
              <div key={g || '_'}>
                <div className="w-langgrp">{g || 'Standalone'}</div>
                {ls.map(l => <Link key={l.id} href={target(l.id)} onClick={() => setOpen(false)} className={active?.id === l.id ? 'cur' : ''} aria-current={active?.id === l.id ? 'true' : undefined}>{l.name}</Link>)}
              </div>
            ))}
          </div>
          <hr />
          <Link href="/languages?new=1" onClick={() => setOpen(false)} className="w-langnew"><Icon name="plus" />New language</Link>
        </div>
      )}
    </div>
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
          <Link role="menuitem" href="/settings#profile">Profile</Link>
          <Link role="menuitem" href="/settings">Settings</Link>
          <div className="w-menu-row" role="group" aria-label="Appearance">
            <span>Theme</span>
            <div className="w-seg">
              {(['light', 'dark', 'system'] as Theme[]).map(t => (
                <button key={t} type="button" aria-pressed={theme === t} onClick={() => { setTheme(t); applyTheme(t); }}>{t === 'system' ? 'Auto' : t[0].toUpperCase() + t.slice(1)}</button>
              ))}
            </div>
          </div>
          <hr />
          <div className="w-menu-label">More</div>
          <Link role="menuitem" href="/learn">Learning Center</Link>
          <Link role="menuitem" href="/research">Research notes</Link>
          <Link role="menuitem" href="/explore">Published work</Link>
          <Link role="menuitem" href="/trash">Trash</Link>
          <hr />
          <form action="/auth/signout" method="post"><button role="menuitem" className="danger">Sign out</button></form>
        </div>
      )}
    </div>
  );
}

export { Icon };
