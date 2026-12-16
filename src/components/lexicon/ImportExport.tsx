'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useMemo, useRef, useState } from 'react';
import type { Dict } from '@/lib/lexicon/types';
import { STATUSES, canEdit } from '@/lib/lexicon/types';
import { columns, parseDelimited, toDelimited } from '@/lib/lexicon/query';
import { addRelation, exportEntries, importRows, loadDictionary } from '@/lib/lexicon/client';
import { readXlsx, writeXlsx } from '@/lib/lexicon/xlsx';
import { Icon } from '@/components/icons';
import { useDict } from './DictProvider';
import { PageHead } from './LangPages';
import { download, safeName, useToast } from './ui';

/* ───────────────────────── import ───────────────────────── */

type Target = '' | 'headword' | 'ipa' | 'pos' | 'cls' | 'definition' | 'translation' | 'gloss' | 'alt' | 'translit' | 'tags' | 'status' | 'notes' | 'example' | 'example_tr' | 'ety_origin' | 'ety_source' | 'forms' | `field:${string}` | `new:${string}`;
const TARGETS: { value: Target; label: string }[] = [
  { value: '', label: 'Do not import' }, { value: 'headword', label: 'Headword' }, { value: 'ipa', label: 'IPA' }, { value: 'pos', label: 'Part of speech' },
  { value: 'cls', label: 'Word class' }, { value: 'definition', label: 'Definition (| separates senses)' }, { value: 'translation', label: 'English translation' },
  { value: 'gloss', label: 'Gloss' }, { value: 'alt', label: 'Alternate spellings (comma-separated)' }, { value: 'translit', label: 'Transliteration' },
  { value: 'tags', label: 'Tags (separated by ; or ,)' }, { value: 'status', label: 'Status' }, { value: 'notes', label: 'Notes' },
  { value: 'example', label: 'Example sentence' }, { value: 'example_tr', label: 'Example translation' }, { value: 'ety_origin', label: 'Etymology: origin' }, { value: 'forms', label: 'Inflected forms (label: form; …)' }, { value: 'ety_source', label: 'Etymology: source language' },
];
const GUESS: [RegExp, Target][] = [
  [/^(head ?word|word|lemma|entry|form|conword|term)$/i, 'headword'], [/^(ipa|pronunciation|pron)$/i, 'ipa'], [/^(pos|part of speech|word type|category)$/i, 'pos'],
  [/^(word ?class|class)$/i, 'cls'], [/^(definition|definitions|meaning|meanings|sense)$/i, 'definition'], [/^(translation|english|eng|en)$/i, 'translation'],
  [/^gloss$/i, 'gloss'], [/^(alternate spellings?|alt|variants?|spellings?)$/i, 'alt'], [/^(translit|transliteration|romanization|romanisation)$/i, 'translit'],
  [/^(tags?|labels?)$/i, 'tags'], [/^status$/i, 'status'], [/^(notes?|comments?|remarks?)$/i, 'notes'], [/^(examples?|example sentence)$/i, 'example'],
  [/^(example translation)$/i, 'example_tr'], [/^(inflected forms|forms|inflections|paradigm)$/i, 'forms'], [/^(etymology|origin|etymon|root)$/i, 'ety_origin'], [/^(source language)$/i, 'ety_source'],
];
const SKIP_EXPORT = /^(last modified|created|related words|etymology text)$/i;

interface Parsed { headers: string[]; rows: string[][]; json?: JsonEntry[]; kind: string }
interface JsonEntry { headword: string; [k: string]: unknown }
interface Out { line: number; row: Record<string, unknown>; errors: string[]; dupFile: boolean; dupDict: boolean; relations?: { kind: string; headword: string; language?: string; note?: string | null }[] }

