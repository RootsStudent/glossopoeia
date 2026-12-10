import { requireUser } from '@/lib/supabase/server';
import { AppShell } from '@/components/AppShell';
import { myProjects } from '@/lib/data';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user } = await requireUser();
  const [{ data: profile }, { data: projects }] = await Promise.all([
    supabase.from('profiles').select('display_name, username, avatar_path').eq('id', user.id).single(),
    myProjects(supabase, user.id, 'id, name, owner_id', 4),
  ]);
  const avatarUrl = profile?.avatar_path
    ? supabase.storage.from('avatars').getPublicUrl(profile.avatar_path).data.publicUrl : null;
  return (
    <AppShell
      user={{ name: profile?.display_name ?? user.email ?? 'You', email: user.email ?? '', avatarUrl }}
      projects={(projects ?? []).map(p => ({ id: p.id, name: p.name, shared: p.owner_id !== user.id }))}
    >
      {children}
    </AppShell>
  );
}
