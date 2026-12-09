import Link from 'next/link';
export default function NotFound() {
  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-center">
      <p className="ling text-5xl text-muted">*∅</p>
      <h1 className="font-display text-3xl">Not found</h1>
      <p className="text-muted">This page doesn&rsquo;t exist, or you don&rsquo;t have access to it.</p>
      <Link href="/dashboard" className="btn-outline">Back to dashboard</Link>
    </main>
  );
}
