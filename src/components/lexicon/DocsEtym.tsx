'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Dict, Row } from '@/lib/lexicon/types';
import { REL_KINDS, canEdit } from '@/lib/lexicon/types';
import { isAbbr, parse, type Block, type Inline } from '@/lib/lexicon/markup';
import { deleteDef, etymGraph, etymSummary, grammarDocs, insertDef, updateDef, type EtymEdge, type EtymNode, type GrammarDoc } from '@/lib/lexicon/client';
import { Icon } from '@/components/icons';
import { useDict } from './DictProvider';
import { PageHead } from './LangPages';
import { Confirm, Empty, fmtTime, useToast } from './ui';

/* ═════════════════════════ Grammar ═════════════════════════ */

export function GrammarPage({ dict }: { dict: Dict }) {
  const { langId } = useDict();
  const sp = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const editable = canEdit(dict.role);
  const [docs, setDocs] = useState<GrammarDoc[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const sel = sp.get('doc');
  const load = useCallback(() => grammarDocs(langId).then(setDocs, e => setErr((e as Error).message)), [langId]);
  useEffect(() => { void load(); }, [load]);
  const cur = docs?.find(d => d.id === sel) ?? docs?.[0] ?? null;
  const [editing, setEditing] = useState(false);
  const go = (id: string) => router.replace(`/l/${langId}/grammar?doc=${id}`, { scroll: false });

  const groups = useMemo(() => {
    const m = new Map<string, GrammarDoc[]>();
    for (const d of docs ?? []) { const k = d.section?.trim() || ''; m.set(k, [...(m.get(k) ?? []), d]); }
    return [...m.entries()];
  }, [docs]);

  async function create() {
    try {
      const d = await insertDef<GrammarDoc>('lx_grammar_docs', { language_id: langId, title: 'Untitled section', body: '', section: cur?.section ?? null, position: (docs?.length ?? 0) + 1 });
      setDocs(x => [...(x ?? []), d]); go(d.id); setEditing(true);
    } catch (e) { toast({ kind: 'error', text: (e as Error).message }); }
  }
  async function move(d: GrammarDoc, by: number) {
    if (!docs) return;
    const a = [...docs]; const i = a.findIndex(x => x.id === d.id); const j = i + by;
    if (j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j], a[i]];
    setDocs(a.map((x, k) => ({ ...x, position: k + 1 })));
    try { await Promise.all(a.map((x, k) => updateDef('lx_grammar_docs', x.id, { position: k + 1 }))); } catch (e) { toast({ kind: 'error', text: (e as Error).message }); }
  }

  if (err) return <div className="lx-state" role="alert"><b>The grammar could not be loaded.</b><p>{err}</p></div>;
  if (!docs) return <div className="lx-state" aria-busy="true"><span className="lx-spinner" aria-hidden />Loading the grammar…</div>;
  return (
    <div className="lx-page lx-grammar">
      <PageHead dict={dict} title="Grammar" lede="The language’s grammar as documents: headings, tables, glossed examples, IPA and links to dictionary entries.">
        {editable && <button type="button" className="w-btn primary" onClick={create}><Icon name="plus" />New document</button>}
      </PageHead>
      {docs.length === 0 ? (
        <Empty icon="grammar" title="No grammar written yet">
          <p>Start with an overview, then a document per topic: sounds, nouns, verbs, word order. Group them into parts with the Part field.</p>
          {editable && <button type="button" className="w-btn primary" onClick={create}><Icon name="plus" />Write the first document</button>}
        </Empty>
      ) : (
        <div className="lx-split">
          <aside className="lx-splitnav" aria-label="Grammar documents">
            {groups.map(([sec, list]) => (
              <Fragment key={sec || '_'}>
                {sec && <div className="lx-sub">{sec}</div>}
                <ul className="lx-navlist">{list.map(d => (
                  <li key={d.id}><button type="button" aria-current={cur?.id === d.id} onClick={() => { if (editing && !confirm('Leave this document without saving?')) return; setEditing(false); go(d.id); }}>
                    <span><b>{d.title}</b></span>
                  </button></li>
                ))}</ul>
              </Fragment>
            ))}
          </aside>
          <section className="lx-splitmain">
            {cur && (editing && editable
              ? <DocEditor key={cur.id} dict={dict} doc={cur} sections={groups.map(g => g[0]).filter(Boolean)} onDone={d => { if (d) setDocs(x => (x ?? []).map(y => (y.id === d.id ? d : y))); setEditing(false); }}
                  onDelete={() => { setDocs(x => (x ?? []).filter(y => y.id !== cur.id)); setEditing(false); router.replace(`/l/${langId}/grammar`); }} />
              : <DocView dict={dict} doc={cur} editable={editable} onEdit={() => setEditing(true)} onMove={by => move(cur, by)} first={docs[0]?.id === cur.id} last={docs[docs.length - 1]?.id === cur.id} />)}
          </section>
        </div>
      )}
    </div>
  );
}

