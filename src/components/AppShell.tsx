'use client';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { applyTheme } from './ThemeToggle';

type Theme = 'light' | 'dark' | 'system';

/* The main workspace frame. On a computer: a persistent sidebar (New project, Home, My projects,
   Shared, Starred, Trash, then Explore) and a top bar with search and the profile menu.
   On a phone: a top bar, a bottom bar with the four places used most, and a drawer with everything. */
export function AppShell({ user, children }: {
  user: { name: string; email: string; avatarUrl: string | null }; children: React.ReactNode;
}) {
  const path = usePathname();
  const [drawer, setDrawer] = useState(false);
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

  return (
    <div className="w-shell">
      <aside className="w-side" aria-label="Main">
        <Link href="/dashboard" className="w-brand"><Logo />Glossopoeia</Link>
        <Nav path={path} />
      </aside>
      <header className="w-top">
        <button className="w-icon w-only-sm" aria-label="Menu" onClick={() => setDrawer(true)}><Icon name="menu" /></button>
        <Link href="/dashboard" className="w-brand w-only-sm" aria-label="Glossopoeia home"><Logo /></Link>
        <Suspense fallback={<div className="w-search" />}><SearchBox /></Suspense>
        <ProfileMenu user={user} />
      </header>
      <main className="w-main" id="main">{children}</main>

      <nav className="w-bottom" aria-label="Sections">
        <BottomLink href="/dashboard" icon="home" cur={path === '/dashboard'}>Home</BottomLink>
        <BottomLink href="/projects" icon="folder" cur={path.startsWith('/projects') && path !== '/projects/new'}>Projects</BottomLink>
        <BottomLink href="/projects/new" icon="plus" cur={path === '/projects/new'}>New</BottomLink>
        <BottomLink href="/starred" icon="star" cur={path === '/starred'}>Starred</BottomLink>
        <BottomLink href="/search" icon="search" cur={path === '/search'}>Search</BottomLink>
      </nav>

      {drawer && (
        <div className="w-drawer" role="dialog" aria-modal aria-label="Menu">
          <button aria-label="Close menu" className="w-shade" onClick={() => setDrawer(false)} />
          <aside>
            <Link href="/dashboard" className="w-brand"><Logo />Glossopoeia</Link>
            <Nav path={path} />
          </aside>
        </div>
      )}
    </div>
  );
}

function Logo() {
  return (
    <span className="w-logo" aria-hidden>γ</span>
  );
}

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
        placeholder={onExplore ? 'Search published projects' : 'Search everything'} autoComplete="off" />
      <kbd className="w-hide-sm">/</kbd>
    </form>
  );
}

function ProfileMenu({ user }: { user: { name: string; email: string; avatarUrl: string | null } }) {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<Theme>('system');
  useEffect(() => { try { setTheme((localStorage.getItem('theme') as Theme) ?? 'system'); } catch {} }, [open]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [open]);
  const initial = (user.name.trim()[0] ?? '?').toUpperCase();
  return (
    <div className="w-profile">
      <button type="button" className="w-avatar" aria-haspopup="menu" aria-expanded={open} aria-label={`Account: ${user.name}`} onClick={() => setOpen(o => !o)}>
        {user.avatarUrl ? <img src={user.avatarUrl} alt="" /> : initial}
      </button>
      {open && (
        <>
          <button type="button" className="w-shade clear" aria-label="Close" onClick={() => setOpen(false)} />
          <div className="w-menu right" role="menu">
            <div className="w-who"><b>{user.name}</b><small>{user.email}</small></div>
            <hr />
            <Link role="menuitem" href="/settings" onClick={() => setOpen(false)}>Account settings</Link>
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
        </>
      )}
    </div>
  );
}

function Nav({ path }: { path: string }) {
  return (
    <>
      <Link href="/projects/new" className="w-new"><Icon name="plus" />New project</Link>
      <nav className="w-nav">
        <NavLink href="/dashboard" icon="home" cur={path === '/dashboard'}>Home</NavLink>
        <NavLink href="/projects" icon="folder" cur={path === '/projects'}>My projects</NavLink>
        <NavLink href="/shared" icon="people" cur={path === '/shared'}>Shared with me</NavLink>
        <NavLink href="/starred" icon="star" cur={path === '/starred'}>Starred</NavLink>
        <NavLink href="/trash" icon="trash" cur={path === '/trash'}>Trash</NavLink>
      </nav>
      <p className="w-sec">Discover</p>
      <nav className="w-nav">
        <NavLink href="/explore" icon="globe" cur={path.startsWith('/explore')}>Explore published work</NavLink>
      </nav>
    </>
  );
}

function NavLink({ href, icon, cur, children }: { href: string; icon: IconName; cur?: boolean; children: React.ReactNode }) {
  return <Link href={href} aria-current={cur ? 'page' : undefined}><Icon name={icon} /><span>{children}</span></Link>;
}
function BottomLink({ href, icon, cur, children }: { href: string; icon: IconName; cur: boolean; children: React.ReactNode }) {
  return <Link href={href} aria-current={cur ? 'page' : undefined}><Icon name={icon} /><span>{children}</span></Link>;
}

type IconName = 'menu' | 'home' | 'plus' | 'globe' | 'star' | 'search' | 'folder' | 'people' | 'trash';
const PATHS: Record<IconName, React.ReactNode> = {
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  home: <><path d="M4 11 12 4.5 20 11" /><path d="M6.5 9.5V19.5h11V9.5" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  globe: <><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.5 2.5 3.5 5.5 3.5 8.5s-1 6-3.5 8.5c-2.5-2.5-3.5-5.5-3.5-8.5s1-6 3.5-8.5z" /></>,
  star: <path d="M12 4l2.4 5 5.4.7-4 3.8 1 5.4L12 16.3 7.2 18.9l1-5.4-4-3.8 5.4-.7z" />,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></>,
  folder: <path d="M3.5 6.5A1.5 1.5 0 0 1 5 5h4.3l2 2.2H19a1.5 1.5 0 0 1 1.5 1.5v9.8A1.5 1.5 0 0 1 19 20H5a1.5 1.5 0 0 1-1.5-1.5z" />,
  people: <><circle cx="9" cy="8.5" r="3" /><path d="M3.5 19c.7-3.2 2.8-5 5.5-5s4.8 1.8 5.5 5" /><circle cx="17" cy="9.5" r="2.3" /><path d="M16 14.3c2.3.2 3.8 1.7 4.4 4.2" /></>,
  trash: <><path d="M5 7h14M9.5 7V4.5h5V7M7 7l.8 12.5h8.4L17 7" /><path d="M10.5 10.5v6M13.5 10.5v6" /></>,
};
export function Icon({ name }: { name: IconName }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className="w-glyph">{PATHS[name]}</svg>;
}
