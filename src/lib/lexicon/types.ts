/* The dictionary as the browser holds it. Shapes match the database functions in
   supabase/migrations/20261215000014_lexicon.sql and 20261216000015_lexicon_phase2.sql
   (lx_dictionary, lx_entry, lx_save_entry). */

export type Status = 'draft' | 'review' | 'approved' | 'deprecated';
export const STATUSES: { value: Status; label: string }[] = [
  { value: 'draft', label: 'Draft' }, { value: 'review', label: 'In review' }, { value: 'approved', label: 'Approved' }, { value: 'deprecated', label: 'Deprecated' },
];
export type Role = 'owner' | 'project_owner' | 'editor' | 'viewer';
export const canEdit = (r: Role | null | undefined) => r === 'owner' || r === 'project_owner' || r === 'editor';
export const canAdmin = (r: Role | null | undefined) => r === 'owner' || r === 'project_owner';

export interface Language {
  id: string; owner_id: string; project_id: string | null; project_name: string | null; name: string; native_name: string | null; classification: string | null;
  description: string | null; family: string | null; parent_id: string | null; parent_name: string | null; dialect: string | null; writing_system: string | null;
  phonology_summary: string | null; status: string; settings: { hidden_sections?: string[] } & Record<string, unknown>; source: Record<string, unknown> | null;
  has_legacy: boolean; archived_at: string | null; deleted_at: string | null; created_at: string; updated_at: string;
}
export interface Pos { id: string; language_id: string; name: string; abbr: string | null; description: string | null; position: number }
export interface WordClass { id: string; language_id: string; name: string; description: string | null; color: string | null; symbol: string | null; position: number }
export interface Tag { id: string; language_id: string; name: string; description: string | null; color: string | null }
export type FieldKind = 'text' | 'longtext' | 'number' | 'choice' | 'multichoice' | 'boolean' | 'date' | 'url';
export const FIELD_KINDS: { value: FieldKind; label: string }[] = [
  { value: 'text', label: 'Short text' }, { value: 'longtext', label: 'Long text' }, { value: 'number', label: 'Number' }, { value: 'choice', label: 'One of a list' },
  { value: 'multichoice', label: 'Several of a list' }, { value: 'boolean', label: 'Yes or no' }, { value: 'date', label: 'Date' }, { value: 'url', label: 'Link' },
];
export type Section = 'basic' | 'meaning' | 'grammar' | 'usage' | 'metadata';
export interface FieldDef { id: string; language_id: string; name: string; kind: FieldKind; options: string[]; section: Section; description: string | null; position: number }
export interface RelType { id: string; language_id: string; name: string; inverse_name: string | null; position: number }

/** One row of the dictionary, compact: what the grid, the cards, search and filters need. */
export interface Row {
  id: string; h: string; a: string[]; t: string | null; p: string | null; c: string | null; s: Status; i: string | null;
  d: string[]; tr: string[]; g: string[]; tg: string[]; f: Record<string, unknown>;
  x: string | null; e: string | null; r: string | null; n: string | null; ca: string; ua: string;
  /** inflected and derived forms, for search */ fm?: string | null;
  /** morphemes the entry is built from */ mo?: string[];
}
export interface Collection {
  id: string; language_id: string; name: string; description: string | null; kind: 'manual' | 'smart';
  filter: { q?: string; accents?: boolean; join?: 'and' | 'or'; conds?: { col: string; op: string; value: string }[] } | null;
  position: number; entries: string[]; created_at: string; updated_at: string;
}
export type MorphKind = 'root' | 'stem' | 'prefix' | 'suffix' | 'infix' | 'circumfix' | 'reduplication' | 'clitic' | 'other';
export const MORPH_KINDS: { value: MorphKind; label: string }[] = [
  { value: 'root', label: 'Root' }, { value: 'stem', label: 'Stem' }, { value: 'prefix', label: 'Prefix' }, { value: 'suffix', label: 'Suffix' },
  { value: 'infix', label: 'Infix' }, { value: 'circumfix', label: 'Circumfix' }, { value: 'reduplication', label: 'Reduplication' },
  { value: 'clitic', label: 'Clitic' }, { value: 'other', label: 'Other' },
];
export interface Morpheme {
  id: string; language_id: string; form: string; kind: MorphKind; gloss: string | null; meaning: string | null; notes: string | null;
  entry_id: string | null; position: number; uses: number;
}
export type RuleKind = 'inflection' | 'derivation' | 'compounding' | 'reduplication' | 'other';
export const RULE_KINDS: { value: RuleKind; label: string }[] = [
  { value: 'inflection', label: 'Inflection' }, { value: 'derivation', label: 'Derivation' }, { value: 'compounding', label: 'Compounding' },
  { value: 'reduplication', label: 'Reduplication' }, { value: 'other', label: 'Other' },
];
export interface MorphRule {
  id: string; language_id: string; name: string; kind: RuleKind; pos_id: string | null; pattern: string | null;
  description: string | null; examples: string | null; position: number;
}
export interface Phoneme {
  id: string; language_id: string; symbol: string; kind: 'consonant' | 'vowel' | 'other'; place: string | null; manner: string | null; voiced: boolean | null;
  height: string | null; backness: string | null; rounded: boolean | null; grapheme: string | null; allophones: string | null; notes: string | null; position: number;
}
export interface Phonology { language_id: string; syllable: string | null; phonotactics: string | null; stress: string | null; tone: string | null; notes: string | null; updated_at: string }
export interface Dict {
  language: Language; role: Role | null;
  pos: Pos[]; classes: WordClass[]; tags: Tag[]; fields: FieldDef[]; reltypes: RelType[]; entries: Row[];
  collections?: Collection[]; morphemes?: Morpheme[]; rules?: MorphRule[]; phonemes?: Phoneme[]; phonology?: Phonology | null;
}

