import { requireUser } from '@/lib/supabase/server';
import { StandaloneSoundChanges } from '@/components/lexicon/StandaloneSoundChanges';
import { ToastHost } from '@/components/lexicon/ui';
import '../../lexicon.css';

export const metadata = { title: 'Sound changes' };

/* The sound changer outside any language: rules and test words of your own, saved with your account. */
export default async function Page() {
  const { supabase, user } = await requireUser();
  const { data } = await supabase.from('profiles').select('settings').eq('id', user.id).maybeSingle();
  const saved = ((data?.settings ?? {}) as { soundChanger?: { code?: string; tests?: string } }).soundChanger ?? {};
  return <ToastHost><StandaloneSoundChanges code={saved.code ?? ''} tests={saved.tests ?? ''} /></ToastHost>;
}
