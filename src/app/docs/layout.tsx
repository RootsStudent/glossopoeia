import Link from 'next/link';
import { cookies } from 'next/headers';
import { NAV, searchIndex } from '@/lib/docs';
import { DocsNav } from '@/components/docs/DocsNav';
import { loadShellLanguages } from '@/lib/lexicon/shell';
import { createClient } from '@/lib/supabase/server';
import { AppShell } from '@/components/AppShell';
import '../workspace.css';
import '../home.css';
import '../drive.css';
import '../docs.css';

export const metadata = { title: { default: 'Documentation', template: '%s · Glossopoeia docs' } };

// The documentation is a page of the app like any other: signed-in people see it in the workspace frame,
// with the sidebar and (on phones) the menu button. Visitors get a simple header.
export default async function DocsLayout({ children }: { children: React.ReactNode }) {
  const body = (
    <div className="dc-body">
      <aside className="dc-side"><DocsNav nav={NAV} index={searchIndex()} /></aside>
      <div className="dc-main">{children}</div>
    </div>
  );
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) {
    const { data: profile } = await supabase.from('profiles').select('display_name, username, avatar_path').eq('id', user.id).single();
    const avatarUrl = profile?.avatar_path ? supabase.storage.from('avatars').getPublicUrl(profile.avatar_path).data.publicUrl : null;
    const collapsed = (await cookies()).get('gp_side')?.value === '1';
    return (
      <AppShell collapsed={collapsed} languages={await loadShellLanguages(supabase)} user={{ name: profile?.display_name ?? profile?.username ?? user.email ?? 'You', email: user.email ?? '', avatarUrl }}>
        <div className="dc dc-in">{body}</div>
      </AppShell>
    );
  }
  return (
    <div className="dc">
      <header className="dc-top">
        <Link href="/" className="dc-brand">Glossopoeia</Link>
        <Link href="/docs" className="dc-brand-sub">Documentation</Link>
        <span className="dc-sp" />
        <Link href="/explore" className="dc-toplink">Explore</Link>
        <Link href="/login?next=/docs" className="dc-btn">Sign in</Link>
      </header>
      <main id="main">{body}</main>
    </div>
  );
}
