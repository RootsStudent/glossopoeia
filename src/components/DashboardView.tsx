import Link from 'next/link';
import { timeAgo } from '@/lib/format';
import { studioUrl } from '@/lib/studio';
import { tileColor, tileGradient, tileLetter } from '@/lib/tile';
import { ProjectActions } from './ProjectActions';
import { ExploreCard, type ExploreRow } from './ExploreCard';

export interface DashProject {
  id: string; name: string; description: string | null; owner_id: string; folder_id: string | null; visibility: string; updated_at: string;
  languages: string[]; words: number;
}
type Action = (form: FormData) => void | Promise<void>;
export interface DashProps {
  userId: string; name: string | null; error?: string;
  folders: { id: string; name: string; count: number }[];
  openFolder: { id: string; name: string } | null;
  mine: DashProject[]; shared: DashProject[]; favorites: ExploreRow[];
  totals: { projects: number; languages: number; words: number; published: number; favourites: number };
  view: 'grid' | 'list'; sort: 'recent' | 'name'; q: string;
  actions: { createFolder: Action; renameFolder: Action; removeFolder: Action; joinByLink: Action; freshExampleCopy: Action };
}

/* a playful measure of how big your lexicon is: each level needs a few more words than the last */
export function lexiconLevel(words: number) {
  let lv = 1, need = 25, base = 0;
  while (words >= base + need) { base += need; lv++; need = Math.round(need * 1.5); }
  return { lv, pct: Math.round(((words - base) / need) * 100), toNext: base + need - words };
}
const AWARDS = (t: DashProps['totals']) => [
  { k: '✦', t: 'First conlang', on: t.projects >= 1 },
  { k: '✎', t: '100 words', on: t.words >= 100 },
  { k: '❦', t: '1,000 words', on: t.words >= 1000 },
  { k: '⚘', t: 'Family of 3', on: t.languages >= 3 },
  { k: '✺', t: 'Published', on: t.published >= 1 },
  { k: '♥', t: 'Collector', on: t.favourites >= 1 },
];
function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

