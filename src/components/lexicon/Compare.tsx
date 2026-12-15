'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import type { Dict } from '@/lib/lexicon/types';
import { listMyLanguages, loadDictionary } from '@/lib/lexicon/client';
import { concepts, pairStats, similarity, sounds } from '@/lib/lexicon/compare';
import { Icon } from '@/components/icons';
import { Empty } from './ui';

const KEYS = ['a', 'b', 'c', 'd'];

export function ComparePage() {
  const sp = useSearchParams();
  const router = useRouter();
  const ids = KEYS.map(k => sp.get(k)).filter(Boolean) as string[];
  const [langs, setLangs] = useState<{ id: string; name: string; project_name: string | null; entries: number }[] | null>(null);
  const [dicts, setDicts] = useState<Record<string, Dict>>({});
  const [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [only, setOnly] = useState<'all' | 'shared' | 'alike'>('shared');
  useEffect(() => { listMyLanguages().then(setLangs, e => setErr((e as Error).message)); }, []);
  useEffect(() => {
    for (const id of ids) if (!dicts[id]) loadDictionary(id).then(d => setDicts(x => ({ ...x, [id]: d })), e => setErr((e as Error).message));
  }, [ids.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps
  const setIds = (next: string[]) => { const p = new URLSearchParams(); next.forEach((id, i) => p.set(KEYS[i], id)); router.replace(`/compare?${p.toString()}`, { scroll: false }); };

  const ready = ids.length >= 2 && ids.every(id => dicts[id]);
  const cs = useMemo(() => (ready ? concepts(ids.map(id => dicts[id].entries)) : []), [ready, ids.join(','), dicts]); // eslint-disable-line react-hooks/exhaustive-deps
  const pairs = useMemo(() => {
    const out: { a: number; b: number; s: ReturnType<typeof pairStats> }[] = [];
    for (let a = 0; a < ids.length; a++) for (let b = a + 1; b < ids.length; b++) out.push({ a, b, s: pairStats(cs, a, b) });
    return out;
  }, [cs, ids.length]);
  const name = (i: number) => dicts[ids[i]]?.language.name ?? '…';
  const shown = cs.filter(c => {
    const have = c.words.filter(w => w.length).length;
    if (only !== 'all' && have < 2) return false;
    if (q.trim() && !c.key.includes(q.trim().toLowerCase()) && !c.words.some(w => w.some(r => r.h.toLowerCase().includes(q.trim().toLowerCase())))) return false;
    if (only === 'alike') { const first = c.words.map(w => w[0]).filter(Boolean); if (first.length < 2 || similarity(sounds(first[0]), sounds(first[1])) < 0.5) return false; }
    return true;
  });

  return (
    <div className="d-page ws-page lx-compare">
      <header className="d-pagehead"><div><h1>Compare languages</h1><p>Words of two to four languages side by side by meaning, how alike they are, and which sounds regularly correspond: the groundwork for finding cognates and reconstructing ancestors.</p></div></header>
      {err && <p className="w-alert" role="alert">{err}</p>}
      <div className="lx-row lx-cmp-pick">
        {[0, 1, 2, 3].slice(0, Math.max(2, Math.min(4, ids.length + 1))).map(i => (
          <select key={i} className="w-select" value={ids[i] ?? ''} aria-label={`Language ${i + 1}`} onChange={e => { const n = [...ids]; if (e.target.value) n[i] = e.target.value; else n.splice(i, 1); setIds([...new Set(n.filter(Boolean))]); }}>
            <option value="">{i < 2 ? 'Choose a language' : 'Add a language (optional)'}</option>
            {(langs ?? []).map(l => <option key={l.id} value={l.id} disabled={ids.includes(l.id) && ids[i] !== l.id}>{l.name}{l.project_name ? ` · ${l.project_name}` : ''} ({l.entries})</option>)}
          </select>
        ))}
      </div>
      {langs && langs.length < 2 ? <Empty icon="languages" title="Comparison needs two languages"><p>Create another language, or open a project shared with you.</p></Empty> : ids.length < 2 ? <p className="lx-hint">Choose at least two languages.</p> : !ready ? <div className="lx-state" aria-busy="true"><span className="lx-spinner" aria-hidden />Loading dictionaries…</div> : (
        <>
          <section className="lx-block">
            <h2>How alike they are</h2>
            <p className="lx-hint">Among meanings both languages have a word for, the share whose words are at least half the same in sound (from IPA where present, otherwise spelling). Related languages typically score far above unrelated ones.</p>
            <div className="lx-cmp-pairs">{pairs.map(({ a, b, s }) => (
              <div key={`${a}-${b}`} className="lx-cmp-pair">
                <div className="lx-cmp-head"><b>{name(a)}</b><span aria-hidden>–</span><b>{name(b)}</b></div>
                <div className="lx-cmp-score"><span className="lx-cmp-big">{Math.round(s.ratio * 100)}%</span><span className="d-dim">{s.alike} of {s.shared} shared meanings</span></div>
                {s.correspondences.length > 0 && <>
                  <div className="lx-sub">Most frequent sound correspondences</div>
                  <ul className="lx-corr">{s.correspondences.slice(0, 12).map(([k, n]) => <li key={k}><span className="lx-ipa-big">{k}</span><em>{n}</em></li>)}</ul>
                </>}
              </div>
            ))}</div>
          </section>
          <section className="lx-block">
            <h2>Words by meaning <span className="d-dim">{shown.length.toLocaleString()}</span></h2>
            <div className="ws-tools">
              <div className="lx-search"><Icon name="search" /><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Filter meanings or words" aria-label="Filter" /></div>
              <div className="w-seg" role="group" aria-label="Show">
                <button type="button" aria-pressed={only === 'shared'} onClick={() => setOnly('shared')}>In two or more</button>
                <button type="button" aria-pressed={only === 'alike'} onClick={() => setOnly('alike')}>Similar words</button>
                <button type="button" aria-pressed={only === 'all'} onClick={() => setOnly('all')}>All</button>
              </div>
            </div>
            <div className="d-table-wrap lx-cmp-table">
              <table className="d-table">
                <thead><tr><th>Meaning</th>{ids.map((id, i) => <th key={id}>{name(i)}</th>)}{ids.length === 2 && <th className="num">Alike</th>}</tr></thead>
                <tbody>{shown.slice(0, 400).map(c => (
                  <tr key={c.key}>
                    <td>{c.key}</td>
                    {c.words.map((w, i) => <td key={i}>{w.length ? w.map(r => <Link key={r.id} href={`/l/${ids[i]}/entry/${r.id}`} className="lx-cmp-w"><b className="lx-serif">{r.h}</b>{r.i && <span className="lx-ipa">/{r.i}/</span>}</Link>) : <span className="d-dim">—</span>}</td>)}
                    {ids.length === 2 && <td className="num">{c.words[0][0] && c.words[1][0] ? `${Math.round(similarity(sounds(c.words[0][0]), sounds(c.words[1][0])) * 100)}%` : ''}</td>}
                  </tr>
                ))}</tbody>
              </table>
            </div>
            {shown.length > 400 && <p className="lx-hint">The first 400 are listed; filter to narrow down.</p>}
            <p className="lx-hint">Meanings are matched on each entry’s first definition or translation. To record a cognate, open both entries and add a “Cognate” or “Inherited from” relationship; the Etymology page then draws the family tree.</p>
          </section>
        </>
      )}
    </div>
  );
}
