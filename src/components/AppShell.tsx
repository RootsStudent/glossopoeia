'use client';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { applyTheme } from './ThemeToggle';
import { studioUrl } from '@/lib/studio';
import { tileColor, tileLetter } from '@/lib/tile';

interface NavProject { id: string; name: string; shared: boolean }
type Theme = 'light' | 'dark' | 'system';

/* The frame around every signed-in page, laid out like a file browser:
   a sidebar on computers; on phones a top bar, a bottom bar and a menu with the same rows.
   The studio's menu (public/studio/cloud.js) has the same rows in the same order. */
export function AppShell({ user, projects, children }: {
  user: { name: string; email: string; avatarUrl: string | null }; projects: NavProject[]; children: React.ReactNode;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    const h = () => setOpen(true);
    window.addEventListener('gp:open-nav', h);
    return () => window.removeEventListener('gp:open-nav', h);
  }, []);
  // fetched fresh when the menu opens, so deleted or renamed projects never linger
  const [recent, setRecent] = useState<NavProject[]>(projects.slice(0, 4));
  useEffect(() => {
    if (!open) return;
    let live = true;
    fetch('/api/projects', { cache: 'no-store', credentials: 'same-origin' })
      .then(r => (r.ok ? r.json() : null))
      .then((o: { projects?: NavProject[] } | null) => { if (live && o?.projects) setRecent(o.projects.slice(0, 4)); })
      .catch(() => {});
    return () => { live = false; };
  }, [open]);
  useEffect(() => setRecent(projects.slice(0, 4)), [projects]);
  const [theme, setTheme] = useState<Theme>('system');
  useEffect(() => { try { setTheme((localStorage.getItem('theme') as Theme) ?? 'system'); } catch {} }, [open]);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [open]);

  const nav = (
    <Nav path={path} recent={recent} theme={theme}
      onTheme={() => { const t = THEME_NEXT[theme]; setTheme(t); applyTheme(t); }} />
  );
  return (
    <div className="x-body x-shell">
      <aside className="x-side" aria-label="Main">
        <Link href="/dashboard" className="x-brand"><img src="/studio/icons/icon-192.png" alt="" />Glossarium</Link>
        {nav}
      </aside>
      <div>
        <header className="x-top">
          <button className="x-iconbtn x-menu" aria-label="Menu" title="Menu" onClick={() => setOpen(true)}><Icon name="menu" /></button>
          <Link href="/dashboard" className="x-brand x-hide-sm"><img src="/studio/icons/icon-192.png" alt="" /></Link>
          <Suspense fallback={<div className="x-search" />}><SearchBox /></Suspense>
          <Link href="/settings" className="x-avatar" aria-label={`Account: ${user.name}`} title={user.name} style={{ background: tileColor(user.email || user.name) }}>
            {user.avatarUrl ? <img src={user.avatarUrl} alt="" width={36} height={36} style={{ width: 36, height: 36, objectFit: 'cover' }} /> : tileLetter(user.name)}
          </Link>
        </header>
        <main className="x-main" id="main">{children}</main>
      </div>

      <nav className="x-bottom" aria-label="Sections">
        <BottomLink href="/dashboard" icon="home" path={path}>Home</BottomLink>
        <BottomLink href="/explore" icon="globe" path={path}>Explore</BottomLink>
        <BottomLink href="/explore?tab=favorites" icon="star" path={path}>Favourites</BottomLink>
        <BottomLink href="/settings" icon="user" path={path}>Account</BottomLink>
      </nav>
      {path !== '/projects/new' && <Link href="/projects/new" className="x-fab"><Icon name="plus" />New conlang</Link>}

      {open && (
        <div className="x-drawer" role="dialog" aria-modal aria-label="Menu">
          <button aria-label="Close menu" className="x-shade" onClick={() => setOpen(false)} />
          <aside>
            <div className="x-who">
              <span className="x-avatar" style={{ background: tileColor(user.email || user.name) }}>{tileLetter(user.name)}</span>
              <span><b>Glossarium</b><small>{user.name}</small></span>
            </div>
            {nav}
          </aside>
        </div>
      )}
    </div>
  );
}

function SearchBox() {
  const sp = useSearchParams();
  const path = usePathname();
  const onExplore = path.startsWith('/explore');
  return (
    <form action={onExplore ? '/explore' : '/dashboard'} className="x-search" role="search">
      <Icon name="search" />
      <input name="q" defaultValue={sp.get('q') ?? ''} placeholder={onExplore ? 'Search published conlangs' : 'Search your conlangs'} aria-label="Search" autoComplete="off" />
    </form>
  );
}

