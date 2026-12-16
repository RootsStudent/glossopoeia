'use client';
/* An inflection table drawn as rows × columns (used by the editor, entries and public dictionaries). */
import { cells, type Cell, type Paradigm } from '@/lib/lexicon/polyglot';

/* ───────────────────── the grid: rows × columns of a table's cells ───────────────────── */
function layout(p: Paradigm) {
  const dims = p.dims.filter(d => d.name.trim() && d.values.some(v => v.trim()));
  const all = cells(p);
  if (dims.length <= 1) return { cols: [dims[0]?.name ?? ''], rows: all.map(c => ({ label: c.values.join(' ') || p.name, cells: [c] })) };
  const last = dims[dims.length - 1].values.filter(v => v.trim());
  const rows: { label: string; cells: Cell[] }[] = [];
  for (let i = 0; i < all.length; i += last.length) rows.push({ label: all[i].values.slice(0, -1).join(' '), cells: all.slice(i, i + last.length) });
  return { cols: last, rows };
}
export function ParadigmGrid({ p, forms, render }: { p: Paradigm; forms: Map<string, string>; render?: (c: Cell, generated: string) => React.ReactNode }) {
  const { cols, rows } = layout(p);
  const multi = cols.length > 1 || p.dims.filter(d => d.name.trim()).length > 1;
  return (
    <div className="d-table-wrap lx-pgrid-wrap">
      <table className="lx-pgrid">
        {multi && <thead><tr><th />{cols.map(c => <th key={c} scope="col">{c}</th>)}</tr></thead>}
        <tbody>{rows.map(r => (
          <tr key={r.label}><th scope="row">{r.label}</th>{r.cells.map(c => <td key={c.key}>{render ? render(c, forms.get(c.key) ?? '') : <span className="lx-serif">{forms.get(c.key)}</span>}</td>)}</tr>
        ))}</tbody>
      </table>
    </div>
  );
}

