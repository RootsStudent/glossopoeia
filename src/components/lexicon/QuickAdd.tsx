'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Dict } from '@/lib/lexicon/types';
import { emptyEntry } from '@/lib/lexicon/types';
import { saveEntry } from '@/lib/lexicon/client';
import { Icon } from '@/components/icons';
import { useDict } from './DictProvider';
import { spellingFor } from './PolyglotTools';
import { toRow } from './entryRow';

/**
 * Quick word creation: a headword, a definition, and optionally a part of speech and a pronunciation.
 * The entry is created at once; the form clears for the next word. Everything else is added later in the editor.
 */
export function QuickAdd({ dict, onClose, page }: { dict: Dict; onClose?: () => void; page?: boolean }) {
  const { langId, update } = useDict();
  const router = useRouter();
  const spell = spellingFor(dict);
  const posKey = `gp.quick.pos.${langId}`;
  const [hw, setHw] = useState('');
  const [def, setDef] = useState('');
  const [pos, setPos] = useState('');
  const [ipa, setIpa] = useState('');
  const [ipaOwn, setIpaOwn] = useState(false);   // typed by hand, so no longer filled from the spelling
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [added, setAdded] = useState<{ id: string; h: string; d: string }[]>([]);
  const hwRef = useRef<HTMLInputElement>(null);
  // the part of speech carries over from word to word: lists are usually typed one part of speech at a time
  useEffect(() => { try { const p = sessionStorage.getItem(posKey); if (p && dict.pos.some(x => x.id === p)) setPos(p); } catch {} }, [posKey, dict.pos]);
  useEffect(() => { try { sessionStorage.setItem(posKey, pos); } catch {} }, [posKey, pos]);
  useEffect(() => { hwRef.current?.focus(); }, []);

  const shownIpa = ipaOwn || !spell ? ipa : hw.trim() ? spell(hw.trim()) : '';
  const same = useMemo(() => {
    const h = hw.trim().toLowerCase();
    return h ? dict.entries.filter(r => r.h.toLowerCase() === h) : [];
  }, [hw, dict.entries]);

  async function add(open: boolean) {
    const h = hw.trim();
    if (!h || busy) { if (!h) { setErr('Type the word first.'); hwRef.current?.focus(); } return; }
    setBusy(true); setErr(null);
    try {
      const e = { ...emptyEntry(h), pos: pos || null, senses: [{ definition: def.trim() || null }], prons: shownIpa.trim() ? [{ ipa: shownIpa.trim() }] : [] };
      const r = await saveEntry(langId, e);
      update(d => ({ ...d, entries: [...d.entries, toRow({ ...e, id: r.id }, r.id, r.updated_at)] }));
      if (open) { router.push(`/l/${langId}/entry/${r.id}?edit=1`); return; }
      setAdded(a => [{ id: r.id, h, d: def.trim() }, ...a].slice(0, 12));
      setHw(''); setDef(''); setIpa(''); setIpaOwn(false);
      hwRef.current?.focus();
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }

  return (
    <section className={'lx-quick' + (page ? ' page' : '')} aria-labelledby="quick-h"
      onKeyDown={e => { if (e.key === 'Escape' && onClose) { e.preventDefault(); onClose(); } }}>
      <div className="lx-quick-h">
        <h2 id="quick-h">{page ? 'New entry' : 'Add words'}</h2>
        <span className="d-dim">Only the word is needed. Pronunciation, more senses, grammar, etymology and the rest can be added later.</span>
        {onClose && <button type="button" className="w-icon sm" onClick={onClose} aria-label="Close"><Icon name="close" /></button>}
      </div>
      <form className="lx-quick-f" onSubmit={e => { e.preventDefault(); void add(false); }}
        onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void add(true); } }}>
        <label className="w-label q-hw">Word
          <input ref={hwRef} className="w-input lx-serif" value={hw} onChange={e => setHw(e.target.value)} maxLength={300} autoCapitalize="off" autoCorrect="off" spellCheck={false} placeholder="e.g. ompok" />
        </label>
        <label className="w-label q-def">Definition
          <input className="w-input" value={def} onChange={e => setDef(e.target.value)} maxLength={4000} placeholder="What it means" />
        </label>
        <label className="w-label q-pos">Part of speech
          <select className="w-select" value={pos} onChange={e => setPos(e.target.value)}>
            <option value="">—</option>
            {dict.pos.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label className="w-label q-ipa">IPA <span>{spell && !ipaOwn ? '(from the spelling)' : '(optional)'}</span>
          <input className="w-input lx-ipainput" value={shownIpa} onChange={e => { setIpa(e.target.value); setIpaOwn(true); }} maxLength={300} autoCapitalize="off" autoCorrect="off" spellCheck={false} placeholder="ˈompok" />
        </label>
        <div className="lx-quick-acts">
          <button className="w-btn primary" disabled={busy || !hw.trim()}>{busy ? 'Adding…' : 'Add word'}</button>
          <button type="button" className="w-btn" disabled={busy || !hw.trim()} onClick={() => add(true)} title="Ctrl+Enter">Add and open</button>
          <span className="d-dim lx-quick-keys"><kbd>Enter</kbd> adds and clears for the next word</span>
        </div>
      </form>
      {same.length > 0 && <p className="lx-quick-same">Already in the dictionary: {same.slice(0, 3).map((r, i) => <span key={r.id}>{i > 0 && ', '}<Link href={`/l/${langId}/entry/${r.id}`}>{r.h}</Link>{r.d[0] && <span className="d-dim"> “{r.d[0]}”</span>}</span>)}. You can still add it.</p>}
      {err && <p className="w-alert" role="alert">{err}</p>}
      {added.length > 0 && (
        <div className="lx-quick-added" aria-live="polite">
          <span className="d-dim">Added {added.length === 1 ? '1 word' : `${added.length} words`}:</span>
          {added.map(a => <Link key={a.id} href={`/l/${langId}/entry/${a.id}?edit=1`} className="lx-quick-chip" title={a.d ? `${a.h}: ${a.d}. Open to add details` : `Open ${a.h} to add details`}>{a.h}</Link>)}
        </div>
      )}
    </section>
  );
}
