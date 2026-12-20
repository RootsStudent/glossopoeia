import { cookies } from 'next/headers';
import { loadShellLanguages } from '@/lib/lexicon/shell';
import { requireUser } from '@/lib/supabase/server';
import { AppShell } from '@/components/AppShell';
import '../workspace.css';
import '../home.css';
import '../lexicon.css';
import '../drive.css';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user } = await requireUser();
  const { data: profile } = await supabase.from('profiles').select('display_name, username, avatar_path').eq('id', user.id).single();
  const avatarUrl = profile?.avatar_path
    ? supabase.storage.from('avatars').getPublicUrl(profile.avatar_path).data.publicUrl : null;
  const collapsed = (await cookies()).get('gp_side')?.value === '1';
  return (
    <AppShell collapsed={collapsed} languages={await loadShellLanguages(supabase)} user={{ name: profile?.display_name ?? profile?.username ?? user.email ?? 'You', email: user.email ?? '', avatarUrl }}>
      {children}
    </AppShell>
  );
}
