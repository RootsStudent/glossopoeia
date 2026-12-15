'use client';
import { Suspense } from 'react';
import { DictGate } from '@/components/lexicon/DictProvider';
import { ImportPage } from '@/components/lexicon/ImportExport';

export default function Page() {
  return <Suspense><DictGate>{d => <ImportPage dict={d} />}</DictGate></Suspense>;
}
