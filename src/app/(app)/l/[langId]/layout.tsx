import { notFound, redirect } from 'next/navigation';
import { requireUser } from '@/lib/supabase/server';
import { Suspense } from 'react';
import { DictProvider } from '@/components/lexicon/DictProvider';
import { Guide } from '@/components/lexicon/Guide';
import { ToastHost } from '@/components/lexicon/ui';
import '../../../lexicon.css';

const ID = /^[0-9a-f-]{36}$/i;

/* Everything under /l/<language> shares one loaded dictionary (see DictProvider).
   Older links used the same address for languages inside studio projects: those still open the studio. */
export default async function LanguageLayout({ params, children }: { params: Promise<{ langId: string }>; children: React.ReactNode }) {
  const { langId } = await params;
  if (!ID.test(langId)) notFound();
  const { supabase } = await requireUser();
  const { data: lx } = await supabase.from('lx_languages').select('id').eq('id', langId).maybeSingle();
  if (!lx) {
    const { data: old } = await supabase.from('languages').select('project_id').eq('id', langId).maybeSingle();
    if (old?.project_id) redirect(`/p/${old.project_id}?copy=1`);
  }
  return <ToastHost><DictProvider langId={langId}><Suspense><Guide /></Suspense>{children}</DictProvider></ToastHost>;
}
