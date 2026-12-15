'use client';
import { Suspense } from 'react';
import { DictGate } from '@/components/lexicon/DictProvider';
import { EtymologyPage } from '@/components/lexicon/DocsEtym';

export default function Page() {
  return <Suspense><DictGate>{d => <EtymologyPage dict={d} />}</DictGate></Suspense>;
}
