'use client';
import { DictGate } from '@/components/lexicon/DictProvider';
import { SettingsPage } from '@/components/lexicon/LangPages';

export default function Page() {
  return <DictGate>{d => <SettingsPage dict={d} />}</DictGate>;
}
