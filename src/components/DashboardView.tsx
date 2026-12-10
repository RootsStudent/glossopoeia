import Link from 'next/link';
import { timeAgo } from '@/lib/format';
import { studioUrl } from '@/lib/studio';
import { tileColor, tileLetter } from '@/lib/tile';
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

export function DashboardView(p: DashProps) {
  const recentList = [...p.mine, ...p.shared].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 4);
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
            <span className="meta">{pr.words.toLocaleString()} lexemes</span>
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
      <header className="x-pagehead">
        <h1 className="x-h1">{p.openFolder ? p.openFolder.name : p.q ? 'Search' : 'Home'}</h1>
        {!p.openFolder && !p.q && (
          <p className="x-meta" aria-label="Summary">
            {p.totals.projects} {p.totals.projects === 1 ? 'project' : 'projects'} · {p.totals.languages} languages · {p.totals.words.toLocaleString()} lexemes · {p.totals.published} published
          </p>
        )}
      </header>
      {p.error && <p role="alert" className="x-alert" style={{ marginTop: 16 }}>{p.error}</p>}

      {!p.openFolder && !p.q && recentList.length > 0 && (
        <section className="x-section x-recentsec" aria-label="Recent">
          <h2 className="x-h2">Recent</h2>
          <ul className="x-recent">
            {recentList.map(r => (
              <li key={r.id}>
                <Link href={studioUrl(r.id)}>
                  <span className="x-tile sm" style={{ background: tileColor(r.id) }} aria-hidden>{tileLetter(r.name)}</span>
                  <span className="t"><b>{r.name}</b><small>{r.languages.length} {r.languages.length === 1 ? 'language' : 'languages'} · {r.words.toLocaleString()} lexemes · {timeAgo(r.updated_at)}</small></span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {p.openFolder ? (
        <section className="x-section">
          <div className="x-row-between">
            <nav aria-label="Breadcrumb" className="x-tools">
              <Link href="/dashboard" className="x-link">Home</Link><span className="x-muted">/</span>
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
              <h2 className="x-h2">{p.q ? `Results for “${p.q}”` : p.folders.length ? 'Files' : 'Projects'}</h2>
              <Tools href={href} view={p.view} sort={p.sort} />
            </div>
            {p.mine.length ? cards(p.mine, true) : (
              <div className="x-card x-empty">
                <b>{p.q ? 'Nothing matches' : p.totals.projects ? 'Everything is in folders' : 'No projects yet'}</b>
                <p className="x-muted" style={{ margin: '0 0 14px' }}>{p.q ? 'Try a language name or another word.' : p.totals.projects ? 'Open a folder above.' : 'Create a project to start a language or a family. The Latin to Italian example shows every feature in use.'}</p>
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
          <div className="x-row-between"><h2 className="x-h2">Favourites</h2><Link href="/explore" className="x-link">Explore</Link></div>
          {p.favorites.length
            ? <ul className="x-grid">{p.favorites.map(f => <ExploreCard key={f.id} p={f} signedIn avatarUrl={null} />)}</ul>
            : <p className="x-muted">Conlangs you favourite in Explore appear here.</p>}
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
            <p className="x-muted" style={{ margin: 0, fontSize: 14 }}>A worked example: Vulgar Latin to Italian through attested sound changes, with a 2,000-lexeme dictionary, paradigms and grammar. A fresh copy is yours alone.</p>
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
  return (
    <li className="x-pcard">
      <Link href={studioUrl(pr.id)} className="thumb" aria-hidden tabIndex={-1}>
        {pr.languages.length ? pr.languages.slice(0, 4).map((l, i) => <span key={i} className="tl"><i style={{ background: tileColor(pr.id + l) }} />{l}</span>) : <span className="tl empty">No languages yet</span>}
      </Link>
      <div className="body">
        <div className="titlerow">
          <span className="x-tile sm" style={{ background: tileColor(pr.id) }} aria-hidden>{tileLetter(pr.name)}</span>
          <Link href={studioUrl(pr.id)} className="name">{pr.name}</Link>
          {pr.visibility === 'public' && <span className="x-badge pub">Published</span>}
          {pr.visibility === 'link' && <span className="x-badge">Link</span>}
          {!own && <span className="x-badge shared">Shared</span>}
        </div>
        {pr.description && <p className="desc">{pr.description}</p>}
        {own ? (
          <ProjectActions id={pr.id} name={pr.name} description={pr.description} folderId={pr.folder_id} folders={folders}
            left={<span className="x-words">{pr.words.toLocaleString()} lexemes · {timeAgo(pr.updated_at)}</span>}
            right={<><Link href={`/p/${pr.id}/settings`} className="x-link" style={{ fontSize: 12.5 }}>Share</Link><Link href={studioUrl(pr.id)} className="x-btn x-btn-primary x-btn-sm">Open</Link></>} />
        ) : (
          <div className="foot">
            <span className="x-words">{pr.words.toLocaleString()} lexemes</span><span>· {timeAgo(pr.updated_at)}</span>
            <Link href={studioUrl(pr.id)} className="x-btn x-btn-primary x-btn-sm open">Open</Link>
          </div>
        )}
      </div>
    </li>
  );
}
