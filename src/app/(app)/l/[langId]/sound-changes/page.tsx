'use client';
import { Suspense } from 'react';
import { DictGate } from '@/components/lexicon/DictProvider';
import { SoundChangesPage } from '@/components/lexicon/SoundChangesPage';

export default function Page() {
  return <Suspense><DictGate>{d => <SoundChangesPage dict={d} />}</DictGate></Suspense>;
}
