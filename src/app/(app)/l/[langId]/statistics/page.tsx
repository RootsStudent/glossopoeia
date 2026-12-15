'use client';
import { DictGate } from '@/components/lexicon/DictProvider';
import { StatisticsPage } from '@/components/lexicon/LangPages';

export default function Page() {
  return <DictGate>{d => <StatisticsPage dict={d} />}</DictGate>;
}
