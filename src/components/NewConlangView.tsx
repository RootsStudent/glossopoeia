type Action = (form: FormData) => void | Promise<void>;

/* One big name box and a choice of how to start. Everything else is optional and folded away. */
export function NewConlangView({ folders, action, start }: { folders: { id: string; name: string }[]; action: Action; start: 'tutorial' | 'blank' | 'example' }) {
  return (
    <div className="x-new-page fade-in">
      <p className="x-eyebrow" style={{ textAlign: 'center' }}>New conlang</p>
      <h1 className="x-h1" style={{ textAlign: 'center' }}>What&rsquo;s it called?</h1>
      <form action={action}>
        <input name="name" aria-label="Name" maxLength={200} className="x-input x-namefield" placeholder="e.g. Proto-Kelic" autoFocus autoComplete="off" style={{ marginTop: 18 }} />
        <p className="x-muted" style={{ textAlign: 'center', fontSize: 13.5, margin: '8px 0 0' }}>You can rename it any time. One conlang can hold a whole family of languages.</p>

        <div className="x-start" role="radiogroup" aria-label="How to start" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))' }}>
          <label><input type="radio" name="start" value="tutorial" defaultChecked={start === 'tutorial'} /><span className="em" aria-hidden>🧭</span><b>Guided</b><span>Step by step: sounds, first words, sound changes, a daughter language. Earns XP as you go.</span></label>
          <label><input type="radio" name="start" value="blank" defaultChecked={start === 'blank'} /><span className="em" aria-hidden>✦</span><b>Blank</b><span>Straight into the studio. Name your first language and start adding words.</span></label>
          <label><input type="radio" name="start" value="example" defaultChecked={start === 'example'} /><span className="em" aria-hidden>🏛</span><b>Latin → Italian</b><span>A full working example with 2,000 words to explore and change.</span></label>
        </div>

        <details className="x-card" style={{ marginTop: 16, padding: '12px 16px' }}>
          <summary className="x-link" style={{ cursor: 'pointer' }}>More options</summary>
          <div style={{ marginTop: 12 }}>
            <label className="x-label" htmlFor="description">Description</label>
            <textarea id="description" name="description" rows={2} className="x-input" placeholder="What is it, who speaks it?" />
          </div>
          {folders.length > 0 && (
            <div style={{ marginTop: 12 }}>
              <label className="x-label" htmlFor="folder_id">Folder</label>
              <select id="folder_id" name="folder_id" className="x-input"><option value="">Not in a folder</option>{folders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
            </div>
          )}
        </details>
        <button className="x-btn x-btn-primary x-btn-big" style={{ width: '100%', marginTop: 18 }}>Create and open the studio</button>
      </form>
    </div>
  );
}
