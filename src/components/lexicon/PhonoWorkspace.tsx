'use client';
/* The sound change workspace for the phonological notation: a code editor with highlighting,
   problems marked in place and completion; references below it (outline, features, IPA, diacritics,
   examples); and test words and results on the right (test words, problems, trace, rules). */
import { Fragment, forwardRef, useDeferredValue, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { compile, run, type Diagnostic, type Program, type RunFilter, type RunResult } from '@/lib/lexicon/sound/phono/notation';
import { ALL_FEATURES, BASE_SYMBOLS, DIACRITICS, Inventory, SUPRA_NAMES, segText, type Bundle } from '@/lib/lexicon/sound/phono/features';
import { EXAMPLE_SETS, exampleDocument, type ExampleSet } from '@/lib/lexicon/sound/phono/examples';
import { Confirm, Popover } from './ui';
import { Icon, type IconName } from '@/components/icons';

type Scope = { kind: 'all' } | { kind: 'lines'; a: number; b: number } | { kind: 'section'; name: string } | { kind: 'func'; name: string };
const filterOf = (s: Scope): RunFilter | undefined => s.kind === 'all' ? undefined : s.kind === 'lines' ? { lines: [s.a, s.b] } : s.kind === 'section' ? { section: s.name } : { func: s.name };
const KEYWORDS = ['func', 'let', 'class', 'feature', 'symbol', 'diacritic', 'read', 'write', 'section', 'stress', 'weight'];
const hex = (s: string) => [...s].map(c => 'U+' + c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')).join(' ');
const onCircle = (ch: string) => (/^\p{M}+$/u.test(ch) ? '◌' + ch : ch);

/* ═════════════════════════ the workspace ═════════════════════════ */

/** an action in the editor's toolbar: a button, or (with file) a button that opens a file */
export interface PhonoTool { label: string; icon: IconName; title?: string; onClick?: () => void; file?: { accept: string; open: (f: File) => void }; disabled?: boolean }

export function PhonoWorkspace({ code, tests, onCode, onTests, editable, title = 'Rules', tools = [] }: {
  code: string; tests: string; onCode: (v: string) => void; onTests: (v: string) => void; editable: boolean; title?: string; tools?: PhonoTool[];
}) {
  const deferred = useDeferredValue(code);
  const prog = useMemo(() => compile(deferred), [deferred]);
  const editor = useRef<EditorHandle>(null);
  const [scope, setScope] = useState<Scope>({ kind: 'all' });
  const [side, setSide] = useState<'outline' | 'features' | 'ipa' | 'diacritics' | 'examples'>(code.trim() ? 'outline' : 'examples');
  const [bottom, setBottom] = useState<'test' | 'problems' | 'trace' | 'rules'>('test');
  const [picked, setPicked] = useState(0);
  const [loading, setLoading] = useState<ExampleSet | null>(null);
  const [caretLine, setCaretLine] = useState(1);
  const [wordsOpen, setWordsOpen] = useState(true);
  // full-screen editing (phones and narrow windows): the editor fills the space above the keyboard
  const [full, setFull] = useState(false);
  const main = useRef<HTMLDivElement>(null);
  const openFull = () => { setFull(true); editor.current?.focus(); };
  const closeFull = () => { if ((history.state as { phFull?: number } | null)?.phFull) history.back(); else setFull(false); };
  useEffect(() => {
    if (!full) return;
    const el = main.current; const vv = window.visualViewport; const root = document.documentElement;
    const fit = () => { if (!el) return; el.style.top = `${vv?.offsetTop ?? 0}px`; el.style.height = `${vv?.height ?? window.innerHeight}px`; };
    fit();
    vv?.addEventListener('resize', fit); vv?.addEventListener('scroll', fit);
    const overflow = root.style.overflow; root.style.overflow = 'hidden';
    // the phone's back button leaves full screen instead of the page
    history.pushState({ ...(history.state ?? {}), phFull: 1 }, '');
    const pop = () => setFull(false);
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) closeFull(); };
    window.addEventListener('popstate', pop); window.addEventListener('keydown', key);
    return () => {
      vv?.removeEventListener('resize', fit); vv?.removeEventListener('scroll', fit);
      window.removeEventListener('popstate', pop); window.removeEventListener('keydown', key);
      root.style.overflow = overflow; if (el) { el.style.top = ''; el.style.height = ''; }
    };
  }, [full]); // eslint-disable-line react-hooks/exhaustive-deps

  // test words: one per line, “word = expected” to check a result, “== Section ==” to run the words below with that section only
  const cases = useMemo(() => {
    const out: { word: string; want: string | null; section: string | null; line: number }[] = [];
    let section: string | null = null;
    tests.split('\n').forEach((l, i) => {
      const t = l.replace(/\/\/.*$/, '').trim();
      if (!t) return;
      const sm = /^==+\s*(.*?)\s*=*$/.exec(t);
      if (sm) { section = sm[1] || null; return; }
      const m = /^(.*?)\s*=\s*(.*)$/.exec(t);
      out.push({ word: (m ? m[1] : t).trim(), want: m ? m[2].trim().normalize('NFC') || null : null, section, line: i + 1 });
    });
    return out;
  }, [tests]);
  const deferredCases = useDeferredValue(cases);
  const results = useMemo(() => deferredCases.slice(0, 500).map(c => {
    const f = c.section ? { section: c.section } : filterOf(scope);
    let r: RunResult | null = null, error: string | null = null;
    try { r = run(prog, c.word, f); } catch (e) { error = (e as Error).message; }
    return { c, r, error };
  }), [prog, deferredCases, scope]);
  const changedLines = useMemo(() => {
    const m = new Map<number, number>();
    for (const x of results) for (const t of x.r?.trace ?? []) m.set(t.line, (m.get(t.line) ?? 0) + 1);
    return m;
  }, [results]);
  const counts = { error: prog.diagnostics.filter(d => d.severity === 'error').length, warning: prog.diagnostics.filter(d => d.severity === 'warning').length };
  const ruleCount = prog.steps.filter(s => s.kind === 'rule').length;
  const goto = (line: number, col = 0) => editor.current?.goto(line, col);
  const insert = (t: string) => { if (editable) editor.current?.insert(t); };
  const sel = results[Math.min(picked, Math.max(0, results.length - 1))];

  function loadSet(set: ExampleSet) {
    if (code.trim() && code !== exampleDocument(set)) { setLoading(set); return; }
    doLoad(set);
  }
  function doLoad(set: ExampleSet) {
    onCode(exampleDocument(set));
    onTests(set.examples.map(ex => `== ${ex.title} ==\n${ex.words.map(w => `${w[0]} = ${w[1]}`).join('\n')}`).join('\n\n'));
    setScope({ kind: 'all' }); setSide('outline'); setBottom('test'); setLoading(null);
  }
  const caretDiags = prog.diagnostics.filter(d => d.line === caretLine && d.severity !== 'info');
  const runSelection = () => { const [a, b] = editor.current?.lines() ?? [1, 1]; setScope({ kind: 'lines', a, b }); setBottom('test'); if (full) closeFull(); };
  const status = (
    <span className={'ph-status' + (counts.error ? ' bad' : counts.warning ? ' warn' : ' ok')} role="status">
      {counts.error ? `${counts.error} ${counts.error === 1 ? 'error' : 'errors'}` : <>{ruleCount} <span className="ph-desk-i">{ruleCount === 1 ? 'rule' : 'rules'} </span>ready</>}{counts.warning ? <> · {counts.warning}<span className="ph-desk-i"> {counts.warning === 1 ? 'warning' : 'warnings'}</span><span className="ph-mob-i" aria-hidden> ⚠</span></> : ''}
    </span>
  );
  const passed = results.filter(x => x.c.want != null && (x.c.want === x.r?.output || x.c.want === x.r?.spelled)).length;
  const checked = results.filter(x => x.c.want != null).length;
  const failed = results.filter(x => x.error).length;

  return (
    <div className="ph">
      <div className="ph-bar">
        <h2 className="ph-title">{title}</h2>
        {tools.map(t => <ToolButton key={t.label} t={t} className="w-btn sm ph-desk" />)}
        <span className="ph-sp" />
        <label className="ph-scope"><span className="d-dim">Run</span>
          <select className="w-select sm" value={JSON.stringify(scope)} onChange={e => setScope(JSON.parse(e.target.value))} aria-label="Which rules to run">
            <option value={JSON.stringify({ kind: 'all' })}>All rules ({ruleCount})</option>
            {scope.kind === 'lines' && <option value={JSON.stringify(scope)}>Lines {scope.a}–{scope.b}</option>}
            {prog.sections.length > 0 && <optgroup label="Section">{prog.sections.map(s => <option key={s.line} value={JSON.stringify({ kind: 'section', name: s.name })}>{s.name}</option>)}</optgroup>}
            {prog.funcs.length > 0 && <optgroup label="Function">{prog.funcs.map(f => <option key={f.line} value={JSON.stringify({ kind: 'func', name: f.name })}>{f.name}()</option>)}</optgroup>}
          </select>
        </label>
        <button type="button" className="w-btn sm ph-desk" title="Run only the lines selected in the editor (Ctrl Shift Enter)" onClick={runSelection}>Run selection</button>
        {status}
        <button type="button" className="w-btn sm ph-mob ph-expand" onClick={openFull} title="Edit the rules full screen">Expand</button>
        <Popover className="ph-mob" label="More actions" align="right" button={<><Icon name="more" /><span className="sr-only">More actions</span></>}>
          {close => <div className="ph-more">
            <button type="button" onClick={() => { close(); runSelection(); }}><Icon name="soundchange" />Run the selected lines</button>
            {tools.map(t => <ToolButton key={t.label} t={t} after={close} />)}
          </div>}
        </Popover>
      </div>

      <div className="ph-grid">
        <div ref={main} className={'ph-main' + (full ? ' full' : '')} role={full ? 'dialog' : undefined} aria-modal={full || undefined} aria-label={full ? `${title}, full screen` : undefined}>
          {full && <div className="ph-fullbar">
            <b>{title}</b>{status}<span className="ph-sp" />
            <button type="button" className="w-btn sm" onClick={runSelection}>Run selection</button>
            <button type="button" className="w-btn sm primary" onClick={closeFull}>Done</button>
          </div>}
          <PhonoEditor ref={editor} value={code} onChange={onCode} readOnly={!editable} prog={prog} changedLines={changedLines}
            onCaret={setCaretLine} onRunSelection={(a, b) => { setScope({ kind: 'lines', a, b }); setBottom('test'); }} />
          <div className={'ph-caret' + (caretDiags.length ? '' : ' empty')} aria-live="polite">
            {caretDiags.length ? caretDiags.map((d, i) => <span key={i} className={d.severity}><b>Line {d.line}</b> {d.msg}</span>) : <span className="d-dim">Line {caretLine}{prog.ruleLines.has(caretLine) ? ' · rule ready' : ''}{changedLines.get(caretLine) ? ` · changed ${changedLines.get(caretLine)} of ${results.length} test ${results.length === 1 ? 'word' : 'words'}` : ''}</span>}
          </div>
        </div>

        <aside className="ph-side" aria-label="Reference">
          <div className="ph-tabs" role="tablist">
            {(['outline', 'features', 'ipa', 'diacritics', 'examples'] as const).map(t => (
              <button key={t} type="button" role="tab" aria-selected={side === t} onClick={() => setSide(t)}>{t === 'ipa' ? 'IPA' : t[0].toUpperCase() + t.slice(1)}</button>
            ))}
          </div>
          <div className="ph-panel">
            {side === 'outline' && <Outline prog={prog} goto={goto} insert={insert} run={s => { setScope(s); setBottom('test'); }} />}
            {side === 'features' && <FeaturesPanel prog={prog} insert={insert} />}
            {side === 'ipa' && <IpaPanel prog={prog} insert={insert} />}
            {side === 'diacritics' && <DiacriticsPanel prog={prog} insert={insert} />}
            {side === 'examples' && <ExamplesPanel load={loadSet} editable={editable} />}
          </div>
        </aside>

        <section className="ph-bottom" aria-label="Test words and results">
          <div className="ph-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={bottom === 'test'} onClick={() => setBottom('test')}>Test words</button>
            <button type="button" role="tab" aria-selected={bottom === 'problems'} onClick={() => setBottom('problems')}>Problems {prog.diagnostics.filter(d => d.severity !== 'info').length > 0 && <span className={'ph-count' + (counts.error ? ' bad' : ' warn')}>{prog.diagnostics.filter(d => d.severity !== 'info').length}</span>}</button>
            <button type="button" role="tab" aria-selected={bottom === 'trace'} onClick={() => setBottom('trace')}>Trace{sel ? `: ${sel.c.word}` : ''}</button>
            <button type="button" role="tab" aria-selected={bottom === 'rules'} onClick={() => setBottom('rules')}>Rules</button>
          </div>
          <div className="ph-panel">
            {bottom === 'test' && (
              <div className={'ph-test' + (wordsOpen ? '' : ' closed')}>
                <div className="ph-wordshead ph-mob">
                  <b>Words</b>{!wordsOpen && <span className="d-dim">{cases.length} {cases.length === 1 ? 'word' : 'words'}</span>}
                  <button type="button" className="d-linkbtn" aria-expanded={wordsOpen} onClick={() => setWordsOpen(o => !o)}>{wordsOpen ? 'Hide' : 'Edit words'}</button>
                </div>
                <label className="ph-words"><span className="d-dim ph-desk">Words, one per line. <code>word = expected</code> checks a result; a <code>== Section ==</code> line runs the words below it with that section only.</span>
                  <span className="d-dim ph-mob">One word per line; <code>word = expected</code> checks it.</span>
                  <textarea className="w-input mono" value={tests} onChange={e => onTests(e.target.value)} rows={Math.min(12, Math.max(3, tests.split('\n').length + 1))} spellCheck={false} autoCapitalize="off" autoCorrect="off" placeholder={'pater\nlakus = lagus'} aria-label="Test words" />
                </label>
                <div className="ph-results">
                  {scope.kind !== 'all' && <p className="ph-scopenote">Running {scope.kind === 'lines' ? `lines ${scope.a}–${scope.b}` : scope.kind === 'section' ? `section ${scope.name}` : `${scope.name}()`} only. <button type="button" className="d-linkbtn" onClick={() => setScope({ kind: 'all' })}>Run everything</button></p>}
                  {!results.length ? <p className="d-dim">Type some words to see what the rules make of them.</p> : <>
                    <p className="ph-sum" aria-live="polite">{results.length} {results.length === 1 ? 'word' : 'words'}{checked > 0 && <> · <span className={passed === checked ? 'ph-ok' : ''}>{passed} of {checked} as expected</span></>}{checked - passed > 0 && <> · <span className="ph-bad">{checked - passed} {checked - passed === 1 ? 'differs' : 'differ'}</span></>}{failed > 0 && <> · <span className="ph-bad">{failed} failed</span></>}</p>
                    <table className="ph-table">
                      <thead><tr><th>Word</th><th aria-label="becomes" /><th>Result</th><th className="ph-nch">Changes</th></tr></thead>
                      <tbody>{results.map((x, i) => {
                        const outp = x.r?.output ?? '';
                        const good = x.c.want == null ? null : x.c.want === outp || x.c.want === x.r?.spelled;
                        const head = x.c.section && x.c.section !== results[i - 1]?.c.section;
                        return (<Fragment key={i}>
                          {head && <tr className="ph-secrow" aria-hidden><td colSpan={4}>{x.c.section}</td></tr>}
                          <tr className={(i === picked ? 'on ' : '') + (good === false ? 'miss' : '')} onClick={() => { setPicked(i); setBottom('trace'); }} tabIndex={0} onKeyDown={e => { if (e.key === 'Enter') { setPicked(i); setBottom('trace'); } }}>
                            <td className="ph-ipa">{x.c.section && <span className="ph-tag">{x.c.section}</span>}{x.r?.input ?? x.c.word}</td>
                            <td aria-hidden>→</td>
                            <td className="ph-ipa"><b>{x.error ? '—' : outp}</b>{x.r && x.r.spelled !== outp && <span className="d-dim"> ‹{x.r.spelled}›</span>}
                              {good === true && <span className="ph-ok" title="As expected">✓</span>}
                              {good === false && <span className="ph-bad ph-want" title={`Expected ${x.c.want}`}>✗ expected {x.c.want}</span>}
                              {x.r && x.r.warnings.length > 0 && <span className="ph-wmark" title={x.r.warnings.map(w => w.msg).join('\n')}>!</span>}</td>
                            <td className="d-dim ph-nch">{x.r ? x.r.trace.length : 0}</td>
                          </tr>
                        </Fragment>);
                      })}</tbody>
                    </table>
                  </>}
                  {cases.length > 500 && <p className="d-dim">The first 500 words are shown.</p>}
                </div>
              </div>
            )}
            {bottom === 'problems' && <Problems diags={prog.diagnostics} goto={goto} />}
            {bottom === 'trace' && (sel?.r ? <Trace r={sel.r} goto={goto} /> : <p className="d-dim">Choose a word under Test words to see each rule that changed it.</p>)}
            {bottom === 'rules' && <RulesTable prog={prog} changed={changedLines} total={results.length} goto={goto} />}
          </div>
        </section>
      </div>
      {loading && <Confirm title={`Load the ${loading.title} examples?`} action="Load examples" danger={false} onClose={() => setLoading(null)}
        body={<p>The rules in the editor and the test words are replaced by the examples. Nothing is saved until you press Save, so reloading the page brings your saved rules back. To keep your current rules, download them first.</p>}
        onConfirm={() => doLoad(loading)} />}
    </div>
  );
}

