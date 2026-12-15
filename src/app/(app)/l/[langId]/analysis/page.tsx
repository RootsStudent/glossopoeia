'use client';
import { Suspense } from 'react';
import { DictGate } from '@/components/lexicon/DictProvider';
import { AnalysisPage } from '@/components/lexicon/Phase3Pages';

export default function Page() {
  return <Suspense><DictGate>{d => <AnalysisPage dict={d} />}</DictGate></Suspense>;
}
