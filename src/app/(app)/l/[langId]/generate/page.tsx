'use client';
import { Suspense } from 'react';
import { DictGate } from '@/components/lexicon/DictProvider';
import { GeneratorPage } from '@/components/lexicon/AnalysisPages';

export default function Page() {
  return <Suspense><DictGate>{d => <GeneratorPage dict={d} />}</DictGate></Suspense>;
}
