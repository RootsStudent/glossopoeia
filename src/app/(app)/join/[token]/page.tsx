import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/supabase/server';
import { studioUrl } from '@/lib/studio';

export default async function Join({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc('join_project_by_link', { p_share_token: token });
  if (error) redirect('/dashboard?error=' + encodeURIComponent(error.message));
  redirect(studioUrl(data as string));
}
