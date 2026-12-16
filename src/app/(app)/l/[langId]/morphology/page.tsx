'use client';
import { Suspense } from 'react';
import { DictGate } from '@/components/lexicon/DictProvider';
import { MorphologyPage } from '@/components/lexicon/LexiconPages';

export default function Page() {
  return <Suspense><DictGate>{d => <MorphologyPage dict={d} />}</DictGate></Suspense>;
}
