import Link from 'next/link';
import { Icon } from '@/components/icons';
import { requireUser } from '@/lib/supabase/server';
import { loadLibrary } from '@/lib/library';
import { studioUrl } from '@/lib/studio';

export const metadata = { title: 'Help and support' };

const KEYS: [string, string][] = [
  ['/ or Ctrl K', 'Search'],
  ['Ctrl S', 'Save the entry, grammar document or sound changes you are editing'],
  ['Ctrl \\', 'Fold or unfold the sidebar'],
  ['Ctrl A', 'Select every entry shown in the dictionary table'],
  ['Ctrl Enter', 'Send a comment or save a note'],
  ['1 – 4, Enter', 'Answer and go on in a quiz'],
  ['Esc', 'Close a menu or dialog'],
];

const TOOLS: [string, string][] = [
  ['Dictionary', 'Every entry of the language as a table or cards: search, filter, sort, choose columns, and select entries to tag or edit them together. Open an entry to edit its meanings, pronunciations, examples, grammar, morphology, etymology and relationships.'],
  ['Word classes and tags', 'Added in each entry: choose a class or tag, or make a new one right there.'],
  ['Word generator', 'New words built from the language’s sounds and syllable shapes, never repeating a word already in the dictionary.'],
  ['Pronunciation', 'The sound inventory on IPA charts, syllable structure and stress, spelling rules that write IPA from a headword, and the alphabetical order the dictionary is sorted in.'],
  ['Morphology', 'Roots and affixes, and inflection tables: dimensions such as number and case, and rules that build each form. Every entry then shows its full table, and any form can be corrected by hand.'],
  ['Sound changes', 'The changes from a source language to this one, one per line, tried on any word step by step. Derive then creates or updates this language’s inherited words, each with its earlier forms.'],
  ['Grammar', 'The reference grammar as documents with tables and glossed examples.'],
  ['Statistics, lexical analysis and quiz', 'Counts and charts, word shapes and frequencies, homophones and the basic-vocabulary check, and vocabulary practice.'],
  ['Import and export', 'Bring entries in from a spreadsheet or file (you see every row first), and take the dictionary out as CSV, Excel or JSON.'],
];

const NOTATION: [string, string][] = [
  ['p > b / V_V', 'p becomes b between vowels (V is the built-in class of vowels)'],
  ['[-voice] > [+voice] / V_V', 'features: every voiceless sound between vowels becomes voiced, keeping the rest'],
  ['e > 0 / _#', '0 is nothing, # the edge of the word: a final e is lost'],
  ['0 > e / #_sC', '0 before the arrow inserts'],
  ['{p t k} > {b d g}', 'lists pair up in order'],
  ['a > e / _(C)i', '(C) is optional; … is anything in between'],
  ['s > h / V_V unless _i', 'exceptions after unless; several environments separated by commas'],
  ['class Front = [+syllabic, +front]', 'a natural class of your own; let NAME = … for any value'],
  ['func lenite(%c):', 'a reusable rule with parameters, its rules indented below; call it with lenite(p)'],
  ['== Old period ==', 'a section: run it alone, and derived words keep their form here'],
];

export default async function Help() {
  const { supabase, user } = await requireUser();
  const lib = await loadLibrary(supabase, user.id);
  const latest = [...lib.projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  return (
    <div className="d-page narrow d-help">
      <header className="d-pagehead"><div><h1>Help and support</h1><p>A quick reference: how Glossopoeia is organised, what each tool does, and where your work is kept.</p></div></header>

      <Link href="/docs" className="d-help-docs"><Icon name="docs" /><span><b>Read the full documentation</b>Step-by-step guides to every tool, the complete sound-change notation, shortcuts, questions and answers, and a glossary.</span></Link>

      <section className="d-sec" aria-labelledby="h-org"><h2 id="h-org">How it is organised</h2>
        <dl className="d-deflist">
          <div><dt>Home</dt><dd>The way in: the languages you opened last, your starred items and recent work. <Link href="/languages">My languages</Link>, <Link href="/projects">Projects</Link>, Shared with me, Recent, Starred and Trash are in the sidebar.</dd></div>
          <div><dt>Languages</dt><dd>Each language has its own dictionary and tools. A language can stand alone or belong to a project; <Link href="/languages">My languages</Link> lists them, with a menu on each (⋮ or right-click) to rename, copy, star, move, archive or delete.</dd></div>
          <div><dt>Language tools</dt><dd>Opening a language turns the sidebar into its workspace: its tools, all working on that language. Home, at the top, takes you back.</dd></div>
          <div><dt>Notes</dt><dd>Private notes live in the <Link href="/research">Research notes</Link>. A note can be linked to a language.</dd></div>
        </dl>
      </section>

      <section className="d-sec" aria-labelledby="h-tools"><h2 id="h-tools">The language tools</h2>
        <dl className="d-deflist">{TOOLS.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
      </section>

      <section className="d-sec" aria-labelledby="h-sc"><h2 id="h-sc">Writing sound changes</h2>
        <p>Changes are written one per line and apply from top to bottom. The Sound changes page has an editor with completion, references for features, IPA and diacritics, and example sets. See the <Link href="/docs/sound-changes">sound changes guide</Link> for every detail.</p>
        <table className="d-table keys"><tbody>{NOTATION.map(([k, v]) => <tr key={k}><td><code>{k}</code></td><td>{v}</td></tr>)}</tbody></table>
      </section>

      <section className="d-sec" aria-labelledby="h-data"><h2 id="h-data">Your work is kept safe</h2>
        <ul className="d-bullets">
          <li>Every saved change to an entry is kept in its history, and any earlier version can be restored from the entry.</li>
          <li>Deleted entries can be brought back from <b>Language settings → Deleted entries</b>.</li>
          <li>Earlier versions of a project can be restored from its menu, under <b>Version history</b>.</li>
          <li><b>Archive</b> takes a project or language out of the way without changing it. <b>Trash</b> keeps a deleted one for 30 days.</li>
          <li>Any dictionary can be exported (Export, in the sidebar) as a file you keep. More in <Link href="/docs/history-and-safety">History, trash and backups</Link>.</li>
        </ul>
      </section>

      <section className="d-sec" aria-labelledby="h-keys"><h2 id="h-keys">Keyboard</h2>
        <p><Link href="/docs/shortcuts">All keyboard shortcuts</Link></p>
        <table className="d-table keys"><tbody>{KEYS.map(([k, v]) => <tr key={k}><td><kbd>{k}</kbd></td><td>{v}</td></tr>)}</tbody></table>
      </section>

      <section className="d-sec" aria-labelledby="h-more"><h2 id="h-more">More help</h2>
        <ul className="d-bullets">
          <li>Projects made in the studio have their own reference guide to its notation, stages, families and tables{latest ? <>: <a href={studioUrl(latest.id) + '#/guide'}>open the studio guide</a></> : ' (open any project, then Guide at the bottom of its sidebar)'}.</li>
          <li>To try every tool on a small language, choose Create, then From an example, and open Examplish.</li>
        </ul>
      </section>
    </div>
  );
}