/* ═════════════════════════ the editor ═════════════════════════ */

interface EditorHandle { goto: (line: number, col?: number) => void; insert: (t: string) => void; lines: () => [number, number]; focus: () => void }
type Tok = { a: number; b: number; c: string };

/** highlighting for one line */
function highlight(line: string, inFunc: boolean): Tok[] {
  const out: Tok[] = [];
  const t = line.trimStart(), lead = line.length - t.length;
  if (/^#/.test(t)) return [{ a: lead, b: line.length, c: 'cm' }];
  // comment
  let end = line.length;
  { let d = 0; for (let i = 0; i < line.length - 1; i++) { const ch = line[i]; if ('[{('.includes(ch)) d++; else if (']})'.includes(ch)) d--; else if (d <= 0 && ch === '/' && line[i + 1] === '/') { end = i; out.push({ a: i, b: line.length, c: 'cm' }); break; } } }
  const body = line.slice(0, end);
  if (/^\s*==/.test(body) || /^\s*section\s/.test(body)) { out.unshift({ a: lead, b: end, c: 'sec' }); return out; }
  let i = lead;
  const km = /^(func|let|class|feature|symbol|diacritic|read|write|stress|weight)\b/.exec(t);
  if (km) {
    out.push({ a: lead, b: lead + km[1].length, c: 'kw' }); i = lead + km[1].length;
    const nm = /^\s+([^\s(=:]+)/.exec(body.slice(i));
    if (nm) { const a = i + nm[0].length - nm[1].length; out.push({ a, b: a + nm[1].length, c: km[1] === 'func' ? 'fn' : km[1] === 'let' || km[1] === 'class' ? 'nm' : km[1] === 'feature' ? 'ft' : 'ipa' }); i = a + nm[1].length; }
  } else {
    const cm = /^([a-z][a-z0-9-]*)\s*\(/.exec(t);
    if (cm && !/[>→]/.test(body.replace(/\([^)]*\)/g, ''))) { out.push({ a: lead, b: lead + cm[1].length, c: 'fn' }); i = lead + cm[1].length; }
  }
  let depth = 0;
  while (i < end) {
    const c = body[i];
    if (c === '[') { const j = body.indexOf(']', i); const e2 = j < 0 ? end : Math.min(end, j + 1); out.push({ a: i, b: e2, c: 'mx' }); i = e2; continue; }
    if (c === '%') { const m = /^%[A-Za-z][A-Za-z0-9-]*/.exec(body.slice(i)); const l = m ? m[0].length : 1; out.push({ a: i, b: i + l, c: 'par' }); i += l; continue; }
    if (c === '@') { const m = /^@[A-Za-z-]*/.exec(body.slice(i))!; out.push({ a: i, b: i + m[0].length, c: 'opt' }); i += m[0].length; continue; }
    if (/[A-Z]/.test(c)) { const m = /^[A-Z][A-Za-z0-9_-]*/.exec(body.slice(i))!; out.push({ a: i, b: i + m[0].length, c: 'nm' }); i += m[0].length; continue; }
    if (c === '>') { out.push({ a: i, b: i + 1, c: 'arr' }); i++; continue; }
    if (c === '/' || c === ',' || c === '=' || c === ':') { out.push({ a: i, b: i + 1, c: 'op' }); i++; continue; }
    if (body.startsWith('unless', i) && /\s/.test(body[i - 1] ?? ' ') && /\s|$/.test(body[i + 6] ?? '')) { out.push({ a: i, b: i + 6, c: 'arr' }); i += 6; continue; }
    if ('_#…*!(){}'.includes(c) || body.startsWith('...', i)) { const l = body.startsWith('...', i) ? 3 : 1; if (c === '{' ) depth++; if (c === '}') depth--; out.push({ a: i, b: i + l, c: 'sym' }); i += l; continue; }
    if (/[0-9∅]/.test(c)) { out.push({ a: i, b: i + 1, c: 'num' }); i++; continue; }
    if (/\s/.test(c)) { i++; continue; }
    let j = i; while (j < end && !/[\s\[%@A-Z>/,=:_#…*!(){}0-9∅]/.test(body[j])) j++;
    if (j === i) j++;
    out.push({ a: i, b: j, c: 'ipa' }); i = j;
  }
  void inFunc; void depth;
  return out;
}

const PhonoEditor = forwardRef<EditorHandle, {
  value: string; onChange: (v: string) => void; readOnly: boolean; prog: Program; changedLines: Map<number, number>;
  onCaret: (line: number) => void; onRunSelection: (a: number, b: number) => void;
}>(function PhonoEditor({ value, onChange, readOnly, prog, changedLines, onCaret, onRunSelection }, ref) {
  const ta = useRef<HTMLTextAreaElement>(null);
  const layer = useRef<HTMLPreElement>(null);
  const gutter = useRef<HTMLDivElement>(null);
  const mirror = useRef<HTMLDivElement>(null);
  const [comp, setComp] = useState<{ items: { label: string; insert: string; detail: string }[]; sel: number; from: number; x: number; y: number } | null>(null);
  const lines = value.split('\n');
  // on a phone the rules wrap instead of scrolling sideways; line numbers then follow the height of each line
  const [wrap, setWrap] = useState(false);
  const [heights, setHeights] = useState<number[]>([]);
  // the height of one line, from the style sheet (larger on phones, where text boxes use 16px type)
  const [LH, setLH] = useState(20);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 699px)');
    const on = () => { setWrap(mq.matches); if (ta.current) setLH(parseFloat(getComputedStyle(ta.current).lineHeight) || 20); };
    on(); mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  const tops = useMemo(() => { const t = [0]; for (let i = 0; i < lines.length; i++) t.push(t[i] + (wrap ? heights[i] ?? LH : LH)); return t; }, [heights, wrap, lines.length, LH]);

  const lineStarts = useMemo(() => { const s = [0]; for (let i = 0; i < value.length; i++) if (value[i] === '\n') s.push(i + 1); return s; }, [value]);
  const lineOf = (pos: number) => { let lo = 0, hi = lineStarts.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (lineStarts[mid] <= pos) lo = mid; else hi = mid - 1; } return lo + 1; };

  useImperativeHandle(ref, () => ({
    goto(line, col = 0) {
      const el = ta.current; if (!el) return;
      const at = (lineStarts[line - 1] ?? value.length) + col;
      el.focus(); el.setSelectionRange(at, at);
      el.scrollTop = Math.max(0, (tops[line - 1] ?? (line - 1) * LH) - 3 * LH);
      onCaret(line);
    },
    insert(t) {
      const el = ta.current; if (!el) return;
      const s = el.selectionStart, e = el.selectionEnd;
      onChange(value.slice(0, s) + t + value.slice(e));
      requestAnimationFrame(() => { el.focus(); el.setSelectionRange(s + t.length, s + t.length); });
    },
    focus() { ta.current?.focus({ preventScroll: true }); },
    lines() {
      const el = ta.current; if (!el) return [1, 1];
      return [lineOf(el.selectionStart), lineOf(Math.max(el.selectionStart, el.selectionEnd - 1))];
    },
  }));

  // marks per line
  const byLine = useMemo(() => {
    const m = new Map<number, Diagnostic[]>();
    for (const d of prog.diagnostics) { if (!m.has(d.line)) m.set(d.line, []); m.get(d.line)!.push(d); }
    return m;
  }, [prog]);
  const funcBodies = useMemo(() => { const s = new Set<number>(); for (const f of prog.funcs) for (const b of f.body) s.add(b.line); return s; }, [prog]);

  // the highlighted text
  const html = useMemo(() => lines.map((l, idx) => {
    const n = idx + 1;
    const toks = highlight(l, funcBodies.has(n));
    const cls: string[] = new Array(l.length).fill('');
    for (const t of toks) for (let k = t.a; k < Math.min(t.b, l.length); k++) cls[k] = t.c;
    const marks: string[] = new Array(l.length + 1).fill('');
    for (const d of byLine.get(n) ?? []) { if (d.severity === 'info') continue; const a = Math.min(d.col, l.length), b = Math.min(Math.max(d.end, a + 1), l.length + 1); for (let k = a; k < b; k++) if (marks[k] !== 'e') marks[k] = d.severity === 'error' ? 'e' : 'w'; }
    let out = '', cur = '', buf = '';
    const flush = () => { if (!buf) return; const [c, m] = cur.split('|'); const cl = [c ? 'h-' + c : '', m === 'e' ? 'sq-e' : m === 'w' ? 'sq-w' : ''].filter(Boolean).join(' '); out += cl ? `<span class="${cl}">${esc(buf)}</span>` : esc(buf); buf = ''; };
    for (let k = 0; k < l.length; k++) { const key = `${cls[k]}|${marks[k]}`; if (key !== cur) { flush(); cur = key; } buf += l[k]; }
    flush();
    if (marks[l.length] && !l.length) out += `<span class="sq-${marks[l.length]}"> </span>`;
    else if (marks[l.length] && marks[l.length - 1] !== marks[l.length]) out += `<span class="sq-${marks[l.length]}"> </span>`;
    return wrap ? `<div class="ph-l">${out || '<br>'}</div>` : out;
  }).join(wrap ? '' : '\n') + (wrap ? '' : '\n'), [value, byLine, funcBodies, wrap]); // eslint-disable-line react-hooks/exhaustive-deps

  // measure each wrapped line (again when the editor’s width changes)
  useLayoutEffect(() => {
    if (!wrap) return;
    const measure = () => {
      const el = ta.current, ly = layer.current; if (!el || !ly) return;
      ly.style.width = el.clientWidth + 'px';
      const hs = [...ly.children].map(c => (c as HTMLElement).offsetHeight || LH);
      setHeights(h => (h.length === hs.length && h.every((x, i) => x === hs[i]) ? h : hs));
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (ta.current) ro.observe(ta.current);
    return () => ro.disconnect();
  }, [html, wrap]);

  const sync = () => {
    const el = ta.current; if (!el) return;
    if (layer.current) layer.current.style.transform = `translate(${-el.scrollLeft}px, ${-el.scrollTop}px)`;
    if (gutter.current) gutter.current.style.transform = `translateY(${-el.scrollTop}px)`;
  };
  useEffect(sync);

  /* completion */
  function suggestions(): typeof comp {
    const el = ta.current; if (!el) return null;
    // read the text from the editor itself: the state can lag a keystroke behind (and a phone keyboard can send a whole word at once)
    const text = el.value, pos = el.selectionStart;
    const lineStart = text.lastIndexOf('\n', pos - 1) + 1;
    const ln = text.slice(0, pos).split('\n').length;
    const before = text.slice(lineStart, pos);
    const word = /[%A-Za-z0-9+\-=!αβγδε]*$/.exec(before)![0];
    let items: { label: string; insert: string; detail: string }[] = [];
    let from = pos - word.length;
    const openBr = before.lastIndexOf('['), closeBr = before.lastIndexOf(']');
    if (openBr > closeBr) {
      const m = /^((?:[a-z][a-z0-9]*[=!])|[+\-=!αβγδε-]*)(.*)$/.exec(word)!;
      from = pos - m[2].length;
      const all = [...ALL_FEATURES.map(f => ({ label: f.name, detail: f.group })), ...prog.customFeatures.map(f => ({ label: f.name, detail: 'your feature' }))];
      items = all.filter(f => f.label.startsWith(m[2].toLowerCase())).map(f => ({ ...f, insert: f.label }));
    } else if (word.startsWith('%')) {
      const f = prog.funcs.find(x => x.body.some(b => b.line === ln));
      items = (f?.params ?? []).filter(p => ('%' + p).startsWith(word)).map(p => ({ label: '%' + p, insert: '%' + p, detail: `parameter of ${f!.name}` }));
    } else if (/^[A-Z]/.test(word)) {
      items = prog.names.filter(x => x.name.startsWith(word)).map(x => ({ label: x.name, insert: x.name, detail: x.builtin ? `built-in: ${x.doc}` : `${x.kind} = ${x.text}` }));
    } else if (word && /^\s*[a-z][a-z0-9-]*$/.test(before)) {
      items = [...prog.funcs.map(f => ({ label: `${f.name}(${f.params.map(p => '%' + p).join(', ')})`, insert: `${f.name}(${f.params.length ? '' : ')'}`, detail: 'function' })), ...KEYWORDS.map(k => ({ label: k, insert: k + ' ', detail: 'keyword' }))].filter(x => x.label.startsWith(word));
    }
    if (!items.length || (items.length === 1 && items[0].insert === word)) return null;
    // where the caret is on screen
    const mi = mirror.current; let x = 0, y = 0;
    if (mi) {
      mi.textContent = before; const r = mi.getBoundingClientRect(); x = r.width; y = (ln - 1) * LH;
      if (wrap) { const w = Math.max(1, el.clientWidth - 24); y = (tops[ln - 1] ?? y) + Math.floor(x / w) * LH; x = x % w; }
    }
    return { items: items.slice(0, 12), sel: 0, from, x: x + 12 - (el.scrollLeft), y: y + LH + 10 - el.scrollTop };
  }
  function accept(i: number) {
    if (!comp) return;
    const el = ta.current!; const pos = el.selectionStart, text = el.value;
    const it = comp.items[i];
    // replace the whole word being typed, from where it starts to the caret
    onChange(text.slice(0, comp.from) + it.insert + text.slice(pos));
    const at = comp.from + it.insert.length;
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(at, at); });
    setComp(null);
  }

  function onKey(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    const el = e.currentTarget;
    if (comp) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setComp({ ...comp, sel: (comp.sel + 1) % comp.items.length }); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); setComp({ ...comp, sel: (comp.sel - 1 + comp.items.length) % comp.items.length }); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); accept(comp.sel); return; }
      if (e.key === 'Escape') { e.preventDefault(); setComp(null); return; }
    }
    if (readOnly) return;
    const s = el.selectionStart, en = el.selectionEnd;
    if (e.key === ' ' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); setComp(suggestions()); return; }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); const a = lineOf(s), b = lineOf(Math.max(s, en - 1)); onRunSelection(a, e.shiftKey ? b : b); return; }
    if (e.key === 'Tab') {
      e.preventDefault();
      const a = lineStarts[lineOf(s) - 1], bLine = lineOf(Math.max(s, en - 1));
      if (s === en && !e.shiftKey) { onChange(value.slice(0, s) + '    ' + value.slice(en)); requestAnimationFrame(() => el.setSelectionRange(s + 4, s + 4)); return; }
      // indent or outdent the selected lines
      const end = bLine < lineStarts.length ? lineStarts[bLine] - 1 : value.length;
      const block = value.slice(a, end).split('\n').map(l => (e.shiftKey ? l.replace(/^ {1,4}/, '') : '    ' + l)).join('\n');
      onChange(value.slice(0, a) + block + value.slice(end));
      requestAnimationFrame(() => el.setSelectionRange(a, a + block.length));
      return;
    }
    if (e.key === 'Enter') {
      // keep the indentation; indent after a func line
      const ln = lineOf(s), cur = lines[ln - 1] ?? '';
      let ind = /^\s*/.exec(cur)![0];
      if (/^\s*func\b.*:\s*$/.test(cur.slice(0, s - lineStarts[ln - 1]))) ind += '    ';
      e.preventDefault();
      onChange(value.slice(0, s) + '\n' + ind + value.slice(en));
      requestAnimationFrame(() => el.setSelectionRange(s + 1 + ind.length, s + 1 + ind.length));
      return;
    }
    if (e.key === '/' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      const a = lineOf(s), b = lineOf(Math.max(s, en - 1));
      const ls = value.split('\n');
      const allC = ls.slice(a - 1, b).every(l => /^\s*\/\//.test(l) || !l.trim());
      for (let k = a - 1; k < b; k++) ls[k] = allC ? ls[k].replace(/^(\s*)\/\/ ?/, '$1') : ls[k].replace(/^(\s*)/, '$1// ');
      onChange(ls.join('\n'));
      return;
    }
  }

  const maxW = Math.max(3, String(lines.length).length + 1);
  return (
    <div className="ph-ed">
      <div className="ph-gutter" aria-hidden style={{ minWidth: `${maxW + 2.2}ch` }}>
        <div ref={gutter}>{lines.map((_, i) => {
          const n = i + 1;
          const ds = (byLine.get(n) ?? []).filter(d => d.severity !== 'info');
          const sev = ds.some(d => d.severity === 'error') ? 'e' : ds.length ? 'w' : '';
          const ch = changedLines.get(n);
          const isRule = prog.ruleLines.has(n);
          return (
            <span key={i} className={'g' + (sev ? ' g-' + sev : '')} style={wrap && heights[i] && heights[i] !== LH ? { height: heights[i] } : undefined} title={ds.map(d => d.msg).join('\n') || (isRule ? `Rule ready${ch ? `; changed ${ch} test ${ch === 1 ? 'word' : 'words'}` : '; changed no test word'}` : undefined)}>
              <i className={'g-dot' + (sev ? ' ' + sev : ch ? ' ch' : isRule ? ' ok' : '')} />{n}
            </span>
          );
        })}</div>
      </div>
      <div className={'ph-code' + (wrap ? ' wrap' : '')}>
        <pre ref={layer} className="ph-layer" aria-hidden dangerouslySetInnerHTML={{ __html: html }} />
        <textarea ref={ta} className="ph-input" value={value} readOnly={readOnly} spellCheck={false} autoCapitalize="off" autoCorrect="off" wrap={wrap ? 'soft' : 'off'}
          aria-label="Sound change rules" placeholder={'// Write one sound change per line, for example:\np > b / V_V\n[-voice] > [+voice] / V_V\n\n// Or load an example set from the Examples tab.'}
          onChange={e => { onChange(e.target.value); if (comp) setTimeout(() => setComp(suggestions()), 0); else if (/[\[%A-Z]$|[\[,]\s*[+-]?[a-z]{1,}$|^\s*[a-z]{2,}$/.test(e.target.value.slice(0, e.target.selectionStart).split('\n').pop() ?? '')) setTimeout(() => setComp(suggestions()), 0); }}
          onScroll={sync} onKeyDown={onKey} onBlur={() => setTimeout(() => setComp(null), 150)}
          onSelect={e => onCaret(lineOf(e.currentTarget.selectionStart))} />
        <div ref={mirror} className="ph-mirror" aria-hidden />
        {comp && (
          <ul className="ph-comp" role="listbox" style={{ left: comp.x, top: comp.y }}>
            {comp.items.map((it, i) => <li key={it.label} role="option" aria-selected={i === comp.sel} onMouseDown={e => { e.preventDefault(); accept(i); }}><b>{it.label}</b><span>{it.detail}</span></li>)}
          </ul>
        )}
      </div>
    </div>
  );
});
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** a toolbar action: in the bar on wide screens, in the More menu on phones */
function ToolButton({ t, className, after }: { t: PhonoTool; className?: string; after?: () => void }) {
  const body = <><Icon name={t.icon} />{t.label}</>;
  if (t.file) return (
    <label className={className} title={t.title} aria-disabled={t.disabled || undefined}>{body}
      <input type="file" accept={t.file.accept} hidden disabled={t.disabled} onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; after?.(); if (f) t.file!.open(f); }} />
    </label>
  );
  return <button type="button" className={className} title={t.title} disabled={t.disabled} onClick={() => { after?.(); t.onClick?.(); }}>{body}</button>;
}

