import Link from 'next/link';

// What the software does, stated plainly. No claims beyond what the studio actually provides.
const MODULES: [string, string][] = [
  ['Lexicon', 'A dictionary for each language: a sortable, filterable grid or cards, senses, pronunciations with recordings, examples, tags, word classes, custom fields, collections and a full edit history.'],
  ['Phonology', 'Sound inventories on IPA consonant and vowel charts, syllable structure, spelling rules that write the IPA for you, and your own alphabetical order.'],
  ['Sound changes', 'A phonological rule editor: IPA, distinctive features, natural classes, environments and reusable functions, with errors marked as you type. Test rules on any word step by step, then derive a daughter language’s words.'],
  ['Morphology', 'Roots and affixes, entries segmented into morphemes, and declension and conjugation tables that fill in every form of every entry.'],
  ['Grammar', 'A reference grammar in sections, with tables, interlinear glossed examples and links into the dictionary.'],
  ['Etymology and families', 'Parent and daughter languages, borrowings and cognates; each word traced from its proto-form through every stage.'],
  ['Analysis', 'Statistics, word shapes, sound and letter frequencies, homophones, a basic-vocabulary check, comparison between languages, a word generator and a vocabulary quiz.'],
  ['Import and export', 'CSV, TSV, Excel and JSON in both directions, with a preview of every row before anything is saved.'],
  ['Projects and sharing', 'Folders, starring, trash and version history. Work is saved to your account, shared with editors or viewers, or published for anyone to read.'],
];

const DERIVATION: [string, string, string][] = [
  ['Vulgar Latin', '*ˈfɔku', ''],
  ['ɔ → wɔ / ˈ_ σ]', 'ˈfwɔku', 'diphthongisation in stressed open syllables'],
  ['u → o / _#', 'ˈfwɔko', 'final high vowels lowered'],
  ['Italian', 'fuoco', 'wɔ is written uo'],
];

export function Landing({ deleted }: { deleted?: boolean }) {
  return (
    <main className="lp">
      <header className="lp-top">
        <div className="lp-in">
          <Link href="/" className="lp-brand"><span className="lp-mark" aria-hidden>γ</span>Glossopoeia</Link>
          <nav className="lp-nav">
            <Link href="/explore">Published work</Link>
            <Link href="/login">Sign in</Link>
            <Link href="/signup" className="lp-btn primary sm">Create account</Link>
          </nav>
        </div>
      </header>
      {deleted && <p role="status" className="lp-in lp-status">Your account and projects have been deleted.</p>}
      <section className="lp-in lp-hero">
        <div>
          <p className="lp-eyebrow">Software for language construction and historical linguistics</p>
          <h1>Lexicon, phonology, sound change and grammar in one workspace.</h1>
          <p className="lp-lede">
            Glossopoeia is a workbench for designing languages and modelling their history: keep a lexicon,
            define a phonology, run ordered sound changes over every entry, split languages into families
            and write the reference grammar, with each part linked to the others.
          </p>
          <div className="lp-cta">
            <Link href="/signup" className="lp-btn primary">Create an account</Link>
            <Link href="/login" className="lp-btn">Sign in</Link>
            <Link href="/explore" className="lp-link">Browse published languages →</Link>
          </div>
        </div>
        <figure className="lp-spec" aria-label="Example derivation">
          <figcaption><span>Derivation</span><span className="lp-dim">Latin to Italian example project</span></figcaption>
          <div className="lp-entry">
            <span className="lp-hw">fuoco</span><span className="lp-ipa">[ˈfwɔko]</span><span className="lp-pos">n. m.</span>
            <span className="lp-gl">‘fire’</span>
          </div>
          <table>
            <thead><tr><th>Stage / rule</th><th>Form</th><th>Note</th></tr></thead>
            <tbody>
              {DERIVATION.map(([r, f, n], i) => (
                <tr key={i} className={i === 0 || i === DERIVATION.length - 1 ? 'lp-end' : ''}>
                  <td className={i === 0 || i === DERIVATION.length - 1 ? '' : 'lp-rule'}>{r}</td>
                  <td className="lp-form">{f}</td>
                  <td className="lp-dim">{n}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </figure>
      </section>
      <section className="lp-in lp-mods">
        <h2>Modules</h2>
        <dl>
          {MODULES.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}
        </dl>
      </section>
      <footer className="lp-foot">
        <div className="lp-in">
          <span>Glossopoeia</span>
          <Link href="/explore">Published work</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/docs">Documentation</Link>
        </div>
      </footer>
    </main>
  );
}
