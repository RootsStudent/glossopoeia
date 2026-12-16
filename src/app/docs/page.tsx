import { notFound } from 'next/navigation';
import { loadDoc } from '@/lib/docs';
import { DocPage } from '@/components/docs/DocPage';

export const dynamic = 'force-static';
export const metadata = { title: 'Documentation' };

export default function DocsHome() {
  const doc = loadDoc('index');
  if (!doc) notFound();
  return <DocPage doc={doc} />;
}
