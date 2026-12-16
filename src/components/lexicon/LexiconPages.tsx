'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import type { Collection, Dict, Morpheme, MorphKind, MorphRule, Phoneme, Phonology, Row, RuleKind } from '@/lib/lexicon/types';
import { MORPH_KINDS, RULE_KINDS, canEdit } from '@/lib/lexicon/types';
import { apply, columns, defaultView, searchBlob, type Cond } from '@/lib/lexicon/query';
import { applyPattern, morphLabel } from '@/lib/lexicon/morph';
import { BACKNESS, CONSONANTS, HEIGHTS, MANNERS, OTHER_CONSONANTS, PLACES, VOWELS, ipaInfo, segmentIpa, studioInventory } from '@/lib/lexicon/ipa';
import { addToCollection, deleteDef, insertDef, legacyConfig, orderCollection, removeFromCollection, savePhonology, updateDef } from '@/lib/lexicon/client';
import { AlphabetOrder, InflectionTables, SpellingRules } from './PolyglotTools';
import { Icon } from '@/components/icons';
import { useDict } from './DictProvider';
import { PageHead } from './LangPages';
import { PhonoTools } from './AnalysisPages';
import { Confirm, Empty, useToast } from './ui';

const gloss = (r: Row) => r.d[0] ?? r.tr[0] ?? r.g[0] ?? '';

/* A text box that saves when it loses focus (or on Enter), and shows the stored value otherwise. */
function Txt({ value, onSave, className = 'w-input sm', placeholder, max = 200, disabled, label, area }: {
  value: string | null; onSave: (v: string | null) => Promise<void> | void; className?: string; placeholder?: string; max?: number; disabled?: boolean; label: string; area?: boolean;
}) {
  const [v, setV] = useState<string | null>(null);
  const cur = v ?? value ?? '';
  const commit = async () => { if (v == null) return; const t = v.trim(); setV(null); if (t !== (value ?? '')) await onSave(t || null); };
  const p = { className, value: cur, placeholder, maxLength: max, disabled, 'aria-label': label, onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV(e.target.value), onBlur: commit };
  return area ? <textarea rows={2} {...p} /> : <input {...p} onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setV(null); }} />;
}

/* ═════════════════════════ Collections ═════════════════════════ */

export function CollectionsPage({ dict }: { dict: Dict }) {
  const { langId, update } = useDict();
  const sp = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const editable = canEdit(dict.role);
  const list = dict.collections ?? [];
  const [sel, setSel] = useState<string | null>(sp.get('c') ?? list[0]?.id ?? null);
  const cur = list.find(c => c.id === sel) ?? null;
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const cols = useMemo(() => columns(dict), [dict]);
  const byId = useMemo(() => new Map(dict.entries.map(r => [r.id, r])), [dict.entries]);
  const blobs = useMemo(() => new Map(dict.entries.map(r => [r.id, searchBlob(r, dict, false)])), [dict]);
  const smartRows = (c: Collection) => {
    const f = c.filter ?? {};
    const accents = !!f.accents;
    const b = accents ? new Map(dict.entries.map(r => [r.id, searchBlob(r, dict, true)])) : blobs;
    return apply(dict.entries, b, { ...defaultView(), q: f.q ?? '', accents, filter: { join: f.join ?? 'and', conds: (f.conds ?? []) as Cond[] } }, cols);
  };
  const rowsOf = (c: Collection): Row[] => (c.kind === 'manual' ? c.entries.map(id => byId.get(id)).filter(Boolean) as Row[] : smartRows(c));
  const patch = (id: string, p: Partial<Collection>) => update(d => ({ ...d, collections: (d.collections ?? []).map(c => (c.id === id ? { ...c, ...p } : c)) }));
  const [delOpen, setDelOpen] = useState(false);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    try {
      const c = await insertDef<Collection>('lx_collections', { language_id: langId, name: name.trim(), description: desc.trim() || null, kind: 'manual', position: list.length });
      update(d => ({ ...d, collections: [...(d.collections ?? []), { ...c, entries: [] }] })); setSel(c.id); setName(''); setDesc('');
    } catch (x) { toast({ kind: 'error', text: (x as Error).message }); }
  }
  function toExport(c: Collection) {
    try { sessionStorage.setItem(`gp.export.${langId}`, JSON.stringify(rowsOf(c).map(r => r.id))); sessionStorage.setItem(`gp.export.${langId}.label`, c.name); } catch {}
    router.push(`/l/${langId}/export?scope=collection`);
  }

  return (
    <div className="lx-page lx-colls">
      <PageHead dict={dict} title="Collections" lede="Sets of entries: hand-picked lists in your own order, and smart collections that keep a search and filters and always show what matches. An entry can be in any number of collections." />
      <div className="lx-split">
        <aside className="lx-splitnav" aria-label="Collections">
          {list.length === 0 && <p className="lx-hint">No collections yet.</p>}
          <ul className="lx-navlist">{list.map(c => (
            <li key={c.id}><button type="button" aria-current={c.id === sel} onClick={() => setSel(c.id)}>
              <span><b>{c.name}</b>{c.description && <small>{c.description}</small>}</span>
              <span className="lx-navmeta"><span className={'lx-badge' + (c.kind === 'smart' ? ' s-review' : '')}>{c.kind === 'smart' ? 'Smart' : 'Hand-picked'}</span><em>{rowsOf(c).length.toLocaleString()}</em></span>
            </button></li>
          ))}</ul>
          {editable && (
            <form className="lx-col lx-newcoll" onSubmit={create}>
              <div className="lx-sub">New hand-picked collection</div>
              <input className="w-input sm" value={name} onChange={e => setName(e.target.value)} placeholder="Name, e.g. Basic vocabulary" maxLength={120} aria-label="Name" />
              <input className="w-input sm" value={desc} onChange={e => setDesc(e.target.value)} placeholder="Description (optional)" maxLength={4000} aria-label="Description" />
              <button className="w-btn sm primary" disabled={!name.trim()}><Icon name="plus" />Create</button>
              <p className="lx-hint">For a smart collection, search or filter the <Link href={`/l/${langId}/dictionary`}>dictionary</Link> and choose <b>Save as collection</b>.</p>
            </form>
          )}
        </aside>

        <section className="lx-splitmain">
          {!cur ? (
            <Empty icon="collection" title="Group entries the way you work">
              <p>Examples: basic vocabulary, food, animals, words needing revision. Hand-picked collections keep your order; smart ones update themselves.</p>
            </Empty>
          ) : (
            <CollectionDetail key={cur.id} dict={dict} c={cur} rows={rowsOf(cur)} editable={editable} patch={p => patch(cur.id, p)} onExport={() => toExport(cur)} onDelete={() => setDelOpen(true)} />
          )}
        </section>
      </div>
      {delOpen && cur && (
        <Confirm title={`Delete the collection “${cur.name}”?`} action="Delete collection" onClose={() => setDelOpen(false)}
          body={<p>Only the collection goes; its entries stay in the dictionary.</p>}
          onConfirm={async () => {
            try { await deleteDef('lx_collections', cur.id); update(d => ({ ...d, collections: (d.collections ?? []).filter(c => c.id !== cur.id) })); setSel(null); setDelOpen(false); }
            catch (x) { toast({ kind: 'error', text: (x as Error).message }); }
          }} />
      )}
    </div>
  );
}

