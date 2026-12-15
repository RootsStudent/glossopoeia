import { notFound } from 'next/navigation';
import { DictProvider } from '@/components/lexicon/DictProvider';
import { ToastHost } from '@/components/lexicon/ui';
import '../../../lexicon.css';

const ID = /^[0-9a-f-]{36}$/i;

/* Everything under /l/<language> shares one loaded dictionary (see DictProvider). */
export default async function LanguageLayout({ params, children }: { params: Promise<{ langId: string }>; children: React.ReactNode }) {
  const { langId } = await params;
  if (!ID.test(langId)) notFound();
  return <ToastHost><DictProvider langId={langId}>{children}</DictProvider></ToastHost>;
}
