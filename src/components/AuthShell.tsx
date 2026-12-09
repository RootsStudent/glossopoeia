import Link from 'next/link';

export function AuthShell({ title, children, error, notice }: { title: string; children: React.ReactNode; error?: string; notice?: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm fade-in">
        <Link href="/" className="eyebrow">Glossopoeia</Link>
        <h1 className="mb-6 mt-2 font-display text-3xl">{title}</h1>
        {error && <p role="alert" className="mb-4 rounded-md border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger">{error}</p>}
        {notice && <p className="mb-4 rounded-md border border-accent/30 bg-accent/5 px-3 py-2 text-sm text-accent">{notice}</p>}
        {children}
      </div>
    </main>
  );
}
