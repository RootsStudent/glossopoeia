import Link from 'next/link';
import '@/app/workspace.css';
import '@/app/drive.css';

/* Sign-in, sign-up and password pages: one quiet card in the middle of the page. */
export function AuthShell({ title, lede, children, error, notice, foot }: { title: string; lede?: string; children: React.ReactNode; error?: string; notice?: string; foot?: React.ReactNode }) {
  return (
    <main className="au">
      <div className="au-card">
        <Link href="/" className="au-brand"><span className="w-logo" aria-hidden>γ</span>Glossopoeia</Link>
        <h1>{title}</h1>
        {lede && <p className="au-lede">{lede}</p>}
        {error && <p role="alert" className="w-alert">{error}</p>}
        {notice && <p role="status" className="st-ok">{notice}</p>}
        {children}
      </div>
      {foot && <p className="au-foot">{foot}</p>}
    </main>
  );
}
