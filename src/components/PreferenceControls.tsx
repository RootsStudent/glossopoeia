'use client';
import { useEffect, useState, useTransition } from 'react';
import { saveSettings } from '@/app/(app)/actions';
import { applyTheme } from './ThemeToggle';

type Theme = 'light' | 'dark' | 'system';

export function PreferenceControls() {
  const [theme, setTheme] = useState<Theme>('system');
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(false);
  useEffect(() => setTheme((localStorage.getItem('theme') as Theme) ?? 'system'), []);
  const persist = (s: Record<string, unknown>) => start(async () => { await saveSettings(s); setSaved(true); setTimeout(() => setSaved(false), 1500); });
  return (
    <div className="st-inline">
      <span className="w-label">Theme</span>
      <div className="w-seg" role="group" aria-label="Theme">
        {(['light', 'dark', 'system'] as Theme[]).map(t => (
          <button key={t} type="button" aria-pressed={theme === t} onClick={() => { setTheme(t); applyTheme(t); persist({ theme: t }); }}>{t === 'system' ? 'Automatic' : t[0].toUpperCase() + t.slice(1)}</button>
        ))}
      </div>
      <span className="st-hint" role="status">{pending ? 'Saving…' : saved ? 'Saved' : ''}</span>
    </div>
  );
}
