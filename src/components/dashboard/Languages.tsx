'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import type { DashLanguage } from '@/lib/dashboard/types';
import { Icon } from '@/components/icons';
import { Areas, ago, areasOf, langHref, useMounted } from './shared';

type Sort = 'recent' | 'name' | 'size';
const UNCLASSIFIED = '\u0000none';

/* The person's languages, from every project they own or belong to. Any language is welcome:
   nothing assumes a country, speakers, a script or a real-world family, and missing details are
   simply left out rather than shown as "unknown". */
export function LanguagesSection({ languages, limit, heading = true, searchable }: {
  languages: DashLanguage[]; limit?: number; heading?: boolean; searchable?: boolean;
}) {
  const mounted = useMounted();
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [sort, setSort] = useState<Sort>('recent');
  const [kind, setKind] = useState<string | null>(null);
  const [q, setQ] = useState('');
  useEffect(() => {
    try {
      const v = localStorage.getItem('gp.langs.view'); if (v === 'grid' || v === 'list') setView(v);
      const s = localStorage.getItem('gp.langs.sort'); if (s === 'recent' || s === 'name' || s === 'size') setSort(s);
    } catch {}
  }, []);
  const pickView = (v: 'grid' | 'list') => { setView(v); try { localStorage.setItem('gp.langs.view', v); } catch {} };
  const pickSort = (s: Sort) => { setSort(s); try { localStorage.setItem('gp.langs.sort', s); } catch {} };

  // filter chips: the classifications actually in use, most common first
  const kinds = useMemo(() => {
    const m = new Map<string, number>();
    languages.forEach(l => { const k = l.kind ?? UNCLASSIFIED; m.set(k, (m.get(k) ?? 0) + 1); });
    return [...m.entries()].sort((a, b) => (a[0] === UNCLASSIFIED ? 1 : b[0] === UNCLASSIFIED ? -1 : b[1] - a[1]));
  }, [languages]);
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = languages.filter(l => (kind == null || (l.kind ?? UNCLASSIFIED) === kind)
      && (!needle || [l.name, l.native, l.kind, l.family, l.script, l.projectName].some(x => x?.toLowerCase().includes(needle))));
    list.sort(sort === 'name' ? (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
      : sort === 'size' ? (a, b) => b.entries - a.entries : (a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.name.localeCompare(b.name));
    return list;
  }, [languages, kind, sort, q]);
  const visible = limit ? shown.slice(0, limit) : shown;

  return (
    <section className="d-sec d-langs" aria-labelledby="h-langs">
      {heading && (
        <div className="d-sec-h">
          <h2 id="h-langs">My languages <span className="d-count">{languages.length}</span></h2>
          {limit && languages.length > 0 && <Link href="/languages" className="d-more">View all<Icon name="arrow" /></Link>}
        </div>
      )}
      {languages.length > 0 && (
        <div className="d-toolbar">
          {searchable && (
            <label className="d-filter-q"><Icon name="search" /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Filter by name, family, script…" aria-label="Filter languages" /></label>
          )}
          {kinds.length > 1 && (
            <div className="d-chips" role="group" aria-label="Classification">
              <button type="button" aria-pressed={kind == null} onClick={() => setKind(null)}>All</button>
              {kinds.slice(0, searchable ? 12 : 5).map(([k, n]) => (
                <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(kind === k ? null : k)}>
                  {k === UNCLASSIFIED ? 'Unclassified' : k}<span>{n}</span>
                </button>
              ))}
            </div>
          )}
          <span className="d-sp" />
          <label className="d-sort"><span className="w-hide-sm">Sort</span>
            <select value={sort} onChange={e => pickSort(e.target.value as Sort)} aria-label="Sort languages">
              <option value="recent">Recently edited</option><option value="name">Name</option><option value="size">Largest lexicon</option>
            </select>
          </label>
          <div className="w-seg d-viewseg" role="group" aria-label="View">
            <button type="button" aria-pressed={view === 'grid'} onClick={() => pickView('grid')} title="Grid"><Icon name="grid" /><span className="w-sr">Grid</span></button>
            <button type="button" aria-pressed={view === 'list'} onClick={() => pickView('list')} title="List"><Icon name="list" /><span className="w-sr">List</span></button>
          </div>
        </div>
      )}
      {languages.length === 0 ? (
        <div className="d-empty">
          <Icon name="languages" />
          <div><b>No languages yet</b><p>Each project holds one or more languages. Create one, or start from the Examplish starter to see how everything fits together.</p></div>
          <Link href="/projects/new?intent=language" className="w-btn primary">Create a language</Link>
        </div>
      ) : shown.length === 0 ? (
        <p className="d-none">No language matches. <button type="button" className="d-linkbtn" onClick={() => { setKind(null); setQ(''); }}>Clear the filters</button></p>
      ) : view === 'grid' ? (
        <ul className="d-lgrid">
          {visible.map(l => {
            const meta = [l.kind, l.family ?? (l.parent ? `from ${l.parent}` : null), l.script].filter(Boolean);
            return (
              <li key={l.projectId + l.id} className="d-lcard">
                <a href={langHref(l)} className="d-lcard-a">
                  <span className="d-lname">{l.name}</span>
                  {l.native && <span className="d-lnative" lang="und">{l.native}</span>}
                  <span className={'d-lmeta' + (meta.length ? '' : ' none')}>{meta.length ? meta.join(' · ') : 'No classification yet'}</span>
                  <span className="d-lnums">
                    <span><b>{l.entries.toLocaleString()}</b> {l.entries === 1 ? 'entry' : 'entries'}</span>
                    <span><b>{l.rules}</b> {l.rules === 1 ? 'rule' : 'rules'}</span>
                    <span><b>{l.grammar}</b> grammar</span>
                  </span>
                  <span className="d-lfoot"><Areas areas={areasOf(l)} /><span className="d-lwhen">{mounted ? ago(l.updatedAt) : ''}</span></span>
                </a>
                <span className="d-lproj" title={'Project: ' + l.projectName}>{l.projectName}</span>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="d-table-wrap">
          <table className="d-table">
            <thead><tr><th>Language</th><th>Classification</th><th className="w-hide-md">Family</th><th className="w-hide-md">Script</th><th className="num">Entries</th><th className="num w-hide-sm">Rules</th><th className="w-hide-sm">Areas</th><th className="w-hide-sm">Edited</th></tr></thead>
            <tbody>
              {visible.map(l => (
                <tr key={l.projectId + l.id}>
                  <td><a href={langHref(l)} className="d-tname">{l.name}</a>{l.native && <span className="d-tnative">{l.native}</span>}<small>{l.projectName}</small></td>
                  <td className="d-dim">{l.kind ?? '—'}</td>
                  <td className="d-dim w-hide-md">{l.family ?? (l.parent ? `from ${l.parent}` : '—')}</td>
                  <td className="d-dim w-hide-md">{l.script ?? '—'}</td>
                  <td className="num">{l.entries.toLocaleString()}</td>
                  <td className="num w-hide-sm">{l.rules}</td>
                  <td className="w-hide-sm"><Areas areas={areasOf(l)} compact /></td>
                  <td className="d-dim w-hide-sm">{mounted ? ago(l.updatedAt) : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {limit && shown.length > limit && <Link href="/languages" className="d-showall">Show all {shown.length} languages</Link>}
    </section>
  );
}
