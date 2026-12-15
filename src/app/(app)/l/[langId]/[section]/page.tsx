'use client';
import { use } from 'react';
import { notFound } from 'next/navigation';
import { DictGate } from '@/components/lexicon/DictProvider';
import { PlannedPage } from '@/components/lexicon/LangPages';
import { langPage } from '@/lib/lexicon/pages';

export default function Section({ params }: { params: Promise<{ section: string }> }) {
  const { section } = use(params);
  if (!langPage(section)?.phase) notFound();
  return <DictGate>{d => <PlannedPage dict={d} slug={section} />}</DictGate>;
}
