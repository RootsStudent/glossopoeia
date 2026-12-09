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
          <Link href="/dashboard" className="font-serif text-[1.15rem] font-bold">Glossopoeia</Link>
          <Link href="/projects/new" className="ml-auto rounded-[10px] px-3 py-1.5 text-[15px] font-semibold hover:bg-white/10">+ New</Link>
        </div>
      </header>

      {open && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal aria-label="Menu">
          <button aria-label="Close menu" className="absolute inset-0 bg-black/45" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-[320px] max-w-[86vw] flex-col bg-paper shadow-2xl fade-in">
            <div className="bg-header px-5 pb-4 text-white" style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 18px)' }}>
              <p className="font-serif text-[1.4rem] font-bold">Glossopoeia</p>
              <p className="mt-0.5 truncate text-sm opacity-80">{user.name}</p>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 pb-6 pt-2">
              <Sec>Your projects</Sec>
              {projects.length === 0 && <p className="mx-2.5 my-1 text-sm text-muted">No projects yet.</p>}
              {projects.map(p => (
                <NavLink key={p.id} href={studioUrl(p.id)} active={false}>{p.name}{p.shared ? ' · shared' : ''}</NavLink>
              ))}
              <NavLink href="/projects/new" active={path === '/projects/new'}>+ New project</NavLink>
              <NavLink href="/dashboard" active={path === '/dashboard'}>Dashboard</NavLink>
              <Sec>Account</Sec>
              <NavLink href="/settings" active={path === '/settings'}>Account settings</NavLink>
              <select aria-label="Appearance" className="input my-1.5 py-2.5" value={theme}
                onChange={e => { const t = e.target.value as 'light' | 'dark' | 'system'; setTheme(t); applyTheme(t); }}>
                <option value="system">Appearance: match this device</option>
                <option value="light">Appearance: light</option>
                <option value="dark">Appearance: dark</option>
              </select>
              <form action="/auth/signout" method="post" className="mt-3"><button className="btn-danger">Sign out</button></form>
            </nav>
          </aside>
        </div>
      )}

      <main className="mx-auto w-full max-w-5xl px-4 py-6 pb-16 sm:px-6">{children}</main>
    </div>
  );
}

function Sec({ children }: { children: React.ReactNode }) {
  return <p className="mx-2 mb-1 mt-[18px] text-xs font-bold uppercase tracking-[0.08em] text-muted">{children}</p>;
}

function NavLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return <Link href={href} className={clsx('block rounded-[10px] px-2.5 py-[9px] text-ink hover:bg-soft', active ? 'bg-soft font-semibold text-accent' : '')}>{children}</Link>;
}
