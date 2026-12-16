'use client';
import { Suspense } from 'react';
import { DictGate } from '@/components/lexicon/DictProvider';
import { PageHead } from '@/components/lexicon/LangPages';
import { QuizPage } from '@/components/lexicon/PolyglotTools';

export default function Page() {
  return <Suspense><DictGate>{d => (
    <div className="lx-page">
      <PageHead dict={d} title="Quiz" lede="Practise the language’s vocabulary: multiple choice or flashcards, from the word to its meaning, the meaning to the word, or the word to its pronunciation." />
      <QuizPage dict={d} />
    </div>
  )}</DictGate></Suspense>;
}
