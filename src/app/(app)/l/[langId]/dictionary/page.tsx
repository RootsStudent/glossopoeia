'use client';
import { Suspense } from 'react';
import { DictGate } from '@/components/lexicon/DictProvider';
import { DictionaryView } from '@/components/lexicon/DictionaryView';

export default function DictionaryPage() {
  return <Suspense><DictGate>{d => <DictionaryView dict={d} />}</DictGate></Suspense>;
}
