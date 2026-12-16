'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Dict, Row } from '@/lib/lexicon/types';
import { STATUSES, canEdit } from '@/lib/lexicon/types';
import { apply, columns, defaultView, needsValue, opsFor, searchBlob, toDelimited, type Col, type Cond, type ViewState } from '@/lib/lexicon/query';
import { addToCollection, deleteEntries, deleteView, deletedEntries, duplicateEntries, insertDef, listViews, patchEntries, restoreChange, saveView, updateDef, updateView, type SavedView } from '@/lib/lexicon/client';
import type { Collection } from '@/lib/lexicon/types';
import { Icon } from '@/components/icons';
import { useDict } from './DictProvider';
import { DataGrid } from './DataGrid';
import { Confirm, Popover, download, safeName, useToast } from './ui';

const PAGE = 48;
const viewKey = (lang: string) => `gp.view.${lang}`;

export function DictionaryView({ dict }: { dict: Dict }) {
  const { langId, patchRows, reload, update } = useDict();
  const router = useRouter();
  const sp = useSearchParams();
  const toast = useToast();
  const editable = canEdit(dict.role);
  const cols = useMemo(() => columns(dict), [dict]);

  // view state: remembered per language; links from other pages (?tag=, ?class=, ?q=) start a filter
  const [view, setView] = useState<ViewState>(defaultView);
  const [fromColl, setFromColl] = useState<string | null>(null);   // the smart collection whose filter is loaded
  const [saveColl, setSaveColl] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let v = defaultView();
    try { if (matchMedia('(max-width: 699px)').matches) v.mode = 'cards'; } catch {}
    try { const s = localStorage.getItem(viewKey(langId)); if (s) v = { ...v, ...JSON.parse(s) }; } catch {}
    const conds: Cond[] = [];
    if (sp.get('tag')) conds.push({ col: 'tg', op: 'has', value: sp.get('tag')! });
    if (sp.get('class')) conds.push({ col: 'c', op: 'is', value: sp.get('class')! });
    if (sp.get('pos')) conds.push({ col: 'p', op: 'is', value: sp.get('pos')! });
    if (sp.get('missing')) conds.push({ col: sp.get('missing')!, op: 'empty', value: '' });
    if (sp.get('morpheme')) conds.push({ col: 'mo', op: 'has', value: sp.get('morpheme')! });
    const coll = sp.get('collection') ? (dict.collections ?? []).find(c => c.id === sp.get('collection')) : null;
    if (coll?.kind === 'manual') conds.push({ col: 'cl', op: 'has', value: coll.id });
    if (conds.length) v = { ...v, filter: { join: 'and', conds } };
    if (coll?.kind === 'smart' && coll.filter) { v = { ...v, q: coll.filter.q ?? '', accents: !!coll.filter.accents, filter: { join: coll.filter.join ?? 'and', conds: (coll.filter.conds ?? []) as Cond[] } }; setFromColl(coll.id); }
    if (sp.get('q') != null) v = { ...v, q: sp.get('q')! };
    v.cols = v.cols.filter(k => cols.some(c => c.key === k));
    if (!v.cols.length) v.cols = defaultView().cols;
    setView(v); setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [langId]);
  useEffect(() => { if (ready) try { localStorage.setItem(viewKey(langId), JSON.stringify(view)); } catch {} }, [view, ready, langId]);
  const set = (p: Partial<ViewState>) => setView(v => ({ ...v, ...p }));

  // search text per entry, rebuilt only for entries that changed
  const cache = useRef(new WeakMap<Row, string>());
  const accentsRef = useRef(view.accents);
  const tablesRef = useRef(dict.language.settings?.paradigms);
  if (accentsRef.current !== view.accents || tablesRef.current !== dict.language.settings?.paradigms) { cache.current = new WeakMap(); accentsRef.current = view.accents; tablesRef.current = dict.language.settings?.paradigms; }
  const blobs = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of dict.entries) { let b = cache.current.get(r); if (b == null) { b = searchBlob(r, dict, view.accents); cache.current.set(r, b); } m.set(r.id, b); }
    return m;
  }, [dict, view.accents]);
  const alphabet = typeof dict.language.settings?.alphabet === 'string' ? dict.language.settings.alphabet : null;
  const rows = useMemo(() => apply(dict.entries, blobs, view, cols, alphabet), [dict.entries, blobs, view, cols, alphabet]);
  // the entry editor walks through the same results with its previous and next buttons
  useEffect(() => { try { sessionStorage.setItem(`gp.nav.${langId}`, JSON.stringify(rows.map(r => r.id))); } catch {} }, [rows, langId]);

  const visibleCols = useMemo(() => view.cols.map(k => cols.find(c => c.key === k)).filter(Boolean) as Col[], [view.cols, cols]);

  // selection
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const anchor = useRef<string | null>(null);
  useEffect(() => { setSelected(s => { const ids = new Set(dict.entries.map(r => r.id)); const n = new Set([...s].filter(x => ids.has(x))); return n.size === s.size ? s : n; }); }, [dict.entries]);
  const onSelect = useCallback((id: string, how: 'toggle' | 'range' | 'only') => {
    setSelected(s => {
      const n = new Set(how === 'only' ? [] : s);
      if (how === 'range' && anchor.current) {
        const a = rows.findIndex(r => r.id === anchor.current), b = rows.findIndex(r => r.id === id);
        if (a >= 0 && b >= 0) { for (let i = Math.min(a, b); i <= Math.max(a, b); i++) n.add(rows[i].id); return n; }
      }
      if (n.has(id)) n.delete(id); else n.add(id);
      anchor.current = id;
      return n;
    });
  }, [rows]);
  const selectAll = (on: boolean) => setSelected(on ? new Set(rows.map(r => r.id)) : new Set());

  const open = (r: Row) => router.push(`/l/${langId}/entry/${r.id}`);

  // inline edits
  async function onEdit(r: Row, c: Col, v: unknown): Promise<boolean> {
    const s = typeof v === 'string' ? v.trim() : v;
    let patch: Record<string, unknown>;
    switch (c.key) {
      case 'h': if (!s) { toast({ kind: 'error', text: 'A headword cannot be empty.' }); return false; } patch = { headword: s }; break;
      case 'i': patch = { ipa: s }; break;
      case 'd': patch = { definition: s }; break;
      case 'tr': patch = { translation: s }; break;
      case 't': patch = { translit: s }; break;
      case 'n': patch = { notes: s }; break;
      case 'p': patch = { pos: s || null }; break;
      case 'c': patch = { cls: s || null }; break;
      case 's': patch = { status: s }; break;
      default: {
        const f = c.field!; let val: unknown = s === '' ? null : s;
        if (f.kind === 'multichoice' && typeof s === 'string') val = s ? s.split(',').map(x => x.trim()).filter(Boolean) : null;
        patch = { fields: { [f.id]: val } };
      }
    }
    if (c.key === 'i' && !s && !r.i) return false;
    try {
      await patchEntries(langId, [r.id], patch);
      patchRows([r.id], x => applyPatch(x, patch));
      return true;
    } catch (e) { toast({ kind: 'error', text: (e as Error).message }); return false; }
  }

  async function bulk(patch: Record<string, unknown>, label: string) {
    const ids = [...selected];
    try {
      const n = await patchEntries(langId, ids, patch);
      patchRows(ids, x => applyPatch(x, patch));
      toast({ kind: 'ok', text: `${label}: ${n.toLocaleString()} ${n === 1 ? 'entry' : 'entries'} changed.` });
    } catch (e) { toast({ kind: 'error', text: (e as Error).message }); }
  }
  const [confirmDelete, setConfirmDelete] = useState(false);
  async function doDelete() {
    const ids = [...selected];
    try {
      const n = await deleteEntries(langId, ids);
      update(d => ({ ...d, entries: d.entries.filter(r => !selected.has(r.id)) }));
      setSelected(new Set()); setConfirmDelete(false);
      toast({ kind: 'ok', text: `Deleted ${n.toLocaleString()} ${n === 1 ? 'entry' : 'entries'}.`, action: { label: 'Undo', on: () => void undoDelete(ids) } });
    } catch (e) { toast({ kind: 'error', text: (e as Error).message }); }
  }
  async function undoDelete(ids: string[]) {
    try {
      const del = await deletedEntries(langId);
      const want = new Set(ids);
      for (const c of del.filter(x => want.has(x.entry_id))) await restoreChange(c.id);
      await reload();
      toast({ kind: 'ok', text: 'Restored.' });
    } catch (e) { toast({ kind: 'error', text: (e as Error).message }); }
  }
  async function doDuplicate() {
    try {
      const out = await duplicateEntries(langId, [...selected]);
      await reload();
      toast({ kind: 'ok', text: `Duplicated ${out.length} ${out.length === 1 ? 'entry' : 'entries'}.` });
    } catch (e) { toast({ kind: 'error', text: (e as Error).message }); }
  }
  function quickExport(which: 'filtered' | 'selected') {
    const list = which === 'selected' ? rows.filter(r => selected.has(r.id)) : rows;
    const csv = toDelimited([visibleCols.map(c => c.label), ...list.map(r => visibleCols.map(c => c.text(r)))], ',');
    download(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }), `${safeName(dict.language.name)} ${which}.csv`);
  }
  function toExport(which: 'filtered' | 'selected') {
    try { sessionStorage.setItem(`gp.export.${langId}`, JSON.stringify(which === 'selected' ? [...selected] : rows.map(r => r.id))); } catch {}
    router.push(`/l/${langId}/export?scope=${which}`);
  }

  // card view pages
  const [page, setPage] = useState(0);
  useEffect(() => setPage(0), [view.q, view.filter, view.sort]);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));

  const active = view.filter.conds.filter(c => !needsValue(c.op) || c.value.trim() || c.op === 'is' || c.op === 'is_not').length;
  const [showFilters, setShowFilters] = useState(false);
  useEffect(() => { if (active) setShowFilters(true); }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!ready) return null;
  return (
    <div className="lx-dict">
      <header className="lx-head">
        <div className="lx-title">
          <h1>{dict.language.name}<span className="lx-sub">Dictionary</span></h1>
          {dict.language.native_name && <span className="lx-native">{dict.language.native_name}</span>}
        </div>
        <div className="lx-head-acts">
          {editable && <Link href={`/l/${langId}/import`} className="w-btn sm"><Icon name="import" />Import</Link>}
          <Popover label="Export" button={<><Icon name="export" />Export<Icon name="chev" /></>} align="right">
            {close => <div className="lx-menu">
              <button type="button" onClick={() => { quickExport('filtered'); close(); }}>Shown entries as CSV <small>{rows.length.toLocaleString()}</small></button>
              <button type="button" disabled={!selected.size} onClick={() => { quickExport('selected'); close(); }}>Selected entries as CSV <small>{selected.size.toLocaleString()}</small></button>
              <hr />
              <button type="button" onClick={() => toExport(selected.size ? 'selected' : 'filtered')}>More formats and fields…</button>
            </div>}
          </Popover>
          {editable && <Link href={`/l/${langId}/entry/new`} className="w-btn primary"><Icon name="plus" />Add entry</Link>}
        </div>
      </header>

      <div className="lx-toolbar" role="toolbar" aria-label="Dictionary tools">
        <label className="lx-search">
          <Icon name="search" />
          <input value={view.q} onChange={e => set({ q: e.target.value })} placeholder="Search headwords, definitions, IPA, tags, examples…" aria-label="Search this dictionary"
            onKeyDown={e => { if (e.key === 'Escape') set({ q: '' }); }} />
          {view.q && <button type="button" className="w-icon sm" aria-label="Clear the search" onClick={() => set({ q: '' })}><Icon name="close" /></button>}
        </label>
        <button type="button" className={'w-btn sm' + (active ? ' on' : '')} aria-expanded={showFilters} onClick={() => setShowFilters(s => !s)}><Icon name="filter" />Filters{active ? ` (${active})` : ''}</button>
        <label className="lx-sortsel"><span className="w-sr">Sort by</span>
          <select value={view.sort.key} onChange={e => set({ sort: { ...view.sort, key: e.target.value } })} aria-label="Sort by">
            {cols.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
          </select>
          <button type="button" className="w-icon sm" onClick={() => set({ sort: { ...view.sort, dir: view.sort.dir === 'asc' ? 'desc' : 'asc' } })}
            aria-label={view.sort.dir === 'asc' ? 'Ascending; switch to descending' : 'Descending; switch to ascending'} title={view.sort.dir === 'asc' ? 'A → Z' : 'Z → A'}>
            <span aria-hidden className="lx-dir">{view.sort.dir === 'asc' ? '↑' : '↓'}</span>
          </button>
        </label>
        <div className="w-seg lx-modes" role="group" aria-label="View">
          <button type="button" aria-pressed={view.mode === 'table'} onClick={() => set({ mode: 'table' })}><Icon name="table" />Table</button>
          <button type="button" aria-pressed={view.mode === 'cards'} onClick={() => set({ mode: 'cards' })}><Icon name="cards" />Cards</button>
        </div>
        {view.mode === 'table' && <ColumnsMenu cols={cols} view={view} set={set} />}
        <ViewsMenu langId={langId} view={view} onLoad={v => setView(x => ({ ...x, ...v }))} />
        <label className="lx-accents" title="When on, é and e are different letters">
          <input type="checkbox" checked={view.accents} onChange={e => set({ accents: e.target.checked })} />Match accents
        </label>
      </div>

      {showFilters && <FilterPanel cols={cols} view={view} set={set} dict={dict} />}

      <div className="lx-status" aria-live="polite">
        <span><b>{rows.length.toLocaleString()}</b>{rows.length !== dict.entries.length && <> of {dict.entries.length.toLocaleString()}</>} {dict.entries.length === 1 ? 'entry' : 'entries'}</span>
        {(view.q || active > 0) && <button type="button" className="d-linkbtn" onClick={() => set({ q: '', filter: { join: view.filter.join, conds: [] } })}>Clear search and filters</button>}
        {editable && (view.q || active > 0) && <SmartSave dict={dict} view={view} fromColl={fromColl} open={saveColl} setOpen={setSaveColl} onSaved={c => { update(d => ({ ...d, collections: [...(d.collections ?? []).filter(x => x.id !== c.id), c] })); setFromColl(c.id); }} />}
        {!editable && <span className="lx-ro">Read only: you can view and export this dictionary.</span>}
      </div>

      {selected.size > 0 && (
        <div className="lx-bulk" role="toolbar" aria-label={`${selected.size} selected`}>
          <b>{selected.size.toLocaleString()} selected</b>
          {editable && <>
            <PickApply label="Part of speech" options={[{ value: '', label: '— none —' }, ...dict.pos.map(p => ({ value: p.id, label: p.name }))]} onApply={v => bulk({ pos: v || null }, 'Part of speech')} />
            <PickApply label="Word class" options={[{ value: '', label: '— none —' }, ...dict.classes.map(c => ({ value: c.id, label: c.name }))]} onApply={v => bulk({ cls: v || null }, 'Word class')} />
            <PickApply label="Status" options={STATUSES} onApply={v => bulk({ status: v }, 'Status')} />
            <PickApply label="Add tag" options={dict.tags.map(t => ({ value: t.id, label: t.name }))} onApply={v => bulk({ add_tags: [v] }, 'Tag added')} empty="No tags yet: create them on the Tags page." />
            <PickApply label="Remove tag" options={dict.tags.map(t => ({ value: t.id, label: t.name }))} onApply={v => bulk({ remove_tags: [v] }, 'Tag removed')} empty="No tags." />
            <CollectionApply dict={dict} ids={[...selected]} onDone={(c, n) => { update(d => ({ ...d, collections: (d.collections ?? []).map(x => (x.id === c.id ? { ...x, entries: [...x.entries, ...[...selected].filter(id => !x.entries.includes(id))] } : x)).concat((d.collections ?? []).some(x => x.id === c.id) ? [] : [{ ...c, entries: [...selected] }]) })); toast({ kind: 'ok', text: `${n.toLocaleString()} added to “${c.name}”.` }); }} />
            {dict.fields.length > 0 && <FieldApply dict={dict} onApply={(fid, v) => bulk({ fields: { [fid]: v } }, dict.fields.find(f => f.id === fid)!.name)} />}
            <button type="button" className="w-btn sm" onClick={doDuplicate}><Icon name="copy" />Duplicate</button>
          </>}
          <button type="button" className="w-btn sm" onClick={() => quickExport('selected')}><Icon name="export" />Export</button>
          {editable && <button type="button" className="w-btn sm danger" onClick={() => setConfirmDelete(true)}><Icon name="trash" />Delete</button>}
          <span className="d-sp" />
          <button type="button" className="d-linkbtn" onClick={() => setSelected(new Set())}>Clear selection</button>
        </div>
      )}

      {dict.entries.length === 0 ? (
        <div className="lx-empty big">
          <Icon name="dictionary" />
          <div>
            <b>This dictionary is empty</b>
            <p>Add the first entry, or import a word list from a CSV, TSV, JSON or Excel file.</p>
            {editable && <div className="lx-row"><Link href={`/l/${langId}/entry/new`} className="w-btn primary"><Icon name="plus" />Add entry</Link><Link href={`/l/${langId}/import`} className="w-btn"><Icon name="import" />Import a file</Link></div>}
          </div>
        </div>
      ) : view.mode === 'table' ? (
        <DataGrid rows={rows} cols={visibleCols} widths={view.widths} sort={view.sort} dict={dict} selected={selected} editable={editable}
          onSort={s => set({ sort: s })} onResize={(k, w) => setView(v => ({ ...v, widths: { ...v.widths, [k]: w } }))}
          onReorder={(from, to) => setView(v => { const c = v.cols.filter(k => k !== from); c.splice(c.indexOf(to), 0, from); return { ...v, cols: c }; })}
          onSelect={onSelect} onSelectAll={selectAll} onOpen={open} onEdit={onEdit} />
      ) : (
        <>
          {rows.length === 0 ? <p className="lx-none">No entries match.</p> : (
            <ul className="lx-cards">
              {rows.slice(page * PAGE, (page + 1) * PAGE).map(r => <Card key={r.id} r={r} dict={dict} href={`/l/${langId}/entry/${r.id}`} on={selected.has(r.id)} onToggle={e => onSelect(r.id, e.shiftKey ? 'range' : 'toggle')} />)}
            </ul>
          )}
          {pages > 1 && (
            <nav className="lx-pager" aria-label="Pages">
              <button type="button" className="w-btn sm" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Previous</button>
              <span>Page {page + 1} of {pages}</span>
              <button type="button" className="w-btn sm" disabled={page >= pages - 1} onClick={() => setPage(p => p + 1)}>Next</button>
            </nav>
          )}
        </>
      )}

      {confirmDelete && (
        <Confirm title={`Delete ${selected.size.toLocaleString()} ${selected.size === 1 ? 'entry' : 'entries'}?`} action="Delete"
          body={<p>Their definitions, examples and relationships are removed too. Each deleted entry stays in the language’s history and can be restored from there, or with Undo right after.</p>}
          onConfirm={doDelete} onClose={() => setConfirmDelete(false)} />
      )}
    </div>
  );
}

