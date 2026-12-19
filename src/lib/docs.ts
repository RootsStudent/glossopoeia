/* The documentation: Markdown files in src/content/docs, in the order of NAV.
   Each file starts with a title line (# Title) and a one-line summary (the first paragraph). */
import fs from 'node:fs';
import path from 'node:path';
import { plain, render, type Heading } from './markdown';

export { NAV } from './docs-nav';
import { NAV } from './docs-nav';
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
