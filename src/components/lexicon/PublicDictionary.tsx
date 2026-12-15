'use client';
import { useMemo, useState } from 'react';
import { fold } from '@/lib/lexicon/query';

export interface PublicDict {
  language: { name: string; native_name: string | null; classification: string | null; description: string | null; family: string | null; writing_system: string | null; phonology_summary: string | null; published_at: string; slug: string };
  pos: { id: string; name: string; abbr: string | null }[];
  classes: { id: string; name: string }[];
  phonemes: { symbol: string; kind: string; grapheme: string | null }[];
  entries: { id: string; h: string; a: string[]; p: string | null; c: string | null; i: string | null; d: { d?: string; t?: string; g?: string }[]; x: { s?: string; t?: string }[]; f: { l?: string; f?: string }[]; e: string | null }[];
}

const PAGE = 100;

export function PublicDictionary({ d }: { d: PublicDict }) {
  const [q, setQ] = useState('');
  const [pos, setPos] = useState('');
  const [letter, setLetter] = useState('');
  const [n, setN] = useState(PAGE);
  const posBy = useMemo(() => new Map(d.pos.map(p => [p.id, p])), [d.pos]);
  const blobs = useMemo(() => d.entries.map(e => fold([e.h, ...e.a, e.i, ...e.d.flatMap(s => [s.d, s.t, s.g]), ...e.f.map(f => f.f)].filter(Boolean).join(' '), false)), [d.entries]);
  const letters = useMemo(() => [...new Set(d.entries.map(e => fold(Array.from(e.h.replace(/^[*-]/, ''))[0] ?? '', false)).filter(Boolean))].sort(), [d.entries]);
  const list = useMemo(() => {
    const t = fold(q.trim(), false);
    return d.entries.filter((e, i) => (!pos || e.p === pos) && (!letter || fold(Array.from(e.h.replace(/^[*-]/, ''))[0] ?? '', false) === letter) && (!t || blobs[i].includes(t)));
  }, [d.entries, blobs, q, pos, letter]);
  const L = d.language;
  return (
    <div className="lx-pub">
      <header className="lx-pubhead">
        <span className="lx-sub">Dictionary{L.classification ? ` · ${L.classification}` : ''}{L.family ? ` · ${L.family}` : ''}</span>
        <h1>{L.name}{L.native_name && <i className="lx-native"> {L.native_name}</i>}</h1>
        {L.description && <p className="lx-lede">{L.description}</p>}
        <p className="d-dim">{d.entries.length.toLocaleString()} entries · published {new Date(L.published_at).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}</p>
      </header>
      {(d.phonemes.length > 0 || L.writing_system) && (
        <details className="lx-help lx-pubsounds"><summary>Sounds and writing</summary>
          {L.writing_system && <p>{L.writing_system}</p>}
          {d.phonemes.length > 0 && <p className="lx-pubph">{d.phonemes.map(p => <span key={p.symbol}><b className="lx-ipa-big">/{p.symbol}/</b>{p.grapheme && <> ‹{p.grapheme}›</>}</span>)}</p>}
          {L.phonology_summary && <p>{L.phonology_summary}</p>}
        </details>
      )}
      <div className="ws-tools lx-pubtools">
        <div className="lx-search"><svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="m16 16 4.5 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
          <input type="search" value={q} onChange={e => { setQ(e.target.value); setN(PAGE); }} placeholder={`Search ${L.name} or English`} aria-label="Search the dictionary" /></div>
        {d.pos.length > 0 && <select className="w-select sm" value={pos} onChange={e => { setPos(e.target.value); setN(PAGE); }} aria-label="Part of speech"><option value="">All parts of speech</option>{d.pos.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}
      </div>
      {letters.length > 3 && <nav className="lx-publetters" aria-label="By first letter">
        <button type="button" aria-pressed={!letter} onClick={() => setLetter('')}>All</button>
        {letters.map(l => <button key={l} type="button" aria-pressed={letter === l} onClick={() => { setLetter(letter === l ? '' : l); setN(PAGE); }}>{l}</button>)}
      </nav>}
      <p className="d-dim lx-pubcount">{list.length.toLocaleString()} {list.length === 1 ? 'entry' : 'entries'}</p>
      <dl className="lx-publist">
        {list.slice(0, n).map(e => {
          const p = e.p ? posBy.get(e.p) : null;
          return (
            <div key={e.id} className="lx-pubentry" id={'e-' + e.id}>
              <dt><b className="lx-serif">{e.h}</b>{e.a.length > 0 && <span className="d-dim">, {e.a.join(', ')}</span>}{e.i && <span className="lx-ipa">/{e.i}/</span>}{p && <abbr title={p.name}>{p.abbr || p.name}</abbr>}</dt>
              <dd>
                {e.d.length > 1 ? <ol>{e.d.map((s, k) => <li key={k}>{s.d ?? s.t ?? s.g}{s.d && s.t && <span className="d-dim"> ‘{s.t}’</span>}</li>)}</ol> : e.d[0] ? <p>{e.d[0].d ?? e.d[0].t ?? e.d[0].g}{e.d[0].d && e.d[0].t && <span className="d-dim"> ‘{e.d[0].t}’</span>}</p> : null}
                {e.f.length > 0 && <p className="lx-pubforms">{e.f.map((f, k) => <span key={k}>{f.l && <small>{f.l} </small>}<i className="lx-serif">{f.f}</i></span>)}</p>}
                {e.x.map((x, k) => <p key={k} className="lx-pubex"><i className="lx-serif">{x.s}</i>{x.t && <> ‘{x.t}’</>}</p>)}
                {e.e && <p className="lx-pubety">From <span className="lx-serif">{e.e}</span></p>}
              </dd>
            </div>
          );
        })}
      </dl>
      {list.length > n && <div className="lx-pager"><button type="button" className="w-btn" onClick={() => setN(x => x + PAGE * 2)}>Show more</button></div>}
      <footer className="lx-pubfoot d-dim">Made with Glossopoeia.</footer>
    </div>
  );
}
