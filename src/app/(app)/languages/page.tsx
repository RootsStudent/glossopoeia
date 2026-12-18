import { Suspense } from 'react';
import { requireUser } from '@/lib/supabase/server';
import { loadLibrary } from '@/lib/library';
import { LanguagesManager } from '@/components/lexicon/Workspace';
import { loadLangRows, pendingStudio, projectOptions } from '@/lib/lexicon/workspace';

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
  return <div className="d-page"><p role="alert" className="w-alert">Languages aren’t available right now. Please try again later.</p></div>;
}