function DocView({ dict, doc, editable, onEdit, onMove, first, last }: { dict: Dict; doc: GrammarDoc; editable: boolean; onEdit: () => void; onMove: (by: number) => void; first: boolean; last: boolean }) {
  const blocks = useMemo(() => parse(doc.body), [doc.body]);
  const heads = blocks.filter(b => b.type === 'h') as Extract<Block, { type: 'h' }>[];
  return (
    <article className="lx-doc">
      <header className="lx-dochead">
        <div>{doc.section && <span className="lx-sub">{doc.section}</span>}<h2>{doc.title}</h2><span className="d-dim">Last changed {fmtTime(doc.updated_at)}</span></div>
        {editable && <div className="lx-row">
          <button type="button" className="w-icon sm" onClick={() => onMove(-1)} disabled={first} aria-label="Move this document up"><span aria-hidden>↑</span></button>
          <button type="button" className="w-icon sm" onClick={() => onMove(1)} disabled={last} aria-label="Move this document down"><span aria-hidden>↓</span></button>
          <button type="button" className="w-btn sm" onClick={onEdit}><Icon name="edit" />Edit</button>
        </div>}
      </header>
      {heads.length > 2 && <nav className="lx-doctoc" aria-label="In this document">{heads.map(h => <a key={h.id} href={'#' + h.id} className={'l' + h.level}>{plain(h.text)}</a>)}</nav>}
      {blocks.length ? <Render blocks={blocks} dict={dict} /> : <p className="lx-hint">Empty. {editable ? 'Choose Edit to write it.' : ''}</p>}
    </article>
  );
}
const plain = (xs: Inline[]) => xs.map(x => x.v).join('');

