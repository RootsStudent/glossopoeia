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
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 bg-header text-white" style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}>
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-2 px-4">
          <Link href="/" className="font-serif text-[1.15rem] font-bold">Glossarium</Link>
          <Link href="/explore" className="ml-auto rounded-lg px-3 py-1.5 font-semibold hover:bg-white/10">Explore</Link>
          <Link href="/login?next=/explore" className="rounded-lg px-3 py-1.5 font-semibold hover:bg-white/10">Sign in</Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl px-4 py-6 pb-16 sm:px-6">{children}</main>
    </div>
  );
}