/** Applies a patch to a row in memory, mirroring what the database did. */
function applyPatch(r: Row, p: Record<string, unknown>): Row {
  const x: Row = { ...r, ua: new Date().toISOString() };
  const str = (v: unknown) => (v == null || v === '' ? null : String(v));
  if ('headword' in p) x.h = String(p.headword);
  if ('ipa' in p) x.i = str(p.ipa);
  if ('definition' in p) { x.d = [...r.d]; if (str(p.definition)) x.d[0] = String(p.definition); else x.d = x.d.slice(1); }
  if ('translation' in p) { x.tr = [...r.tr]; if (str(p.translation)) x.tr[0] = String(p.translation); else x.tr = x.tr.slice(1); }
  if ('translit' in p) x.t = str(p.translit);
  if ('notes' in p) x.n = str(p.notes);
  if ('pos' in p) x.p = str(p.pos);
  if ('cls' in p) x.c = str(p.cls);
  if ('status' in p) x.s = p.status as Row['s'];
  if (Array.isArray(p.add_tags)) x.tg = [...new Set([...r.tg, ...(p.add_tags as string[])])];
  if (Array.isArray(p.remove_tags)) x.tg = r.tg.filter(t => !(p.remove_tags as string[]).includes(t));
  if (p.fields && typeof p.fields === 'object') {
    x.f = { ...r.f };
    for (const [k, v] of Object.entries(p.fields as Record<string, unknown>)) { if (v == null || v === '') delete x.f[k]; else x.f[k] = v; }
  }
  return x;
}

