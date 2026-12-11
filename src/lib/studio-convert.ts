import { fetchAll } from './data';

type Supa = { from: (t: string) => any };

const POS: Record<string, string> = {
  noun: 'N', 'transitive verb': 'Vt', 'intransitive verb': 'Vi', verb: 'Vi', adjective: 'A', pronoun: 'PRON', conjunction: 'CONJ',
  numeral: 'NUM', postposition: 'POST', preposition: 'ADP', adposition: 'ADP', particle: 'PART', determiner: 'DET',
};
const HOW: Record<string, string> = { root: 'root', compound: 'comp', reduplication: 'redup', borrowed: 'loan', derivation: 'root', coined: 'root' };
const slug = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'lang';
const STRESS: Record<string, string> = { initial: 'initial', final: 'final' };

/**
 * Turns a project made with the earlier Glossopoeia screens into a studio workspace:
 * each language without a parent becomes a studio language whose words are its dictionary,
 * evolving into its first daughter through that daughter's sound changes.
 * Returns null when the project has no languages yet (the studio then shows its welcome screen).
 */
export async function convertProject(supabase: Supa, projectId: string, projectName: string) {
  const { data: langs } = await supabase.from('languages').select('id, name, kind, parent_id, phonology, spelling_rules, description').eq('project_id', projectId).order('created_at');
  if (!langs?.length) return null;
  const roots = langs.filter((l: any) => !l.parent_id);
  const famId = 'f-' + slug(projectName);
  const used = new Set<string>();
  const out: any[] = [];
  for (const R of roots) {
    const daughter = langs.find((l: any) => l.parent_id === R.id);
    const entries = await fetchAll<any>((a, b) => supabase.from('entries')
      .select('id, headword, part_of_speech, origin, usage_notes, literal, senses(position, definition), etymologies(etymology_components(position, form, gloss))')
      .eq('language_id', R.id).order('created_at').range(a, b));
    const { data: phon } = await supabase.from('phonemes').select('symbol, kind, romanization').eq('language_id', R.id).is('stage_id', null);
    const vowels = (phon ?? []).filter((p: any) => p.kind !== 'consonant').map((p: any) => p.romanization || p.symbol);
    const cons = (phon ?? []).filter((p: any) => p.kind === 'consonant').map((p: any) => p.romanization || p.symbol);
    let items: any[] = [], roman = '';
    if (daughter) {
      const { data: seq } = await supabase.from('sound_change_sequences').select('id').eq('language_id', daughter.id).order('created_at').limit(1).maybeSingle();
      if (seq) {
        const { data: rules } = await supabase.from('sound_changes').select('rule, name, description, enabled, change_type').eq('sequence_id', seq.id).order('position');
        items = (rules ?? []).map((r: any) => r.change_type === 'stage_break'
          ? { t: 's', name: r.name || 'Stage', years: r.description || '' }
          : { t: 'r', text: r.rule, note: r.description || '', on: r.enabled !== false });
      }
      const { data: dph } = await supabase.from('phonemes').select('symbol, romanization').eq('language_id', daughter.id).is('stage_id', null);
      roman = (dph ?? []).filter((p: any) => p.romanization && p.romanization !== p.symbol).map((p: any) => `${p.symbol} > ${p.romanization}`).join('\n');
      if (daughter.spelling_rules) roman = [roman, daughter.spelling_rules].filter(Boolean).join('\n');
    }
    let id = slug(R.name); for (let i = 2; used.has(id); i++) id = `${slug(R.name)}-${i}`; used.add(id);
    out.push({
      id, name: daughter ? `${R.name} and ${daughter.name}` : R.name, fam: famId, start: 0, note: R.description || '',
      lbl: { a: R.name, b: daughter ? daughter.name : R.name }, parent: null,
      cfg: {
        classes: `V = ${vowels.length ? vowels.join(' ') : 'a e i o u'}\nC = ${cons.length ? cons.join(' ') : 'b c d f g h j k l m n p q r s t v w x y z'}`,
        stress: STRESS[R.phonology?.stress] ?? 'penult', input: '', roman, ipa: '', items,
      },
      words: entries.map(e => ({
        uid: String(e.id).replace(/-/g, '').slice(0, 20), proto: e.headword, pos: POS[(e.part_of_speech ?? '').toLowerCase()] ?? (e.part_of_speech || 'N'),
        gloss: (e.senses ?? []).sort((a: any, b: any) => a.position - b.position).map((s: any) => s.definition).join('; ') || '?',
        how: HOW[e.origin] ?? 'root', note: [e.literal, e.usage_notes].filter(Boolean).join(' · '),
        parts: ((e.etymologies?.[0]?.etymology_components ?? []) as any[]).sort((a, b) => a.position - b.position).map(c => [c.gloss ?? '', c.form]),
      })),
      paradigms: [], grammar: [], lessons: [], pos: [], fields: [],
    });
  }
  return { v: 2, active: out[0]?.id ?? '', families: [{ id: famId, name: projectName, note: '' }], langs: out };
}
