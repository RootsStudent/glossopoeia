'use client';
import { DictGate } from '@/components/lexicon/DictProvider';
import { TagsPage } from '@/components/lexicon/LangPages';

export default function Page() {
  return <DictGate>{d => <TagsPage dict={d} />}</DictGate>;
}
