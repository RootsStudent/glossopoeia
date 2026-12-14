import type { IconName } from '@/components/icons';

/* The language tools, in one place: the sidebar, the dashboard and the /tools pages read this.
   A tool always works inside one language, so it opens the studio at its page for that language.
   Tools that are not built yet say so, and point to where that work can be done today. */

export interface Tool {
  id: string; name: string; nav: string; icon: IconName;
  description: string;
  hash?: string;                 // studio page, e.g. "#/dict"; absent when not built yet
  planned?: { now: string; nowHash?: string; nowLabel?: string };
}

export const TOOLS: Tool[] = [
  { id: 'dictionary', name: 'Dictionary', nav: 'Dictionary', icon: 'dictionary', hash: '#/dict',
    description: 'Lexicon with etymologies, derivations, inflected forms, custom fields and bulk editing.' },
  { id: 'grammar', name: 'Grammar Builder', nav: 'Grammar', icon: 'grammar', hash: '#/grammar',
    description: 'Reference grammar with sections, glossed examples, inflection tables and links into the lexicon.' },
  { id: 'phonology', name: 'Phonology Workspace', nav: 'Phonology', icon: 'phonology', hash: '#/phon',
    description: 'Consonant and vowel charts, natural classes, syllable structure and stress.' },
  { id: 'sound-changes', name: 'Sound Change Engine', nav: 'Sound changes', icon: 'soundchange', hash: '#/sc',
    description: 'Ordered, dated rules tested against the whole lexicon before they are applied.' },
  { id: 'writing', name: 'Writing Systems', nav: 'Writing systems', icon: 'writing', hash: '#/phon',
    description: 'Spelling and romanisation rules and the mapping to IPA. Designing a new script is not supported yet.' },
  { id: 'syntax', name: 'Syntax Analyzer', nav: 'Syntax', icon: 'syntax',
    description: 'Phrase structure and word-order analysis.',
    planned: { now: 'Not built yet. Word order and clause structure can be documented in the grammar today, with glossed examples.', nowHash: '#/grammar', nowLabel: 'Open the grammar' } },
  { id: 'families', name: 'Language Family Tree', nav: 'Language families', icon: 'family', hash: '#/langs',
    description: 'Descent, borrowing and custom relationships as an interactive graph, with a timeline.' },
  { id: 'documentation', name: 'Documentation Workspace', nav: 'Documentation', icon: 'docs',
    description: 'Long-form documentation: field notes, sources and texts.',
    planned: { now: 'Not built yet. Notes and ideas go in the Research Library today, and the grammar can be exported as a PDF.', nowLabel: 'Open the Research Library' } },
];

export const toolById = (id: string) => TOOLS.find(t => t.id === id);
