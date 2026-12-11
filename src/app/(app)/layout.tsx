import { requireUser } from '@/lib/supabase/server';
import { AppShell } from '@/components/AppShell';
import '../workspace.css';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user } = await requireUser();
  const { data: profile } = await supabase.from('profiles').select('display_name, username, avatar_path').eq('id', user.id).single();
  const avatarUrl = profile?.avatar_path
    ? supabase.storage.from('avatars').getPublicUrl(profile.avatar_path).data.publicUrl : null;
  return (
    <AppShell user={{ name: profile?.display_name ?? profile?.username ?? user.email ?? 'You', email: user.email ?? '', avatarUrl }}>
      {children}
    </AppShell>
  );
}