export function DashboardView(p: DashProps) {
  const lvl = lexiconLevel(p.totals.words);
  const recent = [...p.mine, ...p.shared].sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0];
  const href = (o: Record<string, string | undefined>) => {
    const u = new URLSearchParams();
    const all: Record<string, string | undefined> = { folder: p.openFolder?.id, q: p.q || undefined, view: p.view === 'grid' ? undefined : p.view, sort: p.sort === 'recent' ? undefined : p.sort, ...o };
    Object.entries(all).forEach(([k, v]) => { if (v) u.set(k, v); });
    const s = u.toString(); return '/dashboard' + (s ? '?' + s : '');
  };
  const cards = (list: DashProject[], own: boolean) =>
    p.view === 'list' ? (
      <ul className="x-list">
        {list.map(pr => (
          <li key={pr.id}>
            <span className="x-tile sm" style={{ background: tileColor(pr.id) }} aria-hidden>{tileLetter(pr.name)}</span>
            <Link href={studioUrl(pr.id)} className="name">{pr.name}</Link>
            <span className="meta wide">{pr.languages.length} {pr.languages.length === 1 ? 'language' : 'languages'}</span>
            <span className="meta">{pr.words.toLocaleString()} words</span>
            <span className="meta wide">{timeAgo(pr.updated_at)}</span>
            {pr.visibility === 'public' && <span className="x-badge pub">published</span>}
            {!own && <span className="x-badge shared">shared</span>}
          </li>
        ))}
      </ul>
    ) : (
      <ul className="x-grid">{list.map(pr => <ProjectCard key={pr.id} pr={pr} own={own} folders={p.folders} />)}</ul>
    );

  return (
    <div className="fade-in">
      {!p.openFolder && !p.q && (
        <section className="x-hero" aria-label="Your progress">
          <h1>{greeting()}{p.name ? `, ${p.name}` : ''}</h1>
          <p>{p.totals.projects ? `You're building ${p.totals.projects} ${p.totals.projects === 1 ? 'conlang' : 'conlangs'}.` : 'Ready to make a language?'}</p>
          <div className="x-level">
            <span className="lv">Lexicon level {lvl.lv}</span>
            <span className="bar"><i style={{ width: `${lvl.pct}%` }} /></span>
            <small>{lvl.toNext.toLocaleString()} words to level {lvl.lv + 1}</small>
          </div>
          <div className="x-stats">
            <div className="x-stat"><b>{p.totals.projects}</b><span>conlangs</span></div>
            <div className="x-stat"><b>{p.totals.languages}</b><span>languages</span></div>
            <div className="x-stat"><b>{p.totals.words.toLocaleString()}</b><span>words</span></div>
            <div className="x-stat"><b>{p.totals.published}</b><span>published</span></div>
          </div>
          <div className="x-badges" aria-label="Achievements">
            {AWARDS(p.totals).map(a => <span key={a.t} className={`x-award${a.on ? '' : ' locked'}`} title={a.on ? 'Earned' : 'Not yet'}><i aria-hidden>{a.on ? a.k : '?'}</i>{a.t}</span>)}
          </div>
        </section>
      )}
      {p.error && <p role="alert" className="x-alert" style={{ marginTop: 16 }}>{p.error}</p>}

      {!p.openFolder && !p.q && recent && (
        <Link href={studioUrl(recent.id)} className="x-card x-continue">
          <span className="x-tile lg" style={{ background: tileColor(recent.id) }} aria-hidden>{tileLetter(recent.name)}</span>
          <span style={{ minWidth: 0 }}>
            <span className="x-eyebrow">Pick up where you left off</span>
            <b>{recent.name}</b>
            <span className="x-muted" style={{ fontSize: 14 }}>{recent.words.toLocaleString()} words · edited {timeAgo(recent.updated_at)}</span>
          </span>
          <span className="x-btn x-btn-primary">Open</span>
        </Link>
      )}

      {p.openFolder ? (
        <section className="x-section">
          <div className="x-row-between">
            <nav aria-label="Breadcrumb" className="x-tools">
              <Link href="/dashboard" className="x-link">My conlangs</Link><span className="x-muted">/</span>
              <b className="x-h2">{p.openFolder.name}</b>
            </nav>
            <Tools href={href} view={p.view} sort={p.sort} />
          </div>
          {p.mine.length ? cards(p.mine, true) : <div className="x-card x-empty"><b>This folder is empty</b><span className="x-muted">Use Edit on a conlang to move it here.</span></div>}
          <details className="x-card" style={{ marginTop: 16, padding: '14px 18px' }}>
            <summary className="x-link" style={{ cursor: 'pointer' }}>Folder settings</summary>
            <form action={p.actions.renameFolder} className="x-inline">
              <input type="hidden" name="id" value={p.openFolder.id} />
              <input name="name" defaultValue={p.openFolder.name} aria-label="Folder name" className="x-input" required maxLength={120} />
              <button className="x-btn">Rename</button>
            </form>
            <form action={p.actions.removeFolder} className="x-inline">
              <input type="hidden" name="id" value={p.openFolder.id} />
              <button className="x-btn x-btn-danger">Delete folder</button>
              <span className="x-muted" style={{ fontSize: 13.5, alignSelf: 'center' }}>The conlangs inside are kept.</span>
            </form>
          </details>
        </section>
      ) : (
        <>
          {!p.q && (
            <section className="x-section" aria-label="Folders">
              <div className="x-row-between"><h2 className="x-h2">Folders</h2></div>
              <div className="x-folders">
                {p.folders.map(f => (
                  <Link key={f.id} href={`/dashboard?folder=${f.id}`} className="x-folder">
                    <svg viewBox="0 0 24 24" aria-hidden className="x-icon"><path d="M3.5 6.5A1.5 1.5 0 0 1 5 5h4.3l2 2.2H19a1.5 1.5 0 0 1 1.5 1.5v9.8A1.5 1.5 0 0 1 19 20H5a1.5 1.5 0 0 1-1.5-1.5z" /></svg>
                    <span className="x-txt" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</span><small>{f.count}</small>
                  </Link>
                ))}
                <details className="x-folder" style={{ display: 'block' }}>
                  <summary style={{ cursor: 'pointer', listStyle: 'none', color: 'var(--x-primary)' }}>＋ New folder</summary>
                  <form action={p.actions.createFolder} className="x-inline">
                    <input name="name" placeholder="Folder name" aria-label="Folder name" className="x-input" required maxLength={120} />
                    <button className="x-btn x-btn-primary x-btn-sm">Create</button>
                  </form>
                </details>
              </div>
            </section>
          )}
          <section className="x-section">
            <div className="x-row-between">
              <h2 className="x-h2">{p.q ? `Results for “${p.q}”` : p.folders.length ? 'Not in a folder' : 'My conlangs'}</h2>
              <Tools href={href} view={p.view} sort={p.sort} />
            </div>
            {p.mine.length ? cards(p.mine, true) : (
              <div className="x-card x-empty">
                <b>{p.q ? 'Nothing matches' : p.totals.projects ? 'Everything is in folders' : 'Make your first conlang'}</b>
                <p className="x-muted" style={{ margin: '0 0 14px' }}>{p.q ? 'Try a language name or another word.' : p.totals.projects ? 'Open a folder above.' : 'Name it, then start adding words. The Latin to Italian example shows everything working.'}</p>
                {!p.q && !p.totals.projects && <Link href="/projects/new" className="x-btn x-btn-primary">New conlang</Link>}
              </div>
            )}
          </section>
        </>
      )}

      {p.shared.length > 0 && (
        <section className="x-section">
          <div className="x-row-between"><h2 className="x-h2">Shared with me</h2></div>
          {cards(p.shared, false)}
        </section>
      )}

      {!p.openFolder && !p.q && (
        <section className="x-section">
          <div className="x-row-between"><h2 className="x-h2">Favourites</h2><Link href="/explore" className="x-link">Explore conlangs →</Link></div>
          {p.favorites.length
            ? <ul className="x-grid">{p.favorites.map(f => <ExploreCard key={f.id} p={f} signedIn avatarUrl={null} />)}</ul>
            : <p className="x-muted">Tap the heart on a conlang in Explore to keep it here.</p>}
        </section>
      )}

      {!p.openFolder && !p.q && (
        <section className="x-more">
          <form action={p.actions.joinByLink} className="x-card">
            <h3>Join a shared conlang</h3>
            <p className="x-muted" style={{ margin: 0, fontSize: 14 }}>Paste a share or invitation link someone sent you.</p>
            <div className="x-inline"><input name="token" className="x-input" placeholder="Share or invitation link" aria-label="Share or invitation link" required /><button className="x-btn">Join</button></div>
          </form>
          <form action={p.actions.freshExampleCopy} className="x-card">
            <h3>Latin to Italian, the example</h3>
            <p className="x-muted" style={{ margin: 0, fontSize: 14 }}>2,000 words evolving from Vulgar Latin through real sound changes, with grammar and lessons. A fresh copy is yours alone.</p>
            <div className="x-inline"><button className="x-btn">Get a fresh copy</button></div>
          </form>
        </section>
      )}
    </div>
  );
}

