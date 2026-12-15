'use client';
import { Suspense } from 'react';
import { DictGate } from '@/components/lexicon/DictProvider';
import { GrammarPage } from '@/components/lexicon/DocsEtym';

export default function Page() {
  return <Suspense><DictGate>{d => <GrammarPage dict={d} />}</DictGate></Suspense>;
}
