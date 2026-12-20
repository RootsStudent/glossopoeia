'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '@/components/icons';
import { deleteLanguageForever, updateLanguage } from '@/lib/lexicon/client';
import { langHref, langPage } from '@/lib/lexicon/pages';
import { Confirm, Empty, Modal, fmtDate, fmtTime } from './ui';

/* Workspace pages built on the relational dictionary: Overview, Languages, a project's languages,
   copying studio projects, and deleted languages. Every number shown here comes from the database. */

export interface LangRow {
  id: string; name: string; native_name: string | null; description: string | null; family: string | null; parent_id: string | null; parent_name: string | null;
  status: string; classification?: string | null; project_id: string | null; project_name: string | null; owner_name: string | null; role: string | null; entries: number;
  archived_at: string | null; deleted_at: string | null; created_at: string; updated_at: string; has_legacy: boolean;
}
export interface ProjectOpt { id: string; name: string; canEdit: boolean }
export interface StudioPending { id: string; name: string }
export interface OverviewData {
  languages: number; projects: number; entries: number;
  recent_languages: { id: string; name: string; native_name: string | null; project_name: string | null; entries: number; at: string }[];
  recent_projects: { id: string; name: string; description: string | null; languages: number; at: string }[];
  recent_entries: { id: string; headword: string; language_id: string; language_name: string; action: string; at: string }[];
  activity: { id: number; action: string; headword: string | null; summary: string | null; at: string; entry_id: string | null; language_id: string; language_name: string; user_name: string | null; mine: boolean }[];
}

const ACTION: Record<string, string> = { derive: 'derived', create: 'added', update: 'edited', delete: 'deleted', restore: 'restored', import: 'imported', bulk: 'edited', duplicate: 'duplicated' };
const isAdmin = (r: string | null) => r === 'owner' || r === 'project_owner';
const isEditor = (r: string | null) => isAdmin(r) || r === 'editor';
const ago = (iso: string) => {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now'; if (s < 3600) return `${Math.floor(s / 60)} min ago`; if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)} d ago`; return fmtDate(iso);
};

/* ───────────────────────── Overview ───────────────────────── */

export interface OverviewProject { id: string; name: string; description: string | null; color: string | null; updatedAt: string; mine: boolean }

/* Overview: where work resumes. The languages opened last, the projects, a searchable library of every language,
   and what changed recently. One Create action makes languages and projects alike. */
