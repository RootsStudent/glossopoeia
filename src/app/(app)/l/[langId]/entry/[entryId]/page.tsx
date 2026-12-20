'use client';
import { use } from 'react';
import { DictGate } from '@/components/lexicon/DictProvider';
import { EntryEditor } from '@/components/lexicon/EntryEditor';
import { QuickAdd } from '@/components/lexicon/QuickAdd';

export default function EntryPage({ params }: { params: Promise<{ entryId: string }> }) {
  const { entryId } = use(params);
  // a new entry starts in the quick form; the editor opens once it exists
  return <DictGate>{d => entryId === 'new' ? <QuickAdd dict={d} page /> : <EntryEditor key={entryId} dict={d} entryId={entryId} />}</DictGate>;
}
