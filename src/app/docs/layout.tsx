import Link from 'next/link';
import { NAV, searchIndex } from '@/lib/docs';
import { DocsNav } from '@/components/docs/DocsNav';
import '../docs.css';

export const metadata = { title: { default: 'Documentation', template: '%s · Glossopoeia docs' } };

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="dc">
      <header className="dc-top">
        <Link href="/" className="dc-brand">Glossopoeia</Link>
        <Link href="/docs" className="dc-brand-sub">Documentation</Link>
        <span className="dc-sp" />
        <Link href="/explore" className="dc-toplink">Explore</Link>
        <Link href="/dashboard" className="dc-btn">Open the app</Link>
      </header>
      <div className="dc-body">
        <aside className="dc-side"><DocsNav nav={NAV} index={searchIndex()} /></aside>
        <main className="dc-main">{children}</main>
      </div>
    </div>
  );
}
