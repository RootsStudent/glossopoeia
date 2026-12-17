'use client';
/* The sound changer on its own, outside any language: write rules, test them on words, save them
   with your account. Inside a language, the language's own Sound changes page is used instead. */
import { useEffect, useState } from 'react';
import { saveSettings } from '@/app/(app)/actions';
import { Icon } from '@/components/icons';
import { PhonoWorkspace } from './PhonoWorkspace';
import { Confirm, useToast } from './ui';

export function StandaloneSoundChanges({ code: code0, tests: tests0 }: { code: string; tests: string }) {
  const toast = useToast();
  const [code, setCode] = useState(code0);
  const [tests, setTests] = useState(tests0);
  const [saved, setSaved] = useState({ code: code0, tests: tests0 });
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<{ text: string; name: string } | null>(null);
  const dirty = code !== saved.code || tests !== saved.tests;

  async function save() {
    setBusy(true);
    try { await saveSettings({ soundChanger: { code, tests } }); setSaved({ code, tests }); toast({ kind: 'ok', text: 'Sound changes saved.' }); }
    catch (e) { toast({ kind: 'error', text: (e as Error).message || 'Could not save.' }); }
    setBusy(false);
  }
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (dirty) void save(); } };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', h); return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  async function open(f: File) {
    if (f.size > 2_000_000) { toast({ kind: 'error', text: 'That file is larger than 2 MB.' }); return; }
    const text = await f.text();
    if (code.trim() && code !== text) setPending({ text, name: f.name }); else setCode(text);
  }
  function download() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([code], { type: 'text/plain;charset=utf-8' }));
    a.download = 'sound changes.txt';
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  return (
    <div className="lx-page lx-scpage">
      <header className="d-pagehead">
        <div><h1>Sound changes</h1><p>A sound changer of your own, not tied to a language: write rules, test them on any words, and save them with your account. Open a language to apply rules to its dictionary.</p></div>
        <div className="lx-row"><button type="button" className="w-btn primary" onClick={save} disabled={!dirty || busy}>{busy ? 'Saving…' : dirty ? 'Save' : 'Saved'}</button></div>
      </header>
      <PhonoWorkspace code={code} tests={tests} onCode={setCode} onTests={setTests} editable
        head={<>
          <h2 className="ph-title">Rules</h2>
          <label className="w-btn sm" title="Open a rule file"><Icon name="import" />Open<input type="file" accept=".txt,text/plain" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void open(f); }} /></label>
          <button type="button" className="w-btn sm" onClick={download} disabled={!code.trim()} title="Download the rules as a text file"><Icon name="export" />Download</button>
        </>} />
      {pending && <Confirm title="Replace the rules in the editor?" action="Replace" danger={false} onClose={() => setPending(null)}
        body={<p>The rules in the editor are replaced by the contents of {pending.name}. Nothing is saved until you press Save.</p>}
        onConfirm={() => { setCode(pending.text); setPending(null); }} />}
    </div>
  );
}