/* ═════════════════════════ panels ═════════════════════════ */

function Problems({ diags, goto }: { diags: Diagnostic[]; goto: (l: number, c?: number) => void }) {
  const list = diags.filter(d => d.severity !== 'info');
  const infos = diags.filter(d => d.severity === 'info');
  if (!list.length && !infos.length) return <p className="ph-allok"><span className="ph-ok">✓</span> No problems. Every rule is ready to run.</p>;
  return (
    <ul className="ph-problems">
      {[...list, ...infos].map((d, i) => (
        <li key={i} className={d.severity}><button type="button" onClick={() => goto(d.line, d.col)}>
          <span className="ph-sev">{d.severity === 'error' ? 'Error' : d.severity === 'warning' ? 'Warning' : 'Note'}</span><span className="mono">Line {d.line}{d.col ? `:${d.col + 1}` : ''}</span><span>{d.msg}</span>
        </button></li>
      ))}
    </ul>
  );
}

function Trace({ r, goto }: { r: RunResult; goto: (l: number) => void }) {
  return (
    <div className="ph-trace">
      <p><span className="ph-ipa">{r.input}</span> → <b className="ph-ipa">{r.output}</b>{r.spelled !== r.output && <> written <b>{r.spelled}</b></>}{r.stages.length > 0 && <span className="d-dim"> · stages: {r.stages.map(s => `${s.name} ${s.form}`).join(', ')}</span>}</p>
      {r.trace.length ? (
        <table className="ph-table"><tbody>{r.trace.map((t, i) => (
          <tr key={i}><td><button type="button" className="d-linkbtn mono" onClick={() => goto(t.line)}>Line {t.line}</button></td><td className="mono ph-rule">{t.label}</td><td className="ph-ipa">{t.before}</td><td aria-hidden>→</td><td className="ph-ipa"><b>{t.after}</b></td></tr>
        ))}</tbody></table>
      ) : <p className="d-dim">No rule changes this word.</p>}
      {r.warnings.length > 0 && <ul className="ph-warnlist">{r.warnings.map((w, i) => <li key={i}>{w.line ? <button type="button" className="d-linkbtn" onClick={() => goto(w.line)}>Line {w.line}</button> : null} {w.msg}</li>)}</ul>}
    </div>
  );
}

