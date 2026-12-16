'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, useTransition } from 'react';
import type { DashboardData, DashLanguage } from '@/lib/dashboard/types';
import type { LibProject } from '@/lib/library';
import { describe } from '@/lib/dashboard/activity';
import { TOOLS, toolHref } from '@/lib/dashboard/tools';
import { liveStreak } from '@/lib/dashboard/summarize';
import { studioUrl } from '@/lib/studio';
import { archiveProject, renameProject, setStar } from '@/app/(app)/library-actions';
import { copyStarter } from '@/app/(app)/actions';
import { Icon } from '@/components/icons';
import { ActivityFeed } from './Activity';
import { LanguagesSection } from './Languages';
import { LearningPanel } from './Learning';
import { NotesPanel } from './Notes';
import { Areas, Dialog, Mark, Menu, ago, areasOf, langHref, useMounted, type Area } from './shared';

/* Home: the person's linguistic workspace. Work in progress first (continue, languages, tools),
   then what changed, notes and learning beside it, and discovery at the end. */
export function Dashboard({ data }: { data: DashboardData }) {
  const mounted = useMounted();
  const fresh = data.projects.length === 0;
  const recentProjects = useMemo(() => [...data.projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [data.projects]);
  const recentLangs = useMemo(() => [...data.languages].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [data.languages]);

  return (
    <div className="d-page">
      {data.sample && <p className="d-samplebar" role="note">Sample data: a demonstration of a workspace in use. Nothing here is saved.</p>}
      <Header data={data} mounted={mounted} latest={recentProjects[0]} />
      {data.invites.length > 0 && (
        <div className="d-invites" role="status">
          <Icon name="mail" />
          <span>{data.invites.length === 1 ? <><b>{data.invites[0].invitedBy}</b> invited you to <b>{data.invites[0].projectName}</b>.</> : <>You have <b>{data.invites.length}</b> invitations to projects.</>}</span>
          <Link href={'/invite/' + data.invites[0].token} className="w-btn">Review</Link>
        </div>
      )}
      {!fresh && <Stats data={data} mounted={mounted} />}
      <div className="d-cols">
        <div className="d-main">
          {fresh ? <Welcome data={data} /> : <ContinueWorking projects={recentProjects.slice(0, 4)} data={data} mounted={mounted} archiveReady={data.ready.archive} />}
          {!fresh && <LanguagesSection languages={data.languages} limit={6} />}
          {!fresh && !data.ready.summaries && data.projects.length > 6 && <p className="d-foot">Showing the languages of your six most recently edited projects. All of them appear once the latest database update is installed.</p>}
          <Tools langs={recentLangs} />
        </div>
        <aside className="d-rail" aria-label="Activity, notes and learning">
          {!fresh && <GettingStarted data={data} langs={recentLangs} compact />}
          <ActivityFeed items={data.activity} ready={data.ready.activity} />
          <NotesPanel notes={data.notes} ready={data.ready.notes} languages={recentLangs} />
          <LearningPanel learning={data.learning} />
        </aside>
      </div>
      <Discover data={data} />
    </div>
  );
}

/* ── greeting, date, context ── */
function Header({ data, mounted, latest }: { data: DashboardData; mounted: boolean; latest?: LibProject }) {
  const now = new Date();
  const part = now.getHours() < 5 ? 'Good evening' : now.getHours() < 12 ? 'Good morning' : now.getHours() < 18 ? 'Good afternoon' : 'Good evening';
  const last = data.activity.find(a => a.kind !== 'project.edit') ?? data.activity[0];
  let context: React.ReactNode;
  if (!data.projects.length) context = 'Your workspace for building, documenting and studying languages.';
  else if (last && last.kind !== 'project.edit') {
    const d = describe(last);
    context = <>Last change: {d.text.charAt(0).toLowerCase() + d.text.slice(1)}{last.langName ? <> in <b>{last.langName}</b></> : null}{mounted ? `, ${ago(last.at)}` : ''}.</>;
  } else context = <>{data.projects.length} {data.projects.length === 1 ? 'project' : 'projects'}, {data.languages.length} {data.languages.length === 1 ? 'language' : 'languages'}.{latest && mounted ? <> Last edited: <b>{latest.name}</b>, {ago(latest.updatedAt)}.</> : null}</>;
  return (
    <header className="d-head">
      <div>
        <h1>{mounted ? part : 'Welcome'}, {data.user.firstName}</h1>
        <p><time className="d-date" suppressHydrationWarning dateTime={now.toISOString().slice(0, 10)}>{mounted ? now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : ''}</time><span className="d-ctx">{context}</span></p>
      </div>
      {latest && (
        <a href={studioUrl(latest.id)} className="w-btn primary d-resume" title={'Open ' + latest.name}>
          <span>Continue in</span><b>{latest.name}</b><Icon name="arrow" />
        </a>
      )}
    </header>
  );
}

/* ── the numbers, each one a way in ── */
function Stats({ data, mounted }: { data: DashboardData; mounted: boolean }) {
  const L = data.languages;
  const entries = L.reduce((s, l) => s + l.entries, 0), rules = L.reduce((s, l) => s + l.rules, 0);
  const projectsWithLangs = new Set(L.map(l => l.projectId)).size;
  const month = Date.now() - 30 * 864e5;
  const active = data.projects.filter(p => new Date(p.updatedAt).getTime() > month).length;
  const week = Date.now() - 7 * 864e5;
  const added = data.ready.activity ? data.activity.filter(a => a.mine && (a.kind === 'entry.add' || a.kind === 'import.add') && new Date(a.at).getTime() > week).reduce((s, a) => s + a.n, 0) : null;
  const total = data.learning.courses.reduce((s, c) => s + c.lessons.length, 0);
  const done = data.learning.courses.reduce((s, c) => s + c.lessons.filter(l => l.best != null).length, 0);
  const streak = mounted ? liveStreak(data.learning.streak, data.learning.lastStudied) : 0;
  const last = data.activity[0];
  const cells: { k: string; v: React.ReactNode; sub: React.ReactNode; href: string }[] = [
    { k: 'Languages', v: L.length, sub: `in ${projectsWithLangs} ${projectsWithLangs === 1 ? 'project' : 'projects'}`, href: '/languages' },
    { k: 'Dictionary entries', v: entries.toLocaleString(), sub: added ? `+${added.toLocaleString()} this week` : 'across all languages', href: '/languages' },
    { k: 'Sound-change rules', v: rules.toLocaleString(), sub: `in ${L.filter(l => l.rules > 0).length} of ${L.length} languages`, href: '/tools/sound-changes' },
    { k: 'Active projects', v: <>{active}<small> / {data.projects.length}</small></>, sub: 'edited in the last 30 days', href: '/recent' },
    { k: 'Lessons done', v: total ? <>{done}<small> / {total}</small></> : '—', sub: total ? (streak ? `${streak} ${streak === 1 ? 'day' : 'days'} in a row` : 'no study today') : 'no lessons yet', href: '/learn' },
    { k: 'Last activity', v: mounted && last ? ago(last.at) : '—', sub: last ? last.projectName : 'nothing yet', href: '#h-activity' },
  ];
  return (
    <dl className="d-stats" aria-label="Overview">
      {cells.map(c => (
        <div key={c.k}><Link href={c.href}><dt>{c.k}</dt><dd>{c.v}</dd><span className="d-stat-sub">{c.sub}</span></Link></div>
      ))}
    </dl>
  );
}

/* ── continue working ── */
function projectAreas(langs: DashLanguage[]): Area[] {
  const keys = ['phon', 'lex', 'gram', 'morph', 'hist'];
  if (!langs.length) return areasOf({ phonology: false, entries: 0, grammar: 0, paradigms: 0, rules: 0 } as DashLanguage);
  const per = langs.map(areasOf);
  return keys.map((k, i) => {
    const on = per.filter(a => a[i].on).length;
    return { ...per[0][i], on: on > 0, detail: langs.length > 1 ? `${on} of ${langs.length} languages` : per[0][i].detail };
  });
}
function ContinueWorking({ projects, data, mounted, archiveReady }: { projects: LibProject[]; data: DashboardData; mounted: boolean; archiveReady: boolean }) {
  const router = useRouter();
  const [rename, setRename] = useState<LibProject | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [, start] = useTransition();
  useEffect(() => { if (!notice) return; const t = setTimeout(() => setNotice(null), 4000); return () => clearTimeout(t); }, [notice]);
  const run = (fn: () => Promise<unknown>, done?: string) => start(async () => {
    setError(null);
    try { await fn(); if (done) setNotice(done); router.refresh(); } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong.'); }
  });
  return (
    <section className="d-sec d-continue" aria-labelledby="h-continue">
      <div className="d-sec-h">
        <h2 id="h-continue">Continue working</h2>
        <span className="d-sp" />
        <Link href="/projects/new" className="w-btn sm"><Icon name="plus" />New project</Link>
        <Link href="/recent" className="d-more">All recent<Icon name="arrow" /></Link>
      </div>
      {error && <p role="alert" className="w-alert">{error}</p>}
      {notice && <p role="status" className="d-notice">{notice}</p>}
      <ol className="d-plist">
        {projects.map((p, i) => {
          const langs = data.languages.filter(l => l.projectId === p.id);
          const last = data.activity.find(a => a.projectId === p.id && a.kind !== 'project.edit');
          const lastD = last ? describe(last) : null;
          return (
            <li key={p.id} className={'d-prow' + (i === 0 ? ' first' : '')}>
              <Mark name={p.name} color={p.color} size="lg" />
              <div className="d-pmain">
                <div className="d-ptitle">
                  <a href={studioUrl(p.id)} className="d-pname">{p.name}</a>
                  {p.category && <span className="d-cat">{p.category}</span>}
                  {!p.mine && <span className="d-cat shared" title={'Owned by ' + p.ownerName}>Shared by {p.ownerName}</span>}
                </div>
                {p.description && <p className="d-pdesc">{p.description}</p>}
                <p className="d-pmeta">
                  {langs.length ? <span>{langs.slice(0, 3).map(l => l.name).join(', ')}{langs.length > 3 ? ` +${langs.length - 3}` : ''}</span> : p.languages.length ? <span>{p.languages.slice(0, 3).join(', ')}</span> : <span className="d-dim">No languages yet</span>}
                  {lastD && <span className="d-plast">{lastD.text}{lastD.quote.length ? <> <span className={lastD.area === 'sound' ? 'd-q mono' : 'd-q'}>{lastD.quote.slice(0, 2).join(', ')}</span></> : null}</span>}
                </p>
              </div>
              <div className="d-pside">
                <Areas areas={projectAreas(langs)} />
                <span className="d-dim d-pwhen">{mounted ? ago(p.updatedAt) : ''}</span>
              </div>
              <div className="d-pact">
                <a href={studioUrl(p.id)} className="w-btn primary sm">Continue</a>
                <button type="button" className={'w-icon star' + (p.starred ? ' on' : '')} aria-pressed={p.starred}
                  aria-label={p.starred ? `Remove ${p.name} from favorites` : `Add ${p.name} to favorites`} title={p.starred ? 'In favorites' : 'Add to favorites'}
                  onClick={() => run(() => setStar(p.id, !p.starred))}><Icon name="star" /></button>
                <Menu label={`More actions for ${p.name}`} items={[
                  { label: 'Open', icon: 'arrow', href: studioUrl(p.id) },
                  { label: 'Rename…', icon: 'edit', on: () => setRename(p), hidden: !p.mine },
                  { label: 'Project settings', icon: 'gear', href: `/p/${p.id}/settings` },
                  { label: 'Version history', icon: 'clock', href: `/p/${p.id}/history` },
                  { label: p.starred ? 'Remove from favorites' : 'Add to favorites', icon: 'star', on: () => run(() => setStar(p.id, !p.starred)) },
                  { label: 'Archive', icon: 'archive', hidden: !p.mine || !archiveReady, on: () => run(() => archiveProject(p.id, true), `Archived “${p.name}”. It is under Archived in the sidebar.`) },
                ]} />
              </div>
            </li>
          );
        })}
      </ol>
      {rename && <RenameDialog p={rename} onClose={() => setRename(null)} onSave={(name, description) => run(async () => { await renameProject(rename.id, { name, description, color: rename.color }); setRename(null); }, 'Saved')} />}
    </section>
  );
}

function RenameDialog({ p, onClose, onSave }: { p: LibProject; onClose: () => void; onSave: (name: string, description: string | null) => void }) {
  const [name, setName] = useState(p.name), [desc, setDesc] = useState(p.description ?? '');
  return (
    <Dialog title="Rename project" onClose={onClose}>
      <form onSubmit={e => { e.preventDefault(); if (name.trim()) onSave(name.trim(), desc.trim() || null); }} className="w-form">
        <label className="w-label">Name<input className="w-input" value={name} onChange={e => setName(e.target.value)} maxLength={200} required /></label>
        <label className="w-label">Description <span>(optional)</span><textarea className="w-input" rows={2} value={desc} onChange={e => setDesc(e.target.value)} /></label>
        <div className="w-dialog-acts"><button type="button" className="w-btn" onClick={onClose}>Cancel</button><button className="w-btn primary">Save</button></div>
      </form>
    </Dialog>
  );
}

/* ── language tools: open in the language you used last, or pick another ── */
function Tools({ langs }: { langs: DashLanguage[] }) {
  const cur = langs[0];
  return (
    <section className="d-sec d-tools" aria-labelledby="h-tools">
      <div className="d-sec-h"><h2 id="h-tools">Language tools</h2>{cur && <span className="d-hint">Opening in <b>{cur.name}</b></span>}</div>
      <ul className="d-tgrid">
        {TOOLS.map(t => (
          <li key={t.id} className="d-tool">
            <a href={cur ? toolHref(cur, t, studioUrl) : '/tools/' + t.id} className="d-tool-a">
              <span className={'d-tool-ic t-' + t.id}><Icon name={t.icon} /></span>
              <span className="d-tool-t"><b>{t.name}</b></span>
              <span className="d-tool-d">{t.description}</span>
            </a>
            {langs.length > 1 && (
              <Menu label={`Open ${t.name} in another language`} icon="chev" className="d-tool-more" items={[
                ...langs.slice(0, 8).map(l => ({ label: l.name + (langs.filter(x => x.name === l.name).length > 1 ? ` (${l.projectName})` : ''), href: toolHref(l, t, studioUrl) })),
                { label: 'All languages…', href: '/tools/' + t.id },
              ]} />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ── new accounts: what this is and how to begin ── */
function Welcome({ data }: { data: DashboardData }) {
  return (
    <section className="d-sec d-welcome" aria-labelledby="h-welcome">
      <h2 id="h-welcome">Start your first language</h2>
      <p className="d-lede">Glossopoeia keeps every part of a language connected: words know their roots and history, sound changes run over the whole lexicon, grammar sections link to the entries they describe, and daughter languages inherit from their parents.</p>
      <div className="d-starts">
        <Link href="/projects/new?intent=language" className="d-start primary">
          <Icon name="plus" /><b>Create a language</b><span>Start empty, or follow the guided set-up step by step.</span>
        </Link>
        <form action={copyStarter} className="d-start-f">
          <input type="hidden" name="starter" value="examplish" />
          <button className="d-start"><Icon name="languages" /><b>Start from Examplish</b><span>Your own copy of a small starter language that uses every tool.</span></button>
        </form>
        <Link href="/explore" className="d-start"><Icon name="compass" /><b>Explore published languages</b><span>See what others have built and copy any published project.</span></Link>
      </div>
      <dl className="d-caps">
        <div><dt><Icon name="dictionary" />Lexicon</dt><dd>Entries with roots, compounds, borrowings, custom fields and inflected forms.</dd></div>
        <div><dt><Icon name="soundchange" />Sound change</dt><dd>Changes written one per line, tried on any word, then used to derive a daughter language’s words.</dd></div>
        <div><dt><Icon name="grammar" />Grammar</dt><dd>A reference grammar with glossed examples, and inflection tables for every entry.</dd></div>
        <div><dt><Icon name="family" />Families</dt><dd>Daughter languages, borrowings and cognates, with each word traced through its history.</dd></div>
      </dl>
      <GettingStarted data={data} langs={[]} />
    </section>
  );
}

/* first steps, ticked off from the real content of the account */
function GettingStarted({ data, langs, compact }: { data: DashboardData; langs: DashLanguage[]; compact?: boolean }) {
  const [hidden, setHidden] = useState(true);
  useEffect(() => { try { setHidden(localStorage.getItem('gp.start.hidden') === '1'); } catch { setHidden(false); } }, []);
  const L = data.languages, cur = langs[0];
  const steps = [
    { done: L.length > 0, label: 'Create a language', href: '/projects/new?intent=language' },
    { done: L.some(l => l.phonology), label: 'Set up its sounds', href: cur ? langHref(cur, '#/phon') : '/tools/pronunciation' },
    { done: L.some(l => l.entries >= 10), label: 'Add ten words', href: cur ? langHref(cur, '#/dict') : '/tools/dictionary' },
    { done: L.some(l => l.rules > 0), label: 'Write a sound change', href: cur ? langHref(cur, '#/sc') : '/tools/sound-changes' },
    { done: L.some(l => l.grammar > 0), label: 'Start the grammar', href: cur ? langHref(cur, '#/grammar') : '/tools/grammar' },
    { done: data.notes.length > 0, label: 'Write a note', href: '#notes' },
  ];
  const n = steps.filter(s => s.done).length;
  if (compact && (hidden || n === steps.length)) return null;
  return (
    <section className={'d-sec d-steps' + (compact ? ' compact' : '')} aria-labelledby="h-steps">
      <div className="d-sec-h"><h2 id="h-steps">{compact ? 'Getting started' : 'Suggested first steps'}</h2><span className="d-dim">{n} of {steps.length}</span>
        {compact && <button type="button" className="w-icon sm" aria-label="Hide getting started" title="Hide" onClick={() => { setHidden(true); try { localStorage.setItem('gp.start.hidden', '1'); } catch {} }}><Icon name="close" /></button>}
      </div>
      <ol>
        {steps.map(s => (
          <li key={s.label} className={s.done ? 'done' : ''}>
            <span className="d-tick" aria-hidden>{s.done ? <Icon name="check" /> : null}</span>
            {s.done ? <span>{s.label}</span> : s.href.startsWith('/studio/') || s.href.startsWith('/l/') ? <a href={s.href}>{s.label}</a> : <Link href={s.href}>{s.label}</Link>}
            <span className="w-sr">{s.done ? ' (done)' : ''}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ── discovery: starters, published work, and what changed in Glossopoeia ── */
const CHANGES: { date: string; title: string; text: string }[] = [
  { date: '2026-12-15', title: 'Simpler sound changes', text: 'Write one change per line (p > b / V _ V), try any words step by step, and derive a daughter language. The full Lexurgy notation is there under Advanced.' },
  { date: '2026-12-15', title: 'Inflection tables', text: 'Declensions and conjugations on the Morphology page fill in every form of every entry; correct any form by hand.' },
  { date: '2026-12-15', title: 'Spelling to IPA, alphabetical order, quiz', text: 'Rules that write the IPA from spelling, your own letter order for sorting, and vocabulary practice.' },
  { date: '2026-12-14', title: 'Home dashboard', text: 'Continue where you left off, all your languages, activity, notes and lessons on one page.' },
  { date: '2026-12-14', title: 'Examplish starter', text: 'A small language that shows every tool, with a daughter language. Copy it from here.' },
  { date: '2026-12-12', title: 'Family graph', text: 'Descent, borrowing and your own relationship types on a draggable graph.' },
  { date: '2026-12-12', title: 'Lexicon data grid', text: 'Resizable, reorderable columns, custom-field columns and bulk editing, all undoable.' },
  { date: '2026-12-12', title: 'Trash and version history', text: 'Deleted projects stay for 30 days; earlier versions of a project can be restored.' },
];
function Discover({ data }: { data: DashboardData }) {
  const [tab, setTab] = useState<'starters' | 'community' | 'new'>('starters');
  const tabs = [['starters', 'Starter languages'], ['community', 'Published by the community'], ['new', 'What’s new']] as const;
  return (
    <section className="d-sec d-discover" aria-labelledby="h-discover">
      <div className="d-sec-h">
        <h2 id="h-discover">Discover</h2>
        <div className="d-tabs" role="tablist" aria-label="Discover">
          {tabs.map(([k, label]) => <button key={k} type="button" role="tab" id={'tab-' + k} aria-selected={tab === k} aria-controls="disc-panel" onClick={() => setTab(k)}>{label}</button>)}
        </div>
        <span className="d-sp" />
        <Link href="/explore" className="d-more">Explore<Icon name="arrow" /></Link>
      </div>
      <div id="disc-panel" role="tabpanel" aria-labelledby={'tab-' + tab}>
        {tab === 'starters' && (
          <ul className="d-dgrid">
            <li className="d-dcard">
              <span className="d-dkind">Starter · constructed</span>
              <b className="d-dname">Examplish</b>
              <p>A small language made to show how everything fits: 48 entries entered in Old Examplish, six dated sound changes, noun and verb tables, a grammar with glossed examples, three lessons and a daughter language.</p>
              <form action={copyStarter}><input type="hidden" name="starter" value="examplish" /><button className="w-btn">Make my copy</button></form>
            </li>
            <li className="d-dcard">
              <span className="d-dkind">Worked example · historical</span>
              <b className="d-dname">Latin to Italian</b>
              <p>Vulgar Latin becoming Italian through 26 attested sound changes in three stages: about 2,100 entries, loanwords from seven languages and 37 inflection tables.</p>
              <form action={copyStarter}><input type="hidden" name="starter" value="italian" /><button className="w-btn">Make my copy</button></form>
            </li>
            <li className="d-dcard note">
              <span className="d-dkind">About copies</span>
              <p>A copy is a new project that belongs to you. Changing it never affects the original or anyone else’s copy, and it can be deleted at any time.</p>
            </li>
          </ul>
        )}
        {tab === 'community' && (data.featured.length === 0 ? (
          <p className="d-quiet">Nothing has been published yet. Any project can be published from its sharing settings; published projects can be read and copied by anyone.</p>
        ) : (
          <ul className="d-dgrid">
            {data.featured.slice(0, 6).map(f => (
              <li key={f.id} className="d-dcard">
                <span className="d-dkind">{f.languages.length} {f.languages.length === 1 ? 'language' : 'languages'} · {f.words.toLocaleString()} entries</span>
                <Link href={'/explore/' + f.id} className="d-dname">{f.name}</Link>
                <p>{f.description || f.languages.slice(0, 4).join(', ')}</p>
                <span className="d-dim">by {f.ownerName}</span>
              </li>
            ))}
          </ul>
        ))}
        {tab === 'new' && (
          <ol className="d-changes">
            {CHANGES.map(c => <li key={c.title}><time dateTime={c.date}>{new Date(c.date + 'T12:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</time><b>{c.title}</b><span>{c.text}</span></li>)}
          </ol>
        )}
      </div>
    </section>
  );
}
