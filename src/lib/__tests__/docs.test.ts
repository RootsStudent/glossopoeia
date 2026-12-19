import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { NAV } from '../docs-nav';
import { slugify } from '../markdown';

const dir = path.join(process.cwd(), 'src/content/docs');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.md')).map(f => f.slice(0, -3));
const text = (slug: string) => fs.readFileSync(path.join(dir, slug + '.md'), 'utf8');
const pages = NAV.flatMap(g => g.pages);

test('every documentation page is in the navigation once, and every navigation entry has a page', () => {
  const slugs = pages.map(p => p.slug);
  assert.deepEqual([...new Set(slugs)].length, slugs.length, 'a page is listed twice');
  assert.deepEqual([...slugs].sort(), [...files].sort());
});

test('navigation titles are the page titles', () => {
  for (const p of pages) assert.equal(p.title, text(p.slug).split('\n')[0].replace(/^#\s+/, '').trim(), p.slug);
});

test('every link between documentation pages, and every anchor, exists', () => {
  const anchors = new Map(files.map(f => [f, new Set(text(f).split('\n').filter(l => /^#{2,4} /.test(l)).map(l => slugify(l.replace(/^#+\s+/, '').replace(/[`*]/g, ''))))]));
  const bad: string[] = [];
  for (const f of files) {
    const body = text(f).replace(/```[\s\S]*?```/g, '');
    for (const m of body.matchAll(/\]\(([a-z0-9-]*)(?:#([^)\s]+))?\)/g)) {
      const page = m[1] || f;
      if (!anchors.has(page) || (m[2] && !anchors.get(page)!.has(m[2]))) bad.push(`${f}: ${m[0]}`);
    }
  }
  assert.deepEqual(bad, []);
});

test('sound change chapters are numbered 1 to N in navigation order', () => {
  const nums = pages.filter(p => p.slug.startsWith('cb-')).map(p => Number(p.title.split('.')[0]));
  assert.deepEqual(nums, nums.map((_, i) => i + 1));
});