function RulesTable({ prog, changed, total, goto }: { prog: Program; changed: Map<number, number>; total: number; goto: (l: number) => void }) {
  const steps = prog.steps;
  if (!steps.length) return <p className="d-dim">No rules yet.</p>;
  return (
    <table className="ph-table ph-rules">
      <thead><tr><th>Line</th><th>Rule</th><th>Section</th><th>Changed</th></tr></thead>
      <tbody>{steps.map((s, i) => s.kind === 'stage' ? null : (
        <tr key={i}><td><button type="button" className="d-linkbtn mono" onClick={() => goto(s.rule.line)}>{s.rule.line}</button></td>
          <td className="mono ph-rule">{s.label}</td><td className="d-dim">{s.section ?? ''}</td>
          <td>{total ? (changed.get(s.rule.line) ? <span className="ph-ok">{changed.get(s.rule.line)} of {total}</span> : <span className="ph-none" title="This rule changed none of the test words">none</span>) : <span className="d-dim">—</span>}</td></tr>
      ))}</tbody>
    </table>
  );
}

function Outline({ prog, goto, insert, run: runScope }: { prog: Program; goto: (l: number) => void; insert: (t: string) => void; run: (s: Scope) => void }) {
  const own = prog.names.filter(n => !n.builtin);
  const builtin = prog.names.filter(n => n.builtin);
  return (
    <div className="ph-outline">
      <h4>Sections</h4>
      {prog.sections.length ? <ul>{prog.sections.map(s => <li key={s.line}><button type="button" className="ph-link" onClick={() => goto(s.line)}>{s.name}</button><button type="button" className="ph-run" title={`Run only ${s.name}`} onClick={() => runScope({ kind: 'section', name: s.name })}>▶</button></li>)}</ul>
        : <p className="d-dim">Group rules with a line such as <code>== Old period ==</code>.</p>}
      <h4>Functions</h4>
      {prog.funcs.length ? <ul>{prog.funcs.map(f => <li key={f.line}><button type="button" className="ph-link mono" onClick={() => goto(f.line)}>{f.name}({f.params.map(p => '%' + p).join(', ')})</button><button type="button" className="ph-run" title={f.params.length ? `Run the calls of ${f.name}` : `Run ${f.name}`} onClick={() => runScope({ kind: 'func', name: f.name })}>▶</button>{f.doc && <small>{f.doc}</small>}</li>)}</ul>
        : <p className="d-dim">Reusable rules: <code>func name(%x):</code> with rules indented below.</p>}
      <h4>Variables and classes</h4>
      {own.length ? <ul>{own.map(n => <li key={n.name}><button type="button" className="ph-link mono" onClick={() => goto(n.line)}>{n.kind} {n.name}</button><button type="button" className="ph-ins" onClick={() => insert(n.name)} title="Insert">+</button><small className="mono">{n.text}</small></li>)}</ul>
        : <p className="d-dim"><code>let NAME = value</code> or <code>class Name = [features]</code>.</p>}
      <h4>Built-in classes</h4>
      <ul>{builtin.map(n => <li key={n.name}><button type="button" className="ph-link mono" onClick={() => insert(n.name)} title="Insert">{n.name}</button><small>{n.doc} <span className="mono">{n.text}</span></small></li>)}</ul>
      {(prog.customFeatures.length > 0 || prog.symbols.length > 0 || prog.diacritics.length > 0) && <>
        <h4>Your declarations</h4>
        <ul>
          {prog.customFeatures.map(f => <li key={'f' + f.name}><button type="button" className="ph-link mono" onClick={() => goto(f.line)}>feature {f.name}</button>{f.doc && <small>{f.doc}</small>}</li>)}
          {prog.symbols.map(s => <li key={'s' + s.sym}><button type="button" className="ph-link mono" onClick={() => goto(s.line)}>symbol {s.sym}</button><small className="mono">{s.text}</small></li>)}
          {prog.diacritics.map(d => <li key={'d' + d.ch}><button type="button" className="ph-link mono" onClick={() => goto(d.line)}>diacritic {onCircle(d.ch)}</button><small className="mono">{d.text}</small></li>)}
        </ul>
      </>}
    </div>
  );
}

