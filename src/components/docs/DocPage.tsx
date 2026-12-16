import Link from 'next/link';
import { docHref, type Doc } from '@/lib/docs';

export function DocPage({ doc }: { doc: Doc }) {
  return (
    <div className="dc-page">
      <article className="dc-article">
        <div className="dc-crumb">{doc.group}</div>
        <h1>{doc.title}</h1>
        <div className="dc-content" dangerouslySetInnerHTML={{ __html: doc.html }} />
        <nav className="dc-pager" aria-label="Previous and next">
          {doc.prev ? <Link href={docHref(doc.prev.slug)} className="prev"><small>Previous</small>{doc.prev.title}</Link> : <span />}
          {doc.next ? <Link href={docHref(doc.next.slug)} className="next"><small>Next</small>{doc.next.title}</Link> : <span />}
        </nav>
        <p className="dc-foot">Something unclear or missing? <a href="https://github.com/RootsStudent/glossopoeia/issues" rel="noreferrer">Tell us on GitHub</a>.</p>
      </article>
      {doc.headings.length > 2 && (
        <nav className="dc-toc" aria-label="On this page">
          <div className="dc-navhead">On this page</div>
          <ul>{doc.headings.map(h => <li key={h.id} className={'l' + h.level}><a href={'#' + h.id}>{h.text}</a></li>)}</ul>
        </nav>
      )}
    </div>
  );
}
