import { notFound } from 'next/navigation';
import { loadDoc, PAGES } from '@/lib/docs';
import { DocPage } from '@/components/docs/DocPage';

export const dynamicParams = false;
export function generateStaticParams() { return PAGES.filter(p => p.slug !== 'index').map(p => ({ slug: p.slug })); }

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const d = loadDoc(slug);
  return d ? { title: d.title, description: d.summary.slice(0, 160) } : {};
}

export default async function DocsArticle({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const doc = loadDoc(slug);
  if (!doc) notFound();
  return <DocPage doc={doc} />;
}
