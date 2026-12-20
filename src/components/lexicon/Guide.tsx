'use client';
/* The guided set-up: a short path through a new language's first steps, shown at the top of its pages
   until it is hidden. Steps are ticked from the language itself where that can be seen (its sounds,
   words and inflection tables), and by hand otherwise. Started by opening a language page with ?guide=1. */
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { useDict } from './DictProvider';
import { Icon } from '@/components/icons';

interface Step { key: string; title: string; text: string; page: string; link: string; auto?: boolean }
const STEPS: Step[] = [
  { key: 'sounds', title: 'Choose its sounds', text: 'Pick consonants and vowels on the IPA charts, and set the syllable shape.', page: 'pronunciation', link: 'Open Pronunciation' },
  { key: 'words', title: 'Add ten words', text: 'Generate words from your sounds, or type them into the dictionary with their meanings.', page: 'generate', link: 'Open the word generator' },
  { key: 'tables', title: 'Make an inflection table', text: 'A plural, a case or a tense: one table gives every noun or verb its forms.', page: 'morphology', link: 'Open Morphology' },
  { key: 'grammar', title: 'Start the grammar', text: 'Describe word order or the noun phrase, with glossed examples.', page: 'grammar', link: 'Open Grammar' },
  { key: 'daughter', title: 'Make a daughter language', text: 'Create a second language (Create on the Overview, then A daughter language or dialect), choose this one as its parent, then write its sound changes and derive its words.', page: 'sound-changes', link: 'Open Sound changes' },
];

export function Guide() {
  const { langId, dict } = useDict();
  const params = useSearchParams();
  const path = usePathname();
  const key = `gp.guide.${langId}`;
  const [on, setOn] = useState(false);
  const [ticked, setTicked] = useState<string[]>([]);
  const [open, setOpen] = useState(true);
  useEffect(() => {
    try {
      if (params.get('guide') === '1') localStorage.setItem(key, '1');
      setOn(localStorage.getItem(key) === '1');
      setTicked(JSON.parse(localStorage.getItem(key + '.done') ?? '[]'));
      setOpen(localStorage.getItem(key + '.folded') !== '1');
    } catch { setOn(params.get('guide') === '1'); }
  }, [key, params]);
  if (!on || !dict) return null;

  const tables = (dict.language.settings as { paradigms?: unknown[] } | null)?.paradigms;
  const auto: Record<string, boolean> = {
    sounds: (dict.phonemes?.length ?? 0) > 0 || !!dict.phonology,
    words: dict.entries.length >= 10,
    tables: Array.isArray(tables) && tables.length > 0,
  };
  const done = (k: string) => !!auto[k] || ticked.includes(k);
  const toggle = (k: string) => {
    const next = ticked.includes(k) ? ticked.filter(x => x !== k) : [...ticked, k];
    setTicked(next); try { localStorage.setItem(key + '.done', JSON.stringify(next)); } catch { /* ignore */ }
  };
  const fold = (v: boolean) => { setOpen(v); try { localStorage.setItem(key + '.folded', v ? '0' : '1'); } catch { /* ignore */ } };
  const hide = () => { setOn(false); try { localStorage.removeItem(key); } catch { /* ignore */ } };
  const n = STEPS.filter(s => done(s.key)).length;
  const next = STEPS.find(s => !done(s.key));
  const here = path.split('/')[3] ?? '';

  return (
    <aside className="gd" aria-label="Guided set-up">
      <div className="gd-head">
        <Icon name="spark" />
        <b>Guided set-up: {dict.language.name}</b>
        <span className="d-dim">{n} of {STEPS.length} done</span>
        <span className="gd-bar" aria-hidden><i style={{ width: `${(n / STEPS.length) * 100}%` }} /></span>
        {!open && next && <Link href={`/l/${langId}/${next.page}`} className="w-btn sm">Next: {next.title}</Link>}
        <button type="button" className="w-btn sm" onClick={() => fold(!open)} aria-expanded={open}>{open ? 'Fold' : 'Show steps'}</button>
        <button type="button" className="w-icon sm" onClick={hide} aria-label="Close the guided set-up" title="Close the guide"><Icon name="close" /></button>
      </div>
      {open && (
        <ol className="gd-steps">
          {STEPS.map(s => (
            <li key={s.key} className={(done(s.key) ? 'done ' : '') + (here === s.page ? 'here' : '')}>
              <button type="button" className="gd-tick" onClick={() => !auto[s.key] && toggle(s.key)} aria-pressed={done(s.key)} disabled={!!auto[s.key]}
                title={auto[s.key] ? 'Done' : done(s.key) ? 'Mark as not done' : 'Mark as done'}>{done(s.key) ? '✓' : ''}</button>
              <div><b>{s.title}</b><span>{s.text}</span>
                <span className="gd-links">
                  {here !== s.page && <Link href={`/l/${langId}/${s.page}`}>{s.link}</Link>}
                  {s.key === 'words' && here !== 'dictionary' && <Link href={`/l/${langId}/dictionary`}>Open the dictionary</Link>}
                  {s.key === 'daughter' && <Link href="/dashboard">Create it from the Overview</Link>}
                </span>
              </div>
            </li>
          ))}
          <li className="gd-more"><span /><div><Link href="/docs/getting-started">Read the full walk-through</Link> · <Link href="/docs/sc-examples">Sound change examples</Link></div></li>
        </ol>
      )}
    </aside>
  );
}
