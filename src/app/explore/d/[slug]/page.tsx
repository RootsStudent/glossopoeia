import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { PublicDictionary, type PublicDict } from '@/components/lexicon/PublicDictionary';
import '../../../lexicon.css';

async function load(slug: string) {
  if (!/^[a-z0-9-]{3,60}$/.test(slug)) return null;
  const supabase = await createClient();
  const { data } = await supabase.rpc('lx_public_dictionary', { p_slug: slug });
  return (data ?? null) as PublicDict | null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const d = await load((await params).slug);
  return d ? { title: `${d.language.name} dictionary`, description: d.language.description?.slice(0, 160) ?? `A dictionary of ${d.language.name}, published on Glossopoeia.` } : { title: 'Dictionary not found' };
}

/* A published dictionary: anyone can read it, nobody can change it here. */
export default async function PublicDictionaryPage({ params }: { params: Promise<{ slug: string }> }) {
  const d = await load((await params).slug);
  if (!d) notFound();
  return <PublicDictionary d={d} />;
}
