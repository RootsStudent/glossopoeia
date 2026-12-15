'use client';
import { use } from 'react';
import { DictGate } from '@/components/lexicon/DictProvider';
import { EntryEditor } from '@/components/lexicon/EntryEditor';

export default function EntryPage({ params }: { params: Promise<{ entryId: string }> }) {
  const { entryId } = use(params);
  return <DictGate>{d => <EntryEditor key={entryId} dict={d} entryId={entryId} />}</DictGate>;
}
