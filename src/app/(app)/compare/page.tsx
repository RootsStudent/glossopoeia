'use client';
import { Suspense } from 'react';
import { ComparePage } from '@/components/lexicon/Compare';
import '../../lexicon.css';

export default function Page() {
  return <Suspense><ComparePage /></Suspense>;
}