export function Overview({ data, name, pending, projects, langs }: {
  data: OverviewData; name: string; pending: StudioPending[]; projects: OverviewProject[]; langs: LangRow[]; options?: ProjectOpt[];
}) {
  const live = langs.filter(l => !l.archived_at && !l.deleted_at);
  const byId = new Map(live.map(l => [l.id, l]));
  const inProject = (id: string) => live.filter(l => l.project_id === id);
  const lastIn = (p: OverviewProject) => inProject(p.id).reduce((m, l) => (l.updated_at > m ? l.updated_at : m), p.updatedAt);
  const sortedProjects = [...projects].sort((a, b) => lastIn(b).localeCompare(lastIn(a)));
  // the languages opened last; before any were opened, the ones changed last
  const opened = data.recent_languages.filter(r => byId.has(r.id)).map(r => ({ l: byId.get(r.id)!, at: r.at }));
  const recent = (opened.length ? opened : [...live].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).map(l => ({ l, at: l.updated_at }))).slice(0, 6);
  const empty = !projects.length && !live.length && !pending.length;
  const [hello, setHello] = useState(name ? `Welcome back, ${name}` : 'Welcome back');
  useEffect(() => { const h = new Date().getHours(); setHello(`${h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'}${name ? `, ${name}` : ''}`); }, [name]);

  if (empty) return (
    <div className="d-page ws-page ov">
      <header className="ov-top"><div><h1>Overview</h1><p>{hello}.</p></div></header>
      <section className="ov-welcome" aria-labelledby="ov-w">
        <h2 id="ov-w">Start your first language</h2>
        <p>A language in Glossopoeia has a dictionary, its sounds and spelling, morphology, grammar and sound changes. Related languages can be grouped in a project, such as a family or a world.</p>
        <div className="ov-welcome-acts">
          <Link href="/new" className="ov-start primary"><Icon name="plus" /><b>Create a language</b><span>Name it and begin. Everything else can come later.</span></Link>
          <Link href="/new?start=guided" className="ov-start"><Icon name="spark" /><b>Guided set-up</b><span>Sounds, first words, an inflection table, grammar and a daughter language, step by step.</span></Link>
          <Link href="/new?what=family" className="ov-start"><Icon name="folder" /><b>A language family</b><span>A project with its proto-language, ready for daughter languages.</span></Link>
        </div>
        <p className="lx-hint">Or open a finished example from the <Link href="/new">Create</Link> page: Examplish, or Latin to Italian.</p>
      </section>
    </div>
  );

  return (
    <div className="d-page ws-page ov">
      <header className="ov-top">
        <div><h1>Overview</h1><p>{hello}.</p></div>
        <Link href="/new" className="w-btn primary"><Icon name="plus" />Create</Link>
      </header>
      {pending.length > 0 && <StudioBanner pending={pending} />}

      {recent.length > 0 && (
        <section className="ov-sec" aria-labelledby="ov-continue">
          <div className="ov-head"><h2 id="ov-continue">Continue working</h2></div>
          <ul className="ov-recent">{recent.map(({ l, at }) => (
            <li key={l.id}><Link href={langHref(l.id)} className="ov-tile">
              <span className="ov-tile-mark" aria-hidden>{l.name.trim()[0]?.toUpperCase()}</span>
              <span className="ov-tile-txt">
                <b className="lx-serif">{l.name}</b>
                <small>{l.project_name ?? 'No project'}</small>
                <small className="d-dim">{l.entries.toLocaleString()} {l.entries === 1 ? 'entry' : 'entries'} · {ago(at)}</small>
              </span>
            </Link></li>
          ))}</ul>
        </section>
      )}

      <div className="ov-cols">
        <div className="ov-main">
          <section className="ov-sec" aria-labelledby="ov-projects">
            <div className="ov-head"><h2 id="ov-projects">Projects</h2><span className="d-dim">{projects.length}</span>
              <Link href="/projects" className="d-linkbtn">All projects</Link>
              <Link href="/new?what=family" className="d-linkbtn ov-headact"><Icon name="plus" />New project</Link></div>
            {sortedProjects.length ? (
              <ul className="ov-plist">{sortedProjects.slice(0, 6).map(p => {
                const ls = inProject(p.id);
                return (
                  <li key={p.id}><Link href={`/p/${p.id}`} className={'ov-prow' + (p.color ? ' c-' + p.color : '')}>
                    <span className="ov-pdot" aria-hidden />
                    <span className="ov-ptxt"><b>{p.name}</b>
                      <span className="ov-plangs">{ls.length ? ls.slice(0, 5).map(l => l.name).join(' · ') + (ls.length > 5 ? ` · +${ls.length - 5}` : '') : 'No languages yet'}</span></span>
                    <span className="d-dim ov-pmeta">{ls.length} {ls.length === 1 ? 'language' : 'languages'}{!p.mine ? ' · shared' : ''}</span>
                  </Link></li>
                );
              })}</ul>
            ) : <p className="lx-hint">No projects yet. A project groups related languages, such as a family, and is shared as a whole. <Link href="/new?what=family">Create one</Link>.</p>}
            {sortedProjects.length > 6 && <Link href="/projects" className="d-linkbtn ov-more">All {projects.length} projects</Link>}
          </section>

          <LanguageLibrary langs={live} projects={projects} archived={langs.filter(l => l.archived_at && !l.deleted_at).length} />
        </div>

        <aside className="ov-side" aria-label="Recent work">
          <section className="ov-sec">
            <div className="ov-head"><h2>Recently edited entries</h2></div>
            {data.recent_entries.length ? (
              <ul className="ws-list">{data.recent_entries.slice(0, 8).map(e => (
                <li key={e.id}><Link href={`/l/${e.language_id}/entry/${e.id}`}><b className="lx-serif">{e.headword}</b></Link>
                  <span>{e.language_name} · {ACTION[e.action] ?? e.action}</span><time dateTime={e.at}>{ago(e.at)}</time></li>
              ))}</ul>
            ) : <p className="lx-hint">Entries you add or edit appear here.</p>}
          </section>
          <section className="ov-sec">
            <div className="ov-head"><h2>Activity</h2></div>
            {data.activity.length ? (
              <ol className="ws-act">{data.activity.slice(0, 10).map(a => (
                <li key={a.id}>
                  <span>{a.mine ? 'You' : a.user_name ?? 'Someone'} {ACTION[a.action] ?? a.action} {a.entry_id && a.action !== 'delete' ? <Link className="lx-serif" href={`/l/${a.language_id}/entry/${a.entry_id}`}>{a.headword ?? 'an entry'}</Link> : <b>{a.headword ?? a.summary ?? 'entries'}</b>} <span className="d-dim">in {a.language_name}</span></span>
                  <time dateTime={a.at} title={fmtTime(a.at)}>{ago(a.at)}</time>
                </li>
              ))}</ol>
            ) : <p className="lx-hint">Changes to your dictionaries, yours and your collaborators’, are listed here.</p>}
          </section>
        </aside>
      </div>
    </div>
  );
}

