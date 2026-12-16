'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import type { Dict } from '@/lib/lexicon/types';
import { SECTIONS, STATUSES, canAdmin, canEdit } from '@/lib/lexicon/types';
import { langPage } from '@/lib/lexicon/pages';
import { createClient } from '@/lib/supabase/client';
import { deletedEntries, publicSlug, publishDictionary, restoreChange, unpublishDictionary, updateLanguage } from '@/lib/lexicon/client';
import { Icon } from '@/components/icons';
import { useDict } from './DictProvider';
import { DefList } from './DefList';
import { Confirm, Empty, fmtDate, fmtTime, useToast } from './ui';

export function PageHead({ dict, title, children, lede }: { dict: Dict; title: string; children?: React.ReactNode; lede?: React.ReactNode }) {
  return (
    <header className="lx-head">
      <div className="lx-title"><h1>{title}<span className="lx-sub">{dict.language.name}</span></h1>{lede && <p className="lx-lede">{lede}</p>}</div>
      {children && <div className="lx-head-acts">{children}</div>}
    </header>
  );
}

export function WordClassesPage({ dict }: { dict: Dict }) {
  return (
    <div className="lx-page">
      <PageHead dict={dict} title="Word classes" lede="Your own classification of words, separate from parts of speech: semantic classes, noun classes, gender systems, anything the language needs. Give each a colour or symbol; the dictionary shows them and can be filtered by them." />
      <DefList dict={dict} kind="classes" editable={canEdit(dict.role)} noun="Word class" filterParam="class" />
      <p className="lx-hint">Assign classes in an entry’s Grammar section, inline in the dictionary table, or to many entries at once by selecting them.</p>
    </div>
  );
}

export function TagsPage({ dict }: { dict: Dict }) {
  return (
    <div className="lx-page">
      <PageHead dict={dict} title="Tags" lede="Free labels for organising entries: topics, sources, “needs revision”. An entry can have any number of tags." />
      <DefList dict={dict} kind="tags" editable={canEdit(dict.role)} noun="Tag" filterParam="tag" />
      <p className="lx-hint">Select entries in the dictionary to add or remove a tag on all of them at once.</p>
    </div>
  );
}

/* ── language settings ── */
const KINDS = ['Constructed language', 'A priori language', 'A posteriori language', 'Natural language', 'Proto-language', 'Reconstructed language', 'Historical stage', 'Daughter language', 'Dialect', 'Fictional language', 'Sign language', 'Auxiliary language', 'Engineered language', 'Experimental language', 'Creole', 'Mixed language'];
const LSTATUS = ['In development', 'Draft', 'Stable', 'Complete', 'On hold', 'Abandoned'];

