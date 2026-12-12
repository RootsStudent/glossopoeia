import Link from 'next/link';

// What the software does, stated plainly. No claims beyond what the studio actually provides.
const MODULES: [string, string][] = [
  ['Lexicon', 'A sortable, filterable data grid of entries with roots, compounds and borrowings. Every entry links to its etymology, its derivation, its paradigm and the grammar sections that cite it.'],
  ['Phonology', 'Phoneme inventories laid out as consonant and vowel charts, natural classes, syllable structure, stress and orthography.'],
  ['Sound changes', 'Ordered rewrite rules with environments, feature classes and dated stages. Rules are tested against the whole lexicon, with per-rule counts and a before/after diff, before anything is applied.'],
  ['Grammar', 'Sectioned reference grammar with inflection tables, interlinear glossed examples and links from the text into the lexicon.'],
  ['Language families', 'Daughter languages split at any rule; borrowing between languages at a given date; each word traced from proto-form to reflex.'],
  ['Projects', 'Folders, starring, trash and version history. Projects are saved to your account and can be shared with editors or viewers, or published.'],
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
        </div>
      </footer>
    </main>
  );
}