function Card({ r, dict, href, on, onToggle }: { r: Row; dict: Dict; href: string; on: boolean; onToggle: (e: React.MouseEvent) => void }) {
  const pos = r.p ? dict.pos.find(p => p.id === r.p) : null, cls = r.c ? dict.classes.find(c => c.id === r.c) : null;
  const tags = r.tg.map(t => dict.tags.find(x => x.id === t)?.name).filter(Boolean) as string[];
  return (
    <li className={'lx-card' + (on ? ' on' : '')}>
      <input type="checkbox" className="lx-card-sel" checked={on} aria-label={`Select ${r.h}`} onClick={onToggle} onChange={() => {}} />
      <Link href={href} className="lx-card-a">
        <span className="lx-card-h"><b>{r.h}</b>{pos && <abbr title={pos.name}>{pos.abbr || pos.name}</abbr>}</span>
        {r.i && <span className="lx-ipa">/{r.i.replace(/^\/|\/$/g, '')}/</span>}
        <span className={'lx-card-d' + (r.d[0] || r.tr[0] ? '' : ' none')}>{r.d[0] ?? r.tr[0] ?? 'No definition yet'}{r.d.length > 1 && <small> +{r.d.length - 1} more</small>}</span>
        {(cls || tags.length > 0) && (
          <span className="lx-card-m">
            {cls && <span className="dg-cls"><i className={'sw c-' + (cls.color ?? 'slate')} aria-hidden />{cls.symbol && <b>{cls.symbol}</b>}{cls.name}</span>}
            {tags.slice(0, 3).map(t => <span key={t} className="dg-chip">{t}</span>)}{tags.length > 3 && <span className="dg-more">+{tags.length - 3}</span>}
          </span>
        )}
      </Link>
    </li>
  );
}

