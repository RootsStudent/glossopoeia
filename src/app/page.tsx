import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

const FEATURES: [string, string][] = [
  ['Dictionary', 'Roots, compounds, reduplication and borrowings, with every word linked to the words built from it.'],
  ['Sound changes', 'Ordered rules with feature matrices, syllables, stages and dates that re-evolve the whole dictionary.'],
  ['Families', 'Split a language at any rule into daughters, follow every word through time, borrow between languages.'],
  ['Grammar', 'Written grammar, inflection tables as charts, glossed examples; print it or save the charts as images.'],
  ['Translate', 'Translate English with your dictionary and forms. Correct it and it learns your word order, and updates your grammar.'],
  ['Learn', 'Lessons built from your dictionary, with streaks and practice.'],
  ['Share and publish', 'Saved to your account, shared with editors and viewers, or published on Explore for anyone to find, favourite and copy.'],
];

export default async function Landing({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const { deleted } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) redirect('/dashboard');
  return (
    <main className="min-h-screen">
      <header className="bg-header text-white">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-5 py-4">
          <span className="h-serif text-[15px]">Glossarium</span>
          <Link href="/explore" className="ml-auto rounded-lg px-3 py-1.5 font-semibold hover:bg-white/10">Explore</Link>
          <Link href="/login" className="rounded-lg px-3 py-1.5 font-semibold hover:bg-white/10">Sign in</Link>
        </div>
      </header>
      {deleted && <p role="status" className="mx-auto mt-6 max-w-5xl px-5 text-muted">Your account and projects have been deleted.</p>}
      <section className="mx-auto max-w-5xl px-5 py-14">
        <h1 className="h-serif max-w-3xl text-[44px] leading-[1.1] sm:text-[56px]">Build a language. Then give it a history.</h1>
        <p className="mt-5 max-w-2xl text-lg text-muted">
          A studio for constructed languages: invent a proto-language, evolve it through centuries of sound changes into a family of daughters, and document every word, form and rule along the way.
        </p>
        <div className="card mt-8 max-w-2xl px-5 py-4">
          <p className="flex flex-wrap items-baseline gap-x-3"><span className="h-serif text-3xl">fuoco</span><span className="ling text-xl text-muted">[ˈfwɔko]</span><span className="badge">noun</span></p>
          <p className="mt-1 text-lg">fire</p>
          <p className="mt-1"><span className="recon text-lg">focu</span> <span className="text-muted">Vulgar Latin, from Latin *focus* ‘hearth’</span></p>
        </div>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/signup" className="btn-primary px-6">Create a free account</Link>
          <Link href="/explore" className="btn-outline px-6">Explore published conlangs</Link>
          <Link href="/login" className="btn-outline px-6">Sign in</Link>
        </div>
      </section>
      <section className="mx-auto grid max-w-5xl gap-4 px-5 pb-16 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(([t, d]) => (
          <div key={t} className="card p-5"><p className="h-serif text-xl">{t}</p><p className="mt-1 text-muted">{d}</p></div>
        ))}
      </section>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-5xl flex-wrap gap-4 px-5 py-6 text-sm text-muted">
          <span>Glossarium</span>
          <Link href="/privacy" className="hover:text-accent">Privacy</Link>
        </div>
      </footer>
    </main>
  );
}
