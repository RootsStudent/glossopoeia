type Action = (form: FormData) => void | Promise<void>;
const SWATCHES = ['slate', 'blue', 'teal', 'green', 'olive', 'amber', 'rust', 'plum'];

/* New project: a name, optionally a description, colour and folder, and how to start.
   Templates are optional; an empty project is always available. */
export function NewConlangView({ folders, action, start }: { folders: { id: string; name: string }[]; action: Action; start: 'tutorial' | 'blank' | 'example' }) {
  return (
    <div className="w-newpage">
      <h1>New project</h1>
      <p>A project holds one language or a whole family, with its lexicon, phonology, sound changes and grammar.</p>
      <form action={action} className="w-form">
        <label className="w-label">Name<input name="name" className="w-input big" maxLength={200} placeholder="e.g. Proto-Kelic" autoFocus autoComplete="off" /></label>
        <label className="w-label">Description <span>(optional)</span><textarea name="description" rows={2} className="w-input" placeholder="What is it? Where and when is it spoken?" /></label>
        <div className="w-row2">
          <fieldset className="w-fieldset">
            <legend>Colour (optional)</legend>
            <div className="w-swatches">
              <label className="w-sw none" title="None"><input type="radio" name="color" value="" defaultChecked />✕</label>
              {SWATCHES.map(c => <label key={c} className={'w-sw c-' + c} title={c}><input type="radio" name="color" value={c} aria-label={c} /></label>)}
            </div>
          </fieldset>
          {folders.length > 0 && (
            <label className="w-label">Folder
              <select id="folder_id" name="folder_id" className="w-select"><option value="">My projects (top level)</option>{folders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
            </label>
          )}
        </div>
        <fieldset className="w-fieldset">
          <legend>Start with</legend>
          <div className="w-choices" role="radiogroup">
            <label className="w-choice"><input type="radio" name="start" value="blank" defaultChecked={start !== 'example' && start !== 'tutorial'} /><b>Empty project</b><span>Nothing set up. Define everything yourself.</span></label>
            <label className="w-choice"><input type="radio" name="start" value="tutorial" defaultChecked={start === 'tutorial'} /><b>Guided set-up</b><span>Sounds, first roots, sound changes and a daughter language, step by step.</span></label>
            <label className="w-choice"><input type="radio" name="start" value="example" defaultChecked={start === 'example'} /><b>Latin to Italian</b><span>A worked example: 2,000 entries, attested sound changes, paradigms.</span></label>
          </div>
        </fieldset>
        <div><button className="w-btn primary" style={{ height: 36, padding: '0 16px' }}>Create project</button></div>
      </form>
    </div>
  );
}
