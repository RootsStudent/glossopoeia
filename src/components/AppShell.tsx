'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { applyTheme } from './ThemeToggle';
import { studioUrl } from '@/lib/studio';

interface NavProject { id: string; name: string; shared: boolean }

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

  // the list is fetched fresh each time the menu opens, so deleted or renamed projects never linger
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
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('system');
  useEffect(() => { try { setTheme((localStorage.getItem('theme') as 'light' | 'dark' | 'system') ?? 'system'); } catch {} }, [open]);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [open]);

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 bg-header text-white" style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}>
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-2.5 px-3">
          <button aria-label="Menu" title="Menu" onClick={() => setOpen(true)} className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-[10px] hover:bg-white/10">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          </button>
          <Link href="/dashboard" className="font-serif text-[1.15rem] font-bold">Glossarium</Link>
        </div>
      </header>

      {open && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal aria-label="Menu">
          <button aria-label="Close menu" className="absolute inset-0 bg-black/45" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-[320px] max-w-[86vw] flex-col bg-paper shadow-2xl fade-in">
            <div className="bg-header px-5 pb-4 text-white" style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 18px)' }}>
              <p className="font-serif text-[1.4rem] font-bold">Glossarium</p>
              <p className="mt-0.5 truncate text-sm opacity-80">{user.name}</p>
            </div>
            <nav className="flex-1 overflow-y-auto px-2.5 pb-6 pt-1">
              <Sec>Projects</Sec>
              {recent.map(p => (
                <Row key={p.id} href={studioUrl(p.id)} icon="folder" extra={p.shared ? 'shared' : undefined}>{p.name}</Row>
              ))}
              <Row href="/dashboard" icon="grid" active={path === '/dashboard'}>All projects</Row>
              <Row href="/projects/new" icon="plus" active={path === '/projects/new'}>New project</Row>
              <Row href="/explore" icon="globe" active={path.startsWith('/explore')}>Explore conlangs</Row>
              <Sec>You</Sec>
              <Row href="/settings" icon="user" active={path === '/settings'}>Account</Row>
              <button type="button" className={ROW} aria-label={`Appearance: ${THEME_NAME[theme]}. Tap to change.`}
                onClick={() => { const t = THEME_NEXT[theme]; setTheme(t); applyTheme(t); }}>
                <Icon name={theme === 'system' ? 'auto' : theme === 'light' ? 'sun' : 'moon'} />
                <span className="min-w-0 flex-1 truncate">Appearance</span>
                <span className="rounded-full border border-line bg-paper px-2.5 py-0.5 text-sm">{THEME_NAME[theme]}</span>
              </button>
              <form action="/auth/signout" method="post">
                <button className={`${ROW} text-danger`}><Icon name="out" /><span className="flex-1">Sign out</span></button>
              </form>
            </nav>
          </aside>
        </div>
      )}

      <main className="mx-auto w-full max-w-5xl px-4 py-6 pb-16 sm:px-6">{children}</main>
    </div>
  );
}

const ROW = 'flex min-h-[44px] w-full items-center gap-3.5 rounded-[10px] px-2.5 text-left text-base text-ink hover:bg-soft focus-visible:bg-soft focus-visible:outline-none';
const THEME_NAME = { system: 'Auto', light: 'Light', dark: 'Dark' } as const;
const THEME_NEXT = { system: 'light', light: 'dark', dark: 'system' } as const;

function Sec({ children }: { children: React.ReactNode }) {
  return <p className="mx-2.5 mb-1 mt-4 text-xs font-bold uppercase tracking-[0.08em] text-muted">{children}</p>;
}

function Row({ href, icon, active, extra, children }: { href: string; icon: IconName; active?: boolean; extra?: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={clsx(ROW, active && 'bg-soft font-semibold')}>
      <Icon name={icon} />
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {extra && <span className="text-sm text-muted">{extra}</span>}
    </Link>
  );
}

type IconName = 'folder' | 'grid' | 'plus' | 'user' | 'sun' | 'moon' | 'auto' | 'out' | 'globe';
const PATHS: Record<IconName, React.ReactNode> = {
  folder: <path d="M3.5 6.5A1.5 1.5 0 0 1 5 5h4.3l2 2.2H19a1.5 1.5 0 0 1 1.5 1.5v9.8A1.5 1.5 0 0 1 19 20H5a1.5 1.5 0 0 1-1.5-1.5z" />,
  grid: <><rect x="4" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  user: <><circle cx="12" cy="8.5" r="3.5" /><path d="M5 19.5c1.2-3.5 4-5 7-5s5.8 1.5 7 5" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></>,
  moon: <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" />,
  auto: <><circle cx="12" cy="12" r="8" /><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" stroke="none" /></>,
  out: <><path d="M14 4.5h4.5v15H14" /><path d="M10 8l-4 4 4 4M6 12h9" /></>,
  globe: <><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.5 2.5 3.5 5.5 3.5 8.5s-1 6-3.5 8.5c-2.5-2.5-3.5-5.5-3.5-8.5s1-6 3.5-8.5z" /></>,
};
function Icon({ name }: { name: IconName }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-[22px] w-[22px] flex-none text-accent" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
      {PATHS[name]}
    </svg>
  );
}
