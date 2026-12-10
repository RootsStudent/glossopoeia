import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { AppShell } from '@/components/AppShell';

// Explore is open to everyone: signed-in people get the usual menu, visitors a simple header.
export default async function ExploreLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) {
    const [{ data: profile }, { data: projects }] = await Promise.all([
      supabase.from('profiles').select('display_name, avatar_path').eq('id', user.id).single(),
      supabase.from('projects').select('id, name, owner_id').eq('owner_id', user.id).order('updated_at', { ascending: false }).limit(4),
    ]);
    const avatarUrl = profile?.avatar_path ? supabase.storage.from('avatars').getPublicUrl(profile.avatar_path).data.publicUrl : null;
    return (
      <AppShell user={{ name: profile?.display_name ?? user.email ?? 'You', email: user.email ?? '', avatarUrl }}
        projects={(projects ?? []).map(p => ({ id: p.id, name: p.name, shared: false }))}>
        {children}
      </AppShell>
    );
  }
  return (
    <div className="x-body" style={{ minHeight: '100vh' }}>
      <header className="x-top" style={{ position: 'sticky' }}>
        <Link href="/" className="x-brand"><img src="/studio/icons/icon-192.png" alt="" />Glossarium</Link>
        <span style={{ flex: 1 }} />
        <Link href="/explore" className="x-btn x-btn-sm">Explore</Link>
        <Link href="/login?next=/explore" className="x-btn x-btn-primary x-btn-sm">Sign in</Link>
      </header>
      <main className="x-main" style={{ maxWidth: 1100, margin: '0 auto' }}>{children}</main>
    </div>
  );
}