function Render({ blocks, dict }: { blocks: Block[]; dict: Dict }) {
  const { langId } = useDict();
  const heads = useMemo(() => { const m = new Map<string, Row>(); for (const r of dict.entries) { const k = r.h.toLowerCase(); if (!m.has(k)) m.set(k, r); } return m; }, [dict.entries]);
  const I = ({ xs }: { xs: Inline[] }) => <>{xs.map((x, i) => {
    if (x.t === 'b') return <b key={i}>{x.v}</b>;
    if (x.t === 'i') return <i key={i}>{x.v}</i>;
    if (x.t === 'ipa') return <span key={i} className="lx-ipa-in">{x.phonetic ? `[${x.v}]` : `/${x.v}/`}</span>;
    if (x.t === 'link') { const r = heads.get(x.v.toLowerCase()); return r ? <Link key={i} href={`/l/${langId}/entry/${r.id}`} className="lx-entrylink" title={r.d[0] ?? r.tr[0] ?? ''}>{x.v}</Link> : <span key={i} className="lx-entrylink missing" title={`No entry “${x.v}” in this dictionary`}>{x.v}</span>; }
    return <Fragment key={i}>{x.v}</Fragment>;
  })}</>;
  const G = ({ g }: { g: string }) => <>{g.split(/([-=.:])/).map((p, i) => (isAbbr(p) ? <span key={i} className="lx-sc">{p.toLowerCase()}</span> : <Fragment key={i}>{p}</Fragment>))}</>;
  return (
    <div className="lx-docbody">
      {blocks.map((b, k) => {
        if (b.type === 'h') { const H = (`h${b.level + 2}`) as 'h3' | 'h4' | 'h5'; return <H key={k} id={b.id}><I xs={b.text} /></H>; }
        if (b.type === 'p') return <p key={k}><I xs={b.text} /></p>;
        if (b.type === 'ul') return <ul key={k}>{b.items.map((it, i) => <li key={i}><I xs={it} /></li>)}</ul>;
        if (b.type === 'table') return (
          <div key={k} className="d-table-wrap lx-doctable"><table className="d-table">
            {b.head && <thead><tr>{b.head.map((c, i) => <th key={i}><I xs={c} /></th>)}</tr></thead>}
            <tbody>{b.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}><I xs={c} /></td>)}</tr>)}</tbody>
          </table></div>
        );
        return (
          <figure key={k} className="lx-ex">
            <span className="lx-exn">({b.n})</span>
            <div>
              <div className="lx-igt">{b.words.map((w, i) => <span key={i} className="lx-igtw"><span className="lx-serif">{w}</span>{b.gloss.length > 0 && <span className="lx-igtg"><G g={b.gloss[i] ?? ''} /></span>}</span>)}</div>
              {b.gloss.length > b.words.length && <p className="lx-err">The gloss has more words than the example.</p>}
              {b.free && <figcaption>{b.free}</figcaption>}
            </div>
          </figure>
        );
      })}
    </div>
  );
}

