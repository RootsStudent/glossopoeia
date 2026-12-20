import Link from 'next/link';
import { requireUser } from '@/lib/supabase/server';
import { Icon } from '@/components/icons';
import { LanguageList } from '@/components/LanguageList';
import { StudioBanner } from '@/components/lexicon/Workspace';
import { langPage } from '@/lib/lexicon/pages';
import { loadDrive, pendingStudio } from '@/lib/lexicon/workspace';

export const metadata = { title: 'My languages' };

/* My languages: every language you own, or that sits in a project you own. ?open=<tool> opens that tool in the one chosen. */
export default async function MyLanguages({ searchParams }: { searchParams: Promise<{ open?: string }> }) {
  const { open } = await searchParams;
  const { supabase, user } = await requireUser();
  const { langs, options, starsReady } = await loadDrive(supabase, user.id);
  if (!langs) return <div className="dv"><p role="alert" className="w-alert">Your languages aren’t available right now. Please try again later.</p></div>;
  const pending = await pendingStudio(supabase, options);
  const tool = langPage(open ?? '');
  const mine = langs.filter(l => l.mine);
  return (
    <div className="dv">
      <header className="dv-head">
        <h1>My languages</h1>
        <Link href="/new" className="w-btn dv-headbtn"><Icon name="plus" />New language</Link>
      </header>
      {tool && mine.length > 0 && <p className="ws-pick" role="status"><Icon name={tool.icon} />Choose a language to open <b>{tool.label}</b> in.</p>}
      {pending.length > 0 && <StudioBanner pending={pending} />}
      <LanguageList langs={mine} projects={options} starsReady={starsReady} mode="mine" tool={tool ? { slug: tool.slug, label: tool.label } : null}
        emptyText={<><p><b>No languages yet.</b> A language has its own dictionary, sounds, grammar and sound changes.</p><Link href="/new" className="w-btn primary"><Icon name="plus" />New language</Link></>} />
    </div>
  );
}
