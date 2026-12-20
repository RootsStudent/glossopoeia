'use client';
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="dv-start" role="alert">
      <div className="dv-start-art" aria-hidden><span>!</span></div>
      <h2>Something went wrong</h2>
      <p>{error.message || 'An unexpected error occurred.'} Your saved work is safe.</p>
      <div className="dv-start-acts"><button type="button" className="w-btn primary" onClick={reset}>Try again</button><a href="/dashboard" className="w-btn">Go to Home</a></div>
    </div>
  );
}
