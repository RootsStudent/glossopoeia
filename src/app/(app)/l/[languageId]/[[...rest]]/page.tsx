import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/supabase/server';
import { studioUrl } from '@/lib/studio';

// Older links to individual languages open the project's studio.
export default async function OldLanguageLink({ params }: { params: Promise<{ languageId: string }> }) {
  const { languageId } = await params;
  const { supabase } = await requireUser();
  const { data } = await supabase.from('languages').select('project_id').eq('id', languageId).maybeSingle();
  redirect(data ? studioUrl(data.project_id) : '/dashboard');
}