function CollectionDetail({ dict, c, rows, editable, patch, onExport, onDelete }: { dict: Dict; c: Collection; rows: Row[]; editable: boolean; patch: (p: Partial<Collection>) => void; onExport: () => void; onDelete: () => void }) {
  const { langId } = useDict();
  const toast = useToast();
  const [q, setQ] = useState('');
  const pos = useMemo(() => new Map(dict.pos.map(p => [p.id, p])), [dict.pos]);
  const manual = c.kind === 'manual';
  const hits = manual && q.trim() ? dict.entries.filter(r => !c.entries.includes(r.id) && (r.h.toLowerCase().includes(q.trim().toLowerCase()) || gloss(r).toLowerCase().includes(q.trim().toLowerCase()))).slice(0, 8) : [];
  const save = async (p: Partial<Collection>) => { try { await updateDef('lx_collections', c.id, p); patch(p); } catch (e) { toast({ kind: 'error', text: (e as Error).message }); } };
  async function order(ids: string[]) { patch({ entries: ids }); try { await orderCollection(c.id, ids); } catch (e) { toast({ kind: 'error', text: (e as Error).message }); } }
  async function add(r: Row) {
    try { await addToCollection(c.id, [r.id], c.entries.length); patch({ entries: [...c.entries, r.id] }); setQ(''); } catch (e) { toast({ kind: 'error', text: (e as Error).message }); }
  }
  async function remove(id: string) {
    try { await removeFromCollection(c.id, [id]); patch({ entries: c.entries.filter(x => x !== id) }); } catch (e) { toast({ kind: 'error', text: (e as Error).message }); }
  }
  const move = (i: number, d: number) => { const a = [...c.entries]; const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; void order(a); };
  const conds = c.filter?.conds ?? [];
  return (
    <>
      <div className="lx-colhead">
        <div className="lx-col lx-grow">
          {editable ? <Txt className="w-input lx-colname" value={c.name} label="Collection name" max={120} onSave={v => (v ? save({ name: v }) : undefined)} /> : <h2>{c.name}</h2>}
          {editable ? <Txt className="w-input sm" value={c.description} label="Description" placeholder="Description" max={4000} onSave={v => save({ description: v })} /> : c.description && <p className="lx-hint">{c.description}</p>}
        </div>
        <div className="lx-row lx-colacts">
          <Link href={`/l/${langId}/dictionary?collection=${c.id}`} className="w-btn sm"><Icon name="table" />Open in dictionary</Link>
          <button type="button" className="w-btn sm" onClick={onExport} disabled={!rows.length}><Icon name="export" />Export</button>
          {editable && <button type="button" className="w-btn sm danger" onClick={onDelete}><Icon name="trash" />Delete</button>}
        </div>
      </div>
      {!manual && (
        <p className="lx-hint lx-smartnote">
          Smart collection: {c.filter?.q ? <>search “<b>{c.filter.q}</b>”</> : 'no search words'}{conds.length ? `, ${conds.length} ${conds.length === 1 ? 'filter' : 'filters'} (${c.filter?.join === 'or' ? 'any' : 'all'} must match)` : ''}.
          It updates as entries change. To change it, <Link href={`/l/${langId}/dictionary?collection=${c.id}`}>open it in the dictionary</Link>, adjust the search or filters and choose <b>Update “{c.name}”</b>.
        </p>
      )}
      {manual && editable && (
        <div className="lx-pick lx-coladd">
          <input className="w-input" value={q} onChange={e => setQ(e.target.value)} placeholder="Add an entry: type a headword or meaning" aria-label="Add an entry"
            onKeyDown={e => { if (e.key === 'Enter' && hits[0]) { e.preventDefault(); void add(hits[0]); } }} />
          {hits.length > 0 && <ul className="lx-pick-res">{hits.map(r => <li key={r.id}><button type="button" onClick={() => add(r)}><b>{r.h}</b><span>{gloss(r)}</span><small>{r.p ? pos.get(r.p)?.abbr ?? pos.get(r.p)?.name : ''}</small></button></li>)}</ul>}
        </div>
      )}
      {rows.length === 0 ? <p className="lx-hint">{manual ? 'Empty. Add entries above, from an entry’s Metadata section, or select several in the dictionary and choose Add to collection.' : 'No entries match right now.'}</p> : (
        <>
          <div className="lx-row lx-colbar"><span className="d-dim">{rows.length.toLocaleString()} {rows.length === 1 ? 'entry' : 'entries'}{manual ? ', in your order' : ', A to Z'}</span>
            {manual && editable && rows.length > 1 && <button type="button" className="d-linkbtn" onClick={() => order([...c.entries].sort((a, b) => (byH(dict, a)).localeCompare(byH(dict, b))))}>Sort A to Z</button>}
          </div>
          <ol className="lx-collist">{rows.slice(0, 500).map((r, i) => (
            <li key={r.id}>
              {manual && <span className="lx-num">{i + 1}</span>}
              <Link href={`/l/${langId}/entry/${r.id}`} className="lx-collink"><b className="lx-serif">{r.h}</b>{r.i && <span className="lx-ipa">/{r.i}/</span>}{r.p && <abbr>{pos.get(r.p)?.abbr ?? pos.get(r.p)?.name}</abbr>}<span>{gloss(r)}</span></Link>
              {manual && editable && <span className="lx-segacts">
                <button type="button" className="w-icon sm" aria-label={`Move ${r.h} up`} onClick={() => move(i, -1)} disabled={i === 0}><span aria-hidden>↑</span></button>
                <button type="button" className="w-icon sm" aria-label={`Move ${r.h} down`} onClick={() => move(i, 1)} disabled={i === rows.length - 1}><span aria-hidden>↓</span></button>
                <button type="button" className="w-icon sm" aria-label={`Remove ${r.h} from the collection`} onClick={() => remove(r.id)}><Icon name="close" /></button>
              </span>}
            </li>
          ))}</ol>
          {rows.length > 500 && <p className="lx-hint">The first 500 are listed; open it in the dictionary to see all.</p>}
        </>
      )}
    </>
  );
}
const byH = (d: Dict, id: string) => d.entries.find(r => r.id === id)?.h.toLowerCase() ?? '';

