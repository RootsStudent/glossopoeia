import Link from 'next/link';
import { cookies } from 'next/headers';
import { loadShellLanguages } from '@/lib/lexicon/shell';
import { createClient } from '@/lib/supabase/server';
import { AppShell } from '@/components/AppShell';
import '../workspace.css';
import '../home.css';
import '../drive.css';

// Explore is open to everyone: signed-in people get the workspace frame, visitors a simple header.
export default async function ExploreLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) {
    const { data: profile } = await supabase.from('profiles').select('display_name, avatar_path').eq('id', user.id).single();
    const avatarUrl = profile?.avatar_path ? supabase.storage.from('avatars').getPublicUrl(profile.avatar_path).data.publicUrl : null;
    const collapsed = (await cookies()).get('gp_side')?.value === '1';
    return (
      <AppShell collapsed={collapsed} languages={await loadShellLanguages(supabase)} user={{ name: profile?.display_name ?? user.email ?? 'You', email: user.email ?? '', avatarUrl }}>
        {children}
      </AppShell>
    );
  }
  return (
    <div className="x-body" style={{ minHeight: '100vh' }}>
      <header className="x-top" style={{ position: 'sticky' }}>
        <Link href="/" className="x-brand"><span className="w-logo" aria-hidden>γ</span>Glossopoeia</Link>
        <span style={{ flex: 1 }} />
        <Link href="/explore" className="x-btn x-btn-sm">Published work</Link>
        <Link href="/login?next=/explore" className="x-btn x-btn-primary x-btn-sm">Sign in</Link>
      </header>
      <main className="x-main" style={{ maxWidth: 1100, margin: '0 auto' }}>{children}</main>
    </div>
  );
}
