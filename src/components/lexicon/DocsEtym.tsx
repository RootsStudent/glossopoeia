'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Dict, Row } from '@/lib/lexicon/types';
import { canEdit } from '@/lib/lexicon/types';
import { isAbbr, parse, type Block, type Inline } from '@/lib/lexicon/markup';
import { deleteDef, grammarDocs, insertDef, updateDef, type GrammarDoc } from '@/lib/lexicon/client';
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
