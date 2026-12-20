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

/* The application frame, organised like a file manager.
   Top bar: the menu button, the name, one search box (it suggests languages as you type), help, activity and
   your account. Sidebar: Create, then Home, My languages, Projects, Shared with me, Recent, Starred and Trash,
   then the tools that work without a language. Inside a language (/l/<id>/…) the sidebar becomes that
   language's workspace: back to Home, the language switcher, and its pages.
   On desktop the menu button folds the sidebar to icons (Ctrl \); on phones it opens the same sidebar as a
   drawer, the only navigation there. */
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

  const narrow = () => typeof window !== 'undefined' && window.matchMedia('(max-width: 899px)').matches;
  const fab = !active && !path.startsWith('/new') && !path.startsWith('/settings') && !path.startsWith('/docs');
  return (
    <div className={'w-shell' + (collapsed ? ' side-collapsed' : '') + (active ? ' in-lang' : '')}>
      <header className="w-top">
        <button type="button" className="w-icon w-menubtn" onClick={() => (narrow() ? setDrawer(true) : toggle())} aria-label="Main menu"
          aria-expanded={drawer || undefined} title="Main menu (Ctrl \)"><Icon name="menu" /></button>
        <Link href="/dashboard" className="w-brand" title="Glossopoeia: Home"><Logo /><span className="w-brand-name">Glossopoeia</span></Link>
        {active && <div className="w-top-lang"><LangSwitch active={active} languages={languages} path={path} compact /></div>}
        <Suspense fallback={<div className="w-search" />}><SearchBox languages={languages} /></Suspense>
        <div className="w-top-actions">
          <Link href={`/search`} className="w-icon w-searchbtn" aria-label="Search" title="Search"><Icon name="search" /></Link>
          <HelpMenu />
          <Notifications />
          <ProfileMenu user={user} />
        </div>
      </header>
      <aside className="w-side" aria-label="Main">
        <Nav path={path} collapsed={collapsed} active={active} languages={languages} />
      </aside>
      <main className="w-main" id="main">
        {languages === null && (
          <p className="w-alert" role="alert">The dictionary isn’t available right now. Your existing projects are untouched; please try again later.</p>
        )}
        {children}
      </main>
      {fab && <div className="w-fab"><CreateMenu languages={languages} fab /></div>}
      {drawer && (
        <div className="w-drawer" role="dialog" aria-modal aria-label="Main menu">
          <button aria-label="Close menu" className="w-shade" onClick={() => setDrawer(false)} />
          <aside>
            <div className="w-drawer-top"><Link href="/dashboard" className="w-brand"><Logo /><span className="w-brand-name">Glossopoeia</span></Link>
              <button type="button" className="w-icon" onClick={() => setDrawer(false)} aria-label="Close menu"><Icon name="close" /></button></div>
            <Nav path={path} collapsed={false} active={active} languages={languages} drawer />
          </aside>
        </div>
      )}
    </div>
  );
}

function Logo() { return <span className="w-logo" aria-hidden>γ</span>; }

