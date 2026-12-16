import Link from 'next/link';

export const metadata = { title: 'Privacy' };

export default function Privacy() {
  return (
    <main className="min-h-screen">
      <header className="bg-header text-white">
        <div className="mx-auto flex h-14 max-w-3xl items-center px-5">
          <Link href="/" className="font-serif text-[1.15rem] font-bold">Glossopoeia</Link>
        </div>
      </header>
      <article className="mx-auto max-w-3xl space-y-5 px-5 py-10 leading-relaxed">
        <h1 className="h-serif text-xl">Privacy</h1>
        <p className="text-muted">The short version: your languages are yours. Nothing is sold, there are no ads, and there is no tracking.</p>

        <h2 className="h-serif text-[15px]">What is stored</h2>
        <ul className="list-disc space-y-1 pl-6">
          <li><b>Your account:</b> your email address and a securely hashed password.</li>
          <li><b>Your profile:</b> the display name, username, bio and picture you choose to add.</li>
          <li><b>Your projects and dictionaries:</b> everything you create: languages, entries, sound changes, grammar, notes, lessons, and the change history that lets you restore earlier versions.</li>
          <li><b>Recordings:</b> pronunciation recordings you upload, in private storage that only people who can open the language can play.</li>
          <li><b>Comments:</b> what you write in an entry’s discussion, visible to everyone who can open that language.</li>
          <li><b>Your settings:</b> preferences such as your daily goal.</li>
        </ul>

        <h2 className="h-serif text-[15px]">Where it is kept</h2>
        <p>Accounts and projects are stored with Supabase, and the site is served by Vercel. On your own device, the studio keeps an offline copy of the projects you open, and your browser remembers your sign-in and your light or dark setting.</p>

        <h2 className="h-serif text-[15px]">Who can see it</h2>
        <p>Projects and languages are private until you share them. You choose who can view or edit each project, and you can turn on a share link or make a project public from its sharing page. A dictionary you <b>publish</b> (Language settings → Sharing) can be read by anyone, without an account, until you unpublish it; recordings, comments, history and private notes are never part of a published dictionary. Turning sharing off takes effect straight away. People you share with see your display name, not your email address.</p>

        <h2 className="h-serif text-[15px]">Cookies</h2>
        <p>The only cookies are the ones that keep you signed in. There are no advertising or analytics cookies.</p>

        <h2 className="h-serif text-[15px]">Keeping and deleting your data</h2>
        <p>You can export any dictionary at any time from its Export page (CSV, Excel or JSON), and any studio project from the studio (Settings and data, then Export a backup). To delete everything, open <Link href="/settings" className="font-semibold text-accent">Account settings</Link> and use Delete account: your account, profile and every project you own are removed permanently.</p>
        <p className="text-muted">See also the <Link href="/terms" className="font-semibold text-accent">terms of use</Link>.</p>
      </article>
    </main>
  );
}
