import Link from 'next/link';

export const metadata = { title: 'Terms of use' };

export default function Terms() {
  return (
    <main className="min-h-screen">
      <header className="bg-header text-white">
        <div className="mx-auto flex h-14 max-w-3xl items-center px-5">
          <Link href="/" className="font-serif text-[1.15rem] font-bold">Glossopoeia</Link>
        </div>
      </header>
      <article className="mx-auto max-w-3xl space-y-5 px-5 py-10 leading-relaxed">
        <h1 className="h-serif text-xl">Terms of use</h1>
        <p className="text-muted">The short version: what you make is yours, be decent to other people, and keep your own copies of work that matters to you.</p>

        <h2 className="h-serif text-[15px]">Your work is yours</h2>
        <p>The languages, dictionaries, grammars, recordings and other material you create belong to you. You give Glossopoeia only the permission it needs to store your work, show it to you and to the people you share it with, and, if you publish it, to show it to anyone. You can unpublish, export or delete your work at any time.</p>

        <h2 className="h-serif text-[15px]">Copies of published work</h2>
        <p>When you make a project public, other people can read it and make their own copy to build on. A copy belongs to the person who made it; changing or deleting your original does not change their copy. If you do not want copies to exist, keep the project private or shared only with people you choose.</p>

        <h2 className="h-serif text-[15px]">What not to do</h2>
        <ul className="list-disc space-y-1 pl-6">
          <li>Upload material you do not have the right to share, or other people’s personal information without their consent.</li>
          <li>Publish anything unlawful, hateful or harassing, including in comments.</li>
          <li>Try to reach other people’s private projects, overload the service, or get around its limits.</li>
        </ul>
        <p>Projects or comments that break these rules may be unpublished or removed, and accounts used for them may be closed.</p>

        <h2 className="h-serif text-[15px]">The service</h2>
        <p>Glossopoeia is provided as it is. Every change to a dictionary entry is kept in its history and deleted projects stay in the Trash for 30 days, but no service can promise never to lose data: export work you care about now and then (each dictionary’s Export page, or a studio backup). Features may change as the service develops; anything removed will not take your data with it.</p>

        <h2 className="h-serif text-[15px]">Your account</h2>
        <p>Keep your password to yourself; you are responsible for what is done with your account. You can delete it at any time from <Link href="/settings" className="font-semibold text-accent">Account settings</Link>, which permanently removes your account and every project you own.</p>

        <h2 className="h-serif text-[15px]">Changes and contact</h2>
        <p>If these terms change, the new version is posted here with its date. How your data is handled is described in the <Link href="/privacy" className="font-semibold text-accent">privacy notice</Link>. Questions: <a href="https://github.com/RootsStudent/glossopoeia/issues" className="font-semibold text-accent" rel="noreferrer">open an issue on GitHub</a>.</p>
        <p className="text-muted">Last updated 16 December 2026.</p>
      </article>
    </main>
  );
}
