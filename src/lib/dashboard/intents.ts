/* What "Create" can start: each is an ordinary project, labelled with a category and opened at the
   page that fits (an empty project asks for its first language before anything else). */
export const INTENTS: Record<string, { category: string; hash: string; title: string; lede: string }> = {
  language: { category: 'Language', hash: '', title: 'New language', lede: 'A language with its lexicon, phonology, sound changes and grammar. A project can hold one language or a whole family.' },
  dictionary: { category: 'Dictionary', hash: '#/dict', title: 'New dictionary', lede: 'A dictionary is the lexicon of a language. The project opens on the Dictionary once its first language is named.' },
  grammar: { category: 'Grammar', hash: '#/grammar', title: 'New grammar document', lede: 'A reference grammar belongs to a language. Start a project for it, or add the grammar to a language you already have.' },
  'sound-changes': { category: 'Sound-change system', hash: '#/sc', title: 'New sound-change system', lede: 'Ordered, dated rules that turn earlier forms into later ones. They act on the lexicon of a language.' },
  family: { category: 'Language family', hash: '#/langs', title: 'New language family', lede: 'A proto-language and its descendants: daughters split off at any sound change and inherit the lexicon.' },
  research: { category: 'Research project', hash: '', title: 'New research project', lede: 'Document or study an existing language: its lexicon, grammar and history, with notes in the Research Library.' },
};

