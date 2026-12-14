import Link from 'next/link';
import { requireUser } from '@/lib/supabase/server';
import { loadLibrary } from '@/lib/library';
import { studioUrl } from '@/lib/studio';

export const metadata = { title: 'Help and support' };

const KEYS: [string, string][] = [
  ['/ or Ctrl K', 'Search (in the studio: search and jump to anything)'],
  ['Ctrl \\', 'Fold or unfold the sidebar'],
  ['Ctrl Z, Ctrl Shift Z', 'Undo and redo in the studio'],
  ['Ctrl Enter', 'Save a note'],
  ['Esc', 'Close a menu or dialog'],
];

export default async function Help() {
  const { supabase, user } = await requireUser();
  const lib = await loadLibrary(supabase, user.id);
  const latest = [...lib.projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  return (
    <div className="d-page narrow d-help">
      <header className="d-pagehead"><div><h1>Help and support</h1><p>How Glossopoeia is organised, where your work is kept, and where to get help.</p></div></header>

      <section className="d-sec" aria-labelledby="h-org"><h2 id="h-org">How it is organised</h2>
        <dl className="d-deflist">
          <div><dt>Projects</dt><dd>A project holds one language or a whole family. Organise projects in folders under <Link href="/projects">All projects</Link>; mark favorites with the star.</dd></div>
          <div><dt>Languages</dt><dd>Each language has its own lexicon, phonology, sound changes, grammar and lessons. <Link href="/languages">My languages</Link> lists all of them.</dd></div>
          <div><dt>Language tools</dt><dd>The tools in the sidebar open inside one language, in the studio. Pick a language, or let the tool open in the one you edited last.</dd></div>
          <div><dt>Notes</dt><dd>Private notes live in the <Link href="/research">Research Library</Link> and on Home. A note can be linked to a language.</dd></div>
        </dl>
      </section>

      <section className="d-sec" aria-labelledby="h-data"><h2 id="h-data">Your work is kept safe</h2>
        <ul className="d-bullets">
          <li>Everything saves as you work, and keeps working offline: changes sync when you are back online.</li>
          <li>Earlier versions of a project can be restored from its menu, under <b>Version history</b>.</li>
          <li><b>Archive</b> takes a project out of the way without changing it. <b>Trash</b> keeps a deleted project for 30 days.</li>
          <li>Any project can be exported from the studio (Import and export) as a file you keep.</li>
        </ul>
      </section>

      <section className="d-sec" aria-labelledby="h-keys"><h2 id="h-keys">Keyboard</h2>
        <table className="d-table keys"><tbody>{KEYS.map(([k, v]) => <tr key={k}><td><kbd>{k}</kbd></td><td>{v}</td></tr>)}</tbody></table>
      </section>

      <section className="d-sec" aria-labelledby="h-more"><h2 id="h-more">More help</h2>
        <ul className="d-bullets">
          <li>The studio has a full reference guide to the rule notation, stages, families, grammar and forms tables{latest ? <>: <a href={studioUrl(latest.id) + '#/guide'}>open the guide</a></> : ' (open any project, then Guide at the bottom of its sidebar)'}.</li>
          <li>To try every tool on a small language, copy the Examplish starter from Home.</li>
          <li>Problems and requests: <a href="https://github.com/RootsStudent/glossopoeia/issues" rel="noreferrer">open an issue on GitHub</a>.</li>
        </ul>
      </section>
    </div>
  );
}
