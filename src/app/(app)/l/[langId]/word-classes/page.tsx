'use client';
import { DictGate } from '@/components/lexicon/DictProvider';
import { WordClassesPage } from '@/components/lexicon/LangPages';

export default function Page() {
  return <DictGate>{d => <WordClassesPage dict={d} />}</DictGate>;
}
