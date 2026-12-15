'use client';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Dict, Row } from '@/lib/lexicon/types';
import type { Col, Sort } from '@/lib/lexicon/query';
import { Icon } from '@/components/icons';

const ROW = 34, HEAD = 34, OVERSCAN = 10, SEL_W = 36, OPEN_W = 30;

/* The dictionary table. Only the rows in view are drawn, so tens of thousands of entries scroll
   smoothly. Keyboard: arrows move between cells, Enter or F2 edits, Escape cancels, Space selects
   the row, Ctrl+Enter opens the entry, Ctrl+A selects every row in the current results. */
export function DataGrid({ rows, cols, widths, sort, dict, selected, editable, onSort, onResize, onReorder, onSelect, onSelectAll, onOpen, onEdit }: {
  rows: Row[]; cols: Col[]; widths: Record<string, number>; sort: { key: string; dir: 'asc' | 'desc' }; dict: Dict;
  selected: Set<string>; editable: boolean;
  onSort: (s: Sort) => void; onResize: (key: string, w: number) => void; onReorder: (from: string, to: string) => void;
  onSelect: (id: string, how: 'toggle' | 'range' | 'only') => void; onSelectAll: (on: boolean) => void;
  onOpen: (r: Row) => void; onEdit: (r: Row, c: Col, value: unknown) => Promise<boolean>;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(0);
  const [height, setHeight] = useState(600);
  const [cell, setCell] = useState<{ r: number; c: number } | null>(null);
  const [editing, setEditing] = useState<{ id: string; key: string } | null>(null);
  const [drag, setDrag] = useState<string | null>(null);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => { try { const m = matchMedia('(max-width: 699px)'); setNarrow(m.matches); const f = () => setNarrow(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); } catch { return undefined; } }, []);
  const w = (c: Col) => widths[c.key] ?? (narrow ? Math.min(c.width, c.key === 'h' ? 112 : c.key === 'd' ? 200 : 120) : c.width);
  const total = SEL_W + OPEN_W + cols.reduce((s, c) => s + w(c), 0);
  const tags = useMemo(() => new Map(dict.tags.map(t => [t.id, t])), [dict.tags]);
  const classes = useMemo(() => new Map(dict.classes.map(c => [c.id, c])), [dict.classes]);

  useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(() => setHeight(el.clientHeight));
    ro.observe(el); setHeight(el.clientHeight);
    return () => ro.disconnect();
  }, []);
  // results changed: back to the top, keep the active cell in range
  useEffect(() => { setCell(c => (c && c.r < rows.length ? c : null)); }, [rows.length]);

  const first = Math.max(0, Math.floor(top / ROW) - OVERSCAN);
  const last = Math.min(rows.length, Math.ceil((top + height) / ROW) + OVERSCAN);

  const reveal = useCallback((r: number) => {
    const el = box.current; if (!el) return;
    const y = r * ROW;
    if (y < el.scrollTop) el.scrollTop = y;
    else if (y + ROW + HEAD > el.scrollTop + el.clientHeight) el.scrollTop = y + ROW + HEAD - el.clientHeight;
  }, []);

  // yes/no fields flip at once; everything else opens an editor in the cell
  const startEdit = (r: Row, c: Col) => {
    if (c.field?.kind === 'boolean') { void onEdit(r, c, !(r.f[c.field.id] === true)); return; }
    setEditing({ id: r.id, key: c.key });
  };
  const allOn = rows.length > 0 && rows.every(r => selected.has(r.id));
  const someOn = !allOn && rows.some(r => selected.has(r.id));

  function onKey(e: React.KeyboardEvent) {
    if (editing) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') { e.preventDefault(); onSelectAll(true); return; }
    if (!rows.length) return;
    const c0 = cell ?? { r: 0, c: 0 };
    const mv = (r: number, c: number) => { const n = { r: Math.max(0, Math.min(rows.length - 1, r)), c: Math.max(0, Math.min(cols.length - 1, c)) }; setCell(n); reveal(n.r); e.preventDefault(); };
    const page = Math.max(1, Math.floor(height / ROW) - 2);
    switch (e.key) {
      case 'ArrowDown': return mv(c0.r + 1, c0.c);
      case 'ArrowUp': return mv(c0.r - 1, c0.c);
      case 'ArrowRight': return mv(c0.r, c0.c + 1);
      case 'ArrowLeft': return mv(c0.r, c0.c - 1);
      case 'PageDown': return mv(c0.r + page, c0.c);
      case 'PageUp': return mv(c0.r - page, c0.c);
      case 'Home': return mv(e.ctrlKey ? 0 : c0.r, 0);
      case 'End': return mv(e.ctrlKey ? rows.length - 1 : c0.r, cols.length - 1);
      case ' ': if (cell) { e.preventDefault(); onSelect(rows[cell.r].id, 'toggle'); } return;
      case 'Enter': case 'F2':
        if (!cell) return;
        e.preventDefault();
        if (e.ctrlKey || e.metaKey || !editable || !cols[cell.c].edit) onOpen(rows[cell.r]);
        else startEdit(rows[cell.r], cols[cell.c]);
        return;
      case 'Escape': if (selected.size) { onSelectAll(false); e.preventDefault(); } return;
    }
  }

  // column resizing with the pointer
  function startResize(e: React.PointerEvent, c: Col) {
    e.preventDefault(); e.stopPropagation();
    const x0 = e.clientX, w0 = w(c);
    const move = (ev: PointerEvent) => onResize(c.key, Math.max(60, Math.min(800, w0 + ev.clientX - x0)));
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  }

  const cellText = (r: Row, c: Col) => {
    if (c.key === 'tg' || (c.type === 'tags' && c.key !== 'tg')) {
      const vals = c.key === 'tg' ? r.tg.map(id => tags.get(id)?.name).filter(Boolean) as string[] : ((c.get(r) as unknown[]) ?? []).map(v => c.options?.find(o => o.value === String(v))?.label ?? String(v));
      return vals.length ? <span className="dg-chips">{vals.slice(0, 4).map(v => <span key={v} className="dg-chip">{v}</span>)}{vals.length > 4 && <span className="dg-more">+{vals.length - 4}</span>}</span> : null;
    }
    if (c.key === 'c' && r.c) { const k = classes.get(r.c); return k ? <span className="dg-cls"><i className={'sw c-' + (k.color ?? 'slate')} aria-hidden />{k.symbol ? <b>{k.symbol}</b> : null}{k.name}</span> : null; }
    if (c.type === 'bool') return r.f[c.field!.id] === true ? <Icon name="check" className="dg-yes" /> : null;
    if (c.key === 'd' && r.d.length > 1) return <span>{r.d.map((d, i) => <span key={i} className="dg-sense"><b>{i + 1}</b>{d}</span>)}</span>;
    return c.text(r) || null;
  };

  return (
    <div className="dg" ref={box} role="grid" aria-rowcount={rows.length + 1} aria-colcount={cols.length + 2} aria-label="Dictionary entries" tabIndex={0}
      onKeyDown={onKey} onScroll={e => setTop((e.target as HTMLDivElement).scrollTop)}
      onFocus={e => { if (e.target === box.current && !cell && rows.length) setCell({ r: Math.floor(top / ROW), c: 0 }); }}>
      <div className="dg-inner" style={{ width: total, height: HEAD + rows.length * ROW }}>
        <div className="dg-head" role="row" aria-rowindex={1} style={{ width: total }}>
          <div className="dg-c dg-sel sticky" role="columnheader" style={{ width: SEL_W }}>
            <input type="checkbox" aria-label={allOn ? 'Clear the selection' : 'Select every entry shown'} checked={allOn}
              ref={el => { if (el) el.indeterminate = someOn; }} onChange={() => onSelectAll(!allOn)} />
          </div>
          <div className="dg-c dg-open sticky2" role="columnheader" style={{ width: OPEN_W, left: SEL_W }} aria-label="Open" />
          {cols.map((c, ci) => {
            const s = sort.key === c.key ? sort.dir : null;
            return (
              <div key={c.key} role="columnheader" aria-sort={s === 'asc' ? 'ascending' : s === 'desc' ? 'descending' : 'none'} aria-colindex={ci + 3}
                className={'dg-c dg-h' + (ci === 0 ? ' sticky3' : '') + (drag === c.key ? ' dragging' : '')} style={{ width: w(c), left: ci === 0 ? SEL_W + OPEN_W : undefined }}
                draggable onDragStart={e => { setDrag(c.key); e.dataTransfer.setData('text/col', c.key); e.dataTransfer.effectAllowed = 'move'; }}
                onDragEnd={() => setDrag(null)} onDragOver={e => { if (drag && drag !== c.key) e.preventDefault(); }}
                onDrop={e => { e.preventDefault(); const from = e.dataTransfer.getData('text/col'); if (from && from !== c.key) onReorder(from, c.key); setDrag(null); }}>
                <button type="button" className="dg-sort" onClick={() => onSort({ key: c.key, dir: s === 'asc' ? 'desc' : 'asc' })} title={`Sort by ${c.label}. Drag to move the column.`}>
                  <span>{c.label}</span>{s && <span className="dg-arrow" aria-hidden>{s === 'asc' ? '▲' : '▼'}</span>}
                </button>
                <span className="dg-rz" onPointerDown={e => startResize(e, c)} role="separator" aria-orientation="vertical" aria-label={`Resize ${c.label}`} />
              </div>
            );
          })}
        </div>
        {rows.slice(first, last).map((r, k) => {
          const ri = first + k, on = selected.has(r.id);
          return (
            <div key={r.id} role="row" aria-rowindex={ri + 2} aria-selected={on} className={'dg-row' + (on ? ' on' : '') + (ri % 2 ? ' odd' : '')} style={{ top: HEAD + ri * ROW, width: total }}>
              <div className="dg-c dg-sel sticky" role="gridcell" style={{ width: SEL_W }}>
                <input type="checkbox" checked={on} aria-label={`Select ${r.h}`} tabIndex={-1}
                  onClick={e => { e.stopPropagation(); onSelect(r.id, e.shiftKey ? 'range' : 'toggle'); }} onChange={() => {}} />
              </div>
              <div className="dg-c dg-open sticky2" role="gridcell" style={{ width: OPEN_W, left: SEL_W }}>
                <button type="button" className="dg-openbtn" tabIndex={-1} aria-label={`Open ${r.h}`} title="Open the entry (Ctrl+Enter)" onClick={() => onOpen(r)}><Icon name="arrow" /></button>
              </div>
              {cols.map((c, ci) => {
                const active = cell?.r === ri && cell.c === ci, isEd = editing?.id === r.id && editing.key === c.key;
                return (
                  <div key={c.key} role="gridcell" aria-colindex={ci + 3} aria-readonly={!editable || !c.edit}
                    className={'dg-c dg-v t-' + c.type + (ci === 0 ? ' dg-hw sticky3' : '') + (active ? ' active' : '') + (isEd ? ' editing' : '')}
                    style={{ width: w(c), left: ci === 0 ? SEL_W + OPEN_W : undefined }}
                    onMouseDown={e => { if (!isEd) { setCell({ r: ri, c: ci }); if (e.shiftKey) { e.preventDefault(); onSelect(r.id, 'range'); } } }}
                    onDoubleClick={() => { if (editable && c.edit) startEdit(r, c); else onOpen(r); }}
                    title={isEd ? undefined : c.text(r) || undefined}>
                    {isEd ? (
                      <CellEditor row={r} col={c} dict={dict}
                        onDone={async v => {
                          setEditing(null);
                          if (v !== undefined) await onEdit(r, c, v);
                          box.current?.focus();
                        }} />
                    ) : cellText(r, c)}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      {rows.length === 0 && <div className="dg-none">No entries match.</div>}
    </div>
  );
}

/** The in-place editor for one cell. Resolves with the new value, or undefined when cancelled. */
function CellEditor({ row, col, dict, onDone }: { row: Row; col: Col; dict: Dict; onDone: (v: unknown) => void }) {
  const done = useRef(false);
  const finish = (v: unknown) => { if (done.current) return; done.current = true; onDone(v); };
  const initial = col.key === 'd' ? row.d[0] ?? '' : col.key === 'tr' ? row.tr[0] ?? '' : col.key === 'h' ? row.h : col.key === 'i' ? row.i ?? '' : col.key === 't' ? row.t ?? '' : col.key === 'n' ? row.n ?? '' : '';
  const keys = (e: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>, v: () => unknown) => {
    if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); finish(v()); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(undefined); }
  };
  if (col.edit === 'pos' || col.edit === 'cls' || col.edit === 'status' || (col.edit === 'field' && col.field?.kind === 'choice')) {
    const list = col.edit === 'pos' ? dict.pos.map(p => ({ value: p.id, label: p.name })) : col.edit === 'cls' ? dict.classes.map(c => ({ value: c.id, label: c.name })) : col.options ?? [];
    const cur = col.edit === 'pos' ? row.p ?? '' : col.edit === 'cls' ? row.c ?? '' : col.edit === 'status' ? row.s : String(row.f[col.field!.id] ?? '');
    return (
      <select autoFocus className="dg-input" defaultValue={cur} aria-label={col.label} onKeyDown={e => keys(e, () => e.currentTarget.value)}
        onChange={e => finish(e.target.value)} onBlur={e => finish(e.target.value === cur ? undefined : e.target.value)}>
        {col.edit !== 'status' && <option value="">—</option>}
        {list.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    );
  }
  const fieldVal = col.edit === 'field' ? row.f[col.field!.id] : undefined;
  return (
    <input autoFocus className="dg-input" aria-label={col.label} type={col.field?.kind === 'number' ? 'number' : col.field?.kind === 'date' ? 'date' : 'text'}
      defaultValue={col.edit === 'field' ? (Array.isArray(fieldVal) ? fieldVal.join(', ') : String(fieldVal ?? '')) : initial}
      onFocus={e => e.currentTarget.select()}
      onKeyDown={e => keys(e, () => e.currentTarget.value)}
      onBlur={e => { const v = e.currentTarget.value; finish(v === (col.edit === 'field' ? String(fieldVal ?? '') : initial) ? undefined : v); }} />
  );
}