/* ── sidebar ── */
function Nav({ path, collapsed, active, languages, drawer }: { path: string; collapsed: boolean; active: ShellLang | null; languages: ShellLang[] | null; drawer?: boolean }) {
  const lp = (slug: string) => langHref(active!.id, slug);
  const cur = (slug: string) => !!active && (path.startsWith(`/l/${active.id}/${slug}`) || (slug === 'dictionary' && (path === `/l/${active.id}` || path.startsWith(`/l/${active.id}/entry`))));
  const pages = (g: string) => LANG_PAGES.filter(p => p.group === g).map(p => (
    <NavLink key={p.slug} href={lp(p.slug)} icon={p.icon} cur={cur(p.slug)} tag={p.phase ? `Phase ${p.phase}` : undefined}>{p.label}</NavLink>
  ));
  const label = (t: string) => !collapsed && <div className="w-sec-l">{t}</div>;
  const help = drawer && (
    <nav className="w-nav w-navhelp" aria-label="Help">
      <NavLink href="/help" icon="help" cur={path === '/help'}>Help</NavLink>
      <NavLink href="/docs" icon="docs" cur={path.startsWith('/docs')}>Documentation</NavLink>
      <NavLink href="/learn" icon="cap" cur={path.startsWith('/learn')}>Learning Center</NavLink>
    </nav>
  );
  if (active) return (
    <>
      <div className="w-side-create"><CreateMenu languages={languages} collapsed={collapsed} /></div>
      <Link href="/dashboard" className="w-back" title="Back to Home"><Icon name="chevl" /><span className="w-nl">Home</span></Link>
      <div className="w-langblock"><LangSwitch active={active} languages={languages} path={path} /></div>
      <nav className="w-nav" aria-label={`${active.name}: lexicon`}>{pages('lexicon')}</nav>
      {label('Linguistics')}<nav className="w-nav" aria-label="Linguistics">{pages('linguistics')}</nav>
      {label('Analysis')}<nav className="w-nav" aria-label="Analysis">{pages('analysis')}
        <NavLink href={`/compare?a=${active.id}`} icon="family" cur={path.startsWith('/compare')}>Compare languages</NavLink></nav>
      {label('Data')}<nav className="w-nav" aria-label="Data">{pages('resources')}
        <NavLink href={lp('settings')} icon="gear" cur={cur('settings')}>Language settings</NavLink></nav>
      {help}
    </>
  );
  const projects = path.startsWith('/projects') || path.startsWith('/p/') || path === '/archived';
  return (
    <>
      <div className="w-side-create"><CreateMenu languages={languages} collapsed={collapsed} /></div>
      <nav className="w-nav w-primary" aria-label="Workspace">
        <NavLink href="/dashboard" icon="home" cur={path === '/dashboard'}>Home</NavLink>
        <NavLink href="/languages" icon="languages" cur={path === '/languages'}>My languages</NavLink>
        <NavLink href="/projects" icon="folder" cur={projects}>Projects</NavLink>
        <NavLink href="/shared" icon="people" cur={path === '/shared'}>Shared with me</NavLink>
        <NavLink href="/recent" icon="clock" cur={path === '/recent'}>Recent</NavLink>
        <NavLink href="/starred" icon="star" cur={path === '/starred'}>Starred</NavLink>
        <NavLink href="/trash" icon="trash" cur={path === '/trash'}>Trash</NavLink>
      </nav>
      <hr className="w-side-rule" />
      <nav className="w-nav" aria-label="Tools">
        <NavLink href="/sound-changes" icon="soundchange" cur={path === '/sound-changes'}>Sound changer</NavLink>
        <NavLink href="/compare" icon="family" cur={path.startsWith('/compare')}>Compare languages</NavLink>
        <NavLink href="/research" icon="note" cur={path.startsWith('/research')}>Research notes</NavLink>
        <NavLink href="/explore" icon="compass" cur={path.startsWith('/explore')}>Published work</NavLink>
      </nav>
      {help}
    </>
  );
}

/* Create: one button, one short menu. Every choice opens the Create page, set up for it. */
function CreateMenu({ languages, collapsed, fab }: { languages: ShellLang[] | null; collapsed?: boolean; fab?: boolean }) {
  const { open, setOpen, ref } = usePopover();
  const has = (languages ?? []).length > 0;
  const item = (href: string, icon: IconName, label: string, hint?: string) => (
    <Link role="menuitem" href={href} onClick={() => setOpen(false)}><Icon name={icon} /><span>{label}{hint && <small>{hint}</small>}</span></Link>
  );
  return (
    <div className={'w-pop w-create' + (fab ? ' fab' : '')} ref={ref}>
      <button type="button" className="w-create-btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(o => !o)} aria-label="Create" title="Create">
        <Icon name="plus" />{!collapsed && !fab && <span>Create</span>}
      </button>
      {open && <>
        {fab && <button type="button" className="w-shade" aria-label="Close" onClick={() => setOpen(false)} />}
        <div className="w-menu w-create-menu" role="menu" aria-label="Create">
          {fab && <div className="w-ctx-title">Create</div>}
          {item('/new', 'languages', 'Language')}
          {item('/new?what=family', 'folder', 'Project', 'A language family, a world or any group')}
          <hr />
          {has && item('/new?what=daughter', 'family', 'Daughter language or dialect')}
          {item('/new?start=import', 'import', 'Import a word list')}
          {has && item('/new?start=duplicate', 'copy', 'Copy of a language')}
          <hr />
          {item('/new?start=guided', 'spark', 'Guided set-up')}
          {item('/new?start=example', 'library', 'From an example')}
        </div>
      </>}
    </div>
  );
}