function DocEditor({ dict, doc, sections, onDone, onDelete }: { dict: Dict; doc: GrammarDoc; sections: string[]; onDone: (d: GrammarDoc | null) => void; onDelete: () => void }) {
  const toast = useToast();
  const [title, setTitle] = useState(doc.title), [section, setSection] = useState(doc.section ?? ''), [body, setBody] = useState(doc.body);
  const [busy, setBusy] = useState(false), [del, setDel] = useState(false);
  const ta = useRef<HTMLTextAreaElement>(null);
  const dirty = title !== doc.title || (section || null) !== (doc.section || null) || body !== doc.body;
  const blocks = useMemo(() => parse(body), [body]);
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', h); return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);
  async function save() {
    if (!title.trim()) { toast({ kind: 'error', text: 'A document needs a title.' }); return; }
    setBusy(true);
    try {
      const d = await updateDef<GrammarDoc>('lx_grammar_docs', doc.id, { title: title.trim(), section: section.trim() || null, body, updated_at: new Date().toISOString() });
      toast({ kind: 'ok', text: 'Saved.' }); onDone(d);
    } catch (e) { toast({ kind: 'error', text: (e as Error).message }); }
    setBusy(false);
  }
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); void save(); } };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });
  const selRef = useRef<[number, number] | null>(null);   // the last cursor position; before any, insert at the end
  function insert(before: string, after = '', block = false) {
    const t = ta.current; if (!t) return;
    const [s, e] = selRef.current ?? [body.length, body.length];
    const sel = body.slice(s, e);
    const pre = block && s > 0 ? (body.slice(0, s).endsWith('\n\n') ? '' : body.slice(0, s).endsWith('\n') ? '\n' : '\n\n') : '';
    const post = block && e < body.length && !body.slice(e).startsWith('\n') ? '\n\n' : '';
    const next = body.slice(0, s) + pre + before + sel + after + post + body.slice(e);
    setBody(next);
    const at = s + pre.length + before.length + sel.length;
    selRef.current = [at, at];
    requestAnimationFrame(() => { t.focus(); t.setSelectionRange(at, at); });
  }
  return (
    <div className="lx-doced">
      <div className="lx-grid2">
        <label className="w-label">Title<input className="w-input" value={title} onChange={e => setTitle(e.target.value)} maxLength={200} /></label>
        <label className="w-label">Part <small>(groups documents, optional)</small><input className="w-input" list="lx-docsecs" value={section} onChange={e => setSection(e.target.value)} maxLength={120} placeholder="Phonology, Nouns, Verbs…" /></label>
        <datalist id="lx-docsecs">{sections.map(s => <option key={s} value={s} />)}</datalist>
      </div>
      <div className="lx-doctools" role="toolbar" aria-label="Insert">
        <button type="button" className="w-btn sm" onClick={() => insert('## ', '', true)}>Heading</button>
        <button type="button" className="w-btn sm" onClick={() => insert('**', '**')}><b>B</b></button>
        <button type="button" className="w-btn sm" onClick={() => insert('*', '*')}><i>I</i></button>
        <button type="button" className="w-btn sm" onClick={() => insert('| Case | Singular | Plural |\n|---|---|---|\n| Nominative |  |  |\n', '', true)}>Table</button>
        <button type="button" className="w-btn sm" onClick={() => insert('ex: ', '\ngl: \ntr: \'\'', true)}>Glossed example</button>
        <button type="button" className="w-btn sm" onClick={() => insert('/', '/')}>IPA</button>
        <button type="button" className="w-btn sm" onClick={() => insert('[[', ']]')}>Link to entry</button>
        <button type="button" className="w-btn sm" onClick={() => insert('- ', '', true)}>List</button>
      </div>
      <div className="lx-docpanes">
        <textarea ref={ta} className="w-input lx-docsrc" value={body} onChange={e => setBody(e.target.value)} onSelect={e => { const t = e.currentTarget; selRef.current = [t.selectionStart, t.selectionEnd]; }} spellCheck maxLength={200000} aria-label="Document text"
          placeholder={'# Nouns\n\nNouns take -i in the plural:\n\nex: kanis-i domu\ngl: dog-PL house\ntr: \'the dogs\' house\'\n\nSee [[kanis]].'} />
        <div className="lx-docprev" aria-label="Preview">{blocks.length ? <Render blocks={blocks} dict={dict} /> : <p className="lx-hint">The preview appears here.</p>}</div>
      </div>
      <details className="lx-help"><summary>Formatting</summary>
        <ul>
          <li><code># Heading</code>, <code>## Subheading</code>; a blank line starts a new paragraph; <code>**bold**</code>, <code>*italic*</code>; <code>- </code> for lists.</li>
          <li>Tables: rows of <code>| cell | cell |</code>; a row of <code>|---|---|</code> under the first makes it the header.</li>
          <li>Glossed examples: <code>ex:</code> the sentence, <code>gl:</code> its word-by-word gloss (words line up, abbreviations like PL show in small capitals), <code>tr:</code> the translation.</li>
          <li><code>/ipa/</code> or <code>[ipa]</code> for transcriptions; <code>[[headword]]</code> links to the entry.</li>
        </ul>
      </details>
      <div className="lx-row lx-docacts">
        <button type="button" className="w-btn primary" onClick={save} disabled={busy || !dirty}>{busy ? 'Saving…' : 'Save'}</button>
        <button type="button" className="w-btn" onClick={() => { if (!dirty || confirm('Discard your changes?')) onDone(null); }}>Cancel</button>
        {dirty && <span className="lx-dirty">Unsaved changes</span>}
        <span className="d-sp" />
        <button type="button" className="w-btn danger" onClick={() => setDel(true)}><Icon name="trash" />Delete</button>
      </div>
      {del && <Confirm title={`Delete “${doc.title}”?`} action="Delete document" typed={doc.body.length > 400 ? doc.title : undefined} onClose={() => setDel(false)}
        body={<p>The document is deleted for good. Entries it links to are not affected.</p>}
        onConfirm={async () => { try { await deleteDef('lx_grammar_docs', doc.id); onDelete(); } catch (e) { toast({ kind: 'error', text: (e as Error).message }); setDel(false); } }} />}
    </div>
  );
}

