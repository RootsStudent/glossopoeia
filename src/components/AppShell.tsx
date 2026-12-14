'use client';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { applyTheme } from './ThemeToggle';
import { Icon, type IconName } from './icons';
import { TOOLS } from '@/lib/dashboard/tools';

type Theme = 'light' | 'dark' | 'system';
type User = { name: string; email: string; avatarUrl: string | null };

/* The workspace frame.
   Computer: a sidebar in four parts (places, language tools, workspace, account) that folds to icons,
   and a top bar with search, Create, notifications and the account menu.
   Tablet: the sidebar starts folded. Phone: a top bar, a bottom bar with the five places used most,
   and a drawer with everything. */
export function AppShell({ user, collapsed: collapsed0, children }: { user: User; collapsed: boolean; children: React.ReactNode }) {
  const path = usePathname();
  const [drawer, setDrawer] = useState(false);
  const [collapsed, setCollapsed] = useState(collapsed0);
  useEffect(() => setDrawer(false), [path]);
  useEffect(() => {
    const h = () => setDrawer(true);
    window.addEventListener('gp:open-nav', h);
    return () => window.removeEventListener('gp:open-nav', h);
  }, []);
  useEffect(() => {
    if (!drawer) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawer(false); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [drawer]);
  const toggle = useCallback(() => setCollapsed(c => {
    const n = !c;
    document.cookie = `gp_side=${n ? 1 : 0}; path=/; max-age=31536000; samesite=lax`;
    return n;
  }), []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key === '\\') { e.preventDefault(); toggle(); } };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [toggle]);

  return (
    <div className={'w-shell' + (collapsed ? ' side-collapsed' : '')}>
      <aside className="w-side" aria-label="Main">
        <div className="w-side-top">
          <Link href="/dashboard" className="w-brand" title="Glossopoeia home"><Logo /><span className="w-brand-name">Glossopoeia</span></Link>
          <button type="button" className="w-icon w-side-toggle" onClick={toggle} aria-label={collapsed ? 'Expand the sidebar' : 'Collapse the sidebar'} title={(collapsed ? 'Expand' : 'Collapse') + ' the sidebar (Ctrl \\)'}>
            <Icon name={collapsed ? 'expand' : 'collapse'} />
          </button>
        </div>
        <Nav path={path} user={user} collapsed={collapsed} />
      </aside>
      <header className="w-top">
        <button className="w-icon w-only-sm" aria-label="Menu" onClick={() => setDrawer(true)}><Icon name="menu" /></button>
        <Link href="/dashboard" className="w-brand w-only-sm" aria-label="Glossopoeia home"><Logo /></Link>
        <Suspense fallback={<div className="w-search" />}><SearchBox /></Suspense>
        <div className="w-top-actions">
          <CreateMenu />
          <Notifications />
          <ProfileMenu user={user} />
        </div>
      </header>
      <main className="w-main" id="main">{children}</main>

      <nav className="w-bottom" aria-label="Sections">
        <BottomLink href="/dashboard" icon="home" cur={path === '/dashboard'}>Home</BottomLink>
        <BottomLink href="/languages" icon="languages" cur={path === '/languages'}>Languages</BottomLink>
        <BottomLink href="/projects/new" icon="plus" cur={path === '/projects/new'}>New</BottomLink>
        <BottomLink href="/projects" icon="folder" cur={path === '/projects'}>Projects</BottomLink>
        <BottomLink href="/search" icon="search" cur={path === '/search'}>Search</BottomLink>
      </nav>

      {drawer && (
        <div className="w-drawer" role="dialog" aria-modal aria-label="Menu">
          <button aria-label="Close menu" className="w-shade" onClick={() => setDrawer(false)} />
          <aside>
            <div className="w-side-top"><Link href="/dashboard" className="w-brand"><Logo /><span className="w-brand-name">Glossopoeia</span></Link></div>
            <Nav path={path} user={user} collapsed={false} />
          </aside>
        </div>
      )}
    </div>
  );
}

function Logo() { return <span className="w-logo" aria-hidden>γ</span>; }