/* Help: the help page, the documentation and the Learning Center. */
function HelpMenu() {
  const { open, setOpen, ref } = usePopover();
  return (
    <div className="w-pop w-helpmenu" ref={ref}>
      <button type="button" className="w-icon" aria-haspopup="menu" aria-expanded={open} aria-label="Help" title="Help" onClick={() => setOpen(o => !o)}><Icon name="help" /></button>
      {open && (
        <div className="w-menu right" role="menu" aria-label="Help">
          <Link role="menuitem" href="/help" onClick={() => setOpen(false)}><Icon name="help" />Help</Link>
          <Link role="menuitem" href="/docs" onClick={() => setOpen(false)}><Icon name="docs" />Documentation</Link>
          <Link role="menuitem" href="/docs/getting-started" onClick={() => setOpen(false)}><Icon name="spark" />Your first language</Link>
          <Link role="menuitem" href="/docs/shortcuts" onClick={() => setOpen(false)}><Icon name="table" />Keyboard shortcuts</Link>
          <hr />
          <Link role="menuitem" href="/learn" onClick={() => setOpen(false)}><Icon name="cap" />Learning Center</Link>
        </div>
      )}
    </div>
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

function NavLink({ href, icon, cur, tag, children }: { href: string; icon: IconName; cur?: boolean; tag?: string; children: React.ReactNode }) {
  return (
    <Link href={href} aria-current={cur ? 'page' : undefined} title={typeof children === 'string' ? children + (tag ? ` (${tag.toLowerCase()})` : '') : undefined}>
      <Icon name={icon} /><span className="w-nl">{children}</span>{tag && <span className="w-navtag">{tag}</span>}
    </Link>
  );
}
/* ── search: suggests languages as you type; Enter searches everything ── */
function SearchBox({ languages }: { languages: ShellLang[] | null }) {
  const sp = useSearchParams();
  const path = usePathname();
  const router = useRouter();
  const ref = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState(path === '/search' ? sp.get('q') ?? '' : '');
  const [focus, setFocus] = useState(false);
  const [hi, setHi] = useState(-1);
  useEffect(() => { if (path !== '/search') setQ(''); }, [path]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if ((e.key === '/' && !(t && /INPUT|TEXTAREA|SELECT/.test(t.tagName) || t?.isContentEditable)) || (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey))) { e.preventDefault(); ref.current?.focus(); }
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, []);
  const t = q.trim().toLowerCase();
  const hits = t ? (languages ?? []).filter(l => l.name.toLowerCase().includes(t) || (l.projectName ?? '').toLowerCase().includes(t))
    .sort((a, b) => Number(!a.name.toLowerCase().startsWith(t)) - Number(!b.name.toLowerCase().startsWith(t))).slice(0, 6) : [];
  const go = (href: string) => { setFocus(false); ref.current?.blur(); router.push(href); };
  return (
    <form action="/search" className={'w-search' + (focus && t ? ' open' : '')} role="search"
      onSubmit={e => { e.preventDefault(); if (hi >= 0 && hits[hi]) go(langHref(hits[hi].id)); else if (t) go(`/search?q=${encodeURIComponent(q.trim())}`); }}>
      <Icon name="search" />
      <input ref={ref} name="q" value={q} onChange={e => { setQ(e.target.value); setHi(-1); }} aria-label="Search languages, words, rules and grammar" placeholder="Search in Glossopoeia" autoComplete="off"
        role="combobox" aria-expanded={focus && hits.length > 0} aria-controls="w-search-list" aria-activedescendant={hi >= 0 ? `w-sh-${hi}` : undefined}
        onFocus={() => setFocus(true)} onBlur={() => setTimeout(() => setFocus(false), 150)}
        onKeyDown={e => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setHi(h => Math.min(h + 1, hits.length - 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setHi(h => Math.max(h - 1, -1)); }
          else if (e.key === 'Escape') { setQ(''); ref.current?.blur(); }
        }} />
      {q && <button type="button" className="w-icon w-search-clear" aria-label="Clear search" onClick={() => { setQ(''); ref.current?.focus(); }}><Icon name="close" /></button>}
      {!q && <kbd className="w-search-kbd">/</kbd>}
      {focus && t && (
        <div className="w-search-list" id="w-search-list" role="listbox" aria-label="Suggestions">
          {hits.map((l, i) => (
            <button key={l.id} id={`w-sh-${i}`} type="button" role="option" aria-selected={i === hi} className={i === hi ? 'on' : ''} onMouseDown={e => e.preventDefault()} onClick={() => go(langHref(l.id))}>
              <span className="w-lsw-mark" aria-hidden>{l.name.trim()[0]?.toUpperCase()}</span>
              <span><b className="lx-serif">{l.name}</b><small>{l.projectName ?? 'Language'}</small></span>
            </button>
          ))}
          <button type="button" role="option" aria-selected={false} className="w-search-all" onMouseDown={e => e.preventDefault()} onClick={() => go(`/search?q=${encodeURIComponent(q.trim())}`)}>
            <Icon name="search" /><span>Search for <b>{q.trim()}</b> in words, rules and grammar</span>
          </button>
        </div>
      )}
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
            : items.length === 0 ? <p className="w-notif-empty">Nothing new. Invitations to projects and changes collaborators make appear here; your own recent entries are on Home.</p>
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
