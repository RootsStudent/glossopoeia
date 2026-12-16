'use client';
/* Word generator, lexical analysis, and the phonology tools shown on the Pronunciation page. */
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import type { Dict, Row } from '@/lib/lexicon/types';
import { canEdit, emptyEntry } from '@/lib/lexicon/types';
import { generate, problems, type GenSettings } from '@/lib/lexicon/wordgen';
import { segmentIpa } from '@/lib/lexicon/ipa';
import { saveEntry } from '@/lib/lexicon/client';
import { Icon } from '@/components/icons';
import { useDict } from './DictProvider';
import { PageHead } from './LangPages';
import { Empty, useToast } from './ui';

/* ═════════════════════════ Word generator ═════════════════════════ */

export function GeneratorPage({ dict }: { dict: Dict }) {
  const { langId, update } = useDict();
  const toast = useToast();
  const editable = canEdit(dict.role);
  const inv = dict.phonemes ?? [];
  const spell = (p: { symbol: string; grapheme: string | null }) => p.grapheme || p.symbol;
  const initial = (): GenSettings => {
    try { const s = localStorage.getItem(`gp.gen.${langId}`); if (s) return JSON.parse(s); } catch { /* defaults */ }
    const C = inv.filter(p => p.kind === 'consonant').map(spell), V = inv.filter(p => p.kind === 'vowel').map(spell);
    return { classes: `C = ${C.length ? C.join(' ') : 'p t k m n s l r'}\nV = ${V.length ? V.join(' ') : 'a e i o u'}`, patterns: 'CV CVC V', minSyl: 1, maxSyl: 3, banned: '', dropoff: 30, count: 30 };
  };
  const [s, setS] = useState<GenSettings>(initial);
  const [seed, setSeed] = useState(1);
  const [kept, setKept] = useState<Record<string, string>>({});   // word → meaning
  const [pos, setPos] = useState(dict.pos[0]?.id ?? '');
  const [busy, setBusy] = useState(false);
  useEffect(() => { try { localStorage.setItem(`gp.gen.${langId}`, JSON.stringify(s)); } catch { /* fine */ } }, [s, langId]);
  const existing = useMemo(() => new Set(dict.entries.map(r => r.h.toLowerCase())), [dict.entries]);
  const errs = problems(s);
  const words = useMemo(() => generate(s, existing, seed), [s, existing, seed]);
  const set = (p: Partial<GenSettings>) => setS(x => ({ ...x, ...p }));
  async function add() {
    const list = Object.entries(kept);
    setBusy(true);
    let n = 0;
    try {
      for (const [w, gloss] of list) {
        const e = { ...emptyEntry(w), pos: pos || null, senses: gloss.trim() ? [{ definition: gloss.trim() }] : [{}], summary: 'Generated' } as Parameters<typeof saveEntry>[1];
        const r = await saveEntry(langId, e);
        update(d => ({ ...d, entries: [...d.entries, { id: r.id, h: w, a: [], t: null, p: pos || null, c: null, s: 'draft', i: null, d: gloss.trim() ? [gloss.trim()] : [], tr: [], g: [], tg: [], f: {}, x: null, e: null, r: null, n: null, ca: r.updated_at, ua: r.updated_at } as Row] }));
        n++;
      }
      setKept({}); toast({ kind: 'ok', text: `Added ${n} ${n === 1 ? 'entry' : 'entries'} as drafts.` });
    } catch (e) { toast({ kind: 'error', text: `${(e as Error).message} ${n} were added.` }); }
    setBusy(false);
  }
  return (
    <div className="lx-page lx-gen">
      <PageHead dict={dict} title="Word generator" lede="New words built from the language’s sounds and syllable shapes. Words already in the dictionary are never suggested. Keep the ones you like, give them a meaning, and add them as draft entries." />
      <div className="lx-scgrid">
        <section className="lx-block">
          <h2>Sounds and shapes</h2>
          <label className="w-label">Sound classes <small>(one per line; earlier sounds come up more often)</small><textarea className="w-input mono" rows={4} value={s.classes} onChange={e => set({ classes: e.target.value })} /></label>
          <label className="w-label">Syllable patterns <small>(C, V and your own classes; brackets for optional parts)</small><input className="w-input mono" value={s.patterns} onChange={e => set({ patterns: e.target.value })} placeholder="CV CVC (C)VN" /></label>
          <div className="lx-grid3">
            <label className="w-label">Syllables, at least<input className="w-input" type="number" min={1} max={6} value={s.minSyl} onChange={e => set({ minSyl: Math.max(1, Math.min(6, +e.target.value || 1)) })} /></label>
            <label className="w-label">at most<input className="w-input" type="number" min={1} max={8} value={s.maxSyl} onChange={e => set({ maxSyl: Math.max(1, Math.min(8, +e.target.value || 1)) })} /></label>
            <label className="w-label">How many<input className="w-input" type="number" min={5} max={200} value={s.count} onChange={e => set({ count: Math.max(5, Math.min(200, +e.target.value || 30)) })} /></label>
          </div>
          <label className="w-label">Never produce <small>(sequences, separated by spaces)</small><input className="w-input mono" value={s.banned} onChange={e => set({ banned: e.target.value })} placeholder="ji wu tt" /></label>
          <label className="w-label">Frequency drop-off: {s.dropoff === 0 ? 'all sounds equally likely' : s.dropoff < 40 ? 'gentle' : 'steep'}<input type="range" min={0} max={80} value={s.dropoff} onChange={e => set({ dropoff: +e.target.value })} /></label>
          {inv.length > 0 && <button type="button" className="d-linkbtn" onClick={() => set({ classes: `C = ${inv.filter(p => p.kind === 'consonant').map(spell).join(' ')}\nV = ${inv.filter(p => p.kind === 'vowel').map(spell).join(' ')}` })}>Use the Pronunciation inventory</button>}
          {!inv.length && <p className="lx-hint">Tip: choose the language’s sounds on the <Link href={`/l/${langId}/pronunciation`}>Pronunciation</Link> page and they fill these classes.</p>}
          {errs.length > 0 && <div className="lx-errors" role="alert"><ul>{errs.map(e => <li key={e}>{e}</li>)}</ul></div>}
        </section>
        <section className="lx-block">
          <div className="lx-row lx-genhead"><h2>Suggestions</h2><button type="button" className="w-btn sm" onClick={() => setSeed(x => x + 1)} disabled={errs.length > 0}><Icon name="spark" />New batch</button></div>
          {words.length === 0 ? <p className="lx-hint">{errs.length ? 'Fix the settings to see words.' : 'No new words could be made: allow more sounds, patterns or syllables.'}</p> : (
            <ul className="lx-genwords">{words.map(w => (
              <li key={w}><button type="button" className={'lx-genword' + (w in kept ? ' on' : '')} aria-pressed={w in kept} onClick={() => setKept(k => { const n = { ...k }; if (w in n) delete n[w]; else n[w] = ''; return n; })}>{w}</button></li>
            ))}</ul>
          )}
          <p className="lx-hint">Tap words to keep them.</p>
          {Object.keys(kept).length > 0 && (
            <div className="lx-kept">
              <div className="lx-sub">Keeping {Object.keys(kept).length}</div>
              {Object.entries(kept).map(([w, g]) => (
                <div key={w} className="lx-row lx-keptrow"><b className="lx-serif">{w}</b>
                  <input className="w-input sm" value={g} onChange={e => setKept(k => ({ ...k, [w]: e.target.value }))} placeholder="Meaning (optional)" aria-label={`Meaning of ${w}`} maxLength={4000} />
                  <button type="button" className="w-icon sm" aria-label={`Drop ${w}`} onClick={() => setKept(k => { const n = { ...k }; delete n[w]; return n; })}><Icon name="close" /></button>
                </div>
              ))}
              {editable ? (
                <div className="lx-row">
                  <select className="w-select sm" value={pos} onChange={e => setPos(e.target.value)} aria-label="Part of speech"><option value="">No part of speech</option>{dict.pos.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
                  <button type="button" className="w-btn primary" onClick={add} disabled={busy}>{busy ? 'Adding…' : `Add ${Object.keys(kept).length} to the dictionary`}</button>
                </div>
              ) : <p className="lx-hint">You can view this dictionary but not add to it.</p>}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

/* ═════════════════════════ Lexical analysis ═════════════════════════ */

/* the Swadesh 100 list: basic concepts most languages have simple words for */
const SWADESH = ['I', 'you', 'we', 'this', 'that', 'who', 'what', 'not', 'all', 'many', 'one', 'two', 'big', 'long', 'small', 'woman', 'man', 'person', 'fish', 'bird', 'dog', 'louse', 'tree', 'seed', 'leaf', 'root', 'bark', 'skin', 'flesh', 'blood', 'bone', 'grease', 'egg', 'horn', 'tail', 'feather', 'hair', 'head', 'ear', 'eye', 'nose', 'mouth', 'tooth', 'tongue', 'claw', 'foot', 'knee', 'hand', 'belly', 'neck', 'breast', 'heart', 'liver', 'drink', 'eat', 'bite', 'see', 'hear', 'know', 'sleep', 'die', 'kill', 'swim', 'fly', 'walk', 'come', 'lie', 'sit', 'stand', 'give', 'say', 'sun', 'moon', 'star', 'water', 'rain', 'stone', 'sand', 'earth', 'cloud', 'smoke', 'fire', 'ash', 'burn', 'path', 'mountain', 'red', 'green', 'yellow', 'white', 'black', 'night', 'hot', 'cold', 'full', 'new', 'good', 'round', 'dry', 'name'];

export function AnalysisPage({ dict }: { dict: Dict }) {
  const { langId } = useDict();
  const rows = dict.entries;
  const inv = dict.phonemes ?? [];
  const a = useMemo(() => {
    const segLen = new Map<number, number>(), sylLen = new Map<number, number>();
    const byIpa = new Map<string, Row[]>(), byHw = new Map<string, Row[]>(), byGloss = new Map<string, Row[]>();
    const letters = new Map<string, number>(), bigrams = new Map<string, number>(), initials = new Map<string, number>(), finals = new Map<string, number>();
    const known = inv.map(p => p.symbol);
    let senses = 0;
    for (const r of rows) {
      const h = r.h.toLowerCase();
      byHw.set(h, [...(byHw.get(h) ?? []), r]);
      if (r.i) {
        const segs = segmentIpa(r.i, known);
        segLen.set(segs.length, (segLen.get(segs.length) ?? 0) + 1);
        const syl = (r.i.match(/[.ˈˌ]/g) ?? []).length ? r.i.replace(/^[ˈˌ]/, '').split(/[.ˈˌ]/).filter(Boolean).length : segs.filter(s => /[aeiouyæøœɑɒɐɛɜɞəɘɵɤʊɪʏɨʉɯɔ]/.test(s)).length;
        if (syl) sylLen.set(syl, (sylLen.get(syl) ?? 0) + 1);
        const k = r.i.replace(/[ˈˌ.\/\[\]]/g, '');
        byIpa.set(k, [...(byIpa.get(k) ?? []), r]);
      }
      const chars = Array.from(h.normalize('NFC')).filter(c => /\p{L}/u.test(c));
      chars.forEach((c, i) => { letters.set(c, (letters.get(c) ?? 0) + 1); if (i) { const b = chars[i - 1] + c; bigrams.set(b, (bigrams.get(b) ?? 0) + 1); } });
      if (chars[0]) initials.set(chars[0], (initials.get(chars[0]) ?? 0) + 1);
      if (chars.length) finals.set(chars[chars.length - 1], (finals.get(chars[chars.length - 1]) ?? 0) + 1);
      senses += r.d.length;
      for (const g of [...r.d.slice(0, 1), ...r.tr.slice(0, 1)]) {
        const k = g.toLowerCase().replace(/^(to|a|an|the)\s+/, '').replace(/[.;,(].*$/, '').trim();
        if (k && k.length < 40) byGloss.set(k, [...(byGloss.get(k) ?? []), r]);
      }
    }
    const homophones = [...byIpa.entries()].filter(([, v]) => new Set(v.map(r => r.h.toLowerCase())).size > 1).sort((x, y) => y[1].length - x[1].length);
    const homographs = [...byHw.entries()].filter(([, v]) => v.length > 1).sort((x, y) => y[1].length - x[1].length);
    const synonyms = [...byGloss.entries()].filter(([, v]) => new Set(v.map(r => r.id)).size > 1).sort((x, y) => y[1].length - x[1].length);
    const polysemous = [...rows].filter(r => r.d.length > 1).sort((x, y) => y.d.length - x.d.length);
    const swadesh = SWADESH.map(c => ({ c, hit: byGloss.get(c.toLowerCase()) ?? null }));
    const chars = [...rows].map(r => Array.from(r.h).length);
    return { segLen, sylLen, homophones, homographs, synonyms, polysemous, swadesh, letters, bigrams, initials, finals, senses,
      avgLen: chars.length ? chars.reduce((x, y) => x + y, 0) / chars.length : 0 };
  }, [rows, inv]);
  if (!rows.length) return <div className="lx-page"><PageHead dict={dict} title="Lexical analysis" /><Empty icon="analysis" title="Nothing to analyse yet"><p>Add entries to see word lengths, homophones, synonyms, sound patterns and coverage of basic vocabulary.</p></Empty></div>;
  const covered = a.swadesh.filter(x => x.hit).length;
  const Hist = ({ m, unit }: { m: Map<number, number>; unit: string }) => {
    const ks = [...m.keys()].sort((x, y) => x - y); const max = Math.max(1, ...m.values());
    return ks.length ? <div className="lx-bars"><table><tbody>{ks.map(k => <tr key={k}><th scope="row">{k} {unit}{k === 1 ? '' : 's'}</th><td className="lx-bar"><i style={{ width: `${(m.get(k)! / max) * 100}%` }} /></td><td className="num">{m.get(k)!.toLocaleString()}</td></tr>)}</tbody></table></div> : <p className="lx-hint">Needs IPA transcriptions.</p>;
  };
  const Top = ({ m, n = 24 }: { m: Map<string, number>; n?: number }) => {
    const list = [...m.entries()].sort((x, y) => y[1] - x[1]).slice(0, n); const total = [...m.values()].reduce((x, y) => x + y, 0) || 1;
    return <ul className="lx-freq">{list.map(([k, v]) => <li key={k}><b className="lx-serif">{k}</b><span>{((v / total) * 100).toFixed(1)}%</span></li>)}</ul>;
  };
  const Group = ({ list, label }: { list: [string, Row[]][]; label: (k: string) => React.ReactNode }) => list.length ? (
    <ul className="lx-groups">{list.slice(0, 30).map(([k, v]) => <li key={k}><span className="lx-grpkey">{label(k)}</span>{v.slice(0, 12).map(r => <Link key={r.id} href={`/l/${langId}/entry/${r.id}`} className="lx-serif">{r.h}</Link>)}{v.length > 12 && <span className="d-dim">and {v.length - 12} more</span>}</li>)}</ul>
  ) : <p className="lx-hint">None.</p>;
  return (
    <div className="lx-page lx-analysis">
      <PageHead dict={dict} title="Lexical analysis" lede="Patterns across the whole dictionary: word shapes, sound and letter frequencies, homophones, synonyms, polysemy and how much basic vocabulary is covered." >
        <Link href={`/compare?a=${langId}`} className="w-btn"><Icon name="languages" />Compare with other languages</Link>
      </PageHead>
      <dl className="lx-checkstats">
        <div><dt>Entries</dt><dd>{rows.length.toLocaleString()}</dd></div>
        <div><dt>Average length</dt><dd>{a.avgLen.toFixed(1)}</dd></div>
        <div><dt>Senses per entry</dt><dd>{(a.senses / rows.length).toFixed(2)}</dd></div>
        <div><dt>Basic vocabulary</dt><dd>{covered}/{SWADESH.length}</dd></div>
      </dl>
      <div className="lx-statgrid">
        <section className="lx-block"><h2>Word length in sounds</h2><Hist m={a.segLen} unit="sound" /></section>
        <section className="lx-block"><h2>Syllables per word</h2><Hist m={a.sylLen} unit="syllable" /></section>
        <section className="lx-block"><h2>Most frequent letters</h2><Top m={a.letters} /></section>
        <section className="lx-block"><h2>Most frequent letter pairs</h2><Top m={a.bigrams} /></section>
        <section className="lx-block"><h2>Word-initial letters</h2><Top m={a.initials} n={16} /></section>
        <section className="lx-block"><h2>Word-final letters</h2><Top m={a.finals} n={16} /></section>
      </div>
      <section className="lx-block"><h2>Homophones <span className="d-dim">{a.homophones.length}</span></h2><p className="lx-hint">Different headwords with the same pronunciation.</p><Group list={a.homophones} label={k => <span className="lx-ipa">/{k}/</span>} /></section>
      <section className="lx-block"><h2>Homographs <span className="d-dim">{a.homographs.length}</span></h2><p className="lx-hint">Several entries with the same spelling.</p><Group list={a.homographs} label={k => <span className="lx-serif">{k}</span>} /></section>
      <section className="lx-block"><h2>Possible synonyms <span className="d-dim">{a.synonyms.length}</span></h2><p className="lx-hint">Entries whose first meaning is the same.</p><Group list={a.synonyms} label={k => <span>‘{k}’</span>} /></section>
      <section className="lx-block"><h2>Most senses</h2>
        {a.polysemous.length ? <ul className="lx-groups">{a.polysemous.slice(0, 15).map(r => <li key={r.id}><Link href={`/l/${langId}/entry/${r.id}`} className="lx-serif">{r.h}</Link><span className="d-dim">{r.d.length} senses: {r.d.slice(0, 4).join('; ')}{r.d.length > 4 ? '…' : ''}</span></li>)}</ul> : <p className="lx-hint">No entry has more than one sense.</p>}
      </section>
      <section className="lx-block"><h2>Basic vocabulary (Swadesh 100) <span className="d-dim">{covered} covered</span></h2>
        <p className="lx-hint">Matched by an entry’s first definition or translation. Missing concepts link to a new entry.</p>
        <ul className="lx-swadesh">{a.swadesh.map(({ c, hit }) => <li key={c} className={hit ? 'on' : ''}>{hit ? <Link href={`/l/${langId}/entry/${hit[0].id}`} title={hit.map(r => r.h).join(', ')}><span>{c}</span><b className="lx-serif">{hit[0].h}</b></Link> : <Link href={`/l/${langId}/entry/new`}><span>{c}</span><i>missing</i></Link>}</li>)}</ul>
      </section>
    </div>
  );
}

/* ═════════════════════════ Phonological tools (on the Pronunciation page) ═════════════════════════ */

export function PhonoTools({ dict }: { dict: Dict }) {
  const { langId } = useDict();
  const inv = dict.phonemes ?? [];
  const known = inv.map(p => p.symbol);
  const [template, setTemplate] = useState(dict.phonology?.syllable?.match(/\(?[CVNLGSF]\)?(?:\(?[CVNLGSF]\)?)*/)?.[0] ?? '(C)V(C)');
  const data = useMemo(() => {
    const words = dict.entries.filter(r => r.i).map(r => ({ r, segs: segmentIpa(r.i!, known) }));
    // positions: where each sound occurs
    const pos = new Map<string, { i: number; m: number; f: number }>();
    for (const { segs } of words) segs.forEach((s, k) => {
      const p = pos.get(s) ?? { i: 0, m: 0, f: 0 };
      if (k === 0) p.i++; else if (k === segs.length - 1) p.f++; else p.m++;
      pos.set(s, p);
    });
    // minimal pairs: same length, exactly one sound different
    const pairs = new Map<string, [Row, Row][]>();
    const buckets = new Map<string, typeof words>();
    for (const w of words) {
      if (w.segs.length > 12) continue;
      w.segs.forEach((_, k) => { const key = w.segs.length + '|' + k + '|' + w.segs.filter((__, j) => j !== k).join(' '); buckets.set(key, [...(buckets.get(key) ?? []), w]); });
    }
    for (const [key, list] of buckets) {
      if (list.length < 2 || list.length > 40) continue;
      const k = +key.split('|')[1];
      for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) {
        const x = list[a].segs[k], y = list[b].segs[k];
        if (x === y || list[a].r.h === list[b].r.h) continue;
        const pk = [x, y].sort().join(' ~ ');
        const arr = pairs.get(pk) ?? [];
        if (arr.length < 4) arr.push([list[a].r, list[b].r]);
        pairs.set(pk, arr);
      }
    }
    return { words, pos, pairs: [...pairs.entries()].sort((x, y) => y[1].length - x[1].length) };
  }, [dict.entries, known.join(' ')]); // eslint-disable-line react-hooks/exhaustive-deps

  // syllable check: each word must be a sequence of syllables matching the template
  const check = useMemo(() => {
    const vowels = new Set(inv.filter(p => p.kind === 'vowel').map(p => p.symbol));
    const base = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036fːˑ]/g, '').normalize('NFC');
    const isV = (s: string) => vowels.size ? vowels.has(s) || vowels.has(base(s)) : /^[aeiouyæøœɑɒɐɛɜɞəɘɵɤʊɪʏɨʉɯɔ]/.test(base(s));
    const re = new RegExp('^(?:' + template.replace(/[^CV()]/g, '').replace(/\(([CV]+)\)/g, '(?:$1)?') + ')+$');
    const bad: { r: Row; shape: string }[] = [];
    if (!/[CV]/.test(template)) return { bad, re: null };
    for (const { r, segs } of data.words) {
      const shape = segs.map(s => (isV(s) ? 'V' : 'C')).join('');
      if (!re.test(shape)) bad.push({ r, shape });
    }
    return { bad, re };
  }, [data.words, template, inv]);

  if (!data.words.length) return <section className="lx-block"><h2>Phonological analysis</h2><p className="lx-hint">Add IPA to entries to see distributions, minimal pairs and syllable checks.</p></section>;
  const posList = [...data.pos.entries()].sort((a, b) => (b[1].i + b[1].m + b[1].f) - (a[1].i + a[1].m + a[1].f));
  return (
    <>
      <section className="lx-block">
        <h2>Where sounds occur</h2>
        <p className="lx-hint">Counts at the start, in the middle and at the end of words. Sounds that never appear in some position point to phonotactic restrictions.</p>
        <div className="d-table-wrap"><table className="d-table lx-distr">
          <thead><tr><th>Sound</th><th className="num">Initial</th><th className="num">Medial</th><th className="num">Final</th></tr></thead>
          <tbody>{posList.slice(0, 60).map(([s, p]) => <tr key={s}><td className="lx-ipa-big">{s}</td>{[p.i, p.m, p.f].map((n, k) => <td key={k} className={'num' + (n === 0 ? ' lx-zero' : '')}>{n.toLocaleString()}</td>)}</tr>)}</tbody>
        </table></div>
      </section>
      <section className="lx-block">
        <h2>Minimal pairs <span className="d-dim">{data.pairs.length} contrasts</span></h2>
        <p className="lx-hint">Words that differ in exactly one sound: evidence that the two sounds are separate phonemes.</p>
        {data.pairs.length ? <ul className="lx-groups">{data.pairs.slice(0, 40).map(([k, list]) => (
          <li key={k}><span className="lx-grpkey lx-ipa-big">{k}</span>{list.map(([x, y], i) => <span key={i} className="lx-pair-ex"><Link href={`/l/${langId}/entry/${x.id}`} className="lx-serif">{x.h}</Link> / <Link href={`/l/${langId}/entry/${y.id}`} className="lx-serif">{y.h}</Link></span>)}</li>
        ))}</ul> : <p className="lx-hint">No minimal pairs found.</p>}
      </section>
      <section className="lx-block">
        <h2>Syllable check</h2>
        <div className="lx-row"><label className="w-label lx-inline">Each word is made of syllables shaped like <input className="w-input sm mono narrow2" value={template} onChange={e => setTemplate(e.target.value.toUpperCase())} maxLength={20} aria-label="Syllable template" /></label></div>
        <p className="lx-hint">C is any consonant and V any vowel{inv.length ? ' of the inventory' : ''}; brackets mark optional parts. {check.re ? `${(data.words.length - check.bad.length).toLocaleString()} of ${data.words.length.toLocaleString()} transcriptions fit.` : 'Write the template with C and V.'}</p>
        {check.bad.length > 0 && <ul className="lx-groups">{check.bad.slice(0, 40).map(({ r, shape }) => <li key={r.id}><Link href={`/l/${langId}/entry/${r.id}`} className="lx-serif">{r.h}</Link><span className="lx-ipa">/{r.i}/</span><span className="d-dim mono">{shape}</span></li>)}</ul>}
        {check.bad.length > 40 && <p className="lx-hint">and {check.bad.length - 40} more</p>}
      </section>
    </>
  );
}