function Tools({ href, view, sort }: { href: (o: Record<string, string | undefined>) => string; view: 'grid' | 'list'; sort: 'recent' | 'name' }) {
  return (
    <div className="x-tools">
      <span className="x-seg" role="group" aria-label="Sort">
        <a href={href({ sort: undefined })} aria-current={sort === 'recent' ? 'page' : undefined}>Recent</a>
        <a href={href({ sort: 'name' })} aria-current={sort === 'name' ? 'page' : undefined}>A–Z</a>
      </span>
      <span className="x-seg" role="group" aria-label="Layout">
        <a href={href({ view: undefined })} aria-current={view === 'grid' ? 'page' : undefined} aria-label="Cards" title="Cards">▦</a>
        <a href={href({ view: 'list' })} aria-current={view === 'list' ? 'page' : undefined} aria-label="List" title="List">☰</a>
      </span>
    </div>
  );
}

function ProjectCard({ pr, own, folders }: { pr: DashProject; own: boolean; folders: { id: string; name: string }[] }) {
  const letters = pr.languages.length ? pr.languages.map(l => tileLetter(l)).join('') : tileLetter(pr.name);
  return (
    <li className="x-pcard">
      <div className="top" style={{ background: tileGradient(pr.id) }}>
        <span className="glyphs" aria-hidden>{letters.slice(0, 6)}</span>
        <span className="x-tile" style={{ background: 'rgba(255,255,255,.22)', boxShadow: 'none' }} aria-hidden>{tileLetter(pr.name)}</span>
        {pr.visibility === 'public' && <span className="x-badge pub" style={{ marginLeft: 'auto' }}>published</span>}
        {pr.visibility === 'link' && <span className="x-badge" style={{ marginLeft: 'auto' }}>link</span>}
        {!own && <span className="x-badge shared" style={{ marginLeft: 'auto' }}>shared</span>}
      </div>
      <div className="body">
        <Link href={studioUrl(pr.id)} className="name">{pr.name}</Link>
        <div className="langs">
          {pr.languages.slice(0, 3).map((l, i) => <span key={i} className="lang">{l}</span>)}
          {pr.languages.length > 3 && <span className="lang">+{pr.languages.length - 3}</span>}
          {!pr.languages.length && <span className="lang">No languages yet</span>}
        </div>
        {pr.description && <p className="desc">{pr.description}</p>}
        {own ? (
          <ProjectActions id={pr.id} name={pr.name} description={pr.description} folderId={pr.folder_id} folders={folders}
            left={<><span className="x-words">{pr.words.toLocaleString()} words</span><span>· {timeAgo(pr.updated_at)}</span></>}
            right={<><Link href={`/p/${pr.id}/settings`} className="x-link" style={{ fontSize: 13.5 }}>Share</Link><Link href={studioUrl(pr.id)} className="x-btn x-btn-primary x-btn-sm">Open</Link></>} />
        ) : (
          <div className="foot">
            <span className="x-words">{pr.words.toLocaleString()} words</span><span>· {timeAgo(pr.updated_at)}</span>
            <Link href={studioUrl(pr.id)} className="x-btn x-btn-primary x-btn-sm open">Open</Link>
          </div>
        )}
      </div>
    </li>
  );
}
