'use client';
import { useEffect, useState } from 'react';

type Theme = 'light' | 'dark' | 'system';
const NEXT: Record<Theme, Theme> = { light: 'dark', dark: 'system', system: 'light' };
const ICON: Record<Theme, string> = { light: '☀', dark: '☾', system: '◐' };

export function applyTheme(t: Theme) {
  localStorage.setItem('theme', t);
  const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>('system');
  useEffect(() => { setTheme((localStorage.getItem('theme') as Theme) ?? 'system'); }, []);
  return (
    <button className="btn-ghost w-9 px-0" title={`Theme: ${theme}`} aria-label={`Theme: ${theme}. Switch to ${NEXT[theme]}`}
      onClick={() => { const t = NEXT[theme]; setTheme(t); applyTheme(t); }}>
      {ICON[theme]}
    </button>
  );
}