/* ── sidebar ── */
const SECTIONS_KEY = 'gp.nav.closed';
function Nav({ path, user, collapsed }: { path: string; user: User; collapsed: boolean }) {
  const [closed, setClosed] = useState<string[]>([]);
  useEffect(() => { try { setClosed(JSON.parse(localStorage.getItem(SECTIONS_KEY) ?? '[]')); } catch {} }, []);
  const flip = (k: string) => setClosed(c => {
    const n = c.includes(k) ? c.filter(x => x !== k) : [...c, k];
    try { localStorage.setItem(SECTIONS_KEY, JSON.stringify(n)); } catch {}
    return n;
  });
  const is = (p: string) => path === p;
  return (
    <>
      <nav className="w-nav" aria-label="Places">
        <NavLink href="/dashboard" icon="home" cur={is('/dashboard')}>Home</NavLink>
        <NavLink href="/languages" icon="languages" cur={is('/languages')}>My languages</NavLink>
        <NavLink href="/explore" icon="compass" cur={path.startsWith('/explore')}>Explore</NavLink>
        <NavLink href="/learn" icon="cap" cur={is('/learn')}>Learning Center</NavLink>
        <NavLink href="/research" icon="library" cur={is('/research')}>Research Library</NavLink>
      </nav>
      <Section id="tools" title="Language tools" open={!closed.includes('tools')} onFlip={flip} collapsed={collapsed}>
        {TOOLS.map(t => (
          <NavLink key={t.id} href={'/tools/' + t.id} icon={t.icon} cur={path === '/tools/' + t.id} tag={t.planned ? 'Planned' : undefined}>{t.nav}</NavLink>
        ))}
      </Section>
      <Section id="workspace" title="Workspace" open={!closed.includes('workspace')} onFlip={flip} collapsed={collapsed}>
        <NavLink href="/projects" icon="folder" cur={path === '/projects'}>All projects</NavLink>
        <NavLink href="/recent" icon="clock" cur={is('/recent')}>Recent projects</NavLink>
        <NavLink href="/shared" icon="people" cur={is('/shared')}>Shared with me</NavLink>
        <NavLink href="/starred" icon="star" cur={is('/starred')}>Favorites</NavLink>
        <NavLink href="/archived" icon="archive" cur={is('/archived')}>Archived</NavLink>
        <NavLink href="/trash" icon="trash" cur={is('/trash')}>Trash</NavLink>
      </Section>
      <div className="w-side-foot">
        <nav className="w-nav" aria-label="Account">
          <NavLink href="/settings" icon="gear" cur={path.startsWith('/settings')}>Settings</NavLink>
          <NavLink href="/help" icon="help" cur={is('/help')}>Help and support</NavLink>
        </nav>
        <Link href="/settings#profile" className="w-me" title={user.email}>
          <span className="w-avatar sm" aria-hidden>{user.avatarUrl ? <img src={user.avatarUrl} alt="" /> : (user.name.trim()[0] ?? '?').toUpperCase()}</span>
          <span className="w-me-txt"><b>{user.name}</b><small>{user.email}</small></span>
        </Link>
      </div>
    </>
  );
}

function Section({ id, title, open, onFlip, collapsed, children }: { id: string; title: string; open: boolean; onFlip: (k: string) => void; collapsed: boolean; children: React.ReactNode }) {
  // folded to icons, every section shows; the headings become thin dividers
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

/* ── top bar ── */
function SearchBox() {
  const sp = useSearchParams();
  const path = usePathname();
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if ((e.key === '/' && !(t && /INPUT|TEXTAREA|SELECT/.test(t.tagName))) || (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey))) { e.preventDefault(); ref.current?.focus(); }
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, []);
  const onExplore = path.startsWith('/explore');
  return (
    <form action={onExplore ? '/explore' : '/search'} className="w-search" role="search">
      <Icon name="search" />
      <input ref={ref} name="q" defaultValue={path === '/search' || onExplore ? sp.get('q') ?? '' : ''} aria-label="Search"
        placeholder={onExplore ? 'Search published projects' : 'Search languages, entries, rules, grammar and notes'} autoComplete="off" />
      <kbd className="w-hide-sm">/</kbd>
    </form>
  );
}

/** A small popover that closes on Escape, on a click outside and on navigation. */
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

const CREATE: { intent: string; icon: IconName; label: string; hint: string }[] = [
  { intent: 'language', icon: 'languages', label: 'Language', hint: 'A new language with its lexicon, phonology and grammar' },
  { intent: 'dictionary', icon: 'dictionary', label: 'Dictionary', hint: 'Start with the lexicon of a language' },
  { intent: 'grammar', icon: 'grammar', label: 'Grammar document', hint: 'A reference grammar for a language' },
  { intent: 'sound-changes', icon: 'soundchange', label: 'Sound-change system', hint: 'Model how a language changes over time' },
  { intent: 'family', icon: 'family', label: 'Language family', hint: 'A proto-language and its descendants' },
  { intent: 'research', icon: 'library', label: 'Research project', hint: 'Document or study an existing language' },
];
function CreateMenu() {
  const { open, setOpen, ref } = usePopover();
  return (
    <div className="w-pop" ref={ref}>
      <button type="button" className="w-btn primary w-create" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <Icon name="plus" /><span className="w-hide-sm">Create</span><Icon name="chev" className="w-hide-sm" />
      </button>
      {open && (
        <div className="w-menu right w-create-menu" role="menu" aria-label="Create">
          {CREATE.map(c => (
            <Link key={c.intent} role="menuitem" href={'/projects/new?intent=' + c.intent} className="w-mi2">
              <span className="w-mi-ic"><Icon name={c.icon} /></span><span><b>{c.label}</b><small>{c.hint}</small></span>
            </Link>
          ))}
          <hr />
          <Link role="menuitem" href="/research#new-note" className="w-mi2"><span className="w-mi-ic"><Icon name="note" /></span><span><b>Note</b><small>A private note or idea, optionally linked to a language</small></span></Link>
        </div>
      )}
    </div>
  );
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
        aria-label={unread ? `Notifications, ${unread} new` : 'Notifications'} title="Notifications">
        <Icon name="bell" />{unread > 0 && <span className="w-dot" aria-hidden>{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="w-menu right w-notif" role="dialog" aria-label="Notifications">
          <div className="w-notif-h"><b>Notifications</b><small>Invitations, sharing and your collaborators’ changes</small></div>
          {items == null ? <p className="w-notif-empty">Loading…</p>
            : items.length === 0 ? <p className="w-notif-empty">Nothing new. Invitations to projects and changes collaborators make to your projects appear here.</p>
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
          <Link role="menuitem" href="/settings">Account settings</Link>
          <Link role="menuitem" href="/help">Help and support</Link>
          <div className="w-menu-row" role="group" aria-label="Appearance">
            <span>Appearance</span>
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
