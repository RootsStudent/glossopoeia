'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState } from 'react';
import { createFromFlow, type FlowInput, type FlowStart, type FlowWhat } from '@/app/(app)/new/actions';
import { createProject } from '@/app/(app)/actions';

export interface FlowLang { id: string; name: string; projectId: string | null; projectName: string | null }
export interface FlowProject { id: string; name: string }

const WHAT: { k: FlowWhat; title: string; text: string }[] = [
  { k: 'constructed', title: 'A constructed language', text: 'A language you are inventing.' },
  { k: 'proto', title: 'A proto-language', text: 'The ancestor that other languages descend from.' },
  { k: 'daughter', title: 'A daughter language or dialect', text: 'Descended from a language you already have.' },
  { k: 'natural', title: 'A natural language', text: 'Documenting a language that is or was spoken.' },
  { k: 'family', title: 'A language family or project', text: 'A group of related languages, a world, or any collection.' },
  { k: 'other', title: 'Something else', text: 'Name the kind yourself.' },
];

/**
 * Creating a language or a project. Every Create and New language button opens this page; links may choose the kind, project, parent or starting point beforehand.
 * Only a name is required: the rest has sensible defaults and can be changed later.
 */
export function CreateFlow({ langs, projects, initial }: {
  langs: FlowLang[]; projects: FlowProject[];
  initial: { what?: string; project?: string; parent?: string; start?: string; from?: string };
}) {
  const router = useRouter();
  const first = (WHAT.find(w => w.k === initial.what)?.k) ?? (initial.parent ? 'daughter' : 'constructed');
  const [what, setWhat] = useState<FlowWhat>(first);
  const [name, setName] = useState('');
  const [native, setNative] = useState('');
  const [desc, setDesc] = useState('');
  const [kindOther, setKindOther] = useState('');
  const [parent, setParent] = useState(initial.parent && langs.some(l => l.id === initial.parent) ? initial.parent : '');
  const parentLang = langs.find(l => l.id === parent);
  const [projectTouched, setProjectTouched] = useState(!!initial.project);
  const [project, setProject] = useState(initial.project && projects.some(p => p.id === initial.project) ? initial.project : 'none');
  const [projectName, setProjectName] = useState('');
  const defaultStart: FlowStart = initial.start === 'guided' || initial.start === 'import' || initial.start === 'duplicate' || initial.start === 'empty' ? initial.start : first === 'daughter' ? 'derive' : 'basic';
  const [start, setStart] = useState<FlowStart>(defaultStart);
  const [from, setFrom] = useState(initial.from && langs.some(l => l.id === initial.from) ? initial.from : '');
  const [proto, setProto] = useState(true);
  const [protoName, setProtoName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const family = what === 'family';
  // a daughter goes in its parent's project unless another is chosen
  const shownProject = !projectTouched && what === 'daughter' && parentLang?.projectId && projects.some(p => p.id === parentLang.projectId) ? parentLang.projectId : project;

  const starts = useMemo(() => {
    const s: { k: FlowStart; title: string; text: string }[] = [];
    if (what === 'daughter') s.push({ k: 'derive', title: 'Derive its words by sound changes', text: parentLang ? `Opens Sound changes with ${parentLang.name} as the source, to write the rules and derive its dictionary.` : 'Opens Sound changes, to write the rules that derive its words from the parent.' });
    s.push(
      { k: 'basic', title: 'Common parts of speech', text: 'Noun, verb, adjective and seven more, ready to use. Everything can be changed.' },
      { k: 'empty', title: 'Empty', text: 'Nothing defined. Set everything up yourself.' },
      { k: 'guided', title: 'Guided set-up', text: 'Common parts of speech, and a guide through its sounds, first words, an inflection table, the grammar and a daughter language.' },
      { k: 'import', title: 'Import a word list', text: 'From a spreadsheet (CSV) or a JSON export. Import opens once the language exists.' },
    );
    if (langs.length) s.push({ k: 'duplicate', title: 'Copy a language you have', text: 'Its dictionary, sounds, grammar and sound changes are copied. Recordings, comments and history are not.' });
    return s;
  }, [what, parentLang, langs.length]);
  const startOk = starts.some(s => s.k === start) ? start : starts[0].k;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) { setErr(family ? 'Give the project a name.' : 'Give the language a name.'); nameRef.current?.focus(); return; }
    if (startOk === 'duplicate' && !from) { setErr('Choose the language to copy.'); return; }
    if (what === 'daughter' && !parent) { setErr('Choose the language it descends from.'); return; }
    setBusy(true); setErr(null);
    const input: FlowInput = { what, kindOther, name, native, description: desc, project: shownProject, projectName, parent: what === 'daughter' ? parent : undefined, start: startOk, from, proto, protoName };
    const r = await createFromFlow(input);
    if (r.error || !r.href) { setErr(r.error ?? 'It could not be created.'); setBusy(false); return; }
    router.push(r.href); router.refresh();
  }

  const kinds = WHAT.filter(w => w.k !== 'family' && (w.k !== 'daughter' || langs.length > 0));
  const examples = initial.start === 'example';
  const [more, setMore] = useState(!!initial.what && initial.what === 'other');

  if (examples) return (
    <div className="cf">
      <header className="cf-head"><h1>Start from an example</h1><p>Your own copy, to explore and change. The original is not affected.</p></header>
      <div className="cf-exlist">
        <form action={createProject}><input type="hidden" name="start" value="examplish" /><button className="cf-ex"><b>Examplish</b><span>A small language that uses every part of Glossopoeia, with a daughter language.</span></button></form>
        <form action={createProject}><input type="hidden" name="start" value="example" /><button className="cf-ex"><b>Latin to Italian</b><span>2,000 entries, attested sound changes and paradigms.</span></button></form>
      </div>
      <p className="cf-note">Or <Link href="/new">create a blank language</Link>.</p>
    </div>
  );

  return (
    <div className="cf">
      <header className="cf-head"><h1>{family ? 'New project' : 'New language'}</h1></header>
      <form className="cf-form" onSubmit={submit} noValidate>
        <label className="w-label cf-namefield">{family ? 'Project name' : 'Language name'}
          <input ref={nameRef} className="w-input cf-name" value={name} onChange={e => setName(e.target.value)} maxLength={family ? 200 : 120} required autoFocus
            placeholder={family ? 'e.g. The Kelic languages' : what === 'proto' ? 'e.g. Proto-Kelic' : 'e.g. Old Veshari'} autoComplete="off" aria-invalid={!!err && !name.trim() || undefined} />
        </label>

        {family ? (
          <div className="cf-fields">
            <label className="lx-check cf-wide"><input type="checkbox" checked={proto} onChange={e => setProto(e.target.checked)} />Start it with a proto-language</label>
            {proto && <label className="w-label cf-wide">Proto-language’s name<input className="w-input" value={protoName} onChange={e => setProtoName(e.target.value)} maxLength={120} placeholder={name.trim() ? `Proto-${name.trim().replace(/^the\s+|\s+languages?$/gi, '')}` : 'Proto-…'} /></label>}
          </div>
        ) : (
          <div className="cf-fields">
            <label className="w-label">Kind
              <select className="w-select" value={what} onChange={e => { const k = e.target.value as FlowWhat; setWhat(k); if (k === 'daughter') setStart('derive'); else if (start === 'derive') setStart('basic'); }}>
                {kinds.map(w => <option key={w.k} value={w.k}>{w.title.replace(/^An? /, '').replace(/^./, c => c.toUpperCase())}</option>)}
              </select>
            </label>
            {what === 'daughter' && (
              <label className="w-label">Descends from
                <select className="w-select" value={parent} onChange={e => setParent(e.target.value)} aria-invalid={!!err && !parent || undefined}>
                  <option value="">Choose a language…</option>
                  {langs.map(l => <option key={l.id} value={l.id}>{l.name}{l.projectName ? ` (${l.projectName})` : ''}</option>)}
                </select>
              </label>
            )}
            {what === 'other' && <label className="w-label">Kind of language<input className="w-input" value={kindOther} onChange={e => setKindOther(e.target.value)} maxLength={60} placeholder="Sign language, auxiliary…" /></label>}
            <label className="w-label">Project
              <select className="w-select" value={shownProject} onChange={e => { setProject(e.target.value); setProjectTouched(true); }}>
                <option value="none">None</option>
                {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                <option value="new">New project…</option>
              </select>
            </label>
            {shownProject === 'new' && <label className="w-label">New project’s name<input className="w-input" value={projectName} onChange={e => setProjectName(e.target.value)} maxLength={200} placeholder={name.trim() || 'Named like the language'} /></label>}
            <label className="w-label">Begin with
              <select className="w-select" value={startOk} onChange={e => setStart(e.target.value as FlowStart)}>
                {starts.map(st => <option key={st.k} value={st.k}>{st.title}</option>)}
              </select>
            </label>
            {startOk === 'duplicate' && (
              <label className="w-label">Language to copy
                <select className="w-select" value={from} onChange={e => setFrom(e.target.value)}>
                  <option value="">Choose a language…</option>
                  {langs.map(l => <option key={l.id} value={l.id}>{l.name}{l.projectName ? ` (${l.projectName})` : ''}</option>)}
                </select>
              </label>
            )}
            <p className="cf-note cf-wide">{starts.find(st => st.k === startOk)?.text}</p>
          </div>
        )}

        <details className="cf-more" open={more} onToggle={e => setMore((e.currentTarget as HTMLDetailsElement).open)}>
          <summary>More details</summary>
          <div className="cf-fields">
            {!family && <label className="w-label">Name in the language<input className="w-input lx-serif" value={native} onChange={e => setNative(e.target.value)} maxLength={120} autoComplete="off" /></label>}
            {family && proto && <label className="lx-check cf-wide"><input type="checkbox" checked={start !== 'empty'} onChange={e => setStart(e.target.checked ? 'basic' : 'empty')} />Give the proto-language common parts of speech</label>}
            <label className="w-label cf-wide">Description<textarea className="w-input" rows={2} value={desc} onChange={e => setDesc(e.target.value)} maxLength={20000} placeholder={family ? 'What links these languages: a family, a world, a course…' : 'Who speaks it, where and when; what it is for'} /></label>
          </div>
        </details>

        {err && <p className="w-alert" role="alert">{err}</p>}
        <div className="cf-acts">
          <button type="button" className="w-btn" onClick={() => (history.length > 1 ? router.back() : router.push('/dashboard'))}>Cancel</button>
          <button className="w-btn primary" disabled={busy}>{busy ? 'Creating…' : 'Create'}</button>
        </div>
      </form>
    </div>
  );
}
