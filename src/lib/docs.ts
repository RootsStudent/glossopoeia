/* The documentation: Markdown files in src/content/docs, in the order of NAV.
   Each file starts with a title line (# Title) and a one-line summary (the first paragraph). */
import fs from 'node:fs';
import path from 'node:path';
import { plain, render, type Heading } from './markdown';

export const NAV: { group: string; pages: { slug: string; title: string }[] }[] = [
  { group: 'Start here', pages: [
    { slug: 'index', title: 'Overview' },
    { slug: 'getting-started', title: 'Your first language' },
    { slug: 'concepts', title: 'Projects, languages and the workspace' },
  ] },
  { group: 'Sound changes: getting started', pages: [
    { slug: 'cb-introduction', title: '1. Introduction' },
    { slug: 'cb-first-change', title: '2. Your first sound change' },
    { slug: 'cb-notation', title: '3. Understanding the notation' },
    { slug: 'cb-environments', title: '4. Rule environments' },
  ] },
  { group: 'Sound changes: basic cookbook', pages: [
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
    { slug: 'cb-other-processes', title: '13. Other processes' },
  ] },
  { group: 'Sound changes: advanced', pages: [
    { slug: 'cb-stress', title: '14. Stress and prosody' },
    { slug: 'cb-phonotactics', title: '15. Syllabification and phonotactics' },
    { slug: 'cb-morphophonology', title: '16. Morphophonological changes' },
    { slug: 'cb-complex-environments', title: '17. Complex environments' },
    { slug: 'cb-rule-ordering', title: '18. Rule ordering' },
  ] },
  { group: 'Sound changes: building histories', pages: [
    { slug: 'cb-proto-language', title: '19. A proto-language' },
    { slug: 'cb-daughter', title: '20. A daughter language' },
    { slug: 'cb-stages', title: '21. Several historical stages' },
    { slug: 'cb-chains', title: '22. Sound change chains' },
  ] },
  { group: 'Sound changes: projects', pages: [
    { slug: 'cb-beginner', title: '23. Beginner recipes' },
    { slug: 'cb-intermediate', title: '24. Intermediate recipes' },
    { slug: 'cb-advanced', title: '25. Advanced recipes' },
    { slug: 'cb-walkthrough', title: '26. A complete language evolution' },
  ] },
  { group: 'Sound changes: reference', pages: [
    { slug: 'cb-syntax', title: '27. Complete syntax reference' },
    { slug: 'cb-debugging', title: '28. Errors and debugging' },
    { slug: 'cb-large-lexicons', title: '29. Large lexicons' },
    { slug: 'cb-glossary', title: '30. Glossary' },
    { slug: 'sound-changes', title: 'The workspace and deriving' },
    { slug: 'sc-rules', title: 'Rules and rule order' },
    { slug: 'sc-ipa', title: 'IPA, diacritics and Unicode' },
    { slug: 'sc-features', title: 'Features and natural classes' },
    { slug: 'sc-environments', title: 'Environments' },
    { slug: 'sc-functions', title: 'Variables and functions' },
    { slug: 'sc-testing', title: 'Testing, errors and warnings' },
    { slug: 'sc-examples', title: 'Example sets' },
    { slug: 'sc-reference', title: 'Notation reference' },
  ] },
  { group: 'The dictionary', pages: [
    { slug: 'dictionary', title: 'Browsing and editing the dictionary' },
    { slug: 'entries', title: 'Entries' },
    { slug: 'language-settings', title: 'Language settings and custom fields' },
  ] },
  { group: 'Sounds', pages: [
    { slug: 'pronunciation', title: 'Sounds, spelling and IPA' },
    { slug: 'word-generator', title: 'Word generator' },
  ] },
  { group: 'Grammar', pages: [
    { slug: 'morphology', title: 'Morphemes and morphology rules' },
    { slug: 'inflection-tables', title: 'Inflection tables' },
    { slug: 'grammar', title: 'Grammar documents' },
  ] },
  { group: 'Analysis', pages: [
    { slug: 'statistics-and-analysis', title: 'Statistics, analysis and comparison' },
    { slug: 'quiz', title: 'Quiz' },
  ] },
  { group: 'Data and sharing', pages: [
    { slug: 'import-export', title: 'Import and export' },
    { slug: 'sharing-and-publishing', title: 'Sharing and publishing' },
    { slug: 'history-and-safety', title: 'History, trash and backups' },
  ] },
  { group: 'Reference', pages: [
    { slug: 'shortcuts', title: 'Keyboard shortcuts' },
    { slug: 'studio', title: 'The studio' },
    { slug: 'faq', title: 'Questions and answers' },
    { slug: 'glossary', title: 'Glossary' },
  ] },
];
export const PAGES = NAV.flatMap(g => g.pages.map(p => ({ ...p, group: g.group })));

const DIR = path.join(process.cwd(), 'src', 'content', 'docs');
const href = (slug: string) => (slug === 'index' ? '/docs' : `/docs/${slug}`);
export const docHref = href;

/** links inside the docs: "entries" or "entries#section" → /docs/entries…; app links stay */
const link = (h: string) => (/^(https?:|\/|#|mailto:)/.test(h) ? h : href(h.split('#')[0]) + (h.includes('#') ? '#' + h.split('#')[1] : ''));

export interface Doc { slug: string; title: string; summary: string; html: string; headings: Heading[]; group: string; prev: { slug: string; title: string } | null; next: { slug: string; title: string } | null }

export function loadDoc(slug: string): Doc | null {
  const i = PAGES.findIndex(p => p.slug === slug);
  if (i < 0) return null;
  const file = path.join(DIR, `${slug}.md`);
  if (!fs.existsSync(file)) return null;
  const md = fs.readFileSync(file, 'utf8');
  const title = /^#\s+(.+)$/m.exec(md)?.[1].trim() ?? PAGES[i].title;
  const body = md.replace(/^#\s+.+\n/m, '');
  const summary = (body.trim().split(/\n\s*\n/)[0] ?? '').replace(/\s+/g, ' ').trim();
  const { html, headings } = render(body, link);
  return { slug, title, summary, html, headings, group: PAGES[i].group, prev: PAGES[i - 1] ?? null, next: PAGES[i + 1] ?? null };
}

/** what the search box looks through: titles, section headings and text */
export function searchIndex() {
  return PAGES.map(p => {
    const file = path.join(DIR, `${p.slug}.md`);
    const md = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
    const sections = [...md.matchAll(/^##+\s+(.+)$/gm)].map(m => m[1].replace(/`/g, ''));
    return { slug: p.slug, title: p.title, group: p.group, sections, text: plain(md).slice(0, 6000) };
  });
}