/** _k: a key kept only in the editor, so a row stays the same row while it gets its id */
export interface Sense { id?: string; _k?: string; definition?: string | null; translation?: string | null; gloss?: string | null; context?: string | null; usage?: string | null }
export interface Pron { id?: string; _k?: string; ipa: string; label?: string | null; audio?: string | null }
export interface Example { id?: string; _k?: string; sentence: string; translation?: string | null; gloss?: string | null; notes?: string | null }
export interface Ety { origin?: string | null; source_language?: string | null; source_entry?: string | null; borrowing?: string | null; forms?: { form: string; label?: string }[]; sound_changes?: string | null; semantic?: string | null; notes?: string | null }
export interface Relation { id: string; kind: string; custom_type_id: string | null; note: string | null; dir: 'out' | 'in'; other: { id: string; headword: string; language_id: string; language_name: string } }
export interface Change { id: number; action: string; summary: string | null; at: string; user: string | null }
export interface Entry {
  id?: string; language_id?: string; headword: string; alt: string[]; translit: string | null; pos: string | null; cls: string | null; status: Status; notes: string | null;
  senses: Sense[]; prons: Pron[]; examples: Example[]; tags: string[]; fields: Record<string, unknown>; ety: Ety | null;
  created_at?: string; updated_at?: string; source?: Record<string, unknown> | null;
  relations?: Relation[]; history?: Change[]; source_entry_headword?: string | null;
  morph?: { segments: string[]; forms: Form[] }; collections?: string[];
}
export interface Form { label?: string | null; form: string; ipa?: string | null; rule_id?: string | null }
export const emptyEntry = (headword = ''): Entry => ({ headword, alt: [], translit: null, pos: null, cls: null, status: 'draft', notes: null, senses: [{}], prons: [], examples: [], tags: [], fields: {}, ety: null, morph: { segments: [], forms: [] }, collections: [] });

/* relationship kinds: stored kinds, and the names to show from each end */
export const REL_KINDS: { kind: string; out: string; in: string; sym?: boolean }[] = [
  { kind: 'synonym', out: 'Synonym', in: 'Synonym', sym: true },
  { kind: 'antonym', out: 'Antonym', in: 'Antonym', sym: true },
  { kind: 'cognate', out: 'Cognate', in: 'Cognate', sym: true },
  { kind: 'dialectal_equivalent', out: 'Dialectal equivalent', in: 'Dialectal equivalent', sym: true },
  { kind: 'related', out: 'Related', in: 'Related', sym: true },
  { kind: 'derived_from', out: 'Derived from', in: 'Derived into' },
  { kind: 'borrowed_from', out: 'Borrowed from', in: 'Lent to' },
  { kind: 'compound_of', out: 'Compound of', in: 'Component of' },
  { kind: 'has_root', out: 'Has root', in: 'Root of' },
  { kind: 'variant_of', out: 'Variant of', in: 'Has variant' },
  { kind: 'inherited_from', out: 'Inherited from', in: 'Descendant' },
];
/** What the user can pick when adding a relationship from this entry, with what to send. */
export const REL_CHOICES: { value: string; label: string }[] = [
  ...REL_KINDS.filter(k => k.sym).map(k => ({ value: k.kind, label: k.out })),
  { value: 'derived_from', label: 'Derived from' }, { value: 'derived_into', label: 'Derived into' },
  { value: 'borrowed_from', label: 'Borrowed from' }, { value: 'lent_to', label: 'Lent to' },
  { value: 'compound_of', label: 'Compound of' }, { value: 'component_of', label: 'Component of' },
  { value: 'has_root', label: 'Has root' }, { value: 'root_of', label: 'Root of' },
  { value: 'variant_of', label: 'Variant of' }, { value: 'has_variant', label: 'Has variant' },
  { value: 'inherited_from', label: 'Inherited from' }, { value: 'descendant', label: 'Descendant' },
];
export function relLabel(r: Relation, types: RelType[]) {
  if (r.kind === 'custom') {
    const t = types.find(x => x.id === r.custom_type_id);
    if (!t) return 'Related';
    return r.dir === 'in' && t.inverse_name ? t.inverse_name : t.name;
  }
  const k = REL_KINDS.find(x => x.kind === r.kind);
  return k ? (r.dir === 'out' ? k.out : k.in) : r.kind;
}

export const SECTIONS: { key: string; label: string; optional: boolean }[] = [
  { key: 'basic', label: 'Word and pronunciation', optional: false },
  { key: 'meaning', label: 'Meanings', optional: false },
  { key: 'grammar', label: 'Grammar', optional: true },
  { key: 'usage', label: 'Usage and examples', optional: true },
  { key: 'morphology', label: 'Morphology and forms', optional: true },
  { key: 'etymology', label: 'Etymology', optional: true },
  { key: 'relationships', label: 'Relationships', optional: true },
  { key: 'metadata', label: 'Tags and notes', optional: false },
];
export const COLORS = ['slate', 'blue', 'teal', 'green', 'olive', 'amber', 'rust', 'red', 'plum', 'pink'];
