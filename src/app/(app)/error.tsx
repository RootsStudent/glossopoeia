'use client';
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <h1 className="font-display text-3xl">Something went wrong</h1>
      <p className="mt-2 text-muted">{error.message || 'An unexpected error occurred.'} Your saved work is safe.</p>
      <button className="btn-primary mt-6" onClick={reset}>Try again</button>
    </div>
  );
}
