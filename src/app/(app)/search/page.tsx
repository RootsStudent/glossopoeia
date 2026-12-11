import Link from 'next/link';
import { requireUser } from '@/lib/supabase/server';
import { loadLibrary } from '@/lib/library';
import { studioUrl } from '@/lib/studio';

export const metadata = { title: 'Search' };

type Hit = { kind: 'language' | 'entry' | 'rule' | 'grammar'; project_id: string; project_name: string; lang_id: string; lang_name: string; item: string; label: string; detail: string };
const GROUPS: { kind: Hit['kind']; title: string }[] = [
  { kind: 'language', title: 'Languages' }, { kind: 'entry', title: 'Lexicon entries' }, { kind: 'rule', title: 'Sound-change rules' }, { kind: 'grammar', title: 'Grammar sections' },
];
const enc = encodeURIComponent;
function href(h: Hit) {
  const base = studioUrl(h.project_id);
  if (h.kind === 'language') return `${base}#/lang/${enc(h.lang_id)}`;
  if (h.kind === 'entry') return `${base}#/e/${enc(h.item)}`;
  if (h.kind === 'rule') return `${base}#/sc?lang=${enc(h.lang_id)}&rule=${enc(h.item)}`;
  return `${base}#/grammar?lang=${enc(h.lang_id)}&s=${enc(h.item)}`;
}

/* One search across everything you can open: projects, folders, languages, entries, rules and grammar. */
export default async function Search({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? '').trim().slice(0, 100);
  const { supabase, user } = await requireUser();
  const lib = await loadLibrary(supabase, user.id);
  const ql = q.toLowerCase();
  const projects = q ? lib.projects.filter(p => p.name.toLowerCase().includes(ql) || (p.description ?? '').toLowerCase().includes(ql)) : [];
  const folders = q ? lib.folders.filter(f => f.name.toLowerCase().includes(ql)) : [];
  let hits: Hit[] = [], contentReady = true;
  if (q.length >= 2) {
    const { data, error } = await supabase.rpc('search_my_content', { p_q: q, p_limit: 200 });
    if (error) contentReady = false; else hits = (data ?? []) as Hit[];
  }
  const total = projects.length + folders.length + hits.length;
  return (
    <div className="w-lib">
      <header className="w-pagehead"><nav className="w-crumbs"><h1>{q ? <>Results for “{q}”</> : 'Search'}</h1></nav>{q && <span className="w-count">{total} {total === 1 ? 'result' : 'results'}{total >= 200 ? ' (first 200 shown)' : ''}</span>}</header>
      <form action="/search" className="w-searchpage" role="search">
        <input name="q" defaultValue={q} className="w-input" placeholder="Search projects, languages, words, meanings, rules, grammar" aria-label="Search" autoFocus={!q} />
        <button className="w-btn primary">Search</button>
      </form>
      {!contentReady && <p className="w-note">Searching inside projects needs the latest database update. Projects and folders are searched by name.</p>}
      {q && total === 0 && <p className="w-empty">Nothing matches “{q}”. Try part of a word, a meaning, or a form without diacritics.</p>}
      {projects.length > 0 && (
        <section className="w-results"><h2>Projects</h2><ul>{projects.map(p => (
          <li key={p.id}><a href={studioUrl(p.id)}><b>{p.name}</b></a><small>{p.description ?? ''}{p.mine ? '' : ' · ' + p.ownerName}</small></li>
        ))}</ul></section>
      )}
      {folders.length > 0 && (
        <section className="w-results"><h2>Folders</h2><ul>{folders.map(f => (
          <li key={f.id}><Link href={`/projects?folder=${f.id}`}><b>{f.name}</b></Link></li>
        ))}</ul></section>
      )}
      {GROUPS.map(g => {
        const list = hits.filter(h => h.kind === g.kind);
        if (!list.length) return null;
        return (
          <section key={g.kind} className="w-results"><h2>{g.title} <span className="w-count">{list.length}</span></h2><ul>{list.map((h, i) => (
            <li key={i}>
              <a href={href(h)}>{h.kind === 'rule' ? <><span className="w-num">#{h.item}</span><code>{h.label}</code></> : <b className={h.kind === 'entry' ? 'w-ling' : undefined}>{h.kind === 'entry' ? '*' + h.label : h.label}</b>}</a>
              <small>{h.detail ? h.detail + ' · ' : ''}{h.kind === 'language' ? h.project_name : `${h.lang_name} · ${h.project_name}`}</small>
            </li>
          ))}</ul></section>
        );
      })}
    </div>
  );
}