function FeaturesPanel({ prog, insert }: { prog: Program; insert: (t: string) => void }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const all = [...ALL_FEATURES, ...prog.customFeatures.map(f => ({ name: f.name, group: 'Your features', desc: f.doc || 'Declared in your rules.', aliases: [] as string[] }))];
  const shown = all.filter(f => !q || (f.name + ' ' + (f.aliases ?? []).join(' ') + ' ' + f.desc + ' ' + f.group).toLowerCase().includes(q.toLowerCase()));
  const groups = [...new Set(shown.map(f => f.group))];
  const holders = (name: string, v: string) => {
    const def = ALL_FEATURES.find(f => f.name === name);
    const has = (b: Bundle) => def?.match ? Object.entries(def.match).every(([f, x]) => (b[f] ?? '0') === x) === (v === '+')
      : def?.inverse ? b[def.inverse] === (v === '+' ? '-' : '+') : b[name] === v;
    return [...prog.inv.order].filter(s => { const b = prog.inv.symbols.get(s); return b && has(b); }).map(s => s.normalize('NFC'));
  };
  return (
    <div className="ph-ref">
      <input className="w-input sm" type="search" placeholder="Search features" value={q} onChange={e => setQ(e.target.value)} aria-label="Search features" />
      <p className="d-dim ph-note">Write features in square brackets: <code>[+voice]</code>, <code>[-continuant, +coronal]</code>. A bare name means +. <code>=voice</code> agrees with another sound’s voicing, <code>!voice</code> takes the opposite. Make your own with <button type="button" className="d-linkbtn" onClick={() => insert('feature name\n')}>feature name</button>.</p>
      {groups.map(g => (
        <div key={g}><h4>{g}</h4>
          <ul className="ph-feats">{shown.filter(f => f.group === g).map(f => (
            <li key={f.name} className={open === f.name ? 'open' : ''}>
              <div className="ph-frow"><button type="button" className="ph-link mono" onClick={() => setOpen(open === f.name ? null : f.name)} aria-expanded={open === f.name}>{f.name}</button>
                {f.group === 'Agreement'
                  ? <button type="button" className="ph-ins" onClick={() => insert(`[=${f.name}]`)} aria-label={`Insert [=${f.name}]`}>=</button>
                  : <><button type="button" className="ph-ins" onClick={() => insert(`[+${f.name}]`)}>+</button><button type="button" className="ph-ins" onClick={() => insert(`[-${f.name}]`)}>−</button>{!('match' in f && f.match) && <button type="button" className="ph-ins" onClick={() => insert(`[=${f.name}]`)} aria-label={`Insert [=${f.name}]: agree with another sound`} title="Agree with another sound">=</button>}</>}
                {f.aliases && f.aliases.length > 0 && <small className="mono d-dim">{f.aliases.join(' ')}</small>}</div>
              <small>{f.desc}</small>
              {open === f.name && <div className="ph-holders"><span><b>+</b> <span className="ph-ipa">{holders(f.name, '+').join(' ') || '—'}</span></span><span><b>−</b> <span className="ph-ipa">{holders(f.name, '-').slice(0, 80).join(' ')}</span></span></div>}
            </li>
          ))}</ul>
        </div>
      ))}
    </div>
  );
}