/* ═════════════════════════ Morphology ═════════════════════════ */

export function MorphologyPage({ dict }: { dict: Dict }) {
  const { langId, update } = useDict();
  const sp = useSearchParams();
  const toast = useToast();
  const editable = canEdit(dict.role);
  const [tab, setTab] = useState<'morphemes' | 'rules'>(sp.get('tab') === 'rules' ? 'rules' : 'morphemes');
  const morphemes = dict.morphemes ?? [], rules = dict.rules ?? [];
  const segmented = dict.entries.filter(r => (r.mo ?? []).length).length;
  const withForms = dict.entries.filter(r => r.fm).length;
  return (
    <div className="lx-page lx-morph">
      <PageHead dict={dict} title="Morphology" lede="Roots, stems and affixes, and the rules that build inflected and derived forms. Entries are segmented into morphemes, and rules fill in their forms, in each entry’s Morphology section." />
      <dl className="lx-checkstats">
        <div><dt>Morphemes</dt><dd>{morphemes.length.toLocaleString()}</dd></div>
        <div><dt>Rules</dt><dd>{rules.length.toLocaleString()}</dd></div>
        <div><dt>Segmented entries</dt><dd>{segmented.toLocaleString()}</dd></div>
        <div><dt>Entries with forms</dt><dd>{withForms.toLocaleString()}</dd></div>
      </dl>
      <InflectionTables dict={dict} />
      <div className="w-seg lx-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'morphemes'} aria-pressed={tab === 'morphemes'} onClick={() => setTab('morphemes')}>Morphemes</button>
        <button type="button" role="tab" aria-selected={tab === 'rules'} aria-pressed={tab === 'rules'} onClick={() => setTab('rules')}>Rules</button>
      </div>
      {tab === 'morphemes'
        ? <Morphemes dict={dict} editable={editable} langId={langId} update={update} toast={toast} />
        : <Rules dict={dict} editable={editable} update={update} toast={toast} />}
    </div>
  );
}

type Upd = ReturnType<typeof useDict>['update'];
type Toast = ReturnType<typeof useToast>;

