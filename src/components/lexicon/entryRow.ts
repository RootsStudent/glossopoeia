import type { Entry, Row } from '@/lib/lexicon/types';

/** The compact row the dictionary keeps for an entry, rebuilt after a save. */
export function toRow(e: Entry, id: string, ua: string): Row {
  const ety = e.ety;
  return {
    id, h: e.headword.trim(), a: e.alt, t: e.translit || null, p: e.pos, c: e.cls, s: e.status, i: e.prons[0]?.ipa?.trim() || null,
    d: e.senses.map(s => s.definition?.trim()).filter(Boolean) as string[], tr: e.senses.map(s => s.translation?.trim()).filter(Boolean) as string[],
    g: e.senses.map(s => s.gloss?.trim()).filter(Boolean) as string[], tg: e.tags, f: Object.fromEntries(Object.entries(e.fields).filter(([, v]) => v != null && v !== '' && !(Array.isArray(v) && !v.length))),
    x: e.examples.map(x => [x.sentence, x.translation, x.gloss].filter(Boolean).join(' ')).join(' ') || null,
    e: ety ? [ety.origin, ety.source_language, ety.borrowing, ety.semantic, ety.sound_changes, ...(ety.forms ?? []).map(f => f.form)].filter(Boolean).join(' ') || null : null,
    r: (e.relations ?? []).map(r => r.other.headword).join(' ') || null, n: e.notes || null, ca: e.created_at ?? new Date().toISOString(), ua,
    fm: (e.morph?.forms ?? []).map(f => f.form.trim()).filter(Boolean).join(' ') || null, mo: e.morph?.segments ?? [],
  };
}