const CONS_GROUPS: [string, RegExp][] = [['Plosives', /plosive$/], ['Nasals', /nasal$/], ['Trills', /trill/], ['Taps', /tap$/], ['Fricatives', /(?<!lateral )fricative/], ['Lateral fricatives', /lateral fricative/], ['Approximants', /(?<!lateral )approximant/], ['Lateral approximants', /lateral approximant/], ['Affricates', /affricate/], ['Implosives', /implosive/], ['Clicks', /click/]];
function IpaPanel({ prog, insert }: { prog: Program; insert: (t: string) => void }) {
  const [q, setQ] = useState('');
  const [pick, setPick] = useState<string | null>(null);
  const match = (s: { sym: string; desc: string }) => !q || s.sym === q || s.desc.includes(q.toLowerCase());
  const info = pick ? BASE_SYMBOLS.find(s => s.sym === pick) : null;
  const bundle = pick ? prog.inv.symbols.get(pick.normalize('NFD')) : null;
  return (
    <div className="ph-ref">
      <input className="w-input sm" type="search" placeholder="Search: voiced velar, rounded, ʃ…" value={q} onChange={e => setQ(e.target.value)} aria-label="Search the IPA" />
      {info && bundle && (
        <div className="ph-detail"><b className="ph-big ph-ipa">{info.sym}</b><div><b>{info.desc}</b><small className="mono">{hex(info.sym)}</small>
          <small className="ph-fl">{plusList(bundle)}</small>
          <button type="button" className="w-btn sm" onClick={() => insert(info.sym)}>Insert</button></div></div>
      )}
      <h4>Consonants</h4>
      {CONS_GROUPS.map(([g, re]) => {
        const list = BASE_SYMBOLS.filter(s => s.kind === 'consonant' && re.test(s.desc) && match(s));
        return list.length ? <div key={g} className="ph-chart"><span>{g}</span><div>{list.map(s => <button key={s.sym} type="button" className={'ph-sym' + (pick === s.sym ? ' on' : '')} title={s.desc} onClick={() => setPick(s.sym)} onDoubleClick={() => insert(s.sym)}>{s.sym}</button>)}</div></div> : null;
      })}
      <h4>Vowels</h4>
      {(['close', 'near-close', 'close-mid', 'mid', 'open-mid', 'near-open', 'open'] as const).map(h => {
        const list = BASE_SYMBOLS.filter(s => s.kind === 'vowel' && s.desc.startsWith(h + ' ') && match(s));
        return list.length ? <div key={h} className="ph-chart"><span>{h[0].toUpperCase() + h.slice(1)}</span><div>{list.map(s => <button key={s.sym} type="button" className={'ph-sym' + (pick === s.sym ? ' on' : '')} title={s.desc} onClick={() => setPick(s.sym)} onDoubleClick={() => insert(s.sym)}>{s.sym}</button>)}</div></div> : null;
      })}
      <h4>Stress and boundaries</h4>
      <div className="ph-chart"><span>Marks</span><div>{Object.entries(SUPRA_NAMES).map(([c, n]) => <button key={c} type="button" className="ph-sym" title={n} onClick={() => insert(c)}>{c}</button>)}</div></div>
      <p className="d-dim ph-note">Click a symbol to see its features; double-click (or Insert) to add it to your rules. Affricates are written with a tie bar (t͡s); declare <code>symbol ts = t͡s</code> to write them without one.</p>
    </div>
  );
}
const plusList = (b: Bundle) => Object.entries(b).filter(([, v]) => v === '+').map(([f]) => '+' + f).join(' ');

