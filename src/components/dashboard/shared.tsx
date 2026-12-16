'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { studioUrl } from '@/lib/studio';
import type { DashLanguage } from '@/lib/dashboard/types';
import { Icon, type IconName } from '@/components/icons';

/* ── links into the studio ── */
/** studio pages and the dictionary pages that took their place */
const DICT_PAGE: Record<string, string> = { '#/overview': 'dictionary', '#/dict': 'dictionary', '#/phon': 'pronunciation', '#/sc': 'sound-changes', '#/grammar': 'grammar', '#/langs': 'etymology', '#/morph': 'morphology', '#/gen': 'generate', '#/stats': 'statistics' };
/** Where a language opens: its dictionary when it has one, otherwise its studio project. */
export const langHref = (l: { projectId: string; id: string; lxId?: string | null }, hash = '#/overview') =>
  l.lxId ? `/l/${l.lxId}/${DICT_PAGE[hash.split('?')[0]] ?? 'dictionary'}`
    : studioUrl(l.projectId) + hash + (hash.includes('?') ? '&' : '?') + 'lang=' + encodeURIComponent(l.id);

/* ── how far along a language is: five areas, each started or not. Never a made-up percentage. ── */
export interface Area { key: string; label: string; on: boolean; detail: string; hash: string }
export function areasOf(l: DashLanguage): Area[] {
  const n = (x: number, one: string, many: string) => `${x.toLocaleString()} ${x === 1 ? one : many}`;
  return [
    { key: 'phon', label: 'Phonology', on: l.phonology, detail: l.phonology ? 'Sound classes defined' : 'Not set up', hash: '#/phon' },
    { key: 'lex', label: 'Lexicon', on: l.entries > 0, detail: n(l.entries, 'entry', 'entries'), hash: '#/dict' },
    { key: 'gram', label: 'Grammar', on: l.grammar > 0, detail: n(l.grammar, 'section', 'sections'), hash: '#/grammar' },
    { key: 'morph', label: 'Morphology', on: l.paradigms > 0, detail: n(l.paradigms, 'inflection table', 'inflection tables'), hash: '#/grammar?sec=forms' },
    { key: 'hist', label: 'History', on: l.rules > 0, detail: n(l.rules, 'sound change', 'sound changes'), hash: '#/sc' },
  ];
}
export function Areas({ areas, compact }: { areas: Area[]; compact?: boolean }) {
  const on = areas.filter(a => a.on).length;
  const label = `${on} of ${areas.length} areas started: ` + areas.map(a => `${a.label} ${a.on ? '(' + a.detail + ')' : 'not started'}`).join(', ');
  return (
    <span className={'d-areas' + (compact ? ' compact' : '')} role="img" aria-label={label} title={areas.map(a => `${a.on ? '■' : '□'} ${a.label}: ${a.detail}`).join('\n')}>
      {areas.map(a => <i key={a.key} className={a.on ? 'on' : ''} />)}
      {!compact && <small>{on}/{areas.length}</small>}
    </span>
  );
}

/* ── project mark: the project's colour and initial ── */
export function Mark({ name, color, size }: { name: string; color: string | null; size?: 'lg' }) {
  return <span className={'w-mark' + (color ? ' c-' + color : '') + (size === 'lg' ? ' big' : '')} aria-hidden>{(name.trim()[0] ?? '·').toUpperCase()}</span>;
}

/* ── a menu behind a button: arrow keys, Escape, click outside ── */
export interface MenuItem { label: string; icon?: IconName; href?: string; external?: boolean; on?: () => void; danger?: boolean; hidden?: boolean }
export function Menu({ label, items, icon = 'more', className, buttonLabel }: { label: string; items: MenuItem[]; icon?: IconName; className?: string; buttonLabel?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null), btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const first = box.current?.querySelector<HTMLElement>('[role="menuitem"]'); first?.focus();
    const key = (e: KeyboardEvent) => {
      const els = Array.from(box.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
      const i = els.indexOf(document.activeElement as HTMLElement);
      if (e.key === 'Escape') { setOpen(false); btn.current?.focus(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); els[(i + 1) % els.length]?.focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); els[(i - 1 + els.length) % els.length]?.focus(); }
      else if (e.key === 'Tab') setOpen(false);
    };
    const click = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('keydown', key); document.addEventListener('mousedown', click);
    return () => { document.removeEventListener('keydown', key); document.removeEventListener('mousedown', click); };
  }, [open]);
  const shown = items.filter(i => !i.hidden);
  return (
    <div className={'d-menuwrap' + (className ? ' ' + className : '')}>
      <button ref={btn} type="button" className={buttonLabel ? 'w-btn d-menubtn' : 'w-icon'} aria-haspopup="menu" aria-expanded={open} aria-label={label} title={label} onClick={() => setOpen(o => !o)}>
        {buttonLabel ?? <Icon name={icon} />}
      </button>
      {open && (
        <div ref={box} className="w-menu right d-menu" role="menu" aria-label={label}>
          {shown.map((m, i) => {
            const inner = <>{m.icon && <Icon name={m.icon} />}<span>{m.label}</span></>;
            const cls = m.danger ? 'danger' : undefined;
            if (m.href) return m.external || m.href.startsWith('/studio/')
              ? <a key={i} role="menuitem" tabIndex={-1} className={cls} href={m.href} onClick={() => setOpen(false)}>{inner}</a>
              : <Link key={i} role="menuitem" tabIndex={-1} className={cls} href={m.href} onClick={() => setOpen(false)}>{inner}</Link>;
            return <button key={i} type="button" role="menuitem" tabIndex={-1} className={cls} onClick={() => { setOpen(false); m.on?.(); }}>{inner}</button>;
          })}
        </div>
      )}
    </div>
  );
}

/* ── a modal dialog ── */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('input, textarea, select, button')?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', k);
    return () => { document.removeEventListener('keydown', k); prev?.focus(); };
  }, [onClose]);
  return (
    <div className="w-dialog-wrap" role="dialog" aria-modal aria-label={title}>
      <button type="button" className="w-shade" aria-label="Close" onClick={onClose} />
      <div className="w-dialog" ref={ref}><h2>{title}</h2>{children}</div>
    </div>
  );
}

/* ── time, in the reader's own clock ── */
export function ago(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 7 * 86400) { const d = Math.floor(s / 86400); return d === 1 ? 'yesterday' : `${d} days ago`; }
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(new Date(iso).getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) });
}

/** Renders only after mount: for text that depends on the reader's clock or storage. */
export function useMounted() { const [m, setM] = useState(false); useEffect(() => setM(true), []); return m; }
