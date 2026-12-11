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
    <div className="space-y-4">
      <div>
        <span className="label">Theme</span>
        <div className="flex gap-2">
          {(['light', 'dark', 'system'] as Theme[]).map(t => (
            <button key={t} type="button" aria-pressed={theme === t} className={theme === t ? 'btn-primary' : 'btn-outline'}
              onClick={() => { setTheme(t); applyTheme(t); persist({ theme: t }); }}>{t[0].toUpperCase() + t.slice(1)}</button>
          ))}
        </div>
      </div>
      <span className="text-xs text-muted" role="status">{pending ? 'Saving…' : saved ? 'Saved' : ''}</span>
    </div>
  );
}