export function ImportPage({ dict }: { dict: Dict }) {
  const { langId, reload } = useDict();
  const toast = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [header, setHeader] = useState(true);
  const [map, setMap] = useState<Target[]>([]);
  const [dup, setDup] = useState<'skip' | 'update' | 'add'>('skip');
  const [err, setErr] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [summary, setSummary] = useState<{ created: number; updated: number; skipped: number; invalid: number; relations: number } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);

  if (!canEdit(dict.role)) return <div className="lx-page"><PageHead dict={dict} title="Import" /><p className="lx-ro">You can view this dictionary but not import into it.</p></div>;

  async function take(f: File) {
    setErr(null); setSummary(null); setParsed(null); setFile(f);
    try {
      const name = f.name.toLowerCase();
      if (f.size > 30 * 1024 * 1024) throw new Error('The file is larger than 30 MB.');
      let p: Parsed;
      if (name.endsWith('.xlsx')) { const rows = await readXlsx(await f.arrayBuffer()); p = { headers: [], rows, kind: 'Excel workbook' }; }
      else if (name.endsWith('.json')) {
        const j = JSON.parse(await f.text());
        const list: unknown[] = Array.isArray(j) ? j : Array.isArray(j?.entries) ? j.entries : [];
        if (!list.length) throw new Error('The JSON file has no entries: expected an array, or an object with an "entries" array.');
        if (j?.format === 'glossopoeia-dictionary') p = { headers: [], rows: [], json: list as JsonEntry[], kind: 'Glossopoeia JSON export' };
        else {
          const keys = [...new Set(list.flatMap(o => (o && typeof o === 'object' ? Object.keys(o as object) : [])))];
          p = { headers: keys, rows: list.map(o => keys.map(k => { const v = (o as Record<string, unknown>)[k]; return v == null ? '' : Array.isArray(v) ? v.join('; ') : typeof v === 'object' ? JSON.stringify(v) : String(v); })), kind: 'JSON' };
        }
      } else {
        const text = await f.text();
        const first = text.split(/\r?\n/, 1)[0] ?? '';
        const sep = name.endsWith('.tsv') || (first.split('\t').length > first.split(',').length && first.split('\t').length > 1) ? '\t' : first.split(';').length > first.split(',').length ? ';' : ',';
        p = { headers: [], rows: parseDelimited(text, sep), kind: sep === '\t' ? 'TSV' : sep === ';' ? 'CSV (semicolons)' : 'CSV' };
      }
      if (!p.json && !p.rows.length && !p.headers.length) throw new Error('The file has no rows.');
      setParsed(p);
      const hdr = p.headers.length ? p.headers : p.rows[0] ?? [];
      setMap(guess(hdr));
    } catch (e) { setErr(e instanceof Error ? e.message : 'The file could not be read.'); }
  }
  function guess(hdr: string[]): Target[] {
    const used = new Set<Target>();
    return hdr.map(h => {
      const t = h.trim();
      if (!t || SKIP_EXPORT.test(t)) return '';
      const f = dict.fields.find(x => x.name.toLowerCase() === t.toLowerCase());
      if (f) return `field:${f.id}` as Target;
      const g = GUESS.find(([re]) => re.test(t))?.[1];
      if (g && !used.has(g)) { used.add(g); return g; }
      return `new:${t}` as Target;   // an unknown column becomes a new custom field, never silently dropped
    });
  }

  const headers = parsed ? (parsed.headers.length ? parsed.headers : header ? parsed.rows[0] ?? [] : (parsed.rows[0] ?? []).map((_, i) => `Column ${i + 1}`)) : [];
  const dataRows = parsed ? (parsed.headers.length ? parsed.rows : header ? parsed.rows.slice(1) : parsed.rows) : [];

  // map, validate and find duplicates
  const out: Out[] = useMemo(() => {
    if (!parsed) return [];
    const existing = new Set(dict.entries.map(r => `${r.h.toLowerCase()}|${r.p ? (dict.pos.find(p => p.id === r.p)?.name ?? '').toLowerCase() : ''}`));
    const posName = (s: string) => { const t = s.trim().toLowerCase(); const p = dict.pos.find(x => x.name.toLowerCase() === t || (x.abbr ?? '').toLowerCase() === t); return p ? p.name.toLowerCase() : t; };
    const seen = new Set<string>();
    const res: Out[] = [];
    const statusOf = (s: string) => { const t = s.trim().toLowerCase(); return STATUSES.find(x => x.value === t || x.label.toLowerCase() === t)?.value; };
    if (parsed.json) {
      parsed.json.forEach((j, i) => {
        const errors: string[] = [];
        const hw = String(j.headword ?? '').trim();
        if (!hw) errors.push('No headword.'); else if (hw.length > 300) errors.push('Headword longer than 300 characters.');
        const row: Record<string, unknown> = {
          headword: hw, alt: j.alt ?? [], translit: j.translit ?? null, ipa: (j.prons as { ipa: string }[] | undefined)?.[0]?.ipa ?? null,
          pos: j.pos_name ?? null, cls: j.class_name ?? null, status: j.status ?? 'draft', notes: j.notes ?? null,
          senses: j.senses ?? [], examples: j.examples ?? [], tags: j.tag_names ?? [], fields: j.field_values ?? {}, ety: j.ety ?? undefined,
          forms: ((j.morph as { forms?: unknown[] } | undefined)?.forms ?? []),
        };
        const key = `${hw.toLowerCase()}|${String(row.pos ?? '').toLowerCase()}`;
        res.push({ line: i + 1, row, errors, dupFile: seen.has(key), dupDict: existing.has(key), relations: (j.relations as Out['relations']) ?? [] });
        seen.add(key);
      });
      return res;
    }
    dataRows.forEach((cells, i) => {
      const errors: string[] = [];
      const row: Record<string, unknown> = { senses: [] as Record<string, string>[], examples: [] as Record<string, string>[], fields: {} as Record<string, unknown>, tags: [] as string[] };
      const sense0: Record<string, string> = {}, ex0: Record<string, string> = {}, ety: Record<string, string> = {};
      map.forEach((t, ci) => {
        const v = String(cells[ci] ?? '').trim();
        if (!t || !v) return;
        switch (t) {
          case 'headword': row.headword = v; break;
          case 'ipa': row.ipa = v.replace(/^[/[]|[/\]]$/g, ''); break;
          case 'pos': row.pos = v; break;
          case 'cls': row.cls = v; break;
          case 'definition': { const parts = v.split(/\s*\|\s*/).filter(Boolean); sense0.definition = parts[0]; (row.senses as Record<string, string>[]).push(...parts.slice(1).map(d => ({ definition: d }))); break; }
          case 'translation': sense0.translation = v; break;
          case 'gloss': sense0.gloss = v; break;
          case 'alt': row.alt = v.split(',').map(x => x.trim()).filter(Boolean); break;
          case 'translit': row.translit = v; break;
          case 'tags': row.tags = v.split(/[;,]/).map(x => x.trim()).filter(Boolean); break;
          case 'status': { const s = statusOf(v); if (s) row.status = s; else errors.push(`Unknown status “${v}” (use draft, review, approved or deprecated).`); break; }
          case 'notes': row.notes = v; break;
          case 'example': ex0.sentence = v; break;
          case 'example_tr': ex0.translation = v; break;
          case 'ety_origin': ety.origin = v; break;
          case 'ety_source': ety.source_language = v; break;
          case 'forms': row.forms = v.split(/\s*;\s*/).filter(Boolean).map(x => { const m = x.match(/^([^:]{1,120}):\s*(.+)$/); return m ? { label: m[1].trim(), form: m[2].trim() } : { form: x.trim() }; }); break;
          default: {
            const id = t.startsWith('field:') ? t.slice(6) : null;
            const f = id ? dict.fields.find(x => x.id === id) : null;
            const name = f ? f.name : t.slice(4);
            if (f?.kind === 'number' && Number.isNaN(Number(v))) errors.push(`${f.name}: “${v}” is not a number.`);
            (row.fields as Record<string, unknown>)[name] = f?.kind === 'multichoice' ? v.split(/[;,]/).map(x => x.trim()).filter(Boolean) : f?.kind === 'boolean' ? /^(yes|true|1|y)$/i.test(v) : v;
          }
        }
      });
      if (Object.keys(sense0).length) (row.senses as Record<string, string>[]).unshift(sense0);
      if (ex0.sentence) (row.examples as Record<string, string>[]).push(ex0);
      else if (ex0.translation) errors.push('An example translation without a sentence.');
      if (Object.keys(ety).length) row.ety = ety;
      const hw = String(row.headword ?? '');
      if (!hw) errors.push('No headword.'); else if (hw.length > 300) errors.push('Headword longer than 300 characters.');
      for (const s of row.senses as Record<string, string>[]) if ((s.definition ?? '').length > 4000) errors.push('A definition is longer than 4,000 characters.');
      const key = `${hw.toLowerCase()}|${row.pos ? posName(String(row.pos)) : ''}`;
      res.push({ line: i + (header && !parsed.headers.length ? 2 : 1), row, errors, dupFile: seen.has(key), dupDict: existing.has(key) });
      seen.add(key);
    });
    return res;
  }, [parsed, map, header, dict]); // eslint-disable-line react-hooks/exhaustive-deps

  const invalid = out.filter(o => o.errors.length), valid = out.filter(o => !o.errors.length);
  const dupDict = valid.filter(o => o.dupDict).length, dupFile = valid.filter(o => o.dupFile).length;
  const newFields = [...new Set(map.filter(t => t.startsWith('new:')).map(t => t.slice(4)))];
  const hasHeadword = parsed?.json ? true : map.includes('headword');

  async function run() {
    setErr(null); setSummary(null);
    const rows = valid.map(o => o.row);
    const total = rows.length, B = 500;
    const sum = { created: 0, updated: 0, skipped: 0, invalid: invalid.length, relations: 0 };
    setProgress({ done: 0, total });
    try {
      for (let i = 0; i < total; i += B) {
        const r = await importRows(langId, rows.slice(i, i + B), dup, i === 0 ? newFields.map(name => ({ name, kind: 'text' })) : []);
        sum.created += r.created; sum.updated += r.updated; sum.skipped += r.skipped;
        setProgress({ done: Math.min(total, i + B), total });
      }
      // relationships from a Glossopoeia export, between entries of this language
      if (parsed?.json && valid.some(o => o.relations?.length)) {
        const d = await loadDictionary(langId);
        const byHw = new Map<string, string>(); for (const e of d.entries) if (!byHw.has(e.h.toLowerCase())) byHw.set(e.h.toLowerCase(), e.id);
        for (const o of valid) for (const rel of o.relations ?? []) {
          if (rel.language && rel.language !== dict.language.name) continue;
          const a = byHw.get(String(o.row.headword).toLowerCase()), b = byHw.get(rel.headword.toLowerCase());
          if (!a || !b || a === b) continue;
          const kind = (rel as { dir?: string }).dir === 'in' ? INVERSE[rel.kind] ?? rel.kind : rel.kind;
          if (kind === 'custom' || kind === 'custom_inverse') continue;
          try { await addRelation(a, b, kind, null, rel.note ?? null); sum.relations++; } catch { /* skip what cannot be linked */ }
        }
      }
      setSummary(sum); await reload();
      toast({ kind: 'ok', text: `Imported: ${sum.created} new, ${sum.updated} updated.` });
    } catch (e) { setErr(`${e instanceof Error ? e.message : 'The import stopped.'} Entries before the failing batch were imported; running the import again with “skip duplicates” continues safely.`); }
    setProgress(null);
  }

  return (
    <div className="lx-page lx-import">
      <PageHead dict={dict} title="Import" lede="Add entries from a CSV, TSV, JSON or Excel (.xlsx) file. You will see every row before anything is saved." />
      <ol className="lx-steps" aria-label="Steps">
        {['Choose a file', 'Match the columns', 'Check the rows', 'Import'].map((s, i) => <li key={s} className={(i === 0 && !parsed) || (i === 1 && parsed && !summary) || (i === 3 && summary) ? 'cur' : ''}><span>{i + 1}</span>{s}</li>)}
      </ol>

      <div className={'lx-drop' + (drag ? ' over' : '')} onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
        onDrop={e => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) void take(f); }}>
        <Icon name="import" />
        <div><b>{file ? file.name : 'Drop a file here'}</b><span>{parsed ? `${parsed.kind} · ${(parsed.json?.length ?? dataRows.length).toLocaleString()} rows` : 'CSV, TSV, JSON or Excel (.xlsx), up to 30 MB'}</span></div>
        <button type="button" className="w-btn" onClick={() => input.current?.click()}>{file ? 'Choose another file' : 'Choose a file'}</button>
        <input ref={input} type="file" hidden accept=".csv,.tsv,.txt,.json,.xlsx" onChange={e => { const f = e.target.files?.[0]; if (f) void take(f); e.target.value = ''; }} />
      </div>
      {err && <p className="w-alert" role="alert">{err}</p>}

      {parsed && !summary && (
        <>
          {!parsed.json && (
            <section className="lx-block">
              <h2>Match the columns</h2>
              {!parsed.headers.length && <label className="lx-check"><input type="checkbox" checked={header} onChange={e => { setHeader(e.target.checked); setMap(guess(e.target.checked ? parsed.rows[0] ?? [] : (parsed.rows[0] ?? []).map(() => ''))); }} />The first row holds column names</label>}
              <div className="d-table-wrap">
                <table className="d-table lx-maptable">
                  <thead><tr><th>Column in the file</th><th>Example</th><th>Import as</th></tr></thead>
                  <tbody>{headers.map((h, i) => (
                    <tr key={i}>
                      <td><b>{h || `Column ${i + 1}`}</b></td>
                      <td className="d-dim lx-ex">{dataRows.slice(0, 3).map(r => r[i]).filter(Boolean).join(' · ').slice(0, 80)}</td>
                      <td>
                        <select className="w-select sm" value={map[i] ?? ''} aria-label={`Import ${h} as`} onChange={e => setMap(m => m.map((x, k) => (k === i ? (e.target.value as Target) : x)))}>
                          {TARGETS.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                          {dict.fields.length > 0 && <optgroup label="Custom fields">{dict.fields.map(f => <option key={f.id} value={`field:${f.id}`}>{f.name}</option>)}</optgroup>}
                          <option value={`new:${h || `Column ${i + 1}`}`}>New custom field “{h || `Column ${i + 1}`}”</option>
                        </select>
                      </td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
              {newFields.length > 0 && <p className="lx-hint">New custom fields (short text) will be created: <b>{newFields.join(', ')}</b>. Columns are never dropped unless you choose “Do not import”.</p>}
              {!hasHeadword && <p className="w-alert">Choose which column holds the headword.</p>}
            </section>
          )}

          {hasHeadword && (
            <section className="lx-block">
              <h2>Check the rows</h2>
              <dl className="lx-checkstats">
                <div><dt>Ready</dt><dd>{valid.length.toLocaleString()}</dd></div>
                <div className={invalid.length ? 'bad' : ''}><dt>With errors</dt><dd>{invalid.length.toLocaleString()}</dd></div>
                <div><dt>Already in the dictionary</dt><dd>{dupDict.toLocaleString()}</dd></div>
                <div><dt>Repeated in the file</dt><dd>{dupFile.toLocaleString()}</dd></div>
              </dl>
              {(dupDict > 0 || dupFile > 0) && (
                <fieldset className="lx-radio">
                  <legend>Entries with the same headword and part of speech as an existing one:</legend>
                  <label><input type="radio" checked={dup === 'skip'} onChange={() => setDup('skip')} />Skip them (keep the existing entry)</label>
                  <label><input type="radio" checked={dup === 'update'} onChange={() => setDup('update')} />Update the existing entry with what the file has</label>
                  <label><input type="radio" checked={dup === 'add'} onChange={() => setDup('add')} />Add them as separate entries</label>
                </fieldset>
              )}
              {invalid.length > 0 && (
                <details className="lx-errors" open={invalid.length <= 10}>
                  <summary>{invalid.length.toLocaleString()} {invalid.length === 1 ? 'row has' : 'rows have'} errors and will not be imported</summary>
                  <ul>{invalid.slice(0, 200).map(o => <li key={o.line}>Row {o.line}: {o.errors.join(' ')}</li>)}</ul>
                  {invalid.length > 200 && <p className="lx-hint">and {invalid.length - 200} more</p>}
                </details>
              )}
              <div className="d-table-wrap lx-preview">
                <table className="d-table">
                  <thead><tr><th>Row</th><th>Headword</th><th>IPA</th><th>Part of speech</th><th>Definition</th><th>Tags</th><th /></tr></thead>
                  <tbody>{out.slice(0, 50).map(o => {
                    const s = (o.row.senses as { definition?: string; translation?: string }[])[0];
                    return (
                      <tr key={o.line} className={o.errors.length ? 'bad' : ''}>
                        <td className="d-dim">{o.line}</td><td className="lx-serif">{String(o.row.headword ?? '')}</td><td>{String(o.row.ipa ?? '')}</td><td>{String(o.row.pos ?? '')}</td>
                        <td>{s?.definition ?? s?.translation ?? ''}</td><td>{(o.row.tags as string[]).join(', ')}</td>
                        <td>{o.errors.length ? <span className="lx-badge s-deprecated">Error</span> : o.dupDict ? <span className="lx-badge s-review">Duplicate</span> : null}</td>
                      </tr>
                    );
                  })}</tbody>
                </table>
              </div>
              {out.length > 50 && <p className="lx-hint">The first 50 of {out.length.toLocaleString()} rows.</p>}
              <div className="lx-row">
                <button type="button" className="w-btn primary" disabled={!valid.length || !!progress} onClick={run}>{progress ? `Importing… ${progress.done.toLocaleString()} of ${progress.total.toLocaleString()}` : `Import ${valid.length.toLocaleString()} ${valid.length === 1 ? 'entry' : 'entries'}`}</button>
                {progress && <span className="lx-progress" role="progressbar" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.done}><i style={{ width: `${(progress.done / Math.max(1, progress.total)) * 100}%` }} /></span>}
              </div>
            </section>
          )}
        </>
      )}

      {summary && (
        <section className="lx-block lx-summary" role="status">
          <h2>Import finished</h2>
          <dl className="lx-checkstats">
            <div><dt>New entries</dt><dd>{summary.created.toLocaleString()}</dd></div>
            <div><dt>Updated</dt><dd>{summary.updated.toLocaleString()}</dd></div>
            <div><dt>Skipped duplicates</dt><dd>{summary.skipped.toLocaleString()}</dd></div>
            <div className={summary.invalid ? 'bad' : ''}><dt>Rows with errors</dt><dd>{summary.invalid.toLocaleString()}</dd></div>
            {summary.relations > 0 && <div><dt>Relationships</dt><dd>{summary.relations.toLocaleString()}</dd></div>}
          </dl>
          <div className="lx-row"><Link href={`/l/${langId}/dictionary`} className="w-btn primary">Open the dictionary</Link><button type="button" className="w-btn" onClick={() => { setFile(null); setParsed(null); setSummary(null); }}>Import another file</button></div>
        </section>
      )}
    </div>
  );
}
const INVERSE: Record<string, string> = { derived_from: 'derived_into', borrowed_from: 'lent_to', compound_of: 'component_of', has_root: 'root_of', variant_of: 'has_variant', inherited_from: 'descendant' };

/* ───────────────────────── export ───────────────────────── */

export function ExportPage({ dict }: { dict: Dict }) {
  const { langId } = useDict();
  const sp = useSearchParams();
  const toast = useToast();
  const cols = useMemo(() => columns(dict), [dict]);
  const preset = useMemo(() => { try { return JSON.parse(sessionStorage.getItem(`gp.export.${langId}`) ?? 'null') as string[] | null; } catch { return null; } }, [langId]);
  const presetLabel = useMemo(() => { try { return sessionStorage.getItem(`gp.export.${langId}.label`) ?? 'selection'; } catch { return 'selection'; } }, [langId]);
  const [scope, setScope] = useState<'all' | 'preset' | 'tag'>(preset && sp.get('scope') ? 'preset' : 'all');
  const [tag, setTag] = useState(dict.tags[0]?.id ?? '');
  const [format, setFormat] = useState<'csv' | 'tsv' | 'xlsx' | 'json'>('csv');
  const [chosen, setChosen] = useState<string[]>(cols.filter(c => !['x', 'e', 'r'].includes(c.key)).map(c => c.key));
  const [busy, setBusy] = useState(false);

  const ids = scope === 'preset' && preset ? new Set(preset) : null;
  const list = dict.entries.filter(r => (scope === 'all' ? true : scope === 'preset' ? ids!.has(r.id) : r.tg.includes(tag)));
  const name = `${safeName(dict.language.name)}${scope === 'all' ? '' : scope === 'tag' ? ' ' + safeName(dict.tags.find(t => t.id === tag)?.name ?? 'tag') : sp.get('scope') === 'collection' ? ' ' + safeName(presetLabel) : ' selection'}`;

  async function run() {
    setBusy(true);
    try {
      if (format === 'json') {
        const all: Awaited<ReturnType<typeof exportEntries>> = [];
        const want = list.map(r => r.id);
        for (let i = 0; i < want.length; i += 1500) all.push(...await exportEntries(langId, want.slice(i, i + 1500)));
        const pos = new Map(dict.pos.map(p => [p.id, p.name])), cls = new Map(dict.classes.map(c => [c.id, c.name])), tags = new Map(dict.tags.map(t => [t.id, t.name])), fields = new Map(dict.fields.map(f => [f.id, f.name]));
        const types = new Map(dict.reltypes.map(t => [t.id, t]));
        const doc = {
          format: 'glossopoeia-dictionary', version: 1, exported_at: new Date().toISOString(),
          // settings carry the inflection tables, spelling rules and alphabetical order
          language: dict.language,
          parts_of_speech: dict.pos.map(p => ({ name: p.name, abbr: p.abbr, description: p.description })),
          word_classes: dict.classes.map(c => ({ name: c.name, description: c.description, color: c.color, symbol: c.symbol })),
          tags: dict.tags.map(t => ({ name: t.name, description: t.description, color: t.color })),
          fields: dict.fields.map(f => ({ name: f.name, kind: f.kind, options: f.options, section: f.section, description: f.description })),
          relation_types: dict.reltypes.map(t => ({ name: t.name, inverse_name: t.inverse_name })),
          morphemes: (dict.morphemes ?? []).map(m => ({ id: m.id, form: m.form, kind: m.kind, gloss: m.gloss, meaning: m.meaning, notes: m.notes })),
          rules: (dict.rules ?? []).map(r => ({ id: r.id, name: r.name, kind: r.kind, part_of_speech: r.pos_id ? pos.get(r.pos_id) ?? null : null, pattern: r.pattern, description: r.description, examples: r.examples })),
          collections: (dict.collections ?? []).map(c => ({ name: c.name, description: c.description, kind: c.kind, filter: c.filter, entries: c.kind === 'manual' ? c.entries : undefined })),
          phonemes: (dict.phonemes ?? []).map(p => ({ symbol: p.symbol, kind: p.kind, place: p.place, manner: p.manner, voiced: p.voiced, height: p.height, backness: p.backness, rounded: p.rounded, grapheme: p.grapheme, allophones: p.allophones, notes: p.notes })),
          phonology: dict.phonology ? { syllable: dict.phonology.syllable, phonotactics: dict.phonology.phonotactics, stress: dict.phonology.stress, tone: dict.phonology.tone, notes: dict.phonology.notes } : null,
          entries: all.map(e => ({
            ...e, pos_name: e.pos ? pos.get(e.pos) ?? null : null, class_name: e.cls ? cls.get(e.cls) ?? null : null,
            tag_names: e.tags.map(t => tags.get(t)).filter(Boolean), field_values: Object.fromEntries(Object.entries(e.fields).map(([k, v]) => [fields.get(k) ?? k, v])),
            relations: e.relations.map(r => ({ ...r, type_name: r.custom_type_id ? types.get(r.custom_type_id)?.name ?? null : null })),
          })),
        };
        download(new Blob([JSON.stringify(doc, null, 1)], { type: 'application/json' }), name + '.json');
      } else {
        const cs = chosen.map(k => cols.find(c => c.key === k)).filter(Boolean) as typeof cols;
        // inflected forms with their labels, read in full only when that column is wanted
        const formsOf = new Map<string, string>();
        if (chosen.includes('fm') && list.some(r => r.fm)) {
          const want = list.filter(r => r.fm).map(r => r.id);
          for (let i = 0; i < want.length; i += 1500) for (const e of await exportEntries(langId, want.slice(i, i + 1500)))
            formsOf.set(e.id!, (e.morph?.forms ?? []).map(f => (f.label ? `${f.label}: ${f.form}` : f.form)).join('; '));
        }
        // definitions keep their senses apart with " | ", which the importer splits again
        const cellOf = (r: typeof list[number], c: typeof cols[number]) => (c.key === 'fm' ? (formsOf.get(r.id) ?? r.fm ?? '') : c.key === 'd' ? r.d.join(' | ') : c.key === 'tg' ? r.tg.map(t => dict.tags.find(x => x.id === t)?.name).filter(Boolean).join('; ') : c.text(r));
        const table = [cs.map(c => c.label), ...list.map(r => cs.map(c => cellOf(r, c)))];
        if (format === 'xlsx') download(writeXlsx(table, dict.language.name), name + '.xlsx');
        else download(new Blob([(format === 'csv' ? '﻿' : '') + toDelimited(table, format === 'csv' ? ',' : '\t')], { type: format === 'csv' ? 'text/csv;charset=utf-8' : 'text/tab-separated-values;charset=utf-8' }), `${name}.${format}`);
      }
      toast({ kind: 'ok', text: `Exported ${list.length.toLocaleString()} entries.` });
    } catch (e) { toast({ kind: 'error', text: (e as Error).message }); }
    setBusy(false);
  }

  return (
    <div className="lx-page lx-export">
      <PageHead dict={dict} title="Export" lede="Download the dictionary, or part of it, to keep, share or open in a spreadsheet." />
      <section className="lx-block">
        <h2>Which entries</h2>
        <fieldset className="lx-radio">
          <label><input type="radio" checked={scope === 'all'} onChange={() => setScope('all')} />The whole dictionary ({dict.entries.length.toLocaleString()})</label>
          {preset && <label><input type="radio" checked={scope === 'preset'} onChange={() => setScope('preset')} />{sp.get('scope') === 'collection' ? <>The collection “{presetLabel}” ({preset.length.toLocaleString()})</> : <>The entries chosen in the dictionary ({preset.length.toLocaleString()}: {sp.get('scope') === 'selected' ? 'selected' : 'search and filter results'})</>}</label>}
          {dict.tags.length > 0 && <label className="lx-inline"><input type="radio" checked={scope === 'tag'} onChange={() => setScope('tag')} />Entries tagged
            <select className="w-select sm" value={tag} onChange={e => { setTag(e.target.value); setScope('tag'); }} aria-label="Tag">{dict.tags.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>}
        </fieldset>
        {(dict.collections ?? []).length > 0 && <p className="lx-hint">To export a collection, open it on the <Link href={`/l/${langId}/collections`}>Collections</Link> page and choose Export.</p>}
      </section>
      <section className="lx-block">
        <h2>Format</h2>
        <fieldset className="lx-radio">
          <label><input type="radio" checked={format === 'csv'} onChange={() => setFormat('csv')} />CSV <small>for any spreadsheet</small></label>
          <label><input type="radio" checked={format === 'tsv'} onChange={() => setFormat('tsv')} />TSV <small>tab-separated</small></label>
          <label><input type="radio" checked={format === 'xlsx'} onChange={() => setFormat('xlsx')} />Excel (.xlsx)</label>
          <label><input type="radio" checked={format === 'json'} onChange={() => setFormat('json')} />JSON <small>complete: every definition, example, etymology and relationship, and the language’s definitions; can be imported again</small></label>
        </fieldset>
      </section>
      {format !== 'json' && (
        <section className="lx-block">
          <h2>Fields</h2>
          <ul className="lx-checks cols">{cols.map(c => <li key={c.key}><label><input type="checkbox" checked={chosen.includes(c.key)} onChange={e => setChosen(x => (e.target.checked ? cols.map(y => y.key).filter(k => x.includes(k) || k === c.key) : x.filter(k => k !== c.key)))} />{c.label}{c.field && <small> custom</small>}</label></li>)}</ul>
          <p className="lx-hint">Several definitions are separated by “ | ” and tags by “; ”; the importer reads them back the same way. Relationships are kept in JSON exports.</p>
        </section>
      )}
      <div className="lx-row"><button type="button" className="w-btn primary" disabled={busy || !list.length || (format !== 'json' && !chosen.length)} onClick={run}><Icon name="export" />{busy ? 'Preparing…' : `Export ${list.length.toLocaleString()} ${list.length === 1 ? 'entry' : 'entries'}`}</button></div>
    </div>
  );
}