function DiacriticsPanel({ prog, insert }: { prog: Program; insert: (t: string) => void }) {
  const [q, setQ] = useState('');
  const [base, setBase] = useState('t');
  const inv = prog.inv;
  const list = [...DIACRITICS.filter(d => !prog.diacritics.some(x => x.ch === d.ch.normalize('NFD'))), ...prog.diacritics.map(x => ({ ...inv.diacritics.get(x.ch)!, name: `your diacritic (line ${x.line})` }))];
  const shown = list.filter(d => !q || (d.name + ' ' + hex(d.ch) + ' ' + Object.entries(d.effect).map(([f, v]) => v + f).join(' ')).toLowerCase().includes(q.toLowerCase()) || d.ch === q);
  const preview = (ch: string) => {
    const b = inv.segment(base || 't')[0];
    if (!b || b.kind !== 'seg') return { text: '', change: '' };
    const s2 = new Inventory();
    void s2;
    const seg = inv.make(b.base, [...b.marks, ch.normalize('NFD')]);
    const ch2 = b.feats && seg.feats ? Object.keys(seg.feats).filter(f => seg.feats![f] !== b.feats![f]).map(f => seg.feats![f] + f).join(' ') : '';
    return { text: segText(seg), change: ch2 };
  };
  return (
    <div className="ph-ref">
      <div className="ph-row"><input className="w-input sm" type="search" placeholder="Search: aspirated, nasal, U+0303…" value={q} onChange={e => setQ(e.target.value)} aria-label="Search diacritics" />
        <label className="ph-base">on <input className="w-input sm ph-ipa" value={base} onChange={e => setBase(e.target.value.slice(0, 4))} aria-label="Preview on this sound" /></label></div>
      <table className="ph-table ph-dia">
        <thead><tr><th>Mark</th><th>On {base || 't'}</th><th>Name</th><th>Features</th></tr></thead>
        <tbody>{shown.map(d => { const p = preview(d.ch); return (
          <tr key={d.ch + d.name}><td><button type="button" className="ph-sym" title={`Insert ${d.name}`} onClick={() => insert(d.ch.normalize('NFC'))}>{onCircle(d.ch)}</button><small className="mono d-dim">{hex(d.ch)}</small></td>
            <td className="ph-ipa">{p.text}</td><td>{d.name}</td>
            <td className="mono">{Object.keys(d.effect).length ? Object.entries(d.effect).map(([f, v]) => v + f).join(' ') : <span className="d-dim">kept as written</span>}{p.change && <small className="d-dim"> ({p.change} on {base})</small>}</td></tr>
        ); })}</tbody>
      </table>
      <p className="d-dim ph-note">Click a mark to insert it after the sound at the cursor. Change what a mark means with <button type="button" className="d-linkbtn" onClick={() => insert('diacritic ◌̄ = [+long]\n')}>diacritic ◌̄ = [+long]</button>.</p>
    </div>
  );
}

