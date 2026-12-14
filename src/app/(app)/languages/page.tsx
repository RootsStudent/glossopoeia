import Link from 'next/link';
import { requireUser } from '@/lib/supabase/server';
import { loadDashboard } from '@/lib/dashboard/load';
import { LanguagesSection } from '@/components/dashboard/Languages';
import { Icon } from '@/components/icons';

export const metadata = { title: 'My languages' };

export default async function Languages() {
  const { supabase, user } = await requireUser();
  const data = await loadDashboard(supabase, user);
  return (
    <div className="d-page narrow">
      <header className="d-pagehead">
        <div><h1>My languages</h1><p>Every language in the projects you own or belong to, whatever kind it is: constructed, natural, reconstructed, signed or experimental.</p></div>
        <Link href="/projects/new?intent=language" className="w-btn primary"><Icon name="plus" />New language</Link>
      </header>
      {!data.ready.summaries && data.projects.length > 6 && <p className="d-foot">Showing the languages of your six most recently edited projects. All of them appear once the latest database update is installed.</p>}
      <LanguagesSection languages={data.languages} heading={false} searchable />
    </div>
  );
}
