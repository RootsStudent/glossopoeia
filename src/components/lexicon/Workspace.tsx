'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '@/components/icons';
import { createLanguage, deleteLanguageForever, insertDef, updateLanguage } from '@/lib/lexicon/client';
import { langHref, langPage } from '@/lib/lexicon/pages';
import { Confirm, Empty, Modal, fmtDate, fmtTime } from './ui';

/* Workspace pages built on the relational dictionary: Overview, Languages, a project's languages,
   copying studio projects, and deleted languages. Every number shown here comes from the database. */

export interface LangRow {
  id: string; name: string; native_name: string | null; description: string | null; family: string | null; parent_id: string | null; parent_name: string | null;
  status: string; project_id: string | null; project_name: string | null; owner_name: string | null; role: string | null; entries: number;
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

/* Overview: the way in. Choose a project, then a language in it; or a language that stands alone. */
export function Overview({ data, name, pending, projects, langs, options }: {
  data: OverviewData; name: string; pending: StudioPending[]; projects: OverviewProject[]; langs: LangRow[]; options: ProjectOpt[];
}) {
  const [creating, setCreating] = useState(false);
  const live = langs.filter(l => !l.archived_at && !l.deleted_at);
  const inProject = (id: string) => live.filter(l => l.project_id === id);
  const standalone = live.filter(l => !l.project_id).sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  const sorted = [...projects].sort((a, b) => {
    const la = inProject(a.id).reduce((m, l) => (l.updated_at > m ? l.updated_at : m), a.updatedAt);
    const lb = inProject(b.id).reduce((m, l) => (l.updated_at > m ? l.updated_at : m), b.updatedAt);
    return lb.localeCompare(la);
  });
  const empty = !projects.length && !standalone.length && !pending.length;
  return (
    <div className="d-page ws-page">
      <header className="d-pagehead">
        <div><h1>Overview</h1><p>Welcome{name ? `, ${name}` : ''}. Choose a project, then a language to work in.</p></div>
        <div className="lx-row">
          <Link href="/projects/new" className="w-btn"><Icon name="folder" />New project</Link>
          <button type="button" className="w-btn primary" onClick={() => setCreating(true)}><Icon name="plus" />New language</button>
        </div>
      </header>
      {pending.length > 0 && <StudioBanner pending={pending} />}

      {empty ? (
        <Empty icon="languages" title="Nothing here yet">
          <p>A project groups related languages, such as a family or a world; a language holds a dictionary, its sounds, grammar and sound changes.</p>
          <div className="lx-row" style={{ justifyContent: 'center' }}>
            <Link href="/projects/new?intent=language&start=tutorial" className="w-btn primary"><Icon name="spark" />Start with the guided set-up</Link>
            <button type="button" className="w-btn" onClick={() => setCreating(true)}><Icon name="plus" />Create a language</button>
          </div>
        </Empty>
      ) : (
        <div className="ov-cols">
          <div className="ov-main">
            <section aria-labelledby="ov-projects">
              <div className="ov-head"><h2 id="ov-projects">Projects</h2><span className="d-dim">{projects.length}</span><Link href="/projects" className="d-linkbtn">Folders, archive and trash</Link></div>
              {sorted.length ? (
                <ul className="ov-projects">{sorted.map(p => {
                  const ls = inProject(p.id);
                  return (
                    <li key={p.id} className={p.color ? 'c-' + p.color : ''}>
                      <Link href={`/p/${p.id}`} className="ov-pcard">
                        <b>{p.name}</b>
                        {p.description && <span className="ov-desc">{p.description}</span>}
                        <span className="ov-langs">{ls.length ? ls.slice(0, 4).map(l => <i key={l.id} className="lx-serif">{l.name}</i>) : <i className="d-dim">No languages yet</i>}{ls.length > 4 && <i className="d-dim">+{ls.length - 4}</i>}</span>
                        <span className="d-dim ov-meta">{ls.length} {ls.length === 1 ? 'language' : 'languages'} · {ls.reduce((n, l) => n + l.entries, 0).toLocaleString()} entries{!p.mine ? ' · shared with you' : ''}</span>
                      </Link>
                    </li>
                  );
                })}</ul>
              ) : <p className="lx-hint">No projects yet. <Link href="/projects/new">Create one</Link> to group related languages.</p>}
            </section>
            {standalone.length > 0 && (
              <section aria-labelledby="ov-alone">
                <div className="ov-head"><h2 id="ov-alone">Languages without a project</h2><span className="d-dim">{standalone.length}</span><Link href="/languages" className="d-linkbtn">All languages and archived ones</Link></div>
                <ul className="ws-list ov-alone">{standalone.map(l => (
                  <li key={l.id}><Link href={langHref(l.id)}><b className="lx-serif">{l.name}</b>{l.native_name && <i className="lx-native">{l.native_name}</i>}</Link>
                    <span>{l.entries.toLocaleString()} {l.entries === 1 ? 'entry' : 'entries'}</span><time dateTime={l.updated_at}>{ago(l.updated_at)}</time></li>
                ))}</ul>
              </section>
            )}
          </div>
          <aside className="ov-side" aria-label="Recent work">
            <section className="ws-card">
              <h2>Recently edited entries</h2>
              {data.recent_entries.length ? (
                <ul className="ws-list">{data.recent_entries.slice(0, 8).map(e => (
                  <li key={e.id}><Link href={`/l/${e.language_id}/entry/${e.id}`}><b className="lx-serif">{e.headword}</b></Link>
                    <span>{e.language_name} · {ACTION[e.action] ?? e.action}</span><time dateTime={e.at}>{ago(e.at)}</time></li>
                ))}</ul>
              ) : <p className="lx-hint">Entries you add or edit appear here.</p>}
            </section>
            <section className="ws-card">
              <h2>Activity</h2>
              {data.activity.length ? (
                <ol className="ws-act">{data.activity.slice(0, 10).map(a => (
                  <li key={a.id}>
                    <span>{a.mine ? 'You' : a.user_name ?? 'Someone'} {ACTION[a.action] ?? a.action} {a.entry_id && a.action !== 'delete' ? <Link className="lx-serif" href={`/l/${a.language_id}/entry/${a.entry_id}`}>{a.headword ?? 'an entry'}</Link> : <b>{a.headword ?? a.summary ?? 'entries'}</b>} <span className="d-dim">in {a.language_name}</span></span>
                    <time dateTime={a.at} title={fmtTime(a.at)}>{ago(a.at)}</time>
                  </li>
                ))}</ol>
              ) : <p className="lx-hint">Changes to your dictionaries are listed here.</p>}
            </section>
            <section className="ws-card ws-more">
              <h2>More</h2>
              <ul>
                <li><Link href="/languages"><Icon name="languages" />All languages</Link></li>
                <li><Link href="/sound-changes"><Icon name="soundchange" />Sound changer</Link></li>
                <li><Link href="/explore"><Icon name="compass" />Published work</Link></li>
                <li><Link href="/learn"><Icon name="cap" />Learning Center</Link></li>
                <li><Link href="/research"><Icon name="note" />Research notes</Link></li>
                <li><Link href="/docs"><Icon name="help" />Documentation</Link></li>
              </ul>
            </section>
          </aside>
        </div>
      )}
      {creating && <CreateLanguage projects={options} onClose={() => setCreating(false)} />}
    </div>
  );
}

/* ───────────────────────── creating a language ───────────────────────── */

const POS_STARTER = [['Noun', 'n.'], ['Verb', 'v.'], ['Adjective', 'adj.'], ['Adverb', 'adv.'], ['Pronoun', 'pron.'], ['Preposition', 'prep.'], ['Conjunction', 'conj.'], ['Particle', 'part.'], ['Interjection', 'interj.'], ['Numeral', 'num.']];
const CLASSES = ['Constructed', 'Natural', 'Proto-language', 'Reconstructed', 'Sign language', 'Experimental', 'Auxiliary'];

export function CreateLanguage({ projects, projectId, onClose }: { projects: ProjectOpt[]; projectId?: string; onClose: () => void }) {
  const router = useRouter();
  const [f, setF] = useState({ name: '', native_name: '', classification: 'Constructed', project_id: projectId ?? '', description: '', pos: true });
  const [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null);
  async function go(e: React.FormEvent) {
    e.preventDefault(); if (!f.name.trim()) return;
    setBusy(true); setErr(null);
    try {
      const { id } = await createLanguage({ name: f.name.trim(), native_name: f.native_name.trim() || null, classification: f.classification.trim() || null, project_id: f.project_id || null, description: f.description.trim() || null });
      if (f.pos) for (let i = 0; i < POS_STARTER.length; i++) await insertDef('lx_pos', { language_id: id, name: POS_STARTER[i][0], abbr: POS_STARTER[i][1], position: i });
      router.push(langHref(id)); router.refresh();
    } catch (x) { setErr((x as Error).message); setBusy(false); }
  }
  return (
    <Modal title="New language" onClose={onClose}>
      <form onSubmit={go} className="ws-form">
        <label className="w-label">Name<input className="w-input" autoFocus required maxLength={120} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder="e.g. Old Veshari" /></label>
        <label className="w-label">Name in the language <small>(optional)</small><input className="w-input lx-serif" maxLength={120} value={f.native_name} onChange={e => setF({ ...f, native_name: e.target.value })} /></label>
        <div className="lx-grid2">
          <label className="w-label">Kind<input className="w-input" list="ws-classes" maxLength={60} value={f.classification} onChange={e => setF({ ...f, classification: e.target.value })} /></label>
          {projects.length > 0 && !projectId && (
            <label className="w-label">Project<select className="w-select" value={f.project_id} onChange={e => setF({ ...f, project_id: e.target.value })}>
              <option value="">None (standalone)</option>{projects.filter(p => p.canEdit).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          )}
        </div>
        <datalist id="ws-classes">{CLASSES.map(c => <option key={c} value={c} />)}</datalist>
        <label className="w-label">Description <small>(optional)</small><textarea className="w-input" rows={3} maxLength={20000} value={f.description} onChange={e => setF({ ...f, description: e.target.value })} /></label>
        <label className="lx-check"><input type="checkbox" checked={f.pos} onChange={e => setF({ ...f, pos: e.target.checked })} />Start with common parts of speech (noun, verb, adjective…); you can change them later</label>
        {err && <p className="w-alert" role="alert">{err}</p>}
        <div className="lx-row ws-formacts"><button type="button" className="w-btn" onClick={onClose}>Cancel</button><button className="w-btn primary" disabled={busy || !f.name.trim()}>{busy ? 'Creating…' : 'Create language'}</button></div>
      </form>
    </Modal>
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
  const [creating, setCreating] = useState(sp.get('new') === '1');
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
        <button type="button" className="w-btn primary" onClick={() => setCreating(true)}><Icon name="plus" />New language</button>
      </header>
      {tool && !projectId && langs.length > 0 && <p className="ws-pick" role="status"><Icon name={tool.icon} />Choose a language to open <b>{tool.label}</b> in.</p>}
      {!projectId && pending.length > 0 && <StudioBanner pending={pending} />}
      {err && <p className="w-alert" role="alert">{err}</p>}
      {langs.length === 0 ? (
        <Empty icon="languages" title={projectId ? 'This project has no languages yet' : 'No languages yet'}>
          <p>{projectId ? 'Create a language here, or move one of your standalone languages into this project from the Languages page.' : 'Create a language to start its dictionary.'}</p>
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
      {creating && <CreateLanguage projects={projects} projectId={projectId} onClose={() => setCreating(false)} />}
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