/* ═════════════════════════ Etymology ═════════════════════════ */

const UP = new Set(['inherited_from', 'derived_from', 'borrowed_from', 'has_root']);   // from → to points to the older word
const SIDE = new Set(['cognate', 'variant_of', 'dialectal_equivalent']);
const kindLabel = (k: string, dir: 'out' | 'in') => { const r = REL_KINDS.find(x => x.kind === k); return r ? (dir === 'out' ? r.out : r.in) : k; };

export function EtymologyPage({ dict }: { dict: Dict }) {
  const { langId } = useDict();
  const sp = useSearchParams();
  const router = useRouter();
  const sel = sp.get('entry');
  const [sum, setSum] = useState<Awaited<ReturnType<typeof etymSummary>> | null>(null);
  const [q, setQ] = useState('');
  useEffect(() => { etymSummary(langId).then(setSum, () => setSum(null)); }, [langId]);
  const hits = q.trim() ? dict.entries.filter(r => r.h.toLowerCase().includes(q.trim().toLowerCase()) || (r.d[0] ?? '').toLowerCase().includes(q.trim().toLowerCase())).slice(0, 8) : [];
  const pick = (id: string) => { setQ(''); router.replace(`/l/${langId}/etymology?entry=${id}`, { scroll: false }); };
  const n = dict.entries.length;
  return (
    <div className="lx-page lx-etym">
      <PageHead dict={dict} title="Etymology" lede="Where words come from: proto-forms and ancestors, borrowings, descendants and cognates across the languages you can open, and each word’s historical forms and changes." />
      {sum && (
        <dl className="lx-checkstats">
          <div><dt>With an etymology</dt><dd>{sum.with_ety.toLocaleString()}</dd></div>
          <div><dt>Inherited</dt><dd>{sum.inherited.toLocaleString()}</dd></div>
          <div><dt>Borrowed</dt><dd>{sum.borrowed.toLocaleString()}</dd></div>
          <div><dt>Origin not recorded</dt><dd>{Math.max(0, n - sum.with_ety).toLocaleString()}</dd></div>
        </dl>
      )}
      <section className="lx-block">
        <h2>Word history</h2>
        <div className="lx-pick lx-etympick">
          <input className="w-input" value={q} onChange={e => setQ(e.target.value)} placeholder="Find a word to trace" aria-label="Find a word"
            onKeyDown={e => { if (e.key === 'Enter' && hits[0]) pick(hits[0].id); }} />
          {hits.length > 0 && <ul className="lx-pick-res">{hits.map(r => <li key={r.id}><button type="button" onClick={() => pick(r.id)}><b>{r.h}</b><span>{r.d[0] ?? r.tr[0] ?? ''}</span><small>{r.e ? 'has etymology' : ''}</small></button></li>)}</ul>}
        </div>
        {sel ? <History entryId={sel} onPick={pick} /> : <p className="lx-hint">Choose a word to see its ancestors, descendants and cognates as a tree, and its forms through time.</p>}
      </section>
      {sum && (
        <div className="lx-statgrid">
          <section className="lx-block lx-bars"><h2>Sources of loanwords</h2>
            {sum.sources.length ? <table><tbody>{sum.sources.map(s => { const max = sum.sources[0].n; return <tr key={s.name}><th scope="row">{s.name}</th><td className="lx-bar"><i style={{ width: `${(s.n / max) * 100}%` }} /></td><td className="num">{s.n.toLocaleString()}</td></tr>; })}</tbody></table>
              : <p className="lx-hint">No borrowings recorded. Mark them in an entry’s Etymology section or with a “Borrowed from” relationship.</p>}
          </section>
          <section className="lx-block"><h2>Most productive roots</h2>
            {sum.roots.length ? <ol className="lx-rootlist">{sum.roots.map(r => <li key={r.id}><button type="button" className="d-linkbtn lx-serif" onClick={() => pick(r.id)}>{r.headword}</button><span className="d-dim">{r.n.toLocaleString()} {r.n === 1 ? 'word' : 'words'}</span></li>)}</ol>
              : <p className="lx-hint">Words that others descend from, are derived from or have as their root appear here.</p>}
          </section>
        </div>
      )}
    </div>
  );
}

