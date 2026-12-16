'use client';
/* Grammar tools in the manner of PolyGlot: inflection tables (declensions and conjugations) that generate
   every form of an entry, spelling-to-pronunciation rules, an alphabetical order, and a vocabulary quiz.
   Their settings live in lx_languages.settings (see src/lib/lexicon/polyglot.ts). */
import { useEffect, useMemo, useState } from 'react';
import type { Dict, Entry, Form, Row } from '@/lib/lexicon/types';
import { canEdit } from '@/lib/lexicon/types';
import { alphabetCompare, cells, formLabel, inflect, newId, paradigmsFor, ruleProblem, spellProblem, spellToIpa, type Cell, type Paradigm, type PRule, type SpellRule } from '@/lib/lexicon/polyglot';
import { loadEntry, saveEntry, saveLanguageSetting } from '@/lib/lexicon/client';
import { Icon } from '@/components/icons';
import { useDict } from './DictProvider';
import { Confirm, Empty, useToast } from './ui';

function useSetting<T>(dict: Dict, key: string, fallback: T) {
  const { update, langId } = useDict();
  const toast = useToast();
  const raw = dict.language.settings?.[key] as T | undefined;
  // the fallback is new on every call: keep one value per stored setting so effects depending on it settle
  const stored = useMemo(() => raw ?? fallback, [raw]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async (value: T, ok?: string) => {
    try {
      const settings = await saveLanguageSetting(langId, key, value);
      update(d => ({ ...d, language: { ...d.language, settings: settings as Dict['language']['settings'] } }));
      if (ok) toast({ kind: 'ok', text: ok });
      return true;
    } catch (e) { toast({ kind: 'error', text: (e as Error).message }); return false; }
  };
  return [stored, save] as const;
}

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

/* ───────────────────── Morphology page: defining tables ───────────────────── */
export function InflectionTables({ dict }: { dict: Dict }) {
  const editable = canEdit(dict.role);
  const [list, save] = useSetting<Paradigm[]>(dict, 'paradigms', []);
  const [name, setName] = useState(''), [pos, setPos] = useState('');
  const [del, setDel] = useState<Paradigm | null>(null);
  async function add(e: React.FormEvent) {
    e.preventDefault();
    const p: Paradigm = { id: newId(), name: name.trim(), pos: pos || null, dims: [{ name: 'Number', values: ['singular', 'plural'] }], rules: [] };
    if (await save([...list, p], `Added the table “${p.name}”.`)) { setName(''); }
  }
  return (
    <section className="lx-block" id="tables">
      <h2>Inflection tables</h2>
      <p className="lx-hint">Declensions and conjugations: choose the dimensions (number, case, person, tense…), then write rules that build each form from the headword. Every entry of that part of speech shows its full table, and you can correct any form in the entry itself.</p>
      {editable && (
        <form className="lx-defnew" onSubmit={add}>
          <input className="w-input" value={name} onChange={e => setName(e.target.value)} placeholder="Name: noun declension, verb conjugation" maxLength={80} aria-label="Table name" />
          <select className="w-select" value={pos} onChange={e => setPos(e.target.value)} aria-label="Part of speech"><option value="">Any part of speech</option>{dict.pos.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          <button className="w-btn primary" disabled={!name.trim()}><Icon name="plus" />Add table</button>
        </form>
      )}
      {list.length === 0 ? (
        <Empty icon="table" title="No inflection tables yet"><p>A table lists every form a word can take, such as a noun’s cases in singular and plural, and fills them in for each entry.</p></Empty>
      ) : list.map(p => <ParadigmEditor key={p.id} dict={dict} p={p} editable={editable} onSave={np => save(list.map(x => (x.id === p.id ? np : x)), `Saved “${np.name}”.`)} onDelete={() => setDel(p)} />)}
      {del && <Confirm title={`Delete the table “${del.name}”?`} action="Delete table" onClose={() => setDel(null)}
        body={<p>Forms you corrected by hand in entries stay in their entries’ form lists.</p>}
        onConfirm={async () => { if (await save(list.filter(x => x.id !== del.id), 'Table deleted.')) setDel(null); }} />}
    </section>
  );
}

function ParadigmEditor({ dict, p: saved, editable, onSave, onDelete }: { dict: Dict; p: Paradigm; editable: boolean; onSave: (p: Paradigm) => Promise<boolean>; onDelete: () => void }) {
  const [p, setP] = useState<Paradigm>(saved);
  useEffect(() => setP(saved), [saved]);
  const dirty = JSON.stringify(p) !== JSON.stringify(saved);
  const put = (x: Partial<Paradigm>) => setP(c => ({ ...c, ...x }));
  const sampleRows = dict.entries.filter(e => !p.pos || e.p === p.pos);
  const [sample, setSample] = useState('');
  const word = sample.trim() || sampleRows[0]?.h || 'word';
  const sampleCls = dict.entries.find(e => e.h === word)?.c ?? null;
  const forms = useMemo(() => inflect(p, word, sampleCls), [p, word, sampleCls]);
  const cl = cells(p);
  const values = [...new Set(p.dims.flatMap(d => d.values.map(v => v.trim()).filter(Boolean)))];
  const setDim = (i: number, x: Partial<Paradigm['dims'][number]>) => put({ dims: p.dims.map((d, k) => (k === i ? { ...d, ...x } : d)) });
  const setRule = (i: number, x: Partial<PRule>) => put({ rules: p.rules.map((r, k) => (k === i ? { ...r, ...x } : r)) });
  const moveRule = (i: number, d: number) => { const a = [...p.rules]; const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; put({ rules: a }); };
  const tooMany = cl.length > 400;
  return (
    <article className="lx-rule lx-ptable">
      <div className="lx-rulehead">
        <input className="w-input lx-rulename" value={p.name} onChange={e => put({ name: e.target.value })} aria-label="Table name" maxLength={80} disabled={!editable} />
        <select className="w-select sm" value={p.pos ?? ''} disabled={!editable} onChange={e => put({ pos: e.target.value || null })} aria-label="Part of speech"><option value="">Any part of speech</option>{dict.pos.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        {editable && <button type="button" className="w-btn sm primary" disabled={!dirty || !p.name.trim() || tooMany} onClick={() => void onSave(p)}>{dirty ? 'Save' : 'Saved'}</button>}
        {editable && <button type="button" className="w-icon sm" onClick={onDelete} aria-label={`Delete ${p.name}`}><Icon name="trash" /></button>}
      </div>

      <div className="lx-sub">Dimensions</div>
      <div className="lx-dims">{p.dims.map((d, i) => (
        <div key={i} className="lx-dim">
          <input className="w-input sm" value={d.name} onChange={e => setDim(i, { name: e.target.value })} placeholder="Case" aria-label="Dimension name" maxLength={40} disabled={!editable} />
          <input className="w-input sm lx-grow" value={d.values.join(', ')} onChange={e => setDim(i, { values: e.target.value.split(',').map(v => v.trimStart()) })} placeholder="nominative, accusative, genitive" aria-label={`Values of ${d.name || 'the dimension'}`} maxLength={600} disabled={!editable} />
          {editable && <button type="button" className="w-icon sm" aria-label="Remove dimension" onClick={() => put({ dims: p.dims.filter((_, k) => k !== i) })}><Icon name="close" /></button>}
        </div>
      ))}</div>
      {editable && p.dims.length < 4 && <button type="button" className="d-linkbtn" onClick={() => put({ dims: [...p.dims, { name: '', values: [] }] })}>Add a dimension</button>}
      {tooMany && <p className="lx-err">{cl.length} forms is too many for one table; split it into several tables.</p>}

      <div className="lx-sub">Rules <small className="d-dim">applied in order to the headword; each changes the cells it applies to</small></div>
      {p.rules.length > 0 && (
        <div className="d-table-wrap"><table className="lx-prules">
          <thead><tr><th>Applies to</th><th>If the headword matches</th>{dict.classes.length > 0 && <th>Word class</th>}<th>Find</th><th>Replace with</th><th /></tr></thead>
          <tbody>{p.rules.map((r, i) => {
            const prob = ruleProblem(r);
            return (
              <tr key={r.id} className={prob ? 'bad' : ''}>
                <td><select className="w-select sm" value={r.cells[0] ?? ''} disabled={!editable} onChange={e => setRule(i, { cells: e.target.value ? [e.target.value] : [] })} aria-label="Applies to">
                  <option value="">Every form</option>
                  {values.length > 0 && <optgroup label="Every form that is…">{values.map(v => <option key={'v' + v} value={v}>{v}</option>)}</optgroup>}
                  {cl.length > 1 && <optgroup label="One form">{cl.filter(c => !values.includes(c.key)).map(c => <option key={c.key} value={c.key}>{c.key}</option>)}</optgroup>}
                </select></td>
                <td><input className="w-input sm mono" value={r.when ?? ''} onChange={e => setRule(i, { when: e.target.value })} placeholder="any (or a$, [aeiou]$…)" aria-label="Condition" maxLength={200} disabled={!editable} /></td>
                {dict.classes.length > 0 && <td><select className="w-select sm" value={r.cls ?? ''} disabled={!editable} onChange={e => setRule(i, { cls: e.target.value || null })} aria-label="Word class"><option value="">Any</option>{dict.classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></td>}
                <td><input className="w-input sm mono" value={r.find} onChange={e => setRule(i, { find: e.target.value })} placeholder="$ (the end)" aria-label="Find" maxLength={200} disabled={!editable} /></td>
                <td><input className="w-input sm mono" value={r.replace} onChange={e => setRule(i, { replace: e.target.value })} placeholder="en" aria-label="Replace with" maxLength={200} disabled={!editable} />{prob && <span className="lx-err">{prob}</span>}</td>
                <td className="lx-nowrap">{editable && <>
                  <button type="button" className="w-icon sm" aria-label="Move up" onClick={() => moveRule(i, -1)} disabled={i === 0}><span aria-hidden>↑</span></button>
                  <button type="button" className="w-icon sm" aria-label="Move down" onClick={() => moveRule(i, 1)} disabled={i === p.rules.length - 1}><span aria-hidden>↓</span></button>
                  <button type="button" className="w-icon sm" aria-label="Remove rule" onClick={() => put({ rules: p.rules.filter((_, k) => k !== i) })}><Icon name="close" /></button>
                </>}</td>
              </tr>
            );
          })}</tbody>
        </table></div>
      )}
      {editable && <div className="lx-row">
        <button type="button" className="w-btn sm" onClick={() => put({ rules: [...p.rules, { id: newId(), cells: [], find: '$', replace: '' }] })}><Icon name="plus" />Add a rule</button>
        <details className="lx-help lx-inline-help"><summary>How rules work</summary>
          <ul>
            <li>Each form starts as the headword. Every rule that applies to it, from top to bottom, replaces what <b>Find</b> matches with <b>Replace with</b>.</li>
            <li><code>$</code> is the end of the word and <code>^</code> its start: find <code>$</code>, replace <code>en</code> adds a suffix; find <code>^</code>, replace <code>ge</code> a prefix.</li>
            <li>Find <code>a$</code>, replace <code>e</code> changes a final a. Groups: find <code>(.)$</code>, replace <code>$1$1</code> doubles the last letter.</li>
            <li>A condition limits a rule to headwords that match it, e.g. <code>[aeiou]$</code> for words ending in a vowel. Put specific rules before general ones and give the general ones a condition that leaves the others out.</li>
          </ul>
        </details>
      </div>}

      <div className="lx-sub">Preview</div>
      <div className="lx-row">
        <input className="w-input sm lx-serif" value={sample} onChange={e => setSample(e.target.value)} placeholder={sampleRows[0]?.h ?? 'Try a word'} aria-label="Word to preview" maxLength={80} />
        <span className="d-dim">{sampleRows.length.toLocaleString()} {sampleRows.length === 1 ? 'entry uses' : 'entries use'} this table</span>
      </div>
      {!tooMany && <ParadigmGrid p={p} forms={forms} />}
    </article>
  );
}

/* ───────────────────── Entry: the entry's tables, with hand corrections ───────────────────── */
export function EntryInflections({ dict, entry, set, editable }: { dict: Dict; entry: Entry; set: (p: Partial<Entry>) => void; editable: boolean }) {
  const tables = paradigmsFor(dict.language.settings?.paradigms as Paradigm[] | undefined, entry.pos);
  if (!tables.length || !entry.headword.trim()) return null;
  const morph = entry.morph ?? { segments: [], forms: [] };
  const byLabel = new Map(morph.forms.map((f, i) => [f.label ?? '', i]));
  const setCell = (label: string, value: string, generated: string) => {
    const i = byLabel.get(label);
    let forms: Form[] = [...morph.forms];
    if (!value.trim() || value === generated) { if (i !== undefined) forms = forms.filter((_, k) => k !== i); }
    else if (i !== undefined) forms[i] = { ...forms[i], form: value };
    else forms = [...forms, { label, form: value }];
    set({ morph: { ...morph, forms } });
  };
  return (
    <>
      {tables.map(p => {
        const gen = inflect(p, entry.headword, entry.cls);
        return (
          <div key={p.id} className="lx-entrytable">
            <div className="lx-sub">{p.name}</div>
            <ParadigmGrid p={p} forms={gen} render={(c, g) => {
              const label = formLabel(p, c.key);
              const i = byLabel.get(label);
              const own = i !== undefined ? morph.forms[i].form : null;
              if (!editable) return <span className={'lx-serif' + (own != null ? ' lx-own' : '')}>{own ?? g}</span>;
              return (
                <span className={'lx-pcell' + (own != null ? ' lx-own' : '')}>
                  <input className="w-input sm lx-serif" value={own ?? g} onChange={e => setCell(label, e.target.value, g)} aria-label={`${p.name}: ${c.key}`} maxLength={300} title={own != null ? `Corrected by hand; the rules give “${g}”` : 'From the rules'} />
                  {own != null && <button type="button" className="w-icon sm" aria-label={`Use the rules’ form for ${c.key}`} title={`Back to “${g}”`} onClick={() => setCell(label, '', g)}><span aria-hidden>↺</span></button>}
                </span>
              );
            }} />
          </div>
        );
      })}
      <p className="lx-hint">Forms come from the tables on the Morphology page. A form you change here is kept with this entry (in its forms list below) and marked; the rest follow the rules.</p>
    </>
  );
}

/* ───────────────────── Pronunciation page: spelling rules and alphabetical order ───────────────────── */
export function SpellingRules({ dict }: { dict: Dict }) {
  const editable = canEdit(dict.role);
  const { langId, reload } = useDict();
  const toast = useToast();
  const [saved, save] = useSetting<SpellRule[]>(dict, 'spelling', []);
  const [rules, setRules] = useState<SpellRule[]>(saved);
  useEffect(() => setRules(saved), [saved]);
  const [test, setTest] = useState('');
  const [fill, setFill] = useState(false);
  const [busy, setBusy] = useState<{ done: number; total: number } | null>(null);
  const dirty = JSON.stringify(rules) !== JSON.stringify(saved);
  const setRule = (i: number, x: Partial<SpellRule>) => setRules(rs => rs.map((r, k) => (k === i ? { ...r, ...x } : r)));
  const move = (i: number, d: number) => { const a = [...rules]; const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; setRules(a); };
  const tested = test.trim() ? spellToIpa(rules, test) : null;
  const missingIpa = dict.entries.filter(e => !e.i);
  const preview = useMemo(() => missingIpa.slice(0, 8).map(e => ({ e, r: spellToIpa(saved, e.h) })), [missingIpa, saved]);
  const allMissing = useMemo(() => { const s = new Set<string>(); for (const e of dict.entries) for (const m of spellToIpa(saved, e.h).missing) s.add(m); return [...s]; }, [dict.entries, saved]);

  async function runFill() {
    setFill(false);
    const list = missingIpa;
    setBusy({ done: 0, total: list.length });
    let ok = 0, failed = 0;
    const work = async (r: Row) => {
      try {
        const e = await loadEntry(r.id);
        if (e.prons.some(p => p.ipa?.trim())) return;
        const ipa = spellToIpa(saved, e.headword).ipa;
        if (!ipa) return;
        await saveEntry(langId, { ...e, prons: [{ ipa, label: null }], base: e.updated_at });
        ok++;
      } catch { failed++; }
    };
    for (let i = 0; i < list.length; i += 4) {
      await Promise.all(list.slice(i, i + 4).map(work));
      setBusy({ done: Math.min(list.length, i + 4), total: list.length });
    }
    setBusy(null);
    await reload();
    toast({ kind: failed ? 'error' : 'ok', text: `Added IPA to ${ok.toLocaleString()} ${ok === 1 ? 'entry' : 'entries'}.${failed ? ` ${failed} could not be saved (changed by someone else, or an error); run it again to retry them.` : ''}` });
  }
  return (
    <section className="lx-block" id="spelling">
      <h2>From spelling to pronunciation</h2>
      <p className="lx-hint">How the language is read aloud: each rule turns a spelling into IPA. A word is read from left to right, and at each point the first rule that fits is used, so list longer spellings (<i>sh</i>) before shorter ones (<i>s</i>). Spellings may be patterns: <code>^h</code> only at the start, <code>e$</code> only at the end, <code>c(?=[ei])</code> c before e or i.</p>
      {rules.length > 0 && (
        <div className="d-table-wrap"><table className="lx-prules lx-spell">
          <thead><tr><th>Spelling</th><th>IPA</th><th /></tr></thead>
          <tbody>{rules.map((r, i) => {
            const prob = spellProblem(r);
            return (
              <tr key={r.id} className={prob ? 'bad' : ''}>
                <td><input className="w-input sm mono" value={r.spelling} onChange={e => setRule(i, { spelling: e.target.value })} aria-label="Spelling" maxLength={60} disabled={!editable} />{prob && <span className="lx-err">{prob}</span>}</td>
                <td><input className="w-input sm lx-ipainput" value={r.ipa} onChange={e => setRule(i, { ipa: e.target.value })} aria-label="IPA" maxLength={60} disabled={!editable} /></td>
                <td className="lx-nowrap">{editable && <>
                  <button type="button" className="w-icon sm" aria-label="Move up" onClick={() => move(i, -1)} disabled={i === 0}><span aria-hidden>↑</span></button>
                  <button type="button" className="w-icon sm" aria-label="Move down" onClick={() => move(i, 1)} disabled={i === rules.length - 1}><span aria-hidden>↓</span></button>
                  <button type="button" className="w-icon sm" aria-label="Remove" onClick={() => setRules(rules.filter((_, k) => k !== i))}><Icon name="close" /></button>
                </>}</td>
              </tr>
            );
          })}</tbody>
        </table></div>
      )}
      {editable && <div className="lx-row">
        <button type="button" className="w-btn sm" onClick={() => setRules([...rules, { id: newId(), spelling: '', ipa: '' }])}><Icon name="plus" />Add a rule</button>
        {rules.length === 0 && dict.phonemes && dict.phonemes.some(p => p.grapheme) && (
          <button type="button" className="w-btn sm" onClick={() => setRules((dict.phonemes ?? []).filter(p => p.grapheme).flatMap(p => p.grapheme!.split(/[\s,]+/).filter(Boolean).map(g => ({ id: newId(), spelling: g, ipa: p.symbol }))).sort((a, b) => b.spelling.length - a.spelling.length))}>
            <Icon name="spark" />Start from the sound inventory
          </button>
        )}
        <button type="button" className="w-btn sm primary" disabled={!dirty} onClick={() => void save(rules, 'Spelling rules saved.')}>{dirty ? 'Save rules' : 'Saved'}</button>
      </div>}
      <div className="lx-row">
        <input className="w-input lx-serif" value={test} onChange={e => setTest(e.target.value)} placeholder="Try a spelling" aria-label="Spelling to try" maxLength={120} />
        {tested && <><span aria-hidden>→</span><b className="lx-ipa">/{tested.ipa}/</b>{tested.missing.length > 0 && <span className="lx-err">No rule for {tested.missing.map(m => `“${m}”`).join(', ')}</span>}</>}
      </div>
      {saved.length > 0 && missingIpa.length > 0 && (
        <div className="lx-fillipa">
          <p><b>{missingIpa.length.toLocaleString()} {missingIpa.length === 1 ? 'entry has' : 'entries have'} no IPA.</b> The saved rules would give, for example: {preview.map(({ e, r }, i) => <span key={e.id}>{i ? ', ' : ''}<span className="lx-serif">{e.h}</span> <span className="lx-ipa">/{r.ipa}/</span></span>)}.</p>
          {allMissing.length > 0 && <p className="lx-err">Letters with no rule yet: {allMissing.slice(0, 20).map(m => `“${m}”`).join(' ')}. They are copied as they are.</p>}
          {editable && <button type="button" className="w-btn sm" disabled={!!busy || dirty} onClick={() => setFill(true)}>{busy ? `Working… ${busy.done}/${busy.total}` : `Add IPA to ${missingIpa.length.toLocaleString()} ${missingIpa.length === 1 ? 'entry' : 'entries'}`}</button>}
          {dirty && <span className="d-dim"> Save the rules first.</span>}
        </div>
      )}
      {fill && <Confirm title={`Add IPA to ${missingIpa.length} entries?`} action="Add IPA" danger={false} onClose={() => setFill(false)}
        body={<p>Each entry without a pronunciation gets one made from its spelling. Entries that already have IPA are not touched, and each change is kept in the entry’s history.</p>}
        onConfirm={runFill} />}
    </section>
  );
}

export function AlphabetOrder({ dict }: { dict: Dict }) {
  const editable = canEdit(dict.role);
  const [saved, save] = useSetting<string>(dict, 'alphabet', '');
  const [text, setText] = useState(saved);
  useEffect(() => setText(saved), [saved]);
  const cmp = alphabetCompare(text);
  const sample = useMemo(() => { const hs = [...new Set(dict.entries.map(e => e.h))]; return (cmp ? hs.sort(cmp) : hs.sort()).slice(0, 14); }, [dict.entries, cmp]);
  function suggest() {
    const seen = new Set<string>();
    for (const e of dict.entries) for (const ch of e.h.normalize('NFC').toLowerCase()) if (/\p{L}/u.test(ch)) seen.add(ch);
    setText([...seen].sort((a, b) => a.localeCompare(b)).join(' '));
  }
  return (
    <section className="lx-block" id="alphabet">
      <h2>Alphabetical order</h2>
      <p className="lx-hint">The order of letters for sorting the dictionary, separated by spaces. Letters made of several characters count as one (<code>a b c ch d</code> puts <i>ch</i> after <i>c</i>). Leave empty to sort as in English.</p>
      <div className="lx-row">
        <input className="w-input lx-serif lx-grow" value={text} onChange={e => setText(e.target.value)} placeholder="a b c ch d e f g h i …" aria-label="Alphabetical order" maxLength={2000} disabled={!editable} />
        {editable && <button type="button" className="w-btn sm" onClick={suggest} disabled={!dict.entries.length}>Letters in use</button>}
        {editable && <button type="button" className="w-btn sm primary" disabled={text === saved} onClick={() => void save(text.trim(), 'Alphabetical order saved.')}>{text === saved ? 'Saved' : 'Save'}</button>}
      </div>
      {sample.length > 0 && <p className="lx-hint">Sorted: {sample.map((h, i) => <span key={h}>{i ? ' · ' : ''}<span className="lx-serif">{h}</span></span>)}</p>}
    </section>
  );
}

/** "From spelling" next to an IPA field in the entry editor */
export function spellingFor(dict: Dict) {
  const rules = (dict.language.settings?.spelling as SpellRule[] | undefined) ?? [];
  return rules.length ? (w: string) => spellToIpa(rules, w).ipa : null;
}

/* ───────────────────── Quiz ───────────────────── */
type QMode = 'meaning' | 'word' | 'ipa';
interface Q { row: Row; prompt: string; answer: string; options: string[] }
const meaningOf = (r: Row) => r.g[0] || r.tr[0] || r.d[0] || '';
function shuffle<T>(a: T[]): T[] { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }

export function QuizPage({ dict }: { dict: Dict }) {
  const [mode, setMode] = useState<QMode>('meaning');
  const [pos, setPos] = useState('');
  const [size, setSize] = useState(10);
  const [style, setStyle] = useState<'choice' | 'cards'>('choice');
  const [qs, setQs] = useState<Q[] | null>(null);
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [missed, setMissed] = useState<Q[]>([]);
  const [shown, setShown] = useState(false);
  const pool = dict.entries.filter(r => r.s !== 'deprecated' && (!pos || r.p === pos) && meaningOf(r) && (mode !== 'ipa' || r.i));
  const ask = (r: Row) => (mode === 'meaning' ? r.h : mode === 'word' ? meaningOf(r) : r.h);
  const reply = (r: Row) => (mode === 'meaning' ? meaningOf(r) : mode === 'word' ? r.h : `/${(r.i ?? '').replace(/^\/|\/$/g, '')}/`);
  function start(from?: Q[]) {
    const rows = from ? from.map(q => q.row) : shuffle(pool).slice(0, size);
    const answers = [...new Set(pool.map(reply))];
    setQs(shuffle(rows).map(r => {
      const answer = reply(r);
      const others = shuffle(answers.filter(a => a !== answer)).slice(0, 3);
      return { row: r, prompt: ask(r), answer, options: shuffle([answer, ...others]) };
    }));
    setAt(0); setPicked(null); setScore(0); setMissed([]); setShown(false);
  }
  const q = qs?.[at];
  const next = () => { setPicked(null); setShown(false); setAt(a => a + 1); };
  const choose = (o: string) => { if (picked || !q) return; setPicked(o); if (o === q.answer) setScore(s => s + 1); else setMissed(m => [...m, q]); };
  const grade = (ok: boolean) => { if (!q) return; if (ok) setScore(s => s + 1); else setMissed(m => [...m, q]); next(); };
  useEffect(() => {
    if (!q) return;
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'SELECT') return;
      if (style === 'choice' && !picked && /^[1-4]$/.test(e.key)) choose(q.options[+e.key - 1]);
      else if (style === 'choice' && picked && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); next(); }
      else if (style === 'cards' && !shown && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setShown(true); }
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });
  const modes: { v: QMode; l: string }[] = [{ v: 'meaning', l: 'Word → meaning' }, { v: 'word', l: 'Meaning → word' }, { v: 'ipa', l: 'Word → pronunciation' }];

  if (!qs) return (
    <section className="lx-block lx-quizsetup">
      <h2>Practise vocabulary</h2>
      <div className="w-seg" role="group" aria-label="Direction">{modes.map(m => <button key={m.v} type="button" aria-pressed={mode === m.v} onClick={() => setMode(m.v)}>{m.l}</button>)}</div>
      <div className="lx-row">
        <label className="w-label">Part of speech<select className="w-select" value={pos} onChange={e => setPos(e.target.value)}><option value="">All</option>{dict.pos.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label className="w-label">Questions<select className="w-select" value={size} onChange={e => setSize(+e.target.value)}>{[5, 10, 20, 50].map(n => <option key={n} value={n}>{n}</option>)}</select></label>
        <label className="w-label">Style<select className="w-select" value={style} onChange={e => setStyle(e.target.value as 'choice' | 'cards')}><option value="choice">Multiple choice</option><option value="cards">Flashcards</option></select></label>
      </div>
      <p className="lx-hint">{pool.length.toLocaleString()} {pool.length === 1 ? 'entry has' : 'entries have'} what this needs (a meaning{mode === 'ipa' ? ' and IPA' : ''}). Deprecated entries are left out.</p>
      <button type="button" className="w-btn primary" disabled={pool.length < (style === 'choice' ? 4 : 1)} onClick={() => start()}>Start</button>
      {style === 'choice' && pool.length < 4 && <p className="lx-hint">Multiple choice needs at least four entries.</p>}
    </section>
  );
  if (!q) return (
    <section className="lx-block lx-quizdone">
      <h2>{score} of {qs.length} right</h2>
      <div className="lx-quizbar" aria-hidden><span style={{ width: `${(100 * score) / qs.length}%` }} /></div>
      {missed.length > 0 && <><div className="lx-sub">To review</div><ul className="lx-quizmissed">{missed.map(m => <li key={m.row.id}><b className="lx-serif">{m.row.h}</b> <span className="d-dim">{meaningOf(m.row)}</span>{m.row.i && <span className="lx-ipa"> /{m.row.i.replace(/^\/|\/$/g, '')}/</span>}</li>)}</ul></>}
      <div className="lx-row">
        {missed.length > 0 && <button type="button" className="w-btn primary" onClick={() => start(missed)}>Practise the {missed.length} missed</button>}
        <button type="button" className="w-btn" onClick={() => start()}>New round</button>
        <button type="button" className="w-btn" onClick={() => setQs(null)}>Change settings</button>
      </div>
    </section>
  );
  return (
    <section className="lx-block lx-quiz">
      <div className="lx-row lx-quizhead"><span className="d-dim">Question {at + 1} of {qs.length}</span><span className="d-dim">{score} right</span><button type="button" className="d-linkbtn" onClick={() => setQs(null)}>Stop</button></div>
      <div className="lx-quizbar" aria-hidden><span style={{ width: `${(100 * at) / qs.length}%` }} /></div>
      <p className={'lx-quizq' + (mode === 'word' ? '' : ' lx-serif')}>{q.prompt}</p>
      {style === 'choice' ? (
        <>
          <ol className="lx-quizopts">{q.options.map((o, i) => (
            <li key={o}><button type="button" onClick={() => choose(o)} disabled={!!picked}
              className={picked ? (o === q.answer ? 'right' : o === picked ? 'wrong' : '') : ''}><kbd>{i + 1}</kbd><span className={mode === 'meaning' ? '' : 'lx-serif'}>{o}</span></button></li>
          ))}</ol>
          {picked && <div className="lx-row"><span role="status">{picked === q.answer ? 'Right.' : <>The answer is <b>{q.answer}</b>.</>}</span><button type="button" className="w-btn primary" onClick={next} autoFocus>Next</button></div>}
        </>
      ) : !shown ? (
        <button type="button" className="w-btn primary" onClick={() => setShown(true)}>Show the answer</button>
      ) : (
        <>
          <p className="lx-quiza">{q.answer}</p>
          <div className="lx-row"><button type="button" className="w-btn" onClick={() => grade(false)}>Didn’t know</button><button type="button" className="w-btn primary" onClick={() => grade(true)}>Knew it</button></div>
        </>
      )}
    </section>
  );
}
