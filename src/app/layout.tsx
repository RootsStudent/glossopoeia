import type { Metadata } from 'next';
import { Gentium_Book_Plus } from 'next/font/google';
import './globals.css';
import './ui.css';

const ling = Gentium_Book_Plus({ subsets: ['latin', 'latin-ext', 'greek', 'cyrillic'], weight: ['400', '700'], variable: '--font-ling' });

export const metadata: Metadata = {
  title: { default: 'Glossopoeia', template: '%s · Glossopoeia' },
  description: 'A studio for constructed languages and their histories.',
};

// Applies the saved theme before paint to avoid a flash.
const themeScript = `try{var t=localStorage.getItem('theme')||'system';var d=t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d)}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={ling.variable}>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