/* ── filter builder: conditions on any column, joined by AND or OR ── */
function FilterPanel({ cols, view, set, dict }: { cols: Col[]; view: ViewState; set: (p: Partial<ViewState>) => void; dict: Dict }) {
  const conds = view.filter.conds;
  const put = (i: number, c: Partial<Cond>) => set({ filter: { ...view.filter, conds: conds.map((x, k) => (k === i ? { ...x, ...c } : x)) } });
  const add = () => set({ filter: { ...view.filter, conds: [...conds, { col: 'd', op: 'contains', value: '' }] } });
  useEffect(() => { if (!conds.length) add(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="lx-filters" role="group" aria-label="Filters">
      <div className="lx-filters-h">
        <span>Show entries that match</span>
        <div className="w-seg" role="group" aria-label="Combine conditions">
          <button type="button" aria-pressed={view.filter.join === 'and'} onClick={() => set({ filter: { ...view.filter, join: 'and' } })}>all conditions (AND)</button>
          <button type="button" aria-pressed={view.filter.join === 'or'} onClick={() => set({ filter: { ...view.filter, join: 'or' } })}>any condition (OR)</button>
        </div>
      </div>
      {conds.map((c, i) => {
        const col = cols.find(x => x.key === c.col) ?? cols[0];
        const ops = opsFor(col.type);
        return (
          <div className="lx-cond" key={i}>
            <span className="lx-join">{i === 0 ? 'Where' : view.filter.join === 'and' ? 'and' : 'or'}</span>
            <select value={c.col} aria-label="Field" onChange={e => { const nc = cols.find(x => x.key === e.target.value)!; put(i, { col: nc.key, op: opsFor(nc.type)[0].value, value: '' }); }}>
              {cols.map(x => <option key={x.key} value={x.key}>{x.label}</option>)}
            </select>
            <select value={c.op} aria-label="Condition" onChange={e => put(i, { op: e.target.value as Cond['op'] })}>
              {ops.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            {needsValue(c.op) && ((col.type === 'enum' || col.type === 'tags') && col.options ? (
              <select value={c.value} aria-label="Value" onChange={e => put(i, { value: e.target.value })}>
                <option value="">Choose…</option>
                {col.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            ) : (
              <input value={c.value} aria-label="Value" placeholder={c.op === 'within' ? 'days' : c.op === 'regex' ? 'e.g. ^ka.*a$' : 'value'}
                type={col.type === 'number' || c.op === 'within' ? 'number' : col.type === 'date' ? 'date' : 'text'}
                onChange={e => put(i, { value: e.target.value })} />
            ))}
            <button type="button" className="w-icon sm" aria-label="Remove this condition" onClick={() => set({ filter: { ...view.filter, conds: conds.filter((_, k) => k !== i) } })}><Icon name="close" /></button>
          </div>
        );
      })}
      <div className="lx-filters-f">
        <button type="button" className="w-btn sm" onClick={add}><Icon name="plus" />Add condition</button>
        {conds.length > 0 && <button type="button" className="d-linkbtn" onClick={() => set({ filter: { ...view.filter, conds: [] } })}>Remove all</button>}
      </div>
    </div>
  );
}

/* ── which columns, in what order ── */
function ColumnsMenu({ cols, view, set }: { cols: Col[]; view: ViewState; set: (p: Partial<ViewState>) => void }) {
  const shown = view.cols.map(k => cols.find(c => c.key === k)).filter(Boolean) as Col[];
  const hidden = cols.filter(c => !view.cols.includes(c.key));
  const move = (k: string, d: -1 | 1) => { const a = [...view.cols], i = a.indexOf(k), j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; set({ cols: a }); };
  return (
    <Popover label="Columns" button={<><Icon name="columns" />Columns</>}>
      <div className="lx-cols">
        <p className="lx-hint">Shown, in order (drag column headers in the table to move them too)</p>
        <ul>
          {shown.map((c, i) => (
            <li key={c.key}>
              <label><input type="checkbox" checked disabled={c.key === 'h'} onChange={() => set({ cols: view.cols.filter(k => k !== c.key) })} />{c.label}</label>
              <span className="lx-cols-mv">
                <button type="button" className="w-icon sm" disabled={i === 0} aria-label={`Move ${c.label} left`} onClick={() => move(c.key, -1)}>↑</button>
                <button type="button" className="w-icon sm" disabled={i === shown.length - 1} aria-label={`Move ${c.label} right`} onClick={() => move(c.key, 1)}>↓</button>
              </span>
            </li>
          ))}
        </ul>
        {hidden.length > 0 && <>
          <p className="lx-hint">More fields</p>
          <ul>{hidden.map(c => <li key={c.key}><label><input type="checkbox" checked={false} onChange={() => set({ cols: [...view.cols, c.key] })} />{c.label}{c.field && <small> custom</small>}</label></li>)}</ul>
        </>}
        <button type="button" className="d-linkbtn" onClick={() => set({ cols: defaultView().cols, widths: {} })}>Reset columns</button>
      </div>
    </Popover>
  );
}

/* ── saved views: columns, sort, search and filters under a name ── */
function ViewsMenu({ langId, view, onLoad }: { langId: string; view: ViewState; onLoad: (v: Partial<ViewState>) => void }) {
  const [list, setList] = useState<SavedView[] | null>(null);
  const [name, setName] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const toast = useToast();
  const load = () => listViews(langId).then(setList, e => setErr((e as Error).message));
  return (
    <Popover label="Saved views" button={<><Icon name="history" />Views</>} onOpen={o => { if (o) load(); }}>
      {close => (
        <div className="lx-views">
          {err && <p className="w-alert">{err}</p>}
          {list == null ? <p className="lx-hint">Loading…</p> : list.length === 0 ? <p className="lx-hint">No saved views yet. A view keeps the columns, sort, search and filters.</p> : (
            <ul>{list.map(v => (
              <li key={v.id}>
                <button type="button" className="lx-view-a" onClick={() => { onLoad(v.config as Partial<ViewState>); close(); toast({ kind: 'ok', text: `View “${v.name}”` }); }}>{v.name}{v.is_default && <small> default</small>}</button>
                <button type="button" className="w-icon sm" title="Replace with the current settings" aria-label={`Update ${v.name}`} onClick={async () => { await updateView(v.id, { config: view }); toast({ kind: 'ok', text: `Updated “${v.name}”.` }); }}><Icon name="history" /></button>
                <button type="button" className="w-icon sm" aria-label={`Delete ${v.name}`} onClick={async () => { await deleteView(v.id); load(); }}><Icon name="trash" /></button>
              </li>))}</ul>
          )}
          <form className="lx-row" onSubmit={async e => { e.preventDefault(); if (!name.trim()) return; try { await saveView(langId, name.trim(), view); setName(''); load(); toast({ kind: 'ok', text: 'View saved.' }); } catch (x) { setErr((x as Error).message); } }}>
            <input className="w-input sm" value={name} onChange={e => setName(e.target.value)} placeholder="Save current view as…" aria-label="Name of the view" maxLength={60} />
            <button className="w-btn sm" disabled={!name.trim()}>Save</button>
          </form>
        </div>
      )}
    </Popover>
  );
}

function PickApply({ label, options, onApply, empty }: { label: string; options: { value: string; label: string }[]; onApply: (v: string) => void; empty?: string }) {
  const [v, setV] = useState(options[0]?.value ?? '');
  return (
    <Popover label={label} button={<>{label}<Icon name="chev" /></>}>
      {close => options.length === 0 ? <p className="lx-hint">{empty}</p> : (
        <div className="lx-row">
          <select value={v} onChange={e => setV(e.target.value)} aria-label={label} autoFocus>{options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
          <button type="button" className="w-btn sm primary" onClick={() => { onApply(v); close(); }}>Apply</button>
        </div>
      )}
    </Popover>
  );
}
function FieldApply({ dict, onApply }: { dict: Dict; onApply: (field: string, v: unknown) => void }) {
  const [fid, setFid] = useState(dict.fields[0].id);
  const [v, setV] = useState('');
  const f = dict.fields.find(x => x.id === fid)!;
  return (
    <Popover label="Set a field" button={<>Set field<Icon name="chev" /></>}>
      {close => (
        <div className="lx-col">
          <select value={fid} onChange={e => { setFid(e.target.value); setV(''); }} aria-label="Field">{dict.fields.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
          {f.kind === 'choice' || f.kind === 'multichoice' ? (
            <select value={v} onChange={e => setV(e.target.value)} aria-label="Value"><option value="">— clear —</option>{f.options.map(o => <option key={o}>{o}</option>)}</select>
          ) : f.kind === 'boolean' ? (
            <select value={v} onChange={e => setV(e.target.value)} aria-label="Value"><option value="">— clear —</option><option value="true">Yes</option><option value="false">No</option></select>
          ) : <input className="w-input sm" value={v} onChange={e => setV(e.target.value)} placeholder="Value (empty clears)" aria-label="Value" type={f.kind === 'number' ? 'number' : 'text'} />}
          <button type="button" className="w-btn sm primary" onClick={() => {
            const val = v === '' ? null : f.kind === 'boolean' ? v === 'true' : f.kind === 'multichoice' ? [v] : v;
            onApply(fid, val); close();
          }}>Apply</button>
        </div>
      )}
    </Popover>
  );
}


/* "Save as collection": the current search and filters as a smart collection that stays up to date */
function SmartSave({ dict, view, fromColl, open, setOpen, onSaved }: { dict: Dict; view: ViewState; fromColl: string | null; open: boolean; setOpen: (o: boolean) => void; onSaved: (c: Collection) => void }) {
  const toast = useToast();
  const cur = fromColl ? (dict.collections ?? []).find(c => c.id === fromColl) : null;
  const [name, setName] = useState('');
  const filter = { q: view.q, accents: view.accents, join: view.filter.join, conds: view.filter.conds };
  async function save(asNew: boolean) {
    try {
      const c = asNew || !cur
        ? await insertDef<Collection>('lx_collections', { language_id: dict.language.id, name: name.trim(), kind: 'smart', filter, position: (dict.collections ?? []).length })
        : await updateDef<Collection>('lx_collections', cur.id, { filter });
      onSaved({ ...c, entries: [] }); setOpen(false); setName('');
      toast({ kind: 'ok', text: asNew || !cur ? `Collection “${c.name}” saved. It updates itself as entries change.` : `“${c.name}” updated.` });
    } catch (e) { toast({ kind: 'error', text: (e as Error).message }); }
  }
  return (
    <span className="lx-smartsave">
      {cur && <button type="button" className="d-linkbtn" onClick={() => save(false)}>Update “{cur.name}”</button>}
      <Popover label="Save as collection" button={<><Icon name="collection" />Save as collection</>} open={open} onOpen={setOpen} align="right">
        <form className="lx-col" onSubmit={e => { e.preventDefault(); if (name.trim()) void save(true); }}>
          <p className="lx-hint">A smart collection keeps these search words and filters and always shows the entries that match them now.</p>
          <input className="w-input sm" value={name} onChange={e => setName(e.target.value)} placeholder="Name, e.g. Words needing revision" maxLength={120} autoFocus aria-label="Collection name" />
          <button className="w-btn sm primary" disabled={!name.trim()}>Save collection</button>
        </form>
      </Popover>
    </span>
  );
}

/* bulk: add the selected entries to a hand-picked collection, or a new one */
function CollectionApply({ dict, ids, onDone }: { dict: Dict; ids: string[]; onDone: (c: Collection, n: number) => void }) {
  const toast = useToast();
  const manual = (dict.collections ?? []).filter(c => c.kind === 'manual');
  const [v, setV] = useState(manual[0]?.id ?? '');
  const [name, setName] = useState('');
  async function go(close: () => void) {
    try {
      let c = manual.find(x => x.id === v) ?? null;
      if (!c) c = { ...(await insertDef<Collection>('lx_collections', { language_id: dict.language.id, name: name.trim(), kind: 'manual', position: (dict.collections ?? []).length })), entries: [] };
      const add = ids.filter(id => !c!.entries.includes(id));
      await addToCollection(c.id, add, c.entries.length);
      onDone(c, add.length); close();
    } catch (e) { toast({ kind: 'error', text: (e as Error).message }); }
  }
  return (
    <Popover label="Add to collection" button={<>Add to collection<Icon name="chev" /></>}>
      {close => (
        <form className="lx-col" onSubmit={e => { e.preventDefault(); void go(close); }}>
          <select className="w-select sm" value={v} onChange={e => setV(e.target.value)} aria-label="Collection" autoFocus>
            {manual.map(c => <option key={c.id} value={c.id}>{c.name} ({c.entries.length})</option>)}
            <option value="">New collection…</option>
          </select>
          {!v && <input className="w-input sm" value={name} onChange={e => setName(e.target.value)} placeholder="Name of the new collection" maxLength={120} aria-label="New collection name" />}
          <button className="w-btn sm primary" disabled={!v && !name.trim()}>Add {ids.length.toLocaleString()}</button>
        </form>
      )}
    </Popover>
  );
}