export function SettingsPage({ dict }: { dict: Dict }) {
  const { update, langId, reload } = useDict();
  const router = useRouter();
  const toast = useToast();
  const L = dict.language, editable = canEdit(dict.role), admin = canAdmin(dict.role);
  const [form, setForm] = useState({ ...L });
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [langs, setLangs] = useState<{ id: string; name: string; project_id: string | null }[]>([]);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<'trash' | null>(null);
  useEffect(() => setForm({ ...L }), [L]);
  useEffect(() => {
    const sb = createClient();
    (async () => {
      const { data: { user } } = await sb.auth.getUser();
      if (!user) return;
      const [own, mem, ls] = await Promise.all([
        sb.from('projects').select('id, name').eq('owner_id', user.id).is('deleted_at', null).order('name'),
        sb.from('project_members').select('role, projects(id, name, deleted_at)').eq('user_id', user.id),
        sb.from('lx_languages').select('id, name, project_id').is('deleted_at', null).neq('id', langId).order('name'),
      ]);
      const shared = ((mem.data ?? []) as { role: string; projects: { id: string; name: string; deleted_at: string | null } | null }[]).filter(m => m.role !== 'viewer' && m.projects && !m.projects.deleted_at).map(m => m.projects!);
      setProjects([...(own.data ?? []), ...shared]);
      setLangs((ls.data ?? []) as typeof langs);
    })();
  }, [langId]);

  const put = (k: keyof typeof form, v: string | null) => setForm(f => ({ ...f, [k]: v }));
  const dirty = (['name', 'native_name', 'classification', 'description', 'family', 'parent_id', 'dialect', 'writing_system', 'phonology_summary', 'status', 'project_id'] as const).some(k => (form[k] ?? '') !== (L[k] ?? ''));
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) { toast({ kind: 'error', text: 'A language needs a name.' }); return; }
    setBusy(true);
    const patch: Record<string, unknown> = {};
    for (const k of ['name', 'native_name', 'classification', 'description', 'family', 'parent_id', 'dialect', 'writing_system', 'phonology_summary', 'status'] as const) patch[k] = typeof form[k] === 'string' ? (form[k] as string).trim() || null : form[k];
    if (!patch.status) patch.status = 'In development';
    if (admin && (form.project_id ?? null) !== (L.project_id ?? null)) patch.project_id = form.project_id || null;
    try {
      await updateLanguage(langId, patch);
      await reload(); router.refresh();
      toast({ kind: 'ok', text: 'Language details saved.' });
    } catch (x) { toast({ kind: 'error', text: (x as Error).message }); }
    setBusy(false);
  }
  const hidden = new Set(L.settings?.hidden_sections ?? []);
  async function toggleSection(k: string, on: boolean) {
    const n = new Set(hidden); if (on) n.delete(k); else n.add(k);
    const settings = { ...L.settings, hidden_sections: [...n] };
    try { await updateLanguage(langId, { settings }); update(d => ({ ...d, language: { ...d.language, settings } })); } catch (x) { toast({ kind: 'error', text: (x as Error).message }); }
  }
  async function archive(on: boolean) {
    try { await updateLanguage(langId, { archived_at: on ? new Date().toISOString() : null }); await reload(); router.refresh(); toast({ kind: 'ok', text: on ? 'Language archived. It stays complete and editable; find it under Languages → Archived.' : 'Language restored from the archive.' }); }
    catch (x) { toast({ kind: 'error', text: (x as Error).message }); }
  }
  const parentChoices = langs.filter(l => !L.project_id || l.project_id === L.project_id || l.project_id === null);

  return (
    <div className="lx-page lx-settings">
      <PageHead dict={dict} title="Language settings" lede="Details, parts of speech, custom fields, relationship types and the sections shown in each entry. Only the name is required." />
      <nav className="lx-toc" aria-label="On this page">
        <a href="#details">Details</a><a href="#pos">Parts of speech</a><a href="#fields">Custom fields</a><a href="#rels">Relationship types</a><a href="#sections">Entry sections</a><a href="#deleted">Deleted entries</a><a href="#sharing">Sharing and publishing</a>{admin && <a href="#danger">Archive or delete</a>}
      </nav>

      <section id="details" className="lx-block">
        <h2>Details</h2>
        <form onSubmit={save} className="lx-form">
          <fieldset disabled={!editable}>
            <div className="lx-grid2">
              <label className="w-label">Name<input className="w-input" value={form.name} onChange={e => put('name', e.target.value)} maxLength={120} required /></label>
              <label className="w-label">Native name <span>(endonym)</span><input className="w-input lx-serif" value={form.native_name ?? ''} onChange={e => put('native_name', e.target.value)} maxLength={120} /></label>
              <label className="w-label">Classification<input className="w-input" list="lx-kinds" value={form.classification ?? ''} onChange={e => put('classification', e.target.value)} maxLength={60} placeholder="e.g. constructed, proto-language, sign language" /></label>
              <label className="w-label">Status<input className="w-input" list="lx-lstatus" value={form.status ?? ''} onChange={e => put('status', e.target.value)} maxLength={40} /></label>
              <label className="w-label">Language family<input className="w-input" value={form.family ?? ''} onChange={e => put('family', e.target.value)} maxLength={120} /></label>
              <label className="w-label">Parent language
                <select className="w-select" value={form.parent_id ?? ''} onChange={e => put('parent_id', e.target.value || null)}>
                  <option value="">None</option>{parentChoices.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                  {L.parent_id && !parentChoices.some(l => l.id === L.parent_id) && <option value={L.parent_id}>{L.parent_name ?? 'Current parent'}</option>}
                </select>
              </label>
              <label className="w-label">Project
                <select className="w-select" value={form.project_id ?? ''} onChange={e => put('project_id', e.target.value || null)} disabled={!admin} title={admin ? undefined : 'Only the owner can move the language'}>
                  <option value="">Standalone (no project)</option>{projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  {L.project_id && !projects.some(p => p.id === L.project_id) && <option value={L.project_id}>{L.project_name ?? 'Current project'}</option>}
                </select>
              </label>
              <label className="w-label">Writing system<input className="w-input" value={form.writing_system ?? ''} onChange={e => put('writing_system', e.target.value)} maxLength={200} placeholder="Latin alphabet, an invented script, unwritten…" /></label>
            </div>
            <label className="w-label">Description<textarea className="w-input" rows={3} value={form.description ?? ''} onChange={e => put('description', e.target.value)} maxLength={20000} /></label>
            <label className="w-label">Dialect information<textarea className="w-input" rows={2} value={form.dialect ?? ''} onChange={e => put('dialect', e.target.value)} maxLength={4000} /></label>
            <label className="w-label">Phonological summary<textarea className="w-input mono" rows={4} value={form.phonology_summary ?? ''} onChange={e => put('phonology_summary', e.target.value)} maxLength={20000} /></label>
            <datalist id="lx-kinds">{KINDS.map(k => <option key={k} value={k} />)}</datalist>
            <datalist id="lx-lstatus">{LSTATUS.map(k => <option key={k} value={k} />)}</datalist>
            <p className="lx-meta-line">Created {fmtDate(L.created_at)} · Last changed {fmtTime(L.updated_at)}{L.source ? ' · Copied from a studio project' : ''}</p>
            {editable && <div className="lx-row"><button className="w-btn primary" disabled={!dirty || busy}>{busy ? 'Saving…' : 'Save details'}</button>{dirty && <span className="lx-dirty">Unsaved changes</span>}</div>}
          </fieldset>
        </form>
      </section>

      <section id="pos" className="lx-block"><h2>Parts of speech</h2><p className="lx-hint">Define exactly the categories this language has. They are separate from word classes.</p><DefList dict={dict} kind="pos" editable={editable} noun="Part of speech" filterParam="pos" /></section>
      <section id="fields" className="lx-block"><h2>Custom fields</h2><p className="lx-hint">Grammatical properties (gender, number, case, noun class, aspect…) or anything else entries should record. Choose where each appears in the entry editor; each can be a column in the dictionary table.</p><DefList dict={dict} kind="fields" editable={editable} noun="Field" /></section>
      <section id="rels" className="lx-block"><h2>Relationship types</h2><p className="lx-hint">Besides the built-in kinds (synonym, derived from, borrowed from, compound of…), add your own. A type with a different name from the other side is directional (“calque of” / “calqued as”).</p><DefList dict={dict} kind="reltypes" editable={editable} noun="Relationship type" /></section>

      <section id="sections" className="lx-block">
        <h2>Entry sections</h2>
        <p className="lx-hint">Hide the sections this language does not use. Hidden sections keep any data they have.</p>
        <ul className="lx-checks">
          {SECTIONS.map(s => <li key={s.key}><label><input type="checkbox" checked={!hidden.has(s.key)} disabled={!s.optional || !editable} onChange={e => toggleSection(s.key, e.target.checked)} />{s.label}{!s.optional && <small> always shown</small>}</label></li>)}
        </ul>
      </section>

      <DeletedEntries langId={langId} editable={editable} />
      <Sharing dict={dict} admin={admin} />

      {admin && (
        <section id="danger" className="lx-block lx-danger">
          <h2>Archive or delete</h2>
          <div className="lx-row">
            {L.archived_at ? <button type="button" className="w-btn" onClick={() => archive(false)}>Restore from the archive</button>
              : <button type="button" className="w-btn" onClick={() => archive(true)}><Icon name="archive" />Archive the language</button>}
            <button type="button" className="w-btn danger" onClick={() => setConfirm('trash')}><Icon name="trash" />Move to the Trash</button>
          </div>
          <p className="lx-hint">Archiving takes the language out of lists without changing it. The Trash keeps it, read-only, for 30 days.</p>
        </section>
      )}
      {confirm === 'trash' && <Confirm title={`Move “${L.name}” to the Trash?`} action="Move to the Trash" typed={L.name}
        body={<p>Its dictionary of <b>{dict.entries.length.toLocaleString()}</b> {dict.entries.length === 1 ? 'entry' : 'entries'} becomes read-only and is deleted for good after 30 days unless you restore it from the Trash.</p>}
        onConfirm={async () => { try { await updateLanguage(langId, { deleted_at: new Date().toISOString() }); router.push('/languages'); router.refresh(); } catch (x) { toast({ kind: 'error', text: (x as Error).message }); setConfirm(null); } }}
        onClose={() => setConfirm(null)} />}
    </div>
  );
}

function DeletedEntries({ langId, editable }: { langId: string; editable: boolean }) {
  const { reload } = useDict();
  const toast = useToast();
  const [list, setList] = useState<Awaited<ReturnType<typeof deletedEntries>> | null>(null);
  useEffect(() => { deletedEntries(langId).then(setList, () => setList([])); }, [langId]);
  return (
    <section id="deleted" className="lx-block">
      <h2>Deleted entries</h2>
      {list == null ? <p className="lx-hint">Loading…</p> : list.length === 0 ? <p className="lx-hint">No deleted entries.</p> : (
        <ul className="lx-deleted">
          {list.map(c => (
            <li key={c.id}><b className="lx-serif">{c.headword}</b><span className="d-dim">deleted {fmtTime(c.at)}</span>
              {editable && <button type="button" className="w-btn sm" onClick={async () => {
                try { await restoreChange(c.id); setList(l => (l ?? []).filter(x => x.id !== c.id)); await reload(); toast({ kind: 'ok', text: `Restored “${c.headword}”.` }); }
                catch (x) { toast({ kind: 'error', text: (x as Error).message }); }
              }}>Restore</button>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ── statistics, from the dictionary itself ── */
export function StatisticsPage({ dict }: { dict: Dict }) {
  const { langId } = useDict();
  const E = dict.entries, n = E.length;
  const s = useMemo(() => {
    const by = <K,>(key: (r: typeof E[number]) => K[]) => { const m = new Map<K, number>(); for (const r of E) for (const k of key(r)) m.set(k, (m.get(k) ?? 0) + 1); return m; };
    const month = (iso: string) => iso.slice(0, 7);
    const created = by(r => [month(r.ca)]), modified = by(r => [month(r.ua)]);
    const months = [...new Set([...created.keys(), ...modified.keys()])].sort();
    let run = 0; const growth = months.map(m => { run += created.get(m) ?? 0; return [m, run] as const; });
    return {
      pos: by(r => [r.p ?? '']), cls: by(r => [r.c ?? '']), tags: by(r => r.tg),
      noDef: E.filter(r => !r.d.length && !r.tr.length).length, noIpa: E.filter(r => !r.i).length,
      avgDefs: n ? E.reduce((a, r) => a + r.d.length, 0) / n : 0, created, modified, months, growth,
      status: by(r => [r.s]),
    };
  }, [E, n]);
  if (!n) return <div className="lx-page"><PageHead dict={dict} title="Statistics" /><Empty icon="stats" title="No entries yet"><p>Statistics appear once the dictionary has entries.</p></Empty></div>;
  const name = (m: Map<string, number>, list: { id: string; name: string }[]) => [...m.entries()].map(([k, v]) => ({ k, label: k ? list.find(x => x.id === k)?.name ?? '?' : 'None', v })).sort((a, b) => b.v - a.v);
  const pct = (v: number) => `${Math.round((v / n) * 100)}%`;
  return (
    <div className="lx-page lx-stats">
      <PageHead dict={dict} title="Statistics" lede="Counted from this dictionary as it is now." />
      <dl className="d-stats">
        <div><span className="d-statbox"><dt>Entries</dt><dd>{n.toLocaleString()}</dd><span className="d-stat-sub">{dict.pos.length} parts of speech</span></span></div>
        <div><Link href={`/l/${langId}/dictionary?missing=d`}><dt>Missing a definition</dt><dd>{s.noDef.toLocaleString()}</dd><span className="d-stat-sub">{pct(s.noDef)} of entries</span></Link></div>
        <div><Link href={`/l/${langId}/dictionary?missing=i`}><dt>Missing IPA</dt><dd>{s.noIpa.toLocaleString()}</dd><span className="d-stat-sub">{pct(s.noIpa)} of entries</span></Link></div>
        <div><span className="d-statbox"><dt>Definitions per entry</dt><dd>{s.avgDefs.toFixed(2)}</dd><span className="d-stat-sub">on average</span></span></div>
        <div><span className="d-statbox"><dt>Tags in use</dt><dd>{s.tags.size}</dd><span className="d-stat-sub">of {dict.tags.length}</span></span></div>
        <div><span className="d-statbox"><dt>Approved</dt><dd>{(s.status.get('approved') ?? 0).toLocaleString()}</dd><span className="d-stat-sub">{pct(s.status.get('approved') ?? 0)} of entries</span></span></div>
        <div><Link href={`/l/${langId}/etymology`}><dt>With an etymology</dt><dd>{dict.entries.filter(r => r.e).length.toLocaleString()}</dd><span className="d-stat-sub">{pct(dict.entries.filter(r => r.e).length)} of entries</span></Link></div>
        <div><span className="d-statbox"><dt>With relationships</dt><dd>{dict.entries.filter(r => r.r).length.toLocaleString()}</dd><span className="d-stat-sub">{pct(dict.entries.filter(r => r.r).length)} of entries</span></span></div>
        <div><Link href={`/l/${langId}/morphology`}><dt>Segmented into morphemes</dt><dd>{dict.entries.filter(r => (r.mo ?? []).length).length.toLocaleString()}</dd><span className="d-stat-sub">{(dict.morphemes ?? []).length} morphemes</span></Link></div>
        <div><Link href={`/l/${langId}/collections`}><dt>In a collection</dt><dd>{new Set((dict.collections ?? []).filter(c => c.kind === 'manual').flatMap(c => c.entries)).size.toLocaleString()}</dd><span className="d-stat-sub">{(dict.collections ?? []).length} collections</span></Link></div>
      </dl>
      <div className="lx-statgrid">
        <Bars title="By part of speech" rows={name(s.pos, dict.pos)} total={n} href={k => k ? `/l/${langId}/dictionary?pos=${k}` : null} />
        <Bars title="By word class" rows={name(s.cls, dict.classes)} total={n} href={k => k ? `/l/${langId}/dictionary?class=${k}` : null} />
        <Bars title="By tag" rows={name(s.tags, dict.tags)} total={n} href={k => `/l/${langId}/dictionary?tag=${k}`} empty="No tags used yet." />
        <Bars title="By status" rows={[...s.status.entries()].map(([k, v]) => ({ k, label: STATUSES.find(x => x.value === k)?.label ?? k, v })).sort((a, b) => b.v - a.v)} total={n} />
      </div>
      <section className="lx-block">
        <h2>Vocabulary growth</h2>
        <Growth months={s.months} created={s.created} modified={s.modified} growth={s.growth} />
      </section>
    </div>
  );
}
function Bars({ title, rows, total, href, empty }: { title: string; rows: { k: string; label: string; v: number }[]; total: number; href?: (k: string) => string | null; empty?: string }) {
  const max = Math.max(1, ...rows.map(r => r.v));
  return (
    <section className="lx-block lx-bars">
      <h2>{title}</h2>
      {rows.length === 0 ? <p className="lx-hint">{empty}</p> : (
        <table><tbody>{rows.slice(0, 14).map(r => {
          const h = href?.(r.k);
          return <tr key={r.k || '_'}><th scope="row">{h ? <Link href={h}>{r.label}</Link> : r.label}</th><td className="lx-bar"><i style={{ width: `${(r.v / max) * 100}%` }} /></td><td className="num">{r.v.toLocaleString()}</td><td className="num d-dim">{Math.round((r.v / total) * 100)}%</td></tr>;
        })}</tbody></table>
      )}
      {rows.length > 14 && <p className="lx-hint">and {rows.length - 14} more</p>}
    </section>
  );
}
function Growth({ months, created, modified, growth }: { months: string[]; created: Map<string, number>; modified: Map<string, number>; growth: readonly (readonly [string, number])[] }) {
  if (!months.length) return null;
  const W = 720, H = 180, P = 28, maxG = Math.max(1, ...growth.map(g => g[1])), maxB = Math.max(1, ...months.map(m => Math.max(created.get(m) ?? 0, modified.get(m) ?? 0)));
  const x = (i: number) => P + (months.length === 1 ? (W - 2 * P) / 2 : (i * (W - 2 * P)) / (months.length - 1));
  const bw = Math.max(2, Math.min(18, (W - 2 * P) / months.length / 2.5));
  const label = (m: string) => new Date(m + '-15').toLocaleDateString(undefined, { month: 'short', year: '2-digit' });
  return (
    <figure className="lx-growth">
      <svg viewBox={`0 0 ${W} ${H + 24}`} role="img" aria-label={`Entries over time: ${growth[growth.length - 1][1]} entries by ${label(months[months.length - 1])}`}>
        <line x1={P} x2={W - P} y1={H} y2={H} className="ax" />
        {months.map((m, i) => <g key={m}>
          <rect x={x(i) - bw} y={H - ((created.get(m) ?? 0) / maxB) * (H - 20)} width={bw} height={((created.get(m) ?? 0) / maxB) * (H - 20)} className="b1"><title>{label(m)}: {created.get(m) ?? 0} created</title></rect>
          <rect x={x(i)} y={H - ((modified.get(m) ?? 0) / maxB) * (H - 20)} width={bw} height={((modified.get(m) ?? 0) / maxB) * (H - 20)} className="b2"><title>{label(m)}: {modified.get(m) ?? 0} last modified</title></rect>
        </g>)}
        <polyline className="ln" points={growth.map(([, v], i) => `${x(i)},${H - (v / maxG) * (H - 20)}`).join(' ')} />
        {months.filter((_, i) => months.length <= 12 || i % Math.ceil(months.length / 12) === 0).map(m => { const i = months.indexOf(m); return <text key={m} x={x(i)} y={H + 16} textAnchor="middle">{label(m)}</text>; })}
      </svg>
      <figcaption><span className="k1" />created per month <span className="k2" />last modified per month <span className="k3" />total entries ({growth[growth.length - 1][1].toLocaleString()})</figcaption>
    </figure>
  );
}

/* ── pages of later phases: what they will do, and what already does part of it ── */
export function PlannedPage({ dict, slug }: { dict: Dict; slug: string }) {
  const p = langPage(slug);
  const [docs, setDocs] = useState<{ id: string; title: string; body: string }[] | null>(null);
  useEffect(() => {
    if (slug !== 'grammar') return;
    createClient().from('lx_grammar_docs').select('id, title, body').eq('language_id', dict.language.id).order('position').then(({ data }) => setDocs((data ?? []) as { id: string; title: string; body: string }[]));
  }, [slug, dict.language.id]);
  if (!p) return <div className="lx-state"><b>This page does not exist.</b></div>;
  return (
    <div className="lx-page">
      <PageHead dict={dict} title={p.label} />
      <div className="d-plannedbox" role="note"><Icon name="clock" /><p><b>Planned for phase {p.phase}.</b> {p.plan}</p></div>
      {slug === 'pronunciation' && dict.language.phonology_summary && <section className="lx-block"><h2>Phonological summary</h2><pre className="lx-pre">{dict.language.phonology_summary}</pre></section>}
      {slug === 'grammar' && (docs == null ? null : docs.length === 0 ? <p className="lx-hint">No grammar documents yet.</p> : (
        <section className="lx-block lx-docs">
          <h2>Grammar documents ({docs.length})</h2>
          {docs.map(d => <details key={d.id}><summary>{d.title}</summary><pre className="lx-pre">{d.body}</pre></details>)}
        </section>
      ))}
    </div>
  );
}

/* who can work on the language (through its project) and its public, read-only dictionary */
function Sharing({ dict, admin }: { dict: Dict; admin: boolean }) {
  const toast = useToast();
  const L = dict.language;
  const [pub, setPub] = useState<{ public_slug: string | null; published_at: string | null } | null | 'missing'>(null);
  const [slug, setSlug] = useState(L.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'my-language');
  const [busy, setBusy] = useState(false), [confirmOff, setConfirmOff] = useState(false);
  useEffect(() => { publicSlug(L.id).then(p => setPub(p ?? { public_slug: null, published_at: null }), () => setPub('missing')); }, [L.id]);
  const url = typeof window !== 'undefined' && pub && pub !== 'missing' && pub.public_slug ? `${window.location.origin}/explore/d/${pub.public_slug}` : null;
  async function publish() {
    setBusy(true);
    try { const s = await publishDictionary(L.id, slug); setPub({ public_slug: s, published_at: new Date().toISOString() }); toast({ kind: 'ok', text: 'Published. Anyone with the address can read it.' }); }
    catch (e) { toast({ kind: 'error', text: (e as Error).message }); }
    setBusy(false);
  }
  return (
    <section id="sharing" className="lx-block">
      <h2>Sharing and publishing</h2>
      <h3 className="lx-h3">People</h3>
      {L.project_id ? (
        <p className="lx-hint">This language belongs to <b>{L.project_name}</b>: everyone the project is shared with can open it, editors can change it and viewers can read and comment. <Link href={`/p/${L.project_id}/settings`}>Manage who has access</Link>.</p>
      ) : (
        <p className="lx-hint">Only you can open this language. To work on it with others, add it to a project from the <Link href="/languages">Languages</Link> page, then share the project.</p>
      )}
      <h3 className="lx-h3">Public dictionary</h3>
      {pub === null ? <p className="lx-hint">Loading…</p> : pub === 'missing' ? <p className="lx-hint">Publishing becomes available after <code>supabase/fix-10.sql</code> (or <code>fix-12.sql</code>) has been run.</p> : pub.public_slug ? (
        <>
          <p className="lx-hint">The dictionary is public and read-only at this address. It shows headwords, pronunciations, meanings, forms and inflection tables, examples and origins; notes, comments, history and recordings stay private.</p>
          <div className="lx-row"><a className="w-btn" href={`/explore/d/${pub.public_slug}`} target="_blank" rel="noreferrer"><Icon name="link" />Open</a>
            {url && <button type="button" className="w-btn" onClick={() => { void navigator.clipboard?.writeText(url); toast({ kind: 'ok', text: 'Address copied.' }); }}>Copy address</button>}
            {admin && <button type="button" className="w-btn danger" onClick={() => setConfirmOff(true)}>Withdraw</button>}</div>
          {url && <p className="lx-hint mono">{url}</p>}
        </>
      ) : admin ? (
        <form className="lx-row" onSubmit={e => { e.preventDefault(); void publish(); }}>
          <span className="d-dim">/explore/d/</span>
          <input className="w-input sm mono" value={slug} onChange={e => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 60))} aria-label="Public address" minLength={3} maxLength={60} />
          <button className="w-btn primary" disabled={busy || slug.length < 3}>Publish dictionary</button>
          <p className="lx-hint lx-full">Anyone with the address can read the dictionary (not change it), and it is listed on Explore. Deprecated entries, notes, comments and history are never shown. You can withdraw it at any time.</p>
        </form>
      ) : <p className="lx-hint">Not published. Only the owner can publish it.</p>}
      {confirmOff && <Confirm title="Withdraw the public dictionary?" action="Withdraw" onClose={() => setConfirmOff(false)}
        body={<p>The public address stops working and the dictionary leaves Explore. Nothing in the dictionary changes.</p>}
        onConfirm={async () => { try { await unpublishDictionary(L.id); setPub({ public_slug: null, published_at: null }); setConfirmOff(false); } catch (e) { toast({ kind: 'error', text: (e as Error).message }); } }} />}
    </section>
  );
}
