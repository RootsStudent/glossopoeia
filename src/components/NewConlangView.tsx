import Link from 'next/link';
import { INTENTS } from '@/lib/dashboard/intents';
import { studioUrl } from '@/lib/studio';

type Action = (form: FormData) => void | Promise<void>;
const SWATCHES = ['slate', 'blue', 'teal', 'green', 'olive', 'amber', 'rust', 'plum'];
type Start = 'tutorial' | 'blank' | 'example' | 'examplish';

/* New project: a name, optionally a description, category, colour and folder, and how to start.
   Templates are optional; an empty project is always available. */
export function NewConlangView({ folders, action, start, intent = 'language', existing = [] }: {
  folders: { id: string; name: string }[]; action: Action; start: Start; intent?: string;
  existing?: { projectId: string; id: string; name: string }[];
}) {
  const it = INTENTS[intent] ?? INTENTS.language;
  return (
    <div className="w-newpage">
      <h1>{it.title}</h1>
      <p>{it.lede}</p>
      {existing.length > 0 && it.hash && (
        <section className="w-existing" aria-label="Add to a language you already have">
          <h2>Add to a language you already have</h2>
          <ul>
            {existing.map(l => (
              <li key={l.projectId + l.id}><a href={studioUrl(l.projectId) + it.hash + (it.hash.includes('?') ? '&' : '?') + 'lang=' + encodeURIComponent(l.id)}>{l.name}<span>Open</span></a></li>
            ))}
          </ul>
          <h2 className="w-or">Or start a new project</h2>
        </section>
      )}
      <form action={action} className="w-form">
        <input type="hidden" name="intent" value={intent} />
        <label className="w-label">Name<input name="name" className="w-input big" maxLength={200} placeholder="e.g. Proto-Kelic" autoFocus autoComplete="off" /></label>
        <label className="w-label">Description <span>(optional)</span><textarea name="description" rows={2} className="w-input" placeholder="What is it? Where and when is it spoken, if anywhere?" /></label>
        <div className="w-row2">
          <label className="w-label">Category <span>(optional)</span>
            <input name="category" className="w-input" maxLength={40} defaultValue={it.category} list="categories" autoComplete="off" />
            <datalist id="categories">{['Language', 'Dictionary', 'Grammar', 'Sound-change system', 'Language family', 'Research project', 'Historical reconstruction', 'Documentation project', 'Course'].map(c => <option key={c} value={c} />)}</datalist>
          </label>
          {folders.length > 0 && (
            <label className="w-label">Folder
              <select id="folder_id" name="folder_id" className="w-select"><option value="">All projects (top level)</option>{folders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
            </label>
          )}
        </div>
        <fieldset className="w-fieldset">
          <legend>Colour (optional)</legend>
          <div className="w-swatches">
            <label className="w-sw none" title="None"><input type="radio" name="color" value="" defaultChecked />✕</label>
            {SWATCHES.map(c => <label key={c} className={'w-sw c-' + c} title={c}><input type="radio" name="color" value={c} aria-label={c} /></label>)}
          </div>
        </fieldset>
        <fieldset className="w-fieldset">
          <legend>Start with</legend>
          <div className="w-choices" role="radiogroup">
            <label className="w-choice"><input type="radio" name="start" value="blank" defaultChecked={start === 'blank'} /><b>Empty project</b><span>Nothing set up. Name the first language and define everything yourself.</span></label>
            <label className="w-choice"><input type="radio" name="start" value="tutorial" defaultChecked={start === 'tutorial'} /><b>Guided set-up</b><span>Sounds, first roots, sound changes and a daughter language, step by step.</span></label>
            <label className="w-choice"><input type="radio" name="start" value="examplish" defaultChecked={start === 'examplish'} /><b>Examplish (starter)</b><span>A small language that shows every part of Glossopoeia. Your own copy.</span></label>
            <label className="w-choice"><input type="radio" name="start" value="example" defaultChecked={start === 'example'} /><b>Latin to Italian</b><span>A worked example: 2,000 entries, attested sound changes, paradigms.</span></label>
          </div>
        </fieldset>
        <div className="w-form-foot"><button className="w-btn primary" style={{ height: 36, padding: '0 16px' }}>Create project</button><Link href="/dashboard" className="w-btn">Cancel</Link></div>
      </form>
    </div>
  );
}