/* Every language at a glance: search, sort and filter by project, ten at a time. */
function LanguageLibrary({ langs, projects, archived }: { langs: LangRow[]; projects: OverviewProject[]; archived: number }) {
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<'recent' | 'name' | 'size'>('recent');
  const [proj, setProj] = useState('');
  const [all, setAll] = useState(false);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return langs.filter(l => (!proj || (proj === '-' ? !l.project_id : l.project_id === proj)) && (!t || [l.name, l.native_name, l.project_name, l.classification, l.family].some(x => (x ?? '').toLowerCase().includes(t))))
      .sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) : sort === 'size' ? b.entries - a.entries : b.updated_at.localeCompare(a.updated_at));
  }, [langs, q, sort, proj]);
  const shown = all ? list : list.slice(0, 10);
  return (
    <section className="ov-sec" aria-labelledby="ov-lib">
      <div className="ov-head"><h2 id="ov-lib">Your languages</h2><span className="d-dim">{langs.length}</span>
        <Link href="/languages" className="d-linkbtn">Manage languages</Link>
        <Link href="/new" className="d-linkbtn ov-headact"><Icon name="plus" />New language</Link></div>
      {langs.length > 0 && (
        <div className="ov-libtools">
          <div className="lx-search"><Icon name="search" /><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Find a language" aria-label="Find a language" /></div>
          {projects.length > 0 && <select className="w-select sm" value={proj} onChange={e => setProj(e.target.value)} aria-label="Project">
            <option value="">All projects</option><option value="-">No project</option>{projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>}
          <select className="w-select sm" value={sort} onChange={e => setSort(e.target.value as typeof sort)} aria-label="Sort">
            <option value="recent">Recently changed</option><option value="name">Name</option><option value="size">Most entries</option>
          </select>
        </div>
      )}
      {langs.length === 0 ? <p className="lx-hint">No languages yet. <Link href="/new">Create one</Link>.</p> : list.length === 0 ? <p className="lx-hint">No language matches.</p> : (
        <ul className="ov-lib">{shown.map(l => (
          <li key={l.id}><Link href={langHref(l.id)} className="ov-lrow">
            <span className="ov-lname"><b className="lx-serif">{l.name}</b>{l.native_name && <i className="lx-native">{l.native_name}</i>}</span>
            <span className="ov-lproj">{l.project_name ?? <span className="d-dim">No project</span>}</span>
            <span className="ov-lnum">{l.entries.toLocaleString()}<small> {l.entries === 1 ? 'entry' : 'entries'}</small></span>
            <time className="ov-ltime d-dim" dateTime={l.updated_at} title={fmtTime(l.updated_at)}>{ago(l.updated_at)}</time>
          </Link></li>
        ))}</ul>
      )}
      <div className="ov-libfoot">
        {list.length > 10 && <button type="button" className="d-linkbtn" onClick={() => setAll(a => !a)}>{all ? 'Show fewer' : `Show all ${list.length}`}</button>}
        {archived > 0 && <Link href="/languages" className="d-linkbtn">{archived} archived</Link>}
      </div>
    </section>
  );
}

