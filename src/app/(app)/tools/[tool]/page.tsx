import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/supabase/server';
import { loadDashboard } from '@/lib/dashboard/load';
import { toolById } from '@/lib/dashboard/tools';
import { studioUrl } from '@/lib/studio';
import { Icon } from '@/components/icons';

export async function generateMetadata({ params }: { params: Promise<{ tool: string }> }) {
  const { tool } = await params; return { title: toolById(tool)?.name ?? 'Tool' };
}

const href = (l: { projectId: string; id: string }, hash: string) => studioUrl(l.projectId) + hash + (hash.includes('?') ? '&' : '?') + 'lang=' + encodeURIComponent(l.id);

/* A language tool works inside one language: this page picks which. Tools that are not built yet
   say so plainly and point to where that work can be done today. */
export default async function ToolPage({ params }: { params: Promise<{ tool: string }> }) {
  const { tool } = await params;
  const t = toolById(tool);
  if (!t) notFound();
  const { supabase, user } = await requireUser();
  const data = await loadDashboard(supabase, user);
  const langs = [...data.languages].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const nowHash = t.planned?.nowHash ?? t.hash;
  return (
    <div className="d-page narrow">
      <header className="d-pagehead tool">
        <span className={'d-tool-ic lg t-' + t.id}><Icon name={t.icon} /></span>
        <div><h1>{t.name}{t.planned && <span className="d-tag muted">Planned</span>}</h1><p>{t.description}</p></div>
      </header>
      {t.planned && (
        <div className="d-plannedbox" role="note">
          <p>{t.planned.now}</p>
          {t.id === 'documentation' && <Link href="/research" className="w-btn">{t.planned.nowLabel}</Link>}
        </div>
      )}
      {(!t.planned || nowHash) && (
        <section className="d-sec" aria-labelledby="h-pick">
          <h2 id="h-pick">{t.planned ? t.planned.nowLabel + ' of…' : 'Open in'}</h2>
          {langs.length === 0 ? (
            <div className="d-empty"><Icon name="languages" /><div><b>No languages yet</b><p>Tools work inside a language. Create one first.</p></div><Link href="/projects/new?intent=language" className="w-btn primary">Create a language</Link></div>
          ) : (
            <ul className="d-picklist">
              {langs.map((l, i) => (
                <li key={l.projectId + l.id}>
                  <a href={href(l, nowHash!)}>
                    <span className="d-pk-name">{l.name}{i === 0 && <span className="d-tag">Last edited</span>}</span>
                    <span className="d-dim">{[l.kind, l.projectName].filter(Boolean).join(' · ')}</span>
                    <span className="d-dim num">{l.entries.toLocaleString()} {l.entries === 1 ? 'entry' : 'entries'}</span>
                    <Icon name="arrow" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
