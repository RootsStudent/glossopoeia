'use client';
import Link from 'next/link';
import type { Dict, Entry, FieldDef, Relation, Section } from '@/lib/lexicon/types';
import { MORPH_KINDS, SECTIONS, STATUSES, relLabel } from '@/lib/lexicon/types';
import { morphLabel, segmentation } from '@/lib/lexicon/morph';
import type { Morpheme } from '@/lib/lexicon/types';
import { EntryInflections } from './PolyglotTools';
import { Audio, Discussion, History, RelLink } from './EntryEditor';
import { fmtDate, fmtTime } from './ui';

/** the sections of an entry, in order: the reading view and the editor share them */
export const ENTRY_SECTIONS: { key: string; title: string }[] = SECTIONS.map(s => ({ key: s.key, title: s.label }));

const clean = (s: string | null | undefined) => (s ?? '').trim();
const ipaOf = (s: string) => '/' + s.trim().replace(/^[/[]|[/\]]$/g, '') + '/';

function fieldValue(f: FieldDef, v: unknown): React.ReactNode {
  if (v == null || v === '' || (Array.isArray(v) && !v.length)) return null;
  if (f.kind === 'boolean') return v === true ? 'Yes' : null;
  if (f.kind === 'multichoice' && Array.isArray(v)) return (v as string[]).join(', ');
  if (f.kind === 'url') return <a href={String(v)} target="_blank" rel="noreferrer noopener">{String(v)}</a>;
  if (f.kind === 'date') return fmtDate(String(v));
  return String(v);
}
function FieldList({ defs, entry }: { defs: FieldDef[]; entry: Entry }) {
  const shown = defs.map(f => [f, fieldValue(f, entry.fields[f.id])] as const).filter(([, v]) => v != null);
  if (!shown.length) return null;
  return <dl className="lx-v-dl">{shown.map(([f, v]) => <div key={f.id}><dt>{f.name}</dt><dd>{v}</dd></div>)}</dl>;
}

/** What has been recorded in each section, for the reading view and the editor's section index. */
export function sectionFilled(key: string, e: Entry, dict: Dict): number {
  const fields = (s: Section) => dict.fields.filter(f => f.section === s && fieldValue(f, e.fields[f.id]) != null).length;
  switch (key) {
    case 'basic': return e.prons.filter(p => clean(p.ipa)).length + (e.alt.length ? 1 : 0) + (clean(e.translit) ? 1 : 0) + fields('basic');
    case 'meaning': return e.senses.filter(s => clean(s.definition) || clean(s.translation) || clean(s.gloss)).length;
    case 'grammar': return (e.pos ? 1 : 0) + (e.cls ? 1 : 0) + fields('grammar');
    case 'usage': return e.examples.filter(x => clean(x.sentence)).length + fields('usage');
    case 'morphology': return (e.morph?.segments.length ?? 0) + (e.morph?.forms.filter(f => clean(f.form)).length ?? 0) + (e.relations ?? []).filter(r => MORPH_RELS.includes(r.kind)).length;
    case 'etymology': { const t = e.ety; return t ? [t.origin, t.source_language, t.source_entry, t.borrowing, t.sound_changes, t.semantic, t.notes].filter(x => clean(x as string)).length + (t.forms?.length ?? 0) : 0; }
    case 'relationships': return (e.relations ?? []).length;
    case 'metadata': return e.tags.length + (clean(e.notes) ? 1 : 0) + fields('metadata');
    default: return 0;
  }
}
export const MORPH_RELS = ['compound_of', 'has_root', 'derived_from'];