/* ───────────────────────── copying studio projects ───────────────────────── */

export function StudioCopy({ projectId, label = 'Copy into the dictionary', auto, onDone }: { projectId: string; label?: string; auto?: boolean; onDone?: () => void }) {
  const router = useRouter();
  const [state, setState] = useState<{ busy: boolean; done?: boolean; n: number; total: number; err?: string; totals?: Record<string, number> }>({ busy: false, n: 0, total: 0 });
  const started = useRef(false);
  async function run() {
    setState({ busy: true, n: 0, total: 0 });
    const totals: Record<string, number> = { languages: 0, entries: 0, relations: 0, skipped: 0 };
    let from = 0;
    try {
      for (let guard = 0; guard < 500; guard++) {
        const res = await fetch('/api/lexicon/studio-copy', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ projectId, from }) });
        const j = await res.json().catch(() => ({ error: 'The server did not answer.' }));
        if (!res.ok || j.error) throw new Error(j.error ?? `Error ${res.status}`);
        for (const k of Object.keys(totals)) totals[k] += Number(j.totals?.[k]) || 0;
        from = j.next; setState({ busy: true, n: j.next, total: j.total, totals });
        if (j.done) break;
      }
      setState({ busy: false, done: true, n: from, total: from, totals });
      onDone?.(); router.refresh();
    } catch (e) { setState(s => ({ ...s, busy: false, err: `${(e as Error).message} Nothing is lost: trying again continues where it stopped.` })); }
  }
  useEffect(() => { if (auto && !started.current) { started.current = true; void run(); } }, [auto]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="ws-copy">
      {!state.done && <button type="button" className="w-btn primary" disabled={state.busy} onClick={run}><Icon name="import" />{state.busy ? `Copying… ${state.total ? Math.round((state.n / state.total) * 100) : 0}%` : state.err ? 'Try again' : label}</button>}
      {state.busy && <span className="lx-progress" role="progressbar" aria-valuemin={0} aria-valuemax={state.total || 1} aria-valuenow={state.n}><i style={{ width: `${state.total ? (state.n / state.total) * 100 : 3}%` }} /></span>}
      {state.done && state.totals && <span className="ws-copied" role="status"><Icon name="check" />Copied {state.totals.languages} {state.totals.languages === 1 ? 'language' : 'languages'}, {state.totals.entries.toLocaleString()} entries and {state.totals.relations.toLocaleString()} relationships{state.totals.skipped ? ` (${state.totals.skipped.toLocaleString()} already there)` : ''}.</span>}
      {state.err && <p className="w-alert" role="alert">{state.err}</p>}
    </div>
  );
}

