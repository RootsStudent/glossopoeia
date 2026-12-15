'use client';
import { Suspense } from 'react';
import { DictGate } from '@/components/lexicon/DictProvider';
import { CollectionsPage } from '@/components/lexicon/Phase2Pages';

export default function Page() {
  return <Suspense><DictGate>{d => <CollectionsPage dict={d} />}</DictGate></Suspense>;
}
