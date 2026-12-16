'use client';
import Link from 'next/link';
import { useState } from 'react';
import type { Dict } from '@/lib/lexicon/types';
import { COLORS, FIELD_KINDS, SECTIONS } from '@/lib/lexicon/types';
import { deleteDef, insertDef, reorderDefs, updateDef } from '@/lib/lexicon/client';
import { Icon } from '@/components/icons';
import { useDict } from './DictProvider';
import { Confirm, useToast } from './ui';

/* One editor for every per-language list: parts of speech, word classes, tags, custom fields and
   relationship types. Nothing is built in; each language defines its own. */

type Kind = 'pos' | 'classes' | 'tags' | 'fields' | 'reltypes';
const TABLE = { pos: 'lx_pos', classes: 'lx_word_classes', tags: 'lx_tags', fields: 'lx_field_defs', reltypes: 'lx_relation_types' } as const;
type Item = { id: string; name: string; position?: number } & Record<string, unknown>;

export function DefList({ dict, kind, editable, noun, filterParam }: { dict: Dict; kind: Kind; editable: boolean; noun: string; filterParam?: string }) {
  const { update, langId } = useDict();
  const toast = useToast();
  const items = dict[kind] as unknown as Item[];
  const [name, setName] = useState('');
  const [extra, setExtra] = useState<Record<string, string>>({});
  const [del, setDel] = useState<Item | null>(null);
  const ordered = kind !== 'tags';

  const count = (it: Item) => dict.entries.filter(r => kind === 'pos' ? r.p === it.id : kind === 'classes' ? r.c === it.id : kind === 'tags' ? r.tg.includes(it.id) : kind === 'fields' ? r.f[it.id] != null : false).length;
  const setItems = (fn: (l: Item[]) => Item[]) => update(d => ({ ...d, [kind]: fn(d[kind] as unknown as Item[]) }));

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim(); if (!n) return;
    const row: Record<string, unknown> = { language_id: langId, name: n };
    if (ordered) row.position = items.length + 1;
    if (kind === 'pos' && extra.abbr) row.abbr = extra.abbr.trim();
    if (kind === 'fields') { row.kind = extra.kind || 'text'; row.section = extra.section || 'grammar'; row.options = (extra.options ?? '').split(',').map(s => s.trim()).filter(Boolean); }
    if (kind === 'reltypes' && extra.inverse_name?.trim()) row.inverse_name = extra.inverse_name.trim();
    try {
      const it = await insertDef<Item>(TABLE[kind], row);
      setItems(l => [...l, it]); setName(''); setExtra({});
      toast({ kind: 'ok', text: `${noun} “${n}” added.` });
    } catch (x) { toast({ kind: 'error', text: (x as Error).message }); }
  }
  async function save(it: Item, patch: Record<string, unknown>) {
    try { const n = await updateDef<Item>(TABLE[kind], it.id, patch); setItems(l => l.map(x => (x.id === it.id ? n : x))); }
    catch (x) { toast({ kind: 'error', text: (x as Error).message }); }
  }
  async function move(i: number, d: -1 | 1) {
    const a = [...items]; [a[i], a[i + d]] = [a[i + d], a[i]];
    setItems(() => a.map((x, k) => ({ ...x, position: k + 1 })));
    try { await reorderDefs(TABLE[kind], a.map(x => x.id)); } catch (x) { toast({ kind: 'error', text: (x as Error).message }); }
  }
  async function remove(it: Item) {
    try {
      await deleteDef(TABLE[kind], it.id);
      setItems(l => l.filter(x => x.id !== it.id));
      // entries lose the reference, exactly as the database did
      update(d => ({ ...d, entries: d.entries.map(r => kind === 'pos' && r.p === it.id ? { ...r, p: null } : kind === 'classes' && r.c === it.id ? { ...r, c: null }
        : kind === 'tags' && r.tg.includes(it.id) ? { ...r, tg: r.tg.filter(t => t !== it.id) } : kind === 'fields' && it.id in r.f ? { ...r, f: Object.fromEntries(Object.entries(r.f).filter(([k]) => k !== it.id)) } : r) }));
      toast({ kind: 'ok', text: `${noun} “${it.name}” deleted.` });
    } catch (x) { toast({ kind: 'error', text: (x as Error).message }); }
    setDel(null);
  }

  return (
    <div className="lx-defs">
      {editable && (
        <form className="lx-defnew" onSubmit={create}>
          <input className="w-input" value={name} onChange={e => setName(e.target.value)} placeholder={`New ${noun.toLowerCase()}`} aria-label={`Name of the new ${noun.toLowerCase()}`} maxLength={60} />
          {kind === 'pos' && <input className="w-input sm" value={extra.abbr ?? ''} onChange={e => setExtra({ ...extra, abbr: e.target.value })} placeholder="Abbreviation" aria-label="Abbreviation" maxLength={20} />}
          {kind === 'fields' && <>
            <select className="w-select" value={extra.kind ?? 'text'} onChange={e => setExtra({ ...extra, kind: e.target.value })} aria-label="Kind of value">{FIELD_KINDS.map(k => <option key={k.value} value={k.value}>{k.label}</option>)}</select>
            <select className="w-select" value={extra.section ?? 'grammar'} onChange={e => setExtra({ ...extra, section: e.target.value })} aria-label="Shown in section">{SECTIONS.filter(s => ['basic', 'meaning', 'grammar', 'usage', 'metadata'].includes(s.key)).map(s => <option key={s.key} value={s.key}>{s.label}</option>)}</select>
            {(extra.kind === 'choice' || extra.kind === 'multichoice') && <input className="w-input" value={extra.options ?? ''} onChange={e => setExtra({ ...extra, options: e.target.value })} placeholder="Choices, comma-separated" aria-label="Choices" />}
          </>}
          {kind === 'reltypes' && <input className="w-input" value={extra.inverse_name ?? ''} onChange={e => setExtra({ ...extra, inverse_name: e.target.value })} placeholder="Name from the other side (empty if the same)" aria-label="Inverse name" maxLength={60} />}
          <button className="w-btn primary" disabled={!name.trim()}><Icon name="plus" />Add</button>
        </form>
      )}
      {items.length === 0 ? <p className="lx-hint">None yet.</p> : (
        <div className="d-table-wrap">
          <table className="d-table lx-deftable">
            <thead><tr>
              {ordered && <th className="w-sr">Order</th>}
              <th>Name</th>
              {kind === 'pos' && <th>Abbr.</th>}
              {kind === 'classes' && <><th>Colour</th><th>Symbol</th></>}
              {kind === 'tags' && <th>Colour</th>}
              {kind === 'fields' && <><th>Kind</th><th>Choices</th><th>Section</th></>}
              {kind === 'reltypes' && <th>From the other side</th>}
              {kind !== 'reltypes' && <th>Description</th>}
              {kind !== 'reltypes' && <th className="num">Entries</th>}
              <th className="w-sr">Actions</th>
            </tr></thead>
            <tbody>
              {items.map((it, i) => {
                const n = kind === 'reltypes' ? 0 : count(it);
                const txt = (k: string, ph = '', max = 60, cls = 'w-input sm') => (
                  <input className={cls} defaultValue={String(it[k] ?? '')} placeholder={ph} maxLength={max} aria-label={`${k} of ${it.name}`} disabled={!editable}
                    onBlur={e => { const v = e.target.value.trim(); if (v !== String(it[k] ?? '')) { if (k === 'name' && !v) { e.target.value = it.name; return; } save(it, { [k]: v || null }); } }}
                    onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
                );
                return (
                  <tr key={it.id}>
                    {ordered && <td className="lx-order">
                      <button type="button" className="w-icon sm" disabled={!editable || i === 0} onClick={() => move(i, -1)} aria-label={`Move ${it.name} up`}>↑</button>
                      <button type="button" className="w-icon sm" disabled={!editable || i === items.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${it.name} down`}>↓</button>
                    </td>}
                    <td className="lx-dname" data-l="Name">{txt('name')}</td>
                    {kind === 'pos' && <td data-l="Abbr.">{txt('abbr', '', 20, 'w-input sm narrow')}</td>}
                    {(kind === 'classes' || kind === 'tags') && <td data-l="Colour" className="lx-colorcell">
                      <select className="w-select sm" value={String(it.color ?? '')} onChange={e => save(it, { color: e.target.value || null })} aria-label={`Colour of ${it.name}`} disabled={!editable}>
                        <option value="">None</option>{COLORS.map(c => <option key={c} value={c}>{c}</option>)}
                      </select>{it.color && <i className={'sw c-' + it.color} aria-hidden />}
                    </td>}
                    {kind === 'classes' && <td data-l="Symbol">{txt('symbol', '≈', 4, 'w-input sm narrow')}</td>}
                    {kind === 'fields' && <>
                      <td data-l="Kind"><select className="w-select sm" value={String(it.kind)} onChange={e => save(it, { kind: e.target.value })} aria-label={`Kind of ${it.name}`} disabled={!editable || n > 0} title={n > 0 ? 'The kind cannot change while entries have values' : undefined}>{FIELD_KINDS.map(k => <option key={k.value} value={k.value}>{k.label}</option>)}</select></td>
                      <td className="lx-dwide" data-l="Choices">{it.kind === 'choice' || it.kind === 'multichoice' ? (
                        <input className="w-input sm" defaultValue={(it.options as string[]).join(', ')} aria-label={`Choices of ${it.name}`} disabled={!editable}
                          onBlur={e => { const o = e.target.value.split(',').map(s => s.trim()).filter(Boolean); if (o.join('|') !== (it.options as string[]).join('|')) save(it, { options: o }); }} />
                      ) : <span className="d-dim">—</span>}</td>
                      <td data-l="Section"><select className="w-select sm" value={String(it.section)} onChange={e => save(it, { section: e.target.value })} aria-label={`Section of ${it.name}`} disabled={!editable}>
                        {SECTIONS.filter(s => ['basic', 'meaning', 'grammar', 'usage', 'metadata'].includes(s.key)).map(s => <option key={s.key} value={s.key}>{s.label}</option>)}</select></td>
                    </>}
                    {kind === 'reltypes' && <td className="lx-dwide" data-l="From the other side">{txt('inverse_name', 'same as name')}</td>}
                    {kind !== 'reltypes' && <td className="lx-dwide" data-l="Description">{txt('description', 'Optional', 2000)}</td>}
                    {kind !== 'reltypes' && <td className="num lx-dcount" data-l="Entries">{filterParam && n > 0 ? <Link href={`/l/${langId}/dictionary?${filterParam}=${it.id}`} title={`Show these ${n} entries`}>{n.toLocaleString()}</Link> : n.toLocaleString()}</td>}
                    <td className="lx-rowacts">{editable && <button type="button" className="w-icon sm" onClick={() => setDel(it)} aria-label={`Delete ${it.name}`}><Icon name="trash" /></button>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {del && <Confirm title={`Delete ${noun.toLowerCase()} “${del.name}”?`} action="Delete"
        body={kind === 'reltypes' ? <p>Relationships of this type are deleted too.</p> : <p>{count(del) > 0 ? <><b>{count(del).toLocaleString()}</b> {count(del) === 1 ? 'entry uses' : 'entries use'} it. The entries stay; they just lose this {noun.toLowerCase()}{kind === 'fields' ? ' and its values' : ''}.</> : 'No entry uses it.'}</p>}
        onConfirm={() => remove(del)} onClose={() => setDel(null)} />}
    </div>
  );
}
