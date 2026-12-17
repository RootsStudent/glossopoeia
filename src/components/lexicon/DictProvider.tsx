'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Dict, Row } from '@/lib/lexicon/types';
import { loadDictionary, touchRecent } from '@/lib/lexicon/client';

/* One language's dictionary, loaded once and shared by every page of that language (dictionary,
   entry editor, word classes, tags, settings, import, export, statistics). Pages update it in place
   after each save, so moving between them never reloads the whole dictionary. */

interface Ctx {
  langId: string;
  dict: Dict | null; error: string | null; loading: boolean;
  reload: () => Promise<void>;
  update: (fn: (d: Dict) => Dict) => void;
  patchRows: (ids: string[], fn: (r: Row) => Row) => void;
}
const DictCtx = createContext<Ctx | null>(null);
export function useDict() {
  const c = useContext(DictCtx);
  if (!c) throw new Error('useDict outside DictProvider');
  return c;
}

export function DictProvider({ langId, children }: { langId: string; children: React.ReactNode }) {
  const [dict, setDict] = useState<Dict | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const seq = useRef(0);
  const reload = useCallback(async () => {
    const n = ++seq.current;
    setLoading(true); setError(null);
    try { const d = await loadDictionary(langId); if (n === seq.current) setDict(d); }
    catch (e) { if (n === seq.current) setError(e instanceof Error ? e.message : 'Could not load the dictionary.'); }
    finally { if (n === seq.current) setLoading(false); }
  }, [langId]);
  useEffect(() => { setDict(null); reload(); touchRecent('language', langId); }, [langId, reload]);
  // tell the app frame which language is open, by name
  const name = dict?.language.name;
  useEffect(() => { if (name) window.dispatchEvent(new CustomEvent('gp-language', { detail: { id: langId, name } })); }, [langId, name]);
  const update = useCallback((fn: (d: Dict) => Dict) => setDict(d => (d ? fn(d) : d)), []);
  const patchRows = useCallback((ids: string[], fn: (r: Row) => Row) => {
    const set = new Set(ids);
    setDict(d => (d ? { ...d, entries: d.entries.map(r => (set.has(r.id) ? fn(r) : r)) } : d));
  }, []);
  const value = useMemo(() => ({ langId, dict, error, loading, reload, update, patchRows }), [langId, dict, error, loading, reload, update, patchRows]);
  return <DictCtx.Provider value={value}>{children}</DictCtx.Provider>;
}

/** Shown by every language page until the dictionary has loaded. */
export function DictGate({ children }: { children: (d: Dict) => React.ReactNode }) {
  const { dict, error, loading, reload } = useDict();
  if (error) return (
    <div className="lx-state" role="alert">
      <b>The dictionary could not be opened.</b><p>{error}</p>
      <button type="button" className="w-btn" onClick={reload}>Try again</button>
    </div>
  );
  if (!dict || (loading && !dict)) return <div className="lx-state" aria-busy="true"><span className="lx-spinner" aria-hidden />Loading the dictionary…</div>;
  return <>{children(dict)}</>;
}
