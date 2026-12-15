'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icons';

/* Small shared pieces for the lexicon pages: dialogs, confirmations, notices, popovers. */

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const first = ref.current?.querySelector<HTMLElement>('[data-autofocus], input:not([type=hidden]), textarea, select, button');
    first?.focus();
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); }
      if (e.key === 'Tab' && ref.current) {   // keep focus inside the dialog
        const els = Array.from(ref.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex="0"]'));
        if (!els.length) return;
        const a = els[0], z = els[els.length - 1];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
      }
    };
    document.addEventListener('keydown', k, true);
    return () => { document.removeEventListener('keydown', k, true); prev?.focus(); };
  }, [onClose]);
  return (
    <div className="w-dialog-wrap" role="dialog" aria-modal aria-label={title}>
      <button type="button" className="w-shade" aria-label="Close" onClick={onClose} tabIndex={-1} />
      <div className={'w-dialog lx-dialog' + (wide ? ' wide' : '')} ref={ref}>
        <div className="lx-dialog-h"><h2>{title}</h2><button type="button" className="w-icon sm" aria-label="Close" onClick={onClose}><Icon name="close" /></button></div>
        {children}
      </div>
    </div>
  );
}

/** A confirmation for destructive actions; with `typed`, the person must type that word to confirm. */
export function Confirm({ title, body, action, danger = true, typed, onConfirm, onClose }: {
  title: string; body: React.ReactNode; action: string; danger?: boolean; typed?: string; onConfirm: () => void | Promise<void>; onClose: () => void;
}) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const ok = !typed || text.trim() === typed;
  return (
    <Modal title={title} onClose={onClose}>
      <div className="lx-confirm">{body}</div>
      {typed && <label className="w-label">Type <b>{typed}</b> to confirm<input className="w-input" value={text} onChange={e => setText(e.target.value)} autoComplete="off" data-autofocus /></label>}
      <div className="w-dialog-acts">
        <button type="button" className="w-btn" onClick={onClose}>Cancel</button>
        <button type="button" className={'w-btn ' + (danger ? 'danger' : 'primary')} disabled={!ok || busy} onClick={async () => { setBusy(true); try { await onConfirm(); } finally { setBusy(false); } }}>{busy ? 'Working…' : action}</button>
      </div>
    </Modal>
  );
}

/* notices: one line at the bottom of the screen, for results and errors */
type Toast = { id: number; text: string; kind: 'ok' | 'error'; action?: { label: string; on: () => void } };
const ToastCtx = createContext<(t: Omit<Toast, 'id'>) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastHost({ children }: { children: React.ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const push = useCallback((t: Omit<Toast, 'id'>) => {
    const id = Date.now() + Math.random();
    setList(l => [...l.slice(-2), { ...t, id }]);
    setTimeout(() => setList(l => l.filter(x => x.id !== id)), t.kind === 'error' ? 8000 : 4500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="lx-toasts" role="status" aria-live="polite">
        {list.map(t => (
          <div key={t.id} className={'lx-toast ' + t.kind}>
            <span>{t.text}</span>
            {t.action && <button type="button" onClick={() => { t.action!.on(); setList(l => l.filter(x => x.id !== t.id)); }}>{t.action.label}</button>}
            <button type="button" aria-label="Dismiss" className="x" onClick={() => setList(l => l.filter(x => x.id !== t.id))}><Icon name="close" /></button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/** A panel that opens below a button and closes on Escape or a click outside. */
export function Popover({ label, button, children, className, align = 'left', open: openP, onOpen }: {
  label: string; button: React.ReactNode; children: React.ReactNode | ((close: () => void) => React.ReactNode); className?: string; align?: 'left' | 'right'; open?: boolean; onOpen?: (o: boolean) => void;
}) {
  const [openS, setOpenS] = useState(false);
  const open = openP ?? openS;
  const set = (o: boolean) => { setOpenS(o); onOpen?.(o); };
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { set(false); ref.current?.querySelector<HTMLElement>('button')?.focus(); } };
    const c = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) set(false); };
    document.addEventListener('keydown', k); document.addEventListener('mousedown', c);
    return () => { document.removeEventListener('keydown', k); document.removeEventListener('mousedown', c); };
  });
  return (
    <div className={'lx-pop' + (className ? ' ' + className : '')} ref={ref}>
      <button type="button" className="w-btn sm" aria-haspopup="dialog" aria-expanded={open} onClick={() => set(!open)}>{button}</button>
      {open && <div className={'w-menu lx-panel ' + align} role="dialog" aria-label={label}>{typeof children === 'function' ? children(() => set(false)) : children}</div>}
    </div>
  );
}

export function Empty({ icon, title, children }: { icon: Parameters<typeof Icon>[0]['name']; title: string; children?: React.ReactNode }) {
  return <div className="lx-empty"><Icon name={icon} /><div><b>{title}</b>{children}</div></div>;
}

export const fmtDate = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '');
export const fmtTime = (iso: string) => new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

/** Downloads a Blob as a file. */
export function download(blob: Blob, name: string) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
export const safeName = (s: string) => s.replace(/[^\p{L}\p{N} ._-]+/gu, '').trim().slice(0, 80) || 'dictionary';
