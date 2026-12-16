import type { IconName } from '@/components/icons';

/* Pages that belong to one language: the sidebar, the breadcrumb and the planned-page view read this.
   "phase" marks what is not built yet, so it is never presented as working. */
export interface LangPage { slug: string; label: string; icon: IconName; group: 'lexicon' | 'linguistics' | 'analysis' | 'resources'; phase?: 2 | 3; plan?: string }

export const LANG_PAGES: LangPage[] = [
  { slug: 'dictionary', label: 'Dictionary', icon: 'dictionary', group: 'lexicon' },
  { slug: 'collections', label: 'Collections', icon: 'collection', group: 'lexicon' },
  { slug: 'word-classes', label: 'Word classes', icon: 'wordclass', group: 'lexicon' },
  { slug: 'tags', label: 'Tags', icon: 'tag', group: 'lexicon' },
  { slug: 'generate', label: 'Word generator', icon: 'spark', group: 'lexicon' },
  { slug: 'etymology', label: 'Etymology', icon: 'etymology', group: 'linguistics' },
  { slug: 'morphology', label: 'Morphology', icon: 'morphology', group: 'linguistics' },
  { slug: 'pronunciation', label: 'Pronunciation', icon: 'phonology', group: 'linguistics' },
  { slug: 'sound-changes', label: 'Sound changes', icon: 'soundchange', group: 'linguistics' },
  { slug: 'grammar', label: 'Grammar', icon: 'grammar', group: 'linguistics' },
  { slug: 'statistics', label: 'Statistics', icon: 'stats', group: 'analysis' },
  { slug: 'analysis', label: 'Lexical analysis', icon: 'analysis', group: 'analysis' },
  { slug: 'quiz', label: 'Quiz', icon: 'cards', group: 'analysis' },
  { slug: 'import', label: 'Import', icon: 'import', group: 'resources' },
  { slug: 'export', label: 'Export', icon: 'export', group: 'resources' },
];
export const langPage = (slug: string) => LANG_PAGES.find(p => p.slug === slug);
export const langHref = (langId: string, slug = 'dictionary') => `/l/${langId}/${slug}`;
