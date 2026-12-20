import Link from 'next/link';
import './workspace.css';
import './drive.css';

export default function NotFound() {
  return (
    <main className="au">
      <div className="au-card center">
        <span className="au-glyph" aria-hidden>*∅</span>
        <h1>Page not found</h1>
        <p className="au-lede">This page doesn’t exist, or you don’t have access to it.</p>
        <div className="au-acts center"><Link href="/dashboard" className="w-btn primary">Go to Home</Link></div>
      </div>
    </main>
  );
}
