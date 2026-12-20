'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Icon } from '@/components/icons';
import { LangMark, LanguageList, ago } from '@/components/LanguageList';
import { StudioBanner, type OverviewData, type ProjectOpt, type StudioPending } from '@/components/lexicon/Workspace';
import { langHref } from '@/lib/lexicon/pages';
import type { DriveLang } from '@/lib/lexicon/workspace';
import type { LibProject } from '@/lib/library';

const day = (iso: string) => {
  const d = new Date(iso), t = new Date(); const y = new Date(t); y.setDate(t.getDate() - 1);
  if (d.toDateString() === t.toDateString()) return 'today';
  if (d.toDateString() === y.toDateString()) return 'yesterday';
  return 'on ' + d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};

/* Home: what you were working on, what you have, and where to go next.
   Continue working (the languages opened last), Starred, then a recent list of languages, projects or entries. */
export function Home({ langs, projects, options, starsReady, entries, pending }: {
  langs: DriveLang[]; projects: LibProject[]; options: ProjectOpt[]; starsReady: boolean;
  entries: OverviewData['recent_entries']; pending: StudioPending[];
}) {
  const live = langs.filter(l => !l.archived_at);
  const [tab, setTab] = useState<'languages' | 'projects' | 'entries'>('languages');
  useEffect(() => { try { const t = localStorage.getItem('gp.home.tab'); if (t === 'projects' || t === 'entries' || t === 'languages') setTab(t); } catch {} }, []);
  const pick = (t: typeof tab) => { setTab(t); try { localStorage.setItem('gp.home.tab', t); } catch {} };

  const opened = [...live].filter(l => l.opened_at).sort((a, b) => b.opened_at!.localeCompare(a.opened_at!));
  const cont = (opened.length ? opened : [...live].sort((a, b) => b.updated_at.localeCompare(a.updated_at))).slice(0, 4);
  const recentLangs = [...live].sort((a, b) => (b.opened_at ?? b.updated_at).localeCompare(a.opened_at ?? a.updated_at));
  const starredLangs = live.filter(l => l.starred);
  const starredProjects = projects.filter(p => p.starred && !p.archivedAt);
  const recentProjects = [...projects].filter(p => !p.archivedAt).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  if (!live.length && !projects.length) return (
    <div className="dv">
      <header className="dv-head"><h1>Home</h1></header>
      {pending.length > 0 && <StudioBanner pending={pending} />}
      <section className="dv-start" aria-labelledby="dv-start">
        <div className="dv-start-art" aria-hidden><span>γ</span></div>
        <h2 id="dv-start">Create your first language</h2>
        <p>Each language has its own dictionary, sounds, grammar and sound changes. Related languages can share a project.</p>
        <div className="dv-start-acts">
          <Link href="/new" className="w-btn primary"><Icon name="plus" />New language</Link>
          <Link href="/new?start=guided" className="w-btn"><Icon name="spark" />Guided set-up</Link>
          <Link href="/new?start=example" className="w-btn"><Icon name="library" />Open an example</Link>
        </div>
      </section>
    </div>
  );

  return (
    <div className="dv">
      <header className="dv-head"><h1>Home</h1></header>
      {pending.length > 0 && <StudioBanner pending={pending} />}

      {cont.length > 0 && (
        <section className="dv-sec" aria-labelledby="dv-cont">
          <h2 id="dv-cont" className="dv-h2">Continue working</h2>
          <ul className="dv-cont">{cont.map(l => (
            <li key={l.id}>
              <Link href={langHref(l.id)} className="dv-card">
                <LangMark name={l.name} />
                <span className="dv-card-txt">
                  <b className="lx-serif">{l.name}</b>
                  <small>{l.opened_at ? `You opened ${day(l.opened_at)}` : `Modified ${day(l.updated_at)}`}{l.project_name ? ` · ${l.project_name}` : ''}</small>
                </span>
              </Link>
            </li>
          ))}</ul>
        </section>
      )}

      {(starredLangs.length > 0 || starredProjects.length > 0) && (
        <section className="dv-sec" aria-labelledby="dv-star">
          <div className="dv-h2row"><h2 id="dv-star" className="dv-h2">Starred</h2><Link href="/starred" className="dv-more">View all</Link></div>
          <ul className="dv-chips">
            {starredProjects.slice(0, 6).map(p => <li key={p.id}><Link href={`/p/${p.id}`} className="dv-chip"><Icon name="folder" /><span>{p.name}</span></Link></li>)}
            {starredLangs.slice(0, 10).map(l => <li key={l.id}><Link href={langHref(l.id)} className="dv-chip"><LangMark name={l.name} /><span className="lx-serif">{l.name}</span></Link></li>)}
          </ul>
        </section>
      )}

      <section className="dv-sec" aria-labelledby="dv-recent">
        <div className="dv-h2row">
          <h2 id="dv-recent" className="dv-h2">Recent</h2>
          <div className="dv-tabs" role="tablist" aria-label="Recent">
            {(['languages', 'projects', 'entries'] as const).map(t => (
              <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => pick(t)}>{t[0].toUpperCase() + t.slice(1)}</button>
            ))}
          </div>
        </div>
        {tab === 'languages' && (
          <LanguageList langs={recentLangs} projects={options} starsReady={starsReady} mode="home" limit={8} toolbar={false}
            emptyText={<p>No languages yet. <Link href="/new">Create one</Link>.</p>} />
        )}
        {tab === 'projects' && (recentProjects.length ? (
          <div className="ll-table" role="table" aria-label="Recent projects">
            <div className="ll-row head" role="row"><span className="ll-ck" /><span>Name</span><span>Languages</span><span className="num">Entries</span><span>Last modified</span><span /></div>
            {recentProjects.slice(0, 8).map(p => (
              <Link key={p.id} href={`/p/${p.id}`} className="ll-row" role="row">
                <span className="ll-ck" />
                <span className="ll-c0"><span className="ll-name"><span className={'ll-mark folder' + (p.color ? ' c-' + p.color : '')} aria-hidden><Icon name="folder" /></span>
                  <span className="ll-nm"><span className="ll-title"><b>{p.name}</b></span><small className="ll-meta">{p.languages.length} {p.languages.length === 1 ? 'language' : 'languages'} · {ago(p.updatedAt)}</small></span></span></span>
                <span className="ll-c ll-ellip">{p.languages.slice(0, 4).join(', ') || <span className="d-dim">No languages yet</span>}</span>
                <span className="ll-c num">{p.words.toLocaleString()}</span>
                <span className="ll-c">{ago(p.updatedAt)}{!p.mine && <small className="d-dim"> · {p.ownerName}</small>}</span>
                <span className="ll-c" />
              </Link>
            ))}
            {recentProjects.length > 8 && <Link href="/projects" className="ll-all">See all {recentProjects.length} projects</Link>}
          </div>
        ) : <p className="ll-none">No projects yet. A project groups related languages, such as a family. <Link href="/new?what=family">Create one</Link>.</p>)}
        {tab === 'entries' && (entries.length ? (
          <div className="ll-table" role="table" aria-label="Recently edited entries">
            <div className="ll-row head" role="row"><span className="ll-ck" /><span>Entry</span><span>Language</span><span className="num" /><span>Edited</span><span /></div>
            {entries.slice(0, 12).map(e => (
              <Link key={e.id + e.at} href={`/l/${e.language_id}/entry/${e.id}`} className="ll-row" role="row">
                <span className="ll-ck" />
                <span className="ll-c0"><span className="ll-name"><span className="ll-mark entry" aria-hidden><Icon name="dictionary" /></span>
                  <span className="ll-nm"><span className="ll-title"><b className="lx-serif">{e.headword}</b></span><small className="ll-meta">{e.language_name} · {ago(e.at)}</small></span></span></span>
                <span className="ll-c">{e.language_name}</span><span className="ll-c" />
                <span className="ll-c">{ago(e.at)}</span><span className="ll-c" />
              </Link>
            ))}
          </div>
        ) : <p className="ll-none">Entries you add or edit appear here.</p>)}
      </section>
    </div>
  );
}