function Nav({ path, recent, theme, onTheme }: { path: string; recent: NavProject[]; theme: Theme; onTheme: () => void }) {
  return (
    <>
      <Link href="/projects/new" className="x-new"><Icon name="plus" />New conlang</Link>
      <div className="x-nav">
        <NavLink href="/dashboard" icon="home" cur={path === '/dashboard'}>Home</NavLink>
        <NavLink href="/explore" icon="globe" cur={path === '/explore' || (path.startsWith('/explore/'))}>Explore conlangs</NavLink>
        <NavLink href="/explore?tab=favorites" icon="star">Favourites</NavLink>
      </div>
      {recent.length > 0 && <p className="x-sec">Recent</p>}
      <div className="x-nav">
        {recent.map(p => (
          <Link key={p.id} href={studioUrl(p.id)}>
            <span className="x-tile sm" style={{ background: tileColor(p.id) }} aria-hidden>{tileLetter(p.name)}</span>
            <span className="x-txt">{p.name}</span>
            {p.shared && <span className="x-val">shared</span>}
          </Link>
        ))}
      </div>
      <div className="x-foot">
        <p className="x-sec">You</p>
        <div className="x-nav">
          <NavLink href="/settings" icon="user" cur={path.startsWith('/settings')}>Account</NavLink>
          <button type="button" className="x-row" aria-label={`Appearance: ${THEME_NAME[theme]}. Tap to change.`} onClick={onTheme}>
            <Icon name={theme === 'system' ? 'auto' : theme === 'light' ? 'sun' : 'moon'} />
            <span className="x-txt">Appearance</span><span className="x-val">{THEME_NAME[theme]}</span>
          </button>
          <form action="/auth/signout" method="post">
            <button className="x-row x-danger"><Icon name="out" /><span className="x-txt">Sign out</span></button>
          </form>
        </div>
      </div>
    </>
  );
}

function NavLink({ href, icon, cur, children }: { href: string; icon: IconName; cur?: boolean; children: React.ReactNode }) {
  return <Link href={href} aria-current={cur ? 'page' : undefined}><Icon name={icon} /><span className="x-txt">{children}</span></Link>;
}
function BottomLink({ href, icon, path, children }: { href: string; icon: IconName; path: string; children: React.ReactNode }) {
  const cur = href === '/dashboard' ? path === '/dashboard' : href === '/explore' ? path === '/explore' || path.startsWith('/explore/') : href.startsWith('/explore?') ? false : path.startsWith(href);
  return <a href={href} aria-current={cur ? 'page' : undefined}><span className="ti"><Icon name={icon} /></span>{children}</a>;
}

const THEME_NAME = { system: 'Auto', light: 'Light', dark: 'Dark' } as const;
const THEME_NEXT = { system: 'light', light: 'dark', dark: 'system' } as const;

type IconName = 'menu' | 'home' | 'grid' | 'plus' | 'user' | 'sun' | 'moon' | 'auto' | 'out' | 'globe' | 'star' | 'search' | 'folder';
const PATHS: Record<IconName, React.ReactNode> = {
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  home: <><path d="M4 11.5 12 5l8 6.5" /><path d="M6.5 10v9.5h11V10" /><path d="M10 19.5v-5h4v5" /></>,
  grid: <><rect x="4" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  user: <><circle cx="12" cy="8.5" r="3.5" /><path d="M5 19.5c1.2-3.5 4-5 7-5s5.8 1.5 7 5" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></>,
  moon: <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" />,
  auto: <><circle cx="12" cy="12" r="8" /><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" stroke="none" /></>,
  out: <><path d="M14 4.5h4.5v15H14" /><path d="M10 8l-4 4 4 4M6 12h9" /></>,
  globe: <><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.5 2.5 3.5 5.5 3.5 8.5s-1 6-3.5 8.5c-2.5-2.5-3.5-5.5-3.5-8.5s1-6 3.5-8.5z" /></>,
  star: <path d="M12 4l2.4 5 5.4.7-4 3.8 1 5.4L12 16.3 7.2 18.9l1-5.4-4-3.8 5.4-.7z" />,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></>,
  folder: <path d="M3.5 6.5A1.5 1.5 0 0 1 5 5h4.3l2 2.2H19a1.5 1.5 0 0 1 1.5 1.5v9.8A1.5 1.5 0 0 1 19 20H5a1.5 1.5 0 0 1-1.5-1.5z" />,
};
export function Icon({ name }: { name: IconName }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className="x-icon">{PATHS[name]}</svg>;
}