/** The reading view of an entry: the word as a dictionary presents it. */
export function EntryView({ dict, entry, langId, editable, editHref, onRestored }: {
  dict: Dict; entry: Entry; langId: string; editable: boolean; editHref: (section?: string) => string; onRestored: () => Promise<void>;
}) {
  const hidden = new Set(dict.language.settings?.hidden_sections ?? []);
  const posName = dict.pos.find(p => p.id === entry.pos)?.name;
  const cls = dict.classes.find(c => c.id === entry.cls);
  const tagNames = entry.tags.map(t => dict.tags.find(x => x.id === t)?.name).filter(Boolean) as string[];
  const fieldsIn = (s: Section) => dict.fields.filter(f => f.section === s);
  const senses = entry.senses.filter(s => clean(s.definition) || clean(s.translation) || clean(s.gloss));
  const examples = entry.examples.filter(x => clean(x.sentence));
  const byId = new Map((dict.morphemes ?? []).map(m => [m.id, m]));
  const segs = (entry.morph?.segments ?? []).map(id => byId.get(id)).filter(Boolean) as Morpheme[];
  const forms = (entry.morph?.forms ?? []).filter(f => clean(f.form));
  const rels = entry.relations ?? [];
  const morphRels = rels.filter(r => MORPH_RELS.includes(r.kind));
  const otherRels = rels.filter(r => !MORPH_RELS.includes(r.kind));
  const ety = entry.ety ?? {};
  const empty = ENTRY_SECTIONS.filter(s => !hidden.has(s.key) && s.key !== 'basic' && sectionFilled(s.key, entry, dict) === 0);
  const show = (k: string) => !hidden.has(k) && sectionFilled(k, entry, dict) > 0;
  const sec = (k: string, body: React.ReactNode) => show(k) && (
    <section className="lx-v-sec" aria-labelledby={'v-' + k}>
      <h2 id={'v-' + k}>{ENTRY_SECTIONS.find(s => s.key === k)!.title}{editable && <Link href={editHref(k)} className="lx-v-edit" aria-label={`Edit ${ENTRY_SECTIONS.find(s => s.key === k)!.title.toLowerCase()}`}>Edit</Link>}</h2>
      {body}
    </section>
  );
  const groups = (list: Relation[]) => { const g = new Map<string, Relation[]>(); for (const r of list) { const l = relLabel(r, dict.reltypes); g.set(l, [...(g.get(l) ?? []), r]); } return [...g.entries()]; };

  return (
    <article className="lx-view">
      <div className="lx-v-head">
        <div className="lx-v-word">
          <span className="lx-v-hw lx-serif">{entry.headword}</span>
          {entry.prons.filter(p => clean(p.ipa)).map((p, i) => (
            <span key={p.id ?? i} className="lx-v-pron"><span className="lx-ipa">{ipaOf(p.ipa)}</span>{p.label && <small>{p.label}</small>}<Audio lang={langId} entryId={entry.id ?? null} pron={p} editable={false} /></span>
          ))}
        </div>
        <p className="lx-v-meta">
          {posName && <span className="lx-v-pos">{posName}</span>}
          {cls && <span>{cls.symbol ? cls.symbol + ' ' : ''}{cls.name}</span>}
          <span className={'lx-badge s-' + entry.status}>{STATUSES.find(s => s.value === entry.status)?.label}</span>
          {entry.alt.length > 0 && <span>Also written <i>{entry.alt.join(', ')}</i></span>}
          {clean(entry.translit) && <span>Transliterated <i>{entry.translit}</i></span>}
        </p>
        <FieldList defs={fieldsIn('basic')} entry={entry} />
      </div>

      {!hidden.has('meaning') && (
        <section className="lx-v-sec" aria-labelledby="v-meaning">
          <h2 id="v-meaning">Meanings{senses.length > 1 && <span className="d-dim"> · {senses.length} senses</span>}{editable && <Link href={editHref('meaning')} className="lx-v-edit" aria-label="Edit meanings">Edit</Link>}</h2>
          {senses.length === 0 ? <p className="d-dim">No meaning recorded yet.{editable && <> <Link href={editHref('meaning')}>Add one</Link></>}</p> : (
            <ol className={'lx-v-senses' + (senses.length === 1 ? ' one' : '')}>
              {senses.map((s, i) => (
                <li key={s.id ?? i}>
                  {clean(s.usage) && <span className="lx-v-label">{s.usage}</span>}
                  {clean(s.definition) && <span className="lx-v-def">{s.definition}</span>}
                  {clean(s.translation) && <span className="lx-v-tr">‘{s.translation}’</span>}
                  {clean(s.gloss) && <code className="lx-v-gloss">{s.gloss}</code>}
                  {clean(s.context) && <span className="lx-v-ctx">{s.context}</span>}
                </li>
              ))}
            </ol>
          )}
          <FieldList defs={fieldsIn('meaning')} entry={entry} />
        </section>
      )}

      {sec('grammar', <dl className="lx-v-dl">
        {posName && <div><dt>Part of speech</dt><dd>{posName}</dd></div>}
        {cls && <div><dt>Word class</dt><dd>{cls.name}</dd></div>}
        {fieldsIn('grammar').map(f => { const v = fieldValue(f, entry.fields[f.id]); return v != null && <div key={f.id}><dt>{f.name}</dt><dd>{v}</dd></div>; })}
      </dl>)}

      {sec('usage', <>
        <ol className="lx-v-examples">{examples.map((x, i) => (
          <li key={x.id ?? i}>
            <span className="lx-serif lx-v-ex">{x.sentence}</span>
            {clean(x.gloss) && <code className="lx-v-gloss">{x.gloss}</code>}
            {clean(x.translation) && <span className="lx-v-tr">‘{x.translation}’</span>}
            {clean(x.notes) && <span className="lx-v-ctx">{x.notes}</span>}
          </li>
        ))}</ol>
        <FieldList defs={fieldsIn('usage')} entry={entry} />
      </>)}

      {sec('morphology', <>
        {segs.length > 0 && (() => { const s = segmentation(segs); return (
          <div className="lx-v-segs"><span className="lx-serif">{s.form}</span><code>{s.gloss}</code>
            <span className="d-dim">{segs.map(m => `${morphLabel(m.form, m.kind)} ${MORPH_KINDS.find(k => k.value === m.kind)?.label.toLowerCase()}`).join(' · ')}</span></div>
        ); })()}
        {morphRels.length > 0 && <dl className="lx-v-dl">{groups(morphRels).map(([l, list]) => <div key={l}><dt>{l}</dt><dd>{list.map((r, i) => <span key={r.id}>{i > 0 && ', '}<RelLink r={r} langId={langId} /></span>)}</dd></div>)}</dl>}
        <EntryInflections dict={dict} entry={entry} set={() => undefined} editable={false} />
        {forms.length > 0 && <dl className="lx-v-dl lx-v-forms">{forms.map((f, i) => <div key={i}><dt>{f.label || 'Form'}</dt><dd><span className="lx-serif">{f.form}</span>{f.ipa && <span className="lx-ipa"> {ipaOf(f.ipa)}</span>}</dd></div>)}</dl>}
      </>)}

      {sec('etymology', <>
        {(ety.forms?.length ?? 0) > 0 && (
          <p className="lx-v-chain" aria-label="Historical forms, oldest first">
            {ety.forms!.map((f, i) => <span key={i}>{i > 0 && <span className="lx-v-arrow" aria-hidden> &gt; </span>}<span className="lx-serif">{f.form}</span>{f.label && <small> {f.label}</small>}</span>)}
            <span className="lx-v-arrow" aria-hidden> &gt; </span><span className="lx-serif">{entry.headword}</span>
          </p>
        )}
        <dl className="lx-v-dl">
          {clean(ety.origin) && <div><dt>Root or etymon</dt><dd className="lx-serif">{ety.origin}</dd></div>}
          {ety.source_entry && <div><dt>From</dt><dd><Link href={`/l/${langId}/entry/${ety.source_entry}`}>{entry.source_entry_headword ?? 'the source entry'}</Link></dd></div>}
          {clean(ety.source_language) && <div><dt>Source language</dt><dd>{ety.source_language}</dd></div>}
          {clean(ety.borrowing) && <div><dt>Borrowing</dt><dd>{ety.borrowing}</dd></div>}
          {clean(ety.sound_changes) && <div><dt>Sound changes</dt><dd><pre className="lx-v-pre">{ety.sound_changes}</pre></dd></div>}
          {clean(ety.semantic) && <div><dt>Semantic development</dt><dd>{ety.semantic}</dd></div>}
          {clean(ety.notes) && <div><dt>Notes</dt><dd>{ety.notes}</dd></div>}
        </dl>
      </>)}

      {!hidden.has('relationships') && otherRels.length > 0 && (
        <section className="lx-v-sec" aria-labelledby="v-relationships">
          <h2 id="v-relationships">Relationships{editable && <Link href={editHref('relationships')} className="lx-v-edit" aria-label="Edit relationships">Edit</Link>}</h2>
          <dl className="lx-v-dl">{groups(otherRels).map(([l, list]) => <div key={l}><dt>{l}</dt><dd>{list.map((r, i) => <span key={r.id}>{i > 0 && ', '}<RelLink r={r} langId={langId} />{r.note && <span className="d-dim"> ({r.note})</span>}</span>)}</dd></div>)}</dl>
        </section>
      )}

      {sec('metadata', <>
        {tagNames.length > 0 && <p className="lx-v-tags">{tagNames.map(t => <span key={t} className="lx-tag">{t}</span>)}</p>}
        {clean(entry.notes) && <p className="lx-v-notes">{entry.notes}</p>}
        <FieldList defs={fieldsIn('metadata')} entry={entry} />
      </>)}

      {editable && empty.length > 0 && (
        <p className="lx-v-empty">Not recorded yet: {empty.map((s, i) => <span key={s.key}>{i > 0 && ' · '}<Link href={editHref(s.key)}>{s.title}</Link></span>)}</p>
      )}

      <footer className="lx-v-foot">
        <p className="d-dim">{dict.language.name}{dict.language.project_name && <> · {dict.language.project_name}</>} · Created {fmtDate(entry.created_at)}{entry.updated_at && <> · Last changed {fmtTime(entry.updated_at)}</>}</p>
        {(entry.history?.length ?? 0) > 0 && <details className="lx-v-hist"><summary>Edit history ({entry.history!.length})</summary><History entry={entry} editable={editable} onRestored={onRestored} /></details>}
      </footer>
      {entry.id && <Discussion entryId={entry.id} canModerate={editable} />}
    </article>
  );
}