function StudioBanner({ pending }: { pending: StudioPending[] }) {
  const [open, setOpen] = useState(pending.length <= 3);
  return (
    <section className="ws-banner" aria-label="Projects to copy">
      <div className="ws-banner-h">
        <Icon name="import" />
        <div><b>{pending.length === 1 ? 'One project' : `${pending.length} projects`} from the studio can be copied into the new dictionary</b>
          <p>Copying reads the project and creates its languages and entries as separate, searchable records. The original project stays exactly as it is, and you can keep opening it in the studio.</p></div>
        {pending.length > 3 && <button type="button" className="w-btn sm" onClick={() => setOpen(o => !o)}>{open ? 'Hide' : 'Show'}</button>}
      </div>
      {open && <ul className="ws-pending">{pending.map(p => <li key={p.id}><Link href={`/p/${p.id}`}>{p.name}</Link><StudioCopy projectId={p.id} label="Copy" /></li>)}</ul>}
    </section>
  );
}

/* ───────────────────────── Languages ───────────────────────── */

export function LanguagesManager({ langs, projects, pending, projectId, title = 'Languages' }: { langs: LangRow[]; projects: ProjectOpt[]; pending: StudioPending[]; projectId?: string; title?: string }) {
  const router = useRouter();
  const sp = useSearchParams();
  const [q, setQ] = useState(''), [proj, setProj] = useState(''), [show, setShow] = useState<'active' | 'archived'>('active');
  const [sort, setSort] = useState<{ k: 'name' | 'entries' | 'updated_at' | 'project_name'; d: 1 | -1 }>({ k: 'updated_at', d: -1 });
  const [moving, setMoving] = useState<LangRow | null>(null), [trashing, setTrashing] = useState<LangRow | null>(null);
  const [err, setErr] = useState<string | null>(null);
  // arriving from a tool chosen before a language: open that tool in the language picked here
  const tool = langPage(sp.get('open') ?? '');
  const open = (id: string) => langHref(id, tool?.slug ?? 'dictionary');

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return langs.filter(l => (show === 'active' ? !l.archived_at : !!l.archived_at) && (!proj || (proj === '-' ? !l.project_id : l.project_id === proj))
      && (!t || [l.name, l.native_name, l.family, l.project_name, l.description].some(x => (x ?? '').toLowerCase().includes(t))))
      .sort((a, b) => { const x = a[sort.k] ?? '', y = b[sort.k] ?? ''; return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))) * sort.d; });
  }, [langs, q, proj, show, sort]);
  const archived = langs.filter(l => l.archived_at).length;

  async function act(fn: () => Promise<unknown>) { setErr(null); try { await fn(); router.refresh(); } catch (e) { setErr((e as Error).message); } }
  const th = (k: typeof sort.k, label: string, num?: boolean, hide?: boolean) => (
    <th className={(num ? 'num' : '') + (hide ? ' ws-hs' : '')} aria-sort={sort.k === k ? (sort.d === 1 ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="ws-sort" onClick={() => setSort(s => ({ k, d: s.k === k ? (s.d === 1 ? -1 : 1) : k === 'name' || k === 'project_name' ? 1 : -1 }))}>{label}{sort.k === k && <span aria-hidden="true">{sort.d === 1 ? ' ▲' : ' ▼'}</span>}</button>
    </th>
  );

  return (
    <div className={projectId ? 'ws-sub' : 'd-page ws-page'}>
      <header className={projectId ? 'ws-subhead' : 'd-pagehead'}>
        <div>{projectId ? <h2>{title}</h2> : <h1>{title}</h1>}{!projectId && <p>Every language you own or can open through a project. Each one has its own dictionary.</p>}</div>
        <Link href={projectId ? `/new?project=${projectId}` : '/new'} className="w-btn primary"><Icon name="plus" />New language</Link>
      </header>
      {tool && !projectId && langs.length > 0 && <p className="ws-pick" role="status"><Icon name={tool.icon} />Choose a language to open <b>{tool.label}</b> in.</p>}
      {!projectId && pending.length > 0 && <StudioBanner pending={pending} />}
      {err && <p className="w-alert" role="alert">{err}</p>}
      {langs.length === 0 ? (
        <Empty icon="languages" title={projectId ? 'This project has no languages yet' : 'No languages yet'}>
          <p>{projectId ? 'Create a language here, or move one of your standalone languages into this project from the Languages page.' : 'Create a language to start its dictionary.'}</p>
          <Link href={projectId ? `/new?project=${projectId}` : '/new'} className="w-btn primary"><Icon name="plus" />New language</Link>
        </Empty>
      ) : (
        <>
          <div className="ws-tools">
            <div className="lx-search"><Icon name="search" /><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Filter languages" aria-label="Filter languages" /></div>
            {!projectId && projects.length > 0 && (
              <select className="w-select sm" value={proj} onChange={e => setProj(e.target.value)} aria-label="Project">
                <option value="">All projects</option><option value="-">Standalone</option>{projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            )}
            <div className="w-seg" role="group" aria-label="Show"><button type="button" aria-pressed={show === 'active'} onClick={() => setShow('active')}>Active</button><button type="button" aria-pressed={show === 'archived'} onClick={() => setShow('archived')}>Archived{archived ? ` (${archived})` : ''}</button></div>
          </div>
          <div className="d-table-wrap">
            <table className="d-table ws-langs">
              <thead><tr>{th('name', 'Language')}{!projectId && th('project_name', 'Project', false, true)}<th className="ws-hs">Status</th>{th('entries', 'Entries', true)}{th('updated_at', 'Updated', false, true)}<th><span className="w-sr">Actions</span></th></tr></thead>
              <tbody>
                {list.map(l => (
                  <tr key={l.id}>
                    <td><Link href={open(l.id)} className="ws-lname"><b className="lx-serif">{l.name}</b>{l.native_name && <i className="lx-native">{l.native_name}</i>}</Link>
                      <small className="d-dim">{[l.parent_name && `from ${l.parent_name}`, l.family, l.role && !isAdmin(l.role) ? (l.role === 'editor' ? 'you can edit' : 'view only') : null].filter(Boolean).join(' · ')}</small></td>
                    {!projectId && <td className="ws-hs">{l.project_id ? <Link href={`/p/${l.project_id}`}>{l.project_name}</Link> : <span className="d-dim">Standalone</span>}</td>}
                    <td className="ws-hs"><span className="lx-badge">{l.status}</span></td>
                    <td className="num">{l.entries.toLocaleString()}</td>
                    <td className="d-dim ws-hs" title={fmtTime(l.updated_at)}>{ago(l.updated_at)}</td>
                    <td className="ws-acts">
                      <Link href={open(l.id)} className="w-btn sm ws-hs">{tool?.label ?? 'Dictionary'}</Link>
                      {isEditor(l.role) && <Link href={langHref(l.id, 'settings')} className="w-icon" title="Settings" aria-label={`Settings for ${l.name}`}><Icon name="gear" /></Link>}
                      {isAdmin(l.role) && (
                        <details className="ws-menu">
                          <summary className="w-icon" aria-label={`More actions for ${l.name}`}><Icon name="more" /></summary>
                          <div className="w-menu">
                            <button type="button" onClick={() => setMoving(l)}>{l.project_id ? 'Move to another project…' : 'Add to a project…'}</button>
                            <button type="button" onClick={() => act(() => updateLanguage(l.id, { archived_at: l.archived_at ? null : new Date().toISOString() }))}>{l.archived_at ? 'Unarchive' : 'Archive'}</button>
                            <button type="button" className="danger" onClick={() => setTrashing(l)}>Move to Trash…</button>
                          </div>
                        </details>
                      )}
                    </td>
                  </tr>
                ))}
                {!list.length && <tr><td colSpan={6} className="d-dim">No languages match.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}
      {moving && <MoveLanguage lang={moving} projects={projects} onClose={() => setMoving(null)} onDone={() => { setMoving(null); router.refresh(); }} />}
      {trashing && (
        <Confirm title={`Move ${trashing.name} to the Trash?`} action="Move to Trash"
          body={<p>The language and its {trashing.entries.toLocaleString()} {trashing.entries === 1 ? 'entry' : 'entries'} stay in the Trash for 30 days, where you can restore them. {trashing.has_legacy ? 'The studio project it was copied from is not affected.' : ''}</p>}
          onConfirm={() => act(() => updateLanguage(trashing.id, { deleted_at: new Date().toISOString() })).then(() => setTrashing(null))} onClose={() => setTrashing(null)} />
      )}
    </div>
  );
}

function MoveLanguage({ lang, projects, onClose, onDone }: { lang: LangRow; projects: ProjectOpt[]; onClose: () => void; onDone: () => void }) {
  const [to, setTo] = useState(lang.project_id ?? ''), [err, setErr] = useState<string | null>(null), [busy, setBusy] = useState(false);
  return (
    <Modal title={`Project for ${lang.name}`} onClose={onClose}>
      <form className="ws-form" onSubmit={async e => { e.preventDefault(); setBusy(true); try { await updateLanguage(lang.id, { project_id: to || null }); onDone(); } catch (x) { setErr((x as Error).message); setBusy(false); } }}>
        <label className="w-label">Project<select className="w-select" value={to} onChange={e => setTo(e.target.value)} autoFocus>
          <option value="">None (standalone)</option>{projects.filter(p => p.canEdit || p.id === lang.project_id).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <p className="lx-hint">People who can open the project can open its languages: editors can edit them, viewers can read them. Moving a language does not change its entries.</p>
        {err && <p className="w-alert" role="alert">{err}</p>}
        <div className="lx-row ws-formacts"><button type="button" className="w-btn" onClick={onClose}>Cancel</button><button className="w-btn primary" disabled={busy || to === (lang.project_id ?? '')}>Save</button></div>
      </form>
    </Modal>
  );
}

/* ───────────────────────── deleted languages ───────────────────────── */

export function LanguageTrash({ langs }: { langs: LangRow[] }) {
  const router = useRouter();
  const [forever, setForever] = useState<LangRow | null>(null), [err, setErr] = useState<string | null>(null);
  if (!langs.length) return null;
  const left = (d: string) => Math.max(0, 30 - Math.floor((Date.now() - new Date(d).getTime()) / 86400000));
  return (
    <section className="ws-sub ws-trash">
      <header className="ws-subhead"><div><h2>Deleted languages</h2><p className="lx-hint">Restored languages come back with all their entries. After 30 days they are deleted for good.</p></div></header>
      {err && <p className="w-alert" role="alert">{err}</p>}
      <div className="d-table-wrap">
        <table className="d-table">
          <thead><tr><th>Language</th><th className="num">Entries</th><th>Deleted</th><th><span className="w-sr">Actions</span></th></tr></thead>
          <tbody>{langs.map(l => (
            <tr key={l.id}>
              <td><b className="lx-serif">{l.name}</b>{l.project_name && <small className="d-dim"> · {l.project_name}</small>}</td>
              <td className="num">{l.entries.toLocaleString()}</td>
              <td className="d-dim">{fmtDate(l.deleted_at)} · {left(l.deleted_at!)} days left</td>
              <td className="ws-acts">
                <button type="button" className="w-btn sm" onClick={async () => { try { await updateLanguage(l.id, { deleted_at: null }); router.refresh(); } catch (e) { setErr((e as Error).message); } }}>Restore</button>
                <button type="button" className="w-btn sm danger" onClick={() => setForever(l)}>Delete forever…</button>
              </td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      {forever && (
        <Confirm title={`Delete ${forever.name} forever?`} action="Delete forever" typed={forever.name}
          body={<p>This permanently deletes the language and its {forever.entries.toLocaleString()} entries, with their senses, examples, etymologies and relationships. It cannot be undone. Export the dictionary first if you might want it back.</p>}
          onConfirm={async () => { try { await deleteLanguageForever(forever.id); setForever(null); router.refresh(); } catch (e) { setErr((e as Error).message); setForever(null); } }} onClose={() => setForever(null)} />
      )}
    </section>
  );
}