function ExamplesPanel({ load, editable }: { load: (s: ExampleSet) => void; editable: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="ph-ref ph-examples">
      <p className="d-dim ph-note">Collections of sound changes that show how the notation works. Loading a set puts its rules in the editor and its words under Test words, each checked against the expected result.</p>
      {EXAMPLE_SETS.map(set => (
        <div key={set.id} className="ph-set">
          <div className="ph-row"><h4>{set.title}</h4>{editable && <button type="button" className="w-btn sm" onClick={() => load(set)}>Load into the editor</button>}</div>
          <small>{set.about}</small>
          <ul>{set.examples.map(ex => (
            <li key={ex.title}>
              <button type="button" className="ph-link" aria-expanded={open === ex.title} onClick={() => setOpen(open === ex.title ? null : ex.title)}>{ex.title}</button>
              {open === ex.title && <div className="ph-ex">
                <p>{ex.about}</p>
                <pre className="mono">{ex.code}</pre>
                <table className="ph-table"><tbody>{ex.words.map(w => <tr key={w[0]}><td className="ph-ipa">{w[0]}</td><td aria-hidden>→</td><td className="ph-ipa"><b>{w[1]}</b></td></tr>)}</tbody></table>
                <p className="d-dim">{ex.why}</p>
              </div>}
            </li>
          ))}</ul>
        </div>
      ))}
    </div>
  );
}
