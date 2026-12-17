import type { IconName } from '@/components/icons';

/* The language tools, in one place: the dashboard and the /tools pages read this.
   A tool always works inside one language: it opens that language's dictionary at the tool's page
   (slug), or, for a language that only exists in a studio project, the studio at its page (hash). */

export interface Tool {
  id: string; name: string; icon: IconName;
  description: string;
  slug: string;   // dictionary page: /l/<language>/<slug>
  hash: string;   // studio page, for languages without a dictionary
}

export const TOOLS: Tool[] = [
  { id: 'dictionary', name: 'Dictionary', icon: 'dictionary', slug: 'dictionary', hash: '#/dict',
    description: 'Every entry as a table or cards, with meanings, pronunciations, examples, etymology and bulk editing.' },
  { id: 'pronunciation', name: 'Sounds and spelling', icon: 'phonology', slug: 'pronunciation', hash: '#/phon',
    description: 'IPA charts of the sound inventory, syllables and stress, and spelling rules that write the IPA.' },
  { id: 'morphology', name: 'Morphology', icon: 'morphology', slug: 'morphology', hash: '#/grammar',
    description: 'Roots and affixes, and inflection tables that fill in every form of every entry.' },
  { id: 'sound-changes', name: 'Sound changes', icon: 'soundchange', slug: 'sound-changes', hash: '#/sc',
    description: 'Changes written one per line, tried on any word, then used to derive a daughter language.' },
  { id: 'grammar', name: 'Grammar', icon: 'grammar', slug: 'grammar', hash: '#/grammar',
    description: 'A reference grammar with sections, tables and glossed examples linked to the dictionary.' },
  { id: 'etymology', name: 'Etymology and families', icon: 'family', slug: 'etymology', hash: '#/langs',
    description: 'Word histories across parent and daughter languages, borrowings and cognates.' },
  { id: 'generate', name: 'Word generator', icon: 'spark', slug: 'generate', hash: '#/phon',
    description: 'New words that fit the language’s sounds and syllable shapes.' },
  { id: 'analysis', name: 'Analysis and quiz', icon: 'analysis', slug: 'analysis', hash: '#/dict',
    description: 'Word shapes, frequencies, homophones, the basic-vocabulary check, and vocabulary practice.' },
];

/** older tool addresses, kept working */
const OLD: Record<string, string> = { phonology: 'pronunciation', writing: 'pronunciation', families: 'etymology', syntax: 'grammar' };
export const toolById = (id: string) => TOOLS.find(t => t.id === (OLD[id] ?? id));
export const toolHref = (l: { projectId: string; id: string; lxId?: string | null }, t: Tool, studio: (projectId: string) => string) =>
  l.lxId ? `/l/${l.lxId}/${t.slug}` : `/p/${l.projectId}?copy=1`;   // not in the dictionary yet: its project copies it
