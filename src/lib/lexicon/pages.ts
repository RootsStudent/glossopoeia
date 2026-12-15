import type { IconName } from '@/components/icons';

/* Pages that belong to one language: the sidebar, the breadcrumb and the planned-page view read this.
   "phase" marks what is not built yet, so it is never presented as working. */
export interface LangPage { slug: string; label: string; icon: IconName; group: 'lexicon' | 'linguistics' | 'analysis' | 'resources'; phase?: 2 | 3; plan?: string }

export const LANG_PAGES: LangPage[] = [
  { slug: 'dictionary', label: 'Dictionary', icon: 'dictionary', group: 'lexicon' },
  { slug: 'collections', label: 'Collections', icon: 'collection', group: 'lexicon', phase: 2,
    plan: 'Hand-picked and automatically filtered sets of entries (basic vocabulary, words needing revision…), reorderable and exportable. Until then, tags and saved dictionary views do much of this.' },
  { slug: 'word-classes', label: 'Word classes', icon: 'wordclass', group: 'lexicon' },
  { slug: 'tags', label: 'Tags', icon: 'tag', group: 'lexicon' },
  { slug: 'etymology', label: 'Etymology', icon: 'etymology', group: 'linguistics', phase: 2,
    plan: 'Word histories as timelines and trees across languages. Each entry already has an etymology section (origin, source language, historical forms, borrowing, sound changes, semantic development), and descent between entries is recorded as relationships.' },
  { slug: 'morphology', label: 'Morphology', icon: 'morphology', group: 'linguistics', phase: 2,
    plan: 'Roots, affixes, reduplication, compounding, and inflection and derivation rules connected to entries. Until then, compounds and roots are recorded as relationships on each entry.' },
  { slug: 'pronunciation', label: 'Pronunciation', icon: 'phonology', group: 'linguistics', phase: 2,
    plan: 'Phoneme inventories, phonotactics, syllable structure, stress, tone and recordings. Entries already hold any number of IPA pronunciations, and the language has a phonological summary.' },
  { slug: 'grammar', label: 'Grammar', icon: 'grammar', group: 'linguistics', phase: 2,
    plan: 'A grammar editor with headings, tables, glossed examples and links to entries. Grammar written in the studio is copied with the language and readable below.' },
  { slug: 'statistics', label: 'Statistics', icon: 'stats', group: 'analysis' },
  { slug: 'analysis', label: 'Lexical analysis', icon: 'analysis', group: 'analysis', phase: 3,
    plan: 'Advanced lexical analytics: phoneme and syllable frequencies, root productivity, gaps in the vocabulary.' },
  { slug: 'import', label: 'Import', icon: 'import', group: 'resources' },
  { slug: 'export', label: 'Export', icon: 'export', group: 'resources' },
];
export const langPage = (slug: string) => LANG_PAGES.find(p => p.slug === slug);
export const langHref = (langId: string, slug = 'dictionary') => `/l/${langId}/${slug}`;