function History({ entryId, onPick }: { entryId: string; onPick: (id: string) => void }) {
  const { langId } = useDict();
  const [g, setG] = useState<{ nodes: EtymNode[]; edges: EtymEdge[] } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { setG(null); setErr(null); etymGraph(entryId, 5).then(setG, e => setErr((e as Error).message)); }, [entryId]);
  if (err) return <p className="w-alert" role="alert">{err}</p>;
  if (!g) return <div className="lx-state" aria-busy="true"><span className="lx-spinner" aria-hidden />Tracing…</div>;
  const me = g.nodes.find(n => n.id === entryId);
  if (!me) return <p className="lx-hint">This word could not be found.</p>;
  // generations: older words above (negative), younger below; cognates beside
  const gen = new Map<string, number>([[entryId, 0]]);
  for (let pass = 0; pass < 12; pass++) {
    let changed = false;
    for (const e of g.edges) {
      const a = gen.get(e.from), b = gen.get(e.to);
      const set = (id: string, v: number) => { if (!gen.has(id)) { gen.set(id, v); changed = true; } };
      if (UP.has(e.kind)) { if (a != null) set(e.to, a - 1); if (b != null) set(e.from, b + 1); }
      else if (SIDE.has(e.kind)) { if (a != null) set(e.to, a); if (b != null) set(e.from, b); }
    }
    if (!changed) break;
  }
  const rows = new Map<number, EtymNode[]>();
  for (const n of g.nodes) { const k = gen.get(n.id) ?? 0; rows.set(k, [...(rows.get(k) ?? []), n]); }
  const levels = [...rows.keys()].sort((a, b) => a - b);
  const W = 170, H = 64, GX = 26, GY = 56;
  const widest = Math.max(...levels.map(l => rows.get(l)!.length));
  const width = Math.max(1, widest) * (W + GX) + GX;
  const pos = new Map<string, { x: number; y: number }>();
  levels.forEach((l, li) => {
    const list = rows.get(l)!.sort((a, b) => (a.id === entryId ? -1 : b.id === entryId ? 1 : a.language_name.localeCompare(b.language_name) || a.headword.localeCompare(b.headword)));
    const off = (width - list.length * (W + GX) + GX) / 2;
    list.forEach((n, i) => pos.set(n.id, { x: off + i * (W + GX), y: GY / 2 + li * (H + GY) }));
  });
  const height = levels.length * (H + GY);
  const forms = me.ety?.forms ?? [];
  return (
    <div className="lx-hist">
      {g.nodes.length > 1 ? (
        <div className="lx-treewrap">
          <svg className="lx-tree" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`History of ${me.headword}`}>
            <defs><marker id="lx-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" className="lx-arrowhead" /></marker></defs>
            {g.edges.map(e => {
              const a = pos.get(e.from), b = pos.get(e.to); if (!a || !b) return null;
              const up = UP.has(e.kind);
              const x1 = a.x + W / 2, y1 = up ? a.y : a.y + H / 2, x2 = b.x + W / 2, y2 = up ? b.y + H : b.y + H / 2;
              const side = !up && Math.abs(a.y - b.y) < 2;
              const [sx1, sx2] = side ? (a.x < b.x ? [a.x + W, b.x] : [a.x, b.x + W]) : [x1, x2];
              return (
                <g key={e.id} className={'lx-edge k-' + e.kind}>
                  <path d={side ? `M${sx1} ${y1} L${sx2} ${y2}` : `M${x1} ${y1} C${x1} ${(y1 + y2) / 2} ${x2} ${(y1 + y2) / 2} ${x2} ${y2}`} markerEnd={up ? 'url(#lx-arrow)' : undefined} />
                  <text x={(side ? (sx1 + sx2) / 2 : (x1 + x2) / 2)} y={(y1 + y2) / 2 - 4} textAnchor="middle">{kindLabel(e.kind, 'out').toLowerCase()}</text>
                </g>
              );
            })}
            {g.nodes.map(n => { const p = pos.get(n.id)!; return (
              <g key={n.id} className={'lx-node' + (n.id === entryId ? ' me' : '') + (n.language_id !== me.language_id ? ' other' : '')} transform={`translate(${p.x} ${p.y})`} tabIndex={0} role="button"
                aria-label={`${n.headword}, ${n.language_name}`} onClick={() => onPick(n.id)} onKeyDown={e => { if (e.key === 'Enter') onPick(n.id); }}>
                <rect width={W} height={H} rx={6} />
                <text x={10} y={18} className="lang">{n.language_name.length > 24 ? n.language_name.slice(0, 23) + '…' : n.language_name}</text>
                <text x={10} y={38} className="hw">{n.headword.length > 18 ? n.headword.slice(0, 17) + '…' : n.headword}</text>
                <text x={10} y={55} className="gl">{(n.gloss ?? '').length > 26 ? (n.gloss ?? '').slice(0, 25) + '…' : n.gloss ?? ''}</text>
              </g>
            ); })}
          </svg>
        </div>
      ) : <p className="lx-hint">No ancestors, descendants or cognates are linked to <b className="lx-serif">{me.headword}</b>. Add “Inherited from”, “Borrowed from”, “Derived from” or “Cognate” relationships in the entry.</p>}

      <div className="lx-histcard">
        <div className="lx-dochead"><div><span className="lx-sub">{me.language_name}</span><h3 className="lx-serif">{me.headword}</h3>{me.ipa && <span className="lx-ipa">/{me.ipa}/</span>} {me.gloss && <span>‘{me.gloss}’</span>}</div>
          {me.language_id === langId ? <Link href={`/l/${langId}/entry/${me.id}`} className="w-btn sm">Open entry</Link> : <Link href={`/l/${me.language_id}/entry/${me.id}`} className="w-btn sm">Open in {me.language_name}</Link>}</div>
        {forms.length > 0 && (
          <ol className="lx-timeline" aria-label="Forms through time">
            {forms.map((f, i) => <li key={i}><span className="lx-sub">{f.label || `Stage ${i + 1}`}</span><b className="lx-serif">{f.form}</b></li>)}
            <li className="now"><span className="lx-sub">{me.language_name}</span><b className="lx-serif">{me.headword}</b></li>
          </ol>
        )}
        <dl className="lx-etymdl">
          {me.ety?.origin && <><dt>Origin</dt><dd className="lx-serif">{me.ety.origin}</dd></>}
          {me.ety?.source_language && <><dt>Source language</dt><dd>{me.ety.source_language}</dd></>}
          {me.ety?.borrowing && <><dt>Borrowing</dt><dd>{me.ety.borrowing}</dd></>}
          {me.ety?.sound_changes && <><dt>Sound changes</dt><dd className="lx-pre">{me.ety.sound_changes}</dd></>}
          {me.ety?.semantic && <><dt>Meaning over time</dt><dd className="lx-pre">{me.ety.semantic}</dd></>}
        </dl>
        {!me.ety && !forms.length && <p className="lx-hint">The origin of this word is not recorded. That is fine: not every word has a known history.</p>}
      </div>
    </div>
  );
}
