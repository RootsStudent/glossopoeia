'use client';
import { Suspense } from 'react';
import { DictGate } from '@/components/lexicon/DictProvider';
import { PronunciationPage } from '@/components/lexicon/Phase2Pages';

export default function Page() {
  return <Suspense><DictGate>{d => <PronunciationPage dict={d} />}</DictGate></Suspense>;
}
