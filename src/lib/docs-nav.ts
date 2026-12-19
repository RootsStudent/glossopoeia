/* The documentation's pages, in reading order, by group. Kept apart from docs.ts (which reads the files)
   so that the app frame can name the open page. */
export const NAV: { group: string; pages: { slug: string; title: string }[] }[] = [
  { group: 'Introduction', pages: [
    { slug: 'index', title: 'Glossopoeia documentation' },
    { slug: 'getting-started', title: 'Your first language' },
    { slug: 'concepts', title: 'Projects, languages and the workspace' },
  ] },
  { group: 'Dictionary and lexicon', pages: [
    { slug: 'dictionary', title: 'Browsing and editing the dictionary' },
    { slug: 'entries', title: 'Entries' },
    { slug: 'language-settings', title: 'Language settings and custom fields' },
    { slug: 'word-generator', title: 'Word generator' },
  ] },
  { group: 'Phonology and orthography', pages: [
    { slug: 'pronunciation', title: 'Sounds, spelling and IPA' },
    { slug: 'sc-ipa', title: 'IPA, diacritics and Unicode' },
  ] },
  { group: 'Morphology', pages: [
    { slug: 'morphology', title: 'Morphemes and morphology rules' },
    { slug: 'inflection-tables', title: 'Inflection tables' },
  ] },
  { group: 'Grammar', pages: [
    { slug: 'grammar', title: 'Grammar documents' },
  ] },
  { group: 'Sound changes: getting started', pages: [
    { slug: 'cb-introduction', title: '1. Introduction to the sound changer' },
    { slug: 'cb-first-change', title: '2. A first sound change' },
    { slug: 'cb-notation', title: '3. The notation' },
    { slug: 'cb-environments', title: '4. Rule environments' },
  ] },
  { group: 'Sound changes: basic changes', pages: [
    { slug: 'cb-consonants', title: '5. Consonant changes' },
    { slug: 'cb-vowels', title: '6. Vowel changes' },
    { slug: 'cb-syllables', title: '7. Syllable structure changes' },
  ] },
  { group: 'Sound changes: phonological processes', pages: [
    { slug: 'cb-assimilation', title: '8. Assimilation' },
    { slug: 'cb-dissimilation', title: '9. Dissimilation' },
    { slug: 'cb-vowel-harmony', title: '10. Vowel harmony' },
    { slug: 'cb-consonant-harmony', title: '11. Consonant harmony' },
    { slug: 'cb-metathesis', title: '12. Metathesis' },
    { slug: 'cb-other-processes', title: '13. Other phonological processes' },
  ] },
  { group: 'Sound changes: prosody, structure and interaction', pages: [
    { slug: 'cb-stress', title: '14. Stress, weight and tone' },
    { slug: 'cb-phonotactics', title: '15. Syllabification and phonotactics' },
    { slug: 'cb-morphophonology', title: '16. Morphophonology' },
    { slug: 'cb-complex-environments', title: '17. Complex rule environments' },
    { slug: 'cb-rule-ordering', title: '18. Rule ordering and interaction' },
  ] },
  { group: 'Sound changes: language histories', pages: [
    { slug: 'cb-proto-language', title: '19. Creating a proto-language' },
    { slug: 'cb-daughter', title: '20. Developing a daughter language' },
    { slug: 'cb-stages', title: '21. Historical stages' },
    { slug: 'cb-chains', title: '22. Chain shifts and consonant shifts' },
  ] },
  { group: 'Sound changes: projects', pages: [
    { slug: 'cb-beginner', title: '23. Beginner projects' },
    { slug: 'cb-intermediate', title: '24. Intermediate projects' },
    { slug: 'cb-advanced', title: '25. Advanced projects' },
    { slug: 'cb-walkthrough', title: '26. A complete language history' },
  ] },
  { group: 'Sound changes: reference', pages: [
    { slug: 'cb-syntax', title: '27. Notation reference' },
    { slug: 'cb-debugging', title: '28. Troubleshooting' },
    { slug: 'cb-large-lexicons', title: '29. Large lexicons' },
    { slug: 'sound-changes', title: 'The workspace and derivation' },
    { slug: 'sc-features', title: 'Features and natural classes' },
    { slug: 'sc-functions', title: 'Variables and functions' },
    { slug: 'sc-examples', title: 'Example sets' },
    { slug: 'sc-reference', title: 'Notation reference' },
  ] },
  { group: 'Analysis', pages: [
    { slug: 'statistics-and-analysis', title: 'Statistics, analysis and comparison' },
    { slug: 'quiz', title: 'Quiz' },
  ] },
  { group: 'Data management', pages: [
    { slug: 'import-export', title: 'Import and export' },
    { slug: 'sharing-and-publishing', title: 'Sharing and publishing' },
    { slug: 'history-and-safety', title: 'History, trash and backups' },
  ] },
  { group: 'Technical reference', pages: [
    { slug: 'shortcuts', title: 'Keyboard shortcuts' },
    { slug: 'studio', title: 'The studio' },
    { slug: 'faq', title: 'Questions and answers' },
    { slug: 'glossary', title: 'Glossary' },
  ] },
];

export const docTitle = (slug: string) => NAV.flatMap(g => g.pages).find(p => p.slug === slug)?.title;