function Morphemes({ dict, editable, langId, update, toast }: { dict: Dict; editable: boolean; langId: string; update: Upd; toast: Toast }) {
  const list = dict.morphemes ?? [];
  const [kind, setKind] = useState<MorphKind | ''>('');
  const [q, setQ] = useState('');
  const [nf, setNf] = useState(''), [nk, setNk] = useState<MorphKind>('root'), [ng, setNg] = useState('');
  const [del, setDel] = useState<Morpheme | null>(null);
  const shown = list.filter(m => (!kind || m.kind === kind) && (!q.trim() || (m.form + ' ' + (m.gloss ?? '') + ' ' + (m.meaning ?? '')).toLowerCase().includes(q.trim().toLowerCase())));
  const save = async (m: Morpheme, p: Partial<Morpheme>) => {
    try { await updateDef('lx_morphemes', m.id, p); update(d => ({ ...d, morphemes: (d.morphemes ?? []).map(x => (x.id === m.id ? { ...x, ...p } : x)) })); }
    catch (e) { toast({ kind: 'error', text: (e as Error).message }); }
  };
  async function add(e: React.FormEvent) {
    e.preventDefault();
    try {
      const m = await insertDef<Morpheme>('lx_morphemes', { language_id: dict.language.id, form: nf.trim(), kind: nk, gloss: ng.trim() || null, position: list.length });
      update(d => ({ ...d, morphemes: [...(d.morphemes ?? []), { ...m, uses: 0 }] })); setNf(''); setNg('');
    } catch (x) { toast({ kind: 'error', text: (x as Error).message }); }
  }
  const counts = new Map<string, number>(); for (const m of list) counts.set(m.kind, (counts.get(m.kind) ?? 0) + 1);
  return (
    <section className="lx-block">
      {editable && (
        <form className="lx-defnew" onSubmit={add}>
          <input className="w-input" value={nf} onChange={e => setNf(e.target.value)} placeholder="Form: ka, -en, ge-…-t" maxLength={120} aria-label="Form" />
          <select className="w-select" value={nk} onChange={e => setNk(e.target.value as MorphKind)} aria-label="Kind">{MORPH_KINDS.map(k => <option key={k.value} value={k.value}>{k.label}</option>)}</select>
          <input className="w-input" value={ng} onChange={e => setNg(e.target.value)} placeholder="Gloss: PL, PST, water" maxLength={120} aria-label="Gloss" />
          <button className="w-btn primary" disabled={!nf.trim()}><Icon name="plus" />Add</button>
        </form>
      )}
      {list.length === 0 ? (
        <Empty icon="morphology" title="No morphemes yet">
          <p>Add roots and affixes here, or while segmenting an entry in its Morphology section. Each morpheme shows how many entries use it.</p>
        </Empty>
      ) : (
        <>
          <div className="ws-tools">
            <div className="lx-search"><Icon name="search" /><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Filter morphemes" aria-label="Filter morphemes" /></div>
            <select className="w-select sm" value={kind} onChange={e => setKind(e.target.value as MorphKind | '')} aria-label="Kind">
              <option value="">All kinds ({list.length})</option>{MORPH_KINDS.filter(k => counts.get(k.value)).map(k => <option key={k.value} value={k.value}>{k.label} ({counts.get(k.value)})</option>)}
            </select>
          </div>
          <div className="d-table-wrap">
            <table className="d-table lx-deftable">
              <thead><tr><th>Form</th><th>Kind</th><th>Gloss</th><th>Meaning</th><th className="num">Entries</th><th className="w-sr">Actions</th></tr></thead>
              <tbody>{shown.map(m => (
                <tr key={m.id}>
                  <td className="lx-dname" data-l="Form">{editable ? <Txt className="w-input sm lx-serif" value={m.form} label={`Form of ${m.form}`} max={120} onSave={v => (v ? save(m, { form: v }) : undefined)} /> : <b className="lx-serif">{morphLabel(m.form, m.kind)}</b>}</td>
                  <td data-l="Kind"><select className="w-select sm" value={m.kind} disabled={!editable} onChange={e => save(m, { kind: e.target.value as MorphKind })} aria-label={`Kind of ${m.form}`}>{MORPH_KINDS.map(k => <option key={k.value} value={k.value}>{k.label}</option>)}</select></td>
                  <td data-l="Gloss">{editable ? <Txt value={m.gloss} label={`Gloss of ${m.form}`} max={120} placeholder="Gloss" onSave={v => save(m, { gloss: v })} /> : m.gloss}</td>
                  <td className="lx-dwide" data-l="Meaning">{editable ? <Txt value={m.meaning} label={`Meaning of ${m.form}`} max={1000} placeholder="Meaning or function" onSave={v => save(m, { meaning: v })} /> : m.meaning}</td>
                  <td className="num lx-dcount" data-l="Entries">{m.uses ? <Link href={`/l/${langId}/dictionary?morpheme=${m.id}`} title={`Show the ${m.uses} entries built with ${m.form}`}>{m.uses.toLocaleString()}</Link> : 0}</td>
                  <td className="lx-rowacts">{editable && <button type="button" className="w-icon sm" onClick={() => setDel(m)} aria-label={`Delete ${m.form}`}><Icon name="trash" /></button>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          {!shown.length && <p className="lx-hint">No morphemes match.</p>}
        </>
      )}
      {del && <Confirm title={`Delete the morpheme “${del.form}”?`} action="Delete morpheme" onClose={() => setDel(null)}
        body={<p>{del.uses ? `It is removed from the segmentation of ${del.uses} ${del.uses === 1 ? 'entry' : 'entries'}; the entries themselves stay.` : 'No entry uses it.'}</p>}
        onConfirm={async () => {
          try { await deleteDef('lx_morphemes', del.id); update(d => ({ ...d, morphemes: (d.morphemes ?? []).filter(x => x.id !== del.id), entries: d.entries.map(r => (r.mo?.includes(del.id) ? { ...r, mo: r.mo.filter(x => x !== del.id) } : r)) })); setDel(null); }
          catch (x) { toast({ kind: 'error', text: (x as Error).message }); }
        }} />}
    </section>
  );
}

function Rules({ dict, editable, update, toast }: { dict: Dict; editable: boolean; update: Upd; toast: Toast }) {
  const list = dict.rules ?? [];
  const [nn, setNn] = useState(''), [nk, setNk] = useState<RuleKind>('inflection'), [np, setNp] = useState(''), [pat, setPat] = useState('');
  const [del, setDel] = useState<MorphRule | null>(null);
  const save = async (r: MorphRule, p: Partial<MorphRule>) => {
    try { await updateDef('lx_morph_rules', r.id, p); update(d => ({ ...d, rules: (d.rules ?? []).map(x => (x.id === r.id ? { ...x, ...p } : x)) })); }
    catch (e) { toast({ kind: 'error', text: (e as Error).message }); }
  };
  async function add(e: React.FormEvent) {
    e.preventDefault();
    try {
      const r = await insertDef<MorphRule>('lx_morph_rules', { language_id: dict.language.id, name: nn.trim(), kind: nk, pos_id: np || null, pattern: pat.trim() || null, position: list.length });
      update(d => ({ ...d, rules: [...(d.rules ?? []), r] })); setNn(''); setPat('');
    } catch (x) { toast({ kind: 'error', text: (x as Error).message }); }
  }
  return (
    <section className="lx-block">
      <details className="lx-help">
        <summary>How patterns work</summary>
        <ul>
          <li><code>{'{stem}'}</code> is the headword: <code>{'{stem}en'}</code> makes <i>walken</i> from <i>walk</i>, <code>{'ge{stem}t'}</code> makes <i>gemacht</i>.</li>
          <li><code>{'{stem-1}'}</code>, <code>{'{stem-2}'}</code>… drop letters from the end: <code>{'{stem-1}ies'}</code> on <i>berry</i> gives <i>berries</i>.</li>
          <li><code>{'{first}'}</code> is the first syllable, for reduplication: <code>{'{first}{stem}'}</code> on <i>kala</i> gives <i>kakala</i>.</li>
          <li>A replacement after <code> / </code>: <code>{'{stem}s / a>e'}</code> changes the last <i>a</i> to <i>e</i>.</li>
          <li>Alternatives separated by <code> | </code>, with conditions: <code>{'if ends in y: {stem-1}ies | {stem}s'}</code>.</li>
        </ul>
        <p>Rules fill forms in when you choose <b>Fill from rules</b> in an entry; you can still edit each form.</p>
      </details>
      {editable && (
        <form className="lx-defnew" onSubmit={add}>
          <input className="w-input" value={nn} onChange={e => setNn(e.target.value)} placeholder="Name: plural, past tense, agent noun" maxLength={120} aria-label="Name" />
          <select className="w-select" value={nk} onChange={e => setNk(e.target.value as RuleKind)} aria-label="Kind">{RULE_KINDS.map(k => <option key={k.value} value={k.value}>{k.label}</option>)}</select>
          <select className="w-select" value={np} onChange={e => setNp(e.target.value)} aria-label="Part of speech"><option value="">Any part of speech</option>{dict.pos.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          <input className="w-input mono" value={pat} onChange={e => setPat(e.target.value)} placeholder="{stem}i" maxLength={300} aria-label="Pattern" />
          <button className="w-btn primary" disabled={!nn.trim()}><Icon name="plus" />Add rule</button>
        </form>
      )}
      {list.length === 0 ? (
        <Empty icon="morphology" title="No rules yet">
          <p>Describe each inflection or derivation once, with a pattern, and the dictionary can fill in the forms of every entry it applies to.</p>
        </Empty>
      ) : <div className="lx-rules">{list.map(r => <RuleCard key={r.id} r={r} dict={dict} editable={editable} save={p => save(r, p)} onDelete={() => setDel(r)} />)}</div>}
      {del && <Confirm title={`Delete the rule “${del.name}”?`} action="Delete rule" onClose={() => setDel(null)}
        body={<p>Forms already filled in from it stay in their entries.</p>}
        onConfirm={async () => {
          try { await deleteDef('lx_morph_rules', del.id); update(d => ({ ...d, rules: (d.rules ?? []).filter(x => x.id !== del.id) })); setDel(null); }
          catch (x) { toast({ kind: 'error', text: (x as Error).message }); }
        }} />}
    </section>
  );
}

function RuleCard({ r, dict, editable, save, onDelete }: { r: MorphRule; dict: Dict; editable: boolean; save: (p: Partial<MorphRule>) => Promise<void>; onDelete: () => void }) {
  const [pat, setPat] = useState(r.pattern ?? '');
  const sample = dict.entries.filter(e => !r.pos_id || e.p === r.pos_id).slice(0, 6);
  const covered = dict.entries.filter(e => !r.pos_id || e.p === r.pos_id).length;
  const first = applyPattern(pat, sample[0]?.h ?? 'stem');
  return (
    <article className="lx-rule">
      <div className="lx-rulehead">
        {editable ? <Txt className="w-input lx-rulename" value={r.name} label="Rule name" max={120} onSave={v => (v ? save({ name: v }) : undefined)} /> : <h3>{r.name}</h3>}
        <select className="w-select sm" value={r.kind} disabled={!editable} onChange={e => save({ kind: e.target.value as RuleKind })} aria-label="Kind">{RULE_KINDS.map(k => <option key={k.value} value={k.value}>{k.label}</option>)}</select>
        <select className="w-select sm" value={r.pos_id ?? ''} disabled={!editable} onChange={e => save({ pos_id: e.target.value || null })} aria-label="Part of speech"><option value="">Any part of speech</option>{dict.pos.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        {editable && <button type="button" className="w-icon sm" onClick={onDelete} aria-label={`Delete ${r.name}`}><Icon name="trash" /></button>}
      </div>
      <label className="w-label">Pattern
        <input className="w-input mono" value={pat} disabled={!editable} onChange={e => setPat(e.target.value)} onBlur={() => { if (pat.trim() !== (r.pattern ?? '')) void save({ pattern: pat.trim() || null }); }} placeholder="{stem}i" maxLength={300} />
      </label>
      {pat.trim() && first.error && <p className="lx-err">{first.error}</p>}
      {pat.trim() && !first.error && sample.length > 0 && (
        <div className="lx-preview-forms"><span className="d-dim">Applies to {covered.toLocaleString()} {covered === 1 ? 'entry' : 'entries'}, for example:</span>
          <ul>{sample.map(e => { const o = applyPattern(pat, e.h); return <li key={e.id}><span className="lx-serif">{e.h}</span><span aria-hidden>→</span><b className="lx-serif">{o.form ?? '—'}</b></li>; })}</ul>
        </div>
      )}
      <div className="lx-grid2">
        <label className="w-label">Description<Txt area className="w-input" value={r.description} label="Description" max={4000} disabled={!editable} placeholder="What it expresses, where it applies, exceptions" onSave={v => save({ description: v })} /></label>
        <label className="w-label">Examples<Txt area className="w-input lx-serif" value={r.examples} label="Examples" max={4000} disabled={!editable} placeholder="kana → kanai" onSave={v => save({ examples: v })} /></label>
      </div>
    </article>
  );
}

/* ═════════════════════════ Pronunciation ═════════════════════════ */

export function PronunciationPage({ dict }: { dict: Dict }) {
  const { langId, update } = useDict();
  const toast = useToast();
  const editable = canEdit(dict.role);
  const inv = dict.phonemes ?? [];
  const have = useMemo(() => new Map(inv.map(p => [p.symbol, p])), [inv]);
  const [picking, setPicking] = useState(inv.length === 0);
  const [busy, setBusy] = useState(false);
  const [custom, setCustom] = useState('');

  async function toggle(sym: string, kindHint?: 'consonant' | 'vowel' | 'other') {
    if (!editable || !sym) return;
    const p = have.get(sym);
    try {
      if (p) { await deleteDef('lx_phonemes', p.id); update(d => ({ ...d, phonemes: (d.phonemes ?? []).filter(x => x.id !== p.id) })); return; }
      const info = ipaInfo(sym);
      const row = { language_id: langId, symbol: sym, kind: info?.kind ?? kindHint ?? 'other', place: info?.place ?? null, manner: info?.manner ?? null, voiced: info?.voiced ?? null,
        height: info?.height ?? null, backness: info?.backness ?? null, rounded: info?.rounded ?? null, position: inv.length };
      const n = await insertDef<Phoneme>('lx_phonemes', row);
      update(d => ({ ...d, phonemes: [...(d.phonemes ?? []), n] }));
    } catch (e) { toast({ kind: 'error', text: (e as Error).message }); }
  }
  async function fromStudio() {
    setBusy(true);
    try {
      const r = await legacyConfig(langId);
      const cfg = (r?.legacy as { cfg?: { classes?: string; ipa?: string; syll?: string; stress?: string } } | null)?.cfg;
      const list = studioInventory(cfg).filter(x => !have.has(x.symbol));
      const added: Phoneme[] = [];
      for (const x of list) {
        const info = ipaInfo(x.symbol);
        added.push(await insertDef<Phoneme>('lx_phonemes', { language_id: langId, symbol: x.symbol, kind: info?.kind ?? x.kind, place: info?.place ?? null, manner: info?.manner ?? null,
          voiced: info?.voiced ?? null, height: info?.height ?? null, backness: info?.backness ?? null, rounded: info?.rounded ?? null, grapheme: x.grapheme, position: inv.length + added.length }));
      }
      const ph = dict.phonology;
      if (cfg && (!ph?.stress || !ph?.syllable) && (cfg.stress || cfg.syll)) {
        const patch = { stress: ph?.stress ?? (cfg.stress ? `Studio setting: ${cfg.stress}` : null), syllable: ph?.syllable ?? cfg.syll ?? null };
        await savePhonology(langId, patch);
        update(d => ({ ...d, phonology: { ...(d.phonology ?? { language_id: langId, phonotactics: null, tone: null, notes: null, updated_at: '' }), ...patch } as Phonology }));
      }
      update(d => ({ ...d, phonemes: [...(d.phonemes ?? []), ...added] }));
      toast({ kind: 'ok', text: added.length ? `Added ${added.length} phonemes from the studio’s sound classes.` : 'The studio’s sounds are already all here.' });
      if (added.length) setPicking(false);
    } catch (e) { toast({ kind: 'error', text: (e as Error).message }); }
    setBusy(false);
  }

  const cons = inv.filter(p => p.kind === 'consonant'), vows = inv.filter(p => p.kind === 'vowel');
  const show = (s: string) => picking || have.has(s);
  const placeCols = PLACES.filter(p => MANNERS.some(m => CONSONANTS[m]?.[p]?.some(s => s && show(s))));
  const mannerRows = MANNERS.filter(m => placeCols.some(p => CONSONANTS[m]?.[p]?.some(s => s && show(s))));
  const extraCons = OTHER_CONSONANTS.filter(o => show(o.symbol));
  const chartSyms = new Set([...MANNERS.flatMap(m => PLACES.flatMap(p => CONSONANTS[m]?.[p] ?? [])), ...OTHER_CONSONANTS.map(o => o.symbol), ...HEIGHTS.flatMap(h => BACKNESS.flatMap(b => VOWELS[h]?.[b] ?? []))]);
  const offChart = inv.filter(p => !chartSyms.has(p.symbol));
  const Cell = ({ s, kind }: { s: string; kind: 'consonant' | 'vowel' }) => !s || !show(s) ? <span className="lx-ph empty" /> : (
    <button type="button" className={'lx-ph' + (have.has(s) ? ' on' : '')} disabled={!editable || !picking} aria-pressed={have.has(s)} title={ipaInfo(s)?.label ?? s} onClick={() => toggle(s, kind)}>{s}</button>
  );

  return (
    <div className="lx-page lx-pron">
      <PageHead dict={dict} title="Pronunciation" lede="The language’s sounds, how they are written, and how they combine: syllables, phonotactics, stress and tone. Entries keep their own IPA; the check below compares them with this inventory.">
        {editable && <button type="button" className={'w-btn' + (picking ? ' primary' : '')} onClick={() => setPicking(p => !p)}><Icon name={picking ? 'check' : 'edit'} />{picking ? 'Done choosing' : 'Edit inventory'}</button>}
      </PageHead>
      {editable && inv.length === 0 && dict.language.has_legacy && (
        <div className="ws-banner"><div className="ws-banner-h"><Icon name="import" /><div><b>This language came from a studio project</b><p>Its consonants and vowels can be read from the studio’s sound classes and spelling.</p></div>
          <button type="button" className="w-btn sm primary" onClick={fromStudio} disabled={busy}>{busy ? 'Reading…' : 'Use the studio’s sounds'}</button></div></div>
      )}
      {picking && editable && <p className="lx-hint">Choose the sounds of the language: tap a symbol to add or remove it. Unchosen sounds are shown faintly.</p>}

      <section className="lx-block">
        <h2>Consonants <span className="d-dim">{cons.length}</span></h2>
        {mannerRows.length === 0 && !extraCons.length ? <p className="lx-hint">None yet.</p> : (
          <div className="d-table-wrap lx-chartwrap">
            <table className="lx-chart">
              <thead><tr><th />{placeCols.map(p => <th key={p} scope="col">{p}</th>)}</tr></thead>
              <tbody>{mannerRows.map(m => (
                <tr key={m}><th scope="row">{m}</th>{placeCols.map(p => { const c = CONSONANTS[m]?.[p]; return <td key={p}>{c ? <span className="lx-pair"><Cell s={c[0]} kind="consonant" /><Cell s={c[1]} kind="consonant" /></span> : null}</td>; })}</tr>
              ))}</tbody>
            </table>
          </div>
        )}
        {extraCons.length > 0 && <div className="lx-phextra"><span className="d-dim">Other consonants</span>{extraCons.map(o => <Cell key={o.symbol} s={o.symbol} kind="consonant" />)}</div>}
      </section>

      <section className="lx-block">
        <h2>Vowels <span className="d-dim">{vows.length}</span></h2>
        <div className="d-table-wrap lx-chartwrap">
          <table className="lx-chart lx-vchart">
            <thead><tr><th />{BACKNESS.map(b => <th key={b} scope="col">{b}</th>)}</tr></thead>
            <tbody>{HEIGHTS.filter(h => BACKNESS.some(b => VOWELS[h]?.[b]?.some(s => s && show(s)))).map(h => (
              <tr key={h}><th scope="row">{h}</th>{BACKNESS.map(b => { const v = VOWELS[h]?.[b]; return <td key={b}>{v ? <span className="lx-pair"><Cell s={v[0]} kind="vowel" /><Cell s={v[1]} kind="vowel" /></span> : null}</td>; })}</tr>
            ))}</tbody>
          </table>
        </div>
        {!vows.length && !picking && <p className="lx-hint">None yet.</p>}
      </section>

      {(offChart.length > 0 || (picking && editable)) && (
        <section className="lx-block">
          <h2>Other symbols <span className="d-dim">{offChart.length}</span></h2>
          <p className="lx-hint">Long vowels, nasal vowels, diphthongs, clusters treated as one sound, or anything the charts lack.</p>
          <div className="lx-phextra">{offChart.map(p => <button key={p.id} type="button" className="lx-ph on" disabled={!editable || !picking} onClick={() => toggle(p.symbol)} title={ipaInfo(p.symbol)?.label ?? p.kind}>{p.symbol}</button>)}</div>
          {picking && editable && (
            <form className="lx-row" onSubmit={e => { e.preventDefault(); const s = custom.trim(); if (s && !have.has(s)) { void toggle(s, /^[aeiouyɨʉɯɪʏʊøɘɵɤəɛœɜɞʌɔæɐɶɑɒ]/.test(s) ? 'vowel' : 'other'); setCustom(''); } }}>
              <input className="w-input sm lx-ipainput" value={custom} onChange={e => setCustom(e.target.value)} placeholder="aː, ai, ŋ͡m" maxLength={16} aria-label="Symbol to add" />
              <button className="w-btn sm" disabled={!custom.trim()}><Icon name="plus" />Add symbol</button>
            </form>
          )}
        </section>
      )}

      {inv.length > 0 && <Inventory dict={dict} editable={editable} />}
      <SpellingRules dict={dict} />
      <AlphabetOrder dict={dict} />
      <PhonologyNotes dict={dict} editable={editable} />
      <IpaCheck dict={dict} />
      <PhonoTools dict={dict} />
      <section className="lx-block"><h2>Recordings</h2><p className="lx-hint">Record or upload how a word sounds in its entry, next to each pronunciation. <Link href={`/l/${langId}/generate`}>Generate new words</Link> from these sounds.</p></section>
    </div>
  );
}

function Inventory({ dict, editable }: { dict: Dict; editable: boolean }) {
  const { update } = useDict();
  const toast = useToast();
  const list = [...(dict.phonemes ?? [])].sort((a, b) => (a.kind === b.kind ? a.position - b.position : a.kind === 'consonant' ? -1 : b.kind === 'consonant' ? 1 : a.kind === 'vowel' ? -1 : 1));
  const save = async (p: Phoneme, patch: Partial<Phoneme>) => {
    try { await updateDef('lx_phonemes', p.id, patch); update(d => ({ ...d, phonemes: (d.phonemes ?? []).map(x => (x.id === p.id ? { ...x, ...patch } : x)) })); }
    catch (e) { toast({ kind: 'error', text: (e as Error).message }); }
  };
  return (
    <section className="lx-block">
      <h2>Spelling and allophones</h2>
      <div className="d-table-wrap">
        <table className="d-table lx-deftable lx-invtable">
          <thead><tr><th>Sound</th><th>Description</th><th>Written as</th><th>Allophones</th><th>Notes</th></tr></thead>
          <tbody>{list.map(p => (
            <tr key={p.id}>
              <td className="lx-dname" data-l="Sound"><b className="lx-ipa-big">/{p.symbol}/</b></td>
              <td className="lx-dwide" data-l="Description"><span className="d-dim">{ipaInfo(p.symbol)?.label ?? p.kind}</span></td>
              <td data-l="Written as">{editable ? <Txt className="w-input sm lx-serif" value={p.grapheme} label={`Spelling of ${p.symbol}`} max={40} placeholder={p.symbol} onSave={v => save(p, { grapheme: v })} /> : p.grapheme ?? p.symbol}</td>
              <td data-l="Allophones">{editable ? <Txt className="w-input sm lx-ipainput" value={p.allophones} label={`Allophones of ${p.symbol}`} max={400} placeholder="[x] before…" onSave={v => save(p, { allophones: v })} /> : p.allophones}</td>
              <td className="lx-dwide" data-l="Notes">{editable ? <Txt value={p.notes} label={`Notes on ${p.symbol}`} max={2000} placeholder="Notes" onSave={v => save(p, { notes: v })} /> : p.notes}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </section>
  );
}

function PhonologyNotes({ dict, editable }: { dict: Dict; editable: boolean }) {
  const { langId, update } = useDict();
  const toast = useToast();
  const ph = dict.phonology;
  const init = { syllable: ph?.syllable ?? '', phonotactics: ph?.phonotactics ?? '', stress: ph?.stress ?? '', tone: ph?.tone ?? '', notes: ph?.notes ?? '' };
  const [f, setF] = useState(init);
  const dirty = (Object.keys(init) as (keyof typeof init)[]).some(k => f[k] !== init[k]);
  async function save() {
    const patch = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim() || null]));
    try { await savePhonology(langId, patch); update(d => ({ ...d, phonology: { ...(d.phonology ?? {}), language_id: langId, ...patch, updated_at: new Date().toISOString() } as Phonology })); toast({ kind: 'ok', text: 'Phonology saved.' }); }
    catch (e) { toast({ kind: 'error', text: (e as Error).message }); }
  }
  const area = (k: keyof typeof init, label: string, ph: string, rows = 3, max = 4000) => (
    <label className="w-label">{label}<textarea className="w-input" rows={rows} value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} placeholder={ph} maxLength={max} disabled={!editable} /></label>
  );
  return (
    <section className="lx-block">
      <h2>Syllables, phonotactics, stress and tone</h2>
      {!editable && !ph && <p className="lx-hint">Nothing written yet.</p>}
      <div className="lx-grid2">
        {area('syllable', 'Syllable structure', '(C)V(C); onsets: any consonant; codas: n, s, r', 2)}
        {area('stress', 'Stress', 'Penultimate, except words ending in a consonant…', 2)}
      </div>
      {area('phonotactics', 'Phonotactics', 'Allowed clusters, vowel harmony, what may not follow what…', 4, 20000)}
      {area('tone', 'Tone', 'Tones and their marking, or “none”', 2)}
      {area('notes', 'Other notes', 'Anything else about the sound system', 3, 20000)}
      {dict.language.phonology_summary && <p className="lx-hint">Earlier summary (from the language’s details): {dict.language.phonology_summary}</p>}
      {editable && <div className="lx-row"><button type="button" className="w-btn primary" disabled={!dirty} onClick={save}>Save</button>{dirty && <span className="lx-dirty">Unsaved changes</span>}</div>}
    </section>
  );
}

function IpaCheck({ dict }: { dict: Dict }) {
  const { langId } = useDict();
  const inv = dict.phonemes ?? [];
  const known = inv.map(p => p.symbol);
  const stats = useMemo(() => {
    const m = new Map<string, { n: number; ex: Row[] }>();
    let withIpa = 0;
    for (const r of dict.entries) {
      if (!r.i) continue;
      withIpa++;
      const seen = new Set<string>();
      for (const s of segmentIpa(r.i, known)) {
        const e = m.get(s) ?? { n: 0, ex: [] };
        e.n++; if (!seen.has(s) && e.ex.length < 3) e.ex.push(r); seen.add(s); m.set(s, e);
      }
    }
    return { withIpa, list: [...m.entries()].sort((a, b) => b[1].n - a[1].n) };
  }, [dict.entries, known.join(' ')]); // eslint-disable-line react-hooks/exhaustive-deps
  const unknown = stats.list.filter(([s]) => !known.includes(s));
  const unused = inv.filter(p => !stats.list.some(([s]) => s === p.symbol));
  const max = Math.max(1, ...stats.list.map(([, v]) => v.n));
  return (
    <section className="lx-block">
      <h2>Check against the dictionary</h2>
      {stats.withIpa === 0 ? <p className="lx-hint">No entry has an IPA transcription yet.</p> : (
        <>
          <p className="lx-hint">Read from the first IPA of {stats.withIpa.toLocaleString()} {stats.withIpa === 1 ? 'entry' : 'entries'}{inv.length ? '' : '. Choose an inventory above to see which sounds are missing from it.'}</p>
          {inv.length > 0 && unknown.length > 0 && (
            <div className="lx-errors"><b>{unknown.length} {unknown.length === 1 ? 'symbol is' : 'symbols are'} used in entries but not in the inventory:</b>
              <ul className="lx-unknown">{unknown.map(([s, v]) => <li key={s}><Link href={`/l/${langId}/dictionary?q=${encodeURIComponent(s)}`} className="lx-ipa-big">{s}</Link> {v.n.toLocaleString()}× · {v.ex.map(r => r.h).join(', ')}</li>)}</ul>
            </div>
          )}
          {inv.length > 0 && unused.length > 0 && <p className="lx-hint">In the inventory but in no transcription: <span className="lx-ipa-big">{unused.map(p => p.symbol).join('  ')}</span></p>}
          <div className="lx-bars"><table><tbody>{stats.list.slice(0, 40).map(([s, v]) => (
            <tr key={s} className={inv.length && !known.includes(s) ? 'lx-warnrow' : ''}><th scope="row"><span className="lx-ipa-big">{s}</span></th><td className="lx-bar"><i style={{ width: `${(v.n / max) * 100}%` }} /></td><td className="num">{v.n.toLocaleString()}</td></tr>
          ))}</tbody></table></div>
          {stats.list.length > 40 && <p className="lx-hint">and {stats.list.length - 40} rarer symbols</p>}
        </>
      )}
    </section>
  );
}
