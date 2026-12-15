import { Suspense } from 'react';
import Link from 'next/link';
import { requireUser } from '@/lib/supabase/server';
import { loadDashboard } from '@/lib/dashboard/load';
import { loadLibrary } from '@/lib/library';
import { LanguagesSection } from '@/components/dashboard/Languages';
import { LanguagesManager } from '@/components/lexicon/Workspace';
import { loadLangRows, pendingStudio, projectOptions } from '@/lib/lexicon/workspace';
import { Icon } from '@/components/icons';

export const metadata = { title: 'Languages' };

export default async function Languages() {
  const { supabase, user } = await requireUser();
  const langs = await loadLangRows(supabase);
  if (langs) {
    const lib = await loadLibrary(supabase, user.id);
    const projects = await projectOptions(supabase, user.id, lib.projects);
    const pending = await pendingStudio(supabase, projects);
    return <Suspense><LanguagesManager langs={langs} projects={projects} pending={pending} /></Suspense>;
  }
  // before the dictionary tables are installed: the languages inside studio projects
  const data = await loadDashboard(supabase, user);
  return (
    <div className="d-page narrow">
      <header className="d-pagehead">
        <div><h1>Languages</h1><p>The languages inside your studio projects. Run supabase/fix-10.sql to turn on the new dictionary.</p></div>
        <Link href="/projects/new?intent=language" className="w-btn primary"><Icon name="plus" />New language</Link>
      </header>
      <LanguagesSection languages={data.languages} heading={false} searchable />
    </div>
  );
}
