'use client';
import { Suspense } from 'react';
import { DictGate } from '@/components/lexicon/DictProvider';
import { PronunciationPage } from '@/components/lexicon/LexiconPages';

export default function Page() {
  return <Suspense><DictGate>{d => <PronunciationPage dict={d} />}</DictGate></Suspense>;
}
