'use client';
import { Suspense } from 'react';
import { DictGate } from '@/components/lexicon/DictProvider';
import { ExportPage } from '@/components/lexicon/ImportExport';

export default function Page() {
  return <Suspense><DictGate>{d => <ExportPage dict={d} />}</DictGate></Suspense>;
}
