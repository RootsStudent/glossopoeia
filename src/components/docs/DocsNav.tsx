'use client';
/* The documentation sidebar: sections, the current page, and search across every page. */
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';

type Nav = { group: string; pages: { slug: string; title: string }[] }[];
type Idx = { slug: string; title: string; group: string; sections: string[]; text: string }[];
const href = (slug: string) => (slug === 'index' ? '/docs' : `/docs/${slug}`);
const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export function DocsNav({ nav, index }: { nav: Nav; index: Idx }) {
  const path = usePathname();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if ((e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(t.tagName)) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) { e.preventDefault(); setOpen(true); input.current?.focus(); }
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, []);
  const hits = useMemo(() => {
    const t = fold(q.trim());
    if (t.length < 2) return null;
    const words = t.split(/\s+/);
    return index.map(p => {
      const title = fold(p.title), secs = p.sections.map(fold), text = fold(p.text);
      if (!words.every(w => title.includes(w) || secs.some(s => s.includes(w)) || text.includes(w))) return null;
      const score = words.reduce((n, w) => n + (title.includes(w) ? 10 : 0) + (secs.some(s => s.includes(w)) ? 4 : 0) + (text.includes(w) ? 1 : 0), 0);
      const sec = p.sections.find(s => words.some(w => fold(s).includes(w)));
      const at = text.indexOf(words[0]);
      const snip = at >= 0 ? p.text.slice(Math.max(0, at - 50), at + 90) : '';
      return { p, score, sec, snip };
    }).filter(Boolean).sort((a, b) => b!.score - a!.score).slice(0, 12) as { p: Idx[number]; score: number; sec?: string; snip: string }[];
  }, [q, index]);
  const cur = path === '/docs' ? 'index' : path.replace(/^\/docs\//, '');
  const curTitle = nav.flatMap(g => g.pages).find(p => p.slug === cur)?.title ?? 'Contents';
  const anchor = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return (
    <>
      <button type="button" className="dc-navtoggle" aria-expanded={open} onClick={() => setOpen(o => !o)}><span>{curTitle}</span><span aria-hidden>{open ? '▴' : '▾'}</span></button>
      <nav className={'dc-nav' + (open ? ' open' : '')} aria-label="Documentation">
        <div className="dc-search">
          <input ref={input} type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Search the docs" aria-label="Search the documentation" />
          <kbd aria-hidden>/</kbd>
        </div>
        {hits ? (
          <div className="dc-hits" role="list">
            {hits.length === 0 && <p className="dc-dim">Nothing found for “{q}”.</p>}
            {hits.map(h => (
              <Link key={h.p.slug} role="listitem" href={href(h.p.slug) + (h.sec ? '#' + anchor(h.sec) : '')} onClick={() => setQ('')} className="dc-hit">
                <b>{h.p.title}</b>{h.sec && <span> › {h.sec}</span>}
                {h.snip && <small>…{h.snip}…</small>}
              </Link>
            ))}
          </div>
        ) : nav.map(g => (
          <div key={g.group} className="dc-navgroup">
            <div className="dc-navhead">{g.group}</div>
            <ul>{g.pages.map(p => <li key={p.slug}><Link href={href(p.slug)} aria-current={cur === p.slug ? 'page' : undefined}>{p.title}</Link></li>)}</ul>
          </div>
        ))}
      </nav>
    </>
  );
}
