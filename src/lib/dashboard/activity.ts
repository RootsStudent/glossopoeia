import type { DashActivity } from './types';

/* Turns a recorded change into a line a person reads: "Added 3 entries", with the area it belongs
   to (for the icon and the filters). The studio records the kind; the words live here. */

export type Area = 'lexicon' | 'sound' | 'grammar' | 'phonology' | 'family' | 'learning' | 'project';

const plural = (n: number, one: string, many: string) => (n === 1 ? one : `${n.toLocaleString()} ${many}`);

export function describe(a: DashActivity): { area: Area; text: string; quote: string[] } {
  const n = a.n, s = a.sample;
  const verb = (k: string) => ({ add: 'Added', edit: 'Edited', del: 'Removed' } as Record<string, string>)[k] ?? 'Changed';
  const [what, how] = a.kind.split('.');
  switch (what) {
    case 'entry': return { area: 'lexicon', text: `${verb(how)} ${plural(n, 'an entry', 'entries')}`, quote: s };
    case 'import': return { area: 'lexicon', text: `Imported ${plural(n, 'one entry', 'entries')}`, quote: s };
    case 'rule': return { area: 'sound', text: `${verb(how)} ${plural(n, 'a sound-change rule', 'sound-change rules')}`, quote: s };
    case 'stage': return { area: 'sound', text: 'Changed the historical stages', quote: s };
    case 'grammar': return { area: 'grammar', text: how === 'add' ? (n === 1 ? 'Created a grammar section' : `Created ${n} grammar sections`) : `${verb(how)} ${plural(n, 'a grammar section', 'grammar sections')}`, quote: s };
    case 'paradigm': return { area: 'grammar', text: `${verb(how)} ${plural(n, 'an inflection table', 'inflection tables')}`, quote: s };
    case 'phon': return { area: 'phonology', text: 'Edited the phonology', quote: s };
    case 'lang': return { area: 'family', text: how === 'add' ? (n === 1 ? 'Created a language' : `Created ${n} languages`) : how === 'del' ? 'Removed a language' : 'Edited language details', quote: s };
    case 'family': return { area: 'family', text: 'Edited the language family', quote: s };
    case 'lesson': return { area: 'learning', text: how === 'done' ? (n === 1 ? 'Completed a lesson' : `Completed ${n} lessons`) : `${verb(how)} ${plural(n, 'a lesson', 'lessons')}`, quote: s };
    case 'legacy': return { area: 'project', text: a.text || 'Changed the project', quote: [] };
    default: return { area: 'project', text: 'Edited the project', quote: [] };
  }
}

export const AREA_LABEL: Record<Area, string> = {
  lexicon: 'Lexicon', sound: 'Sound changes', grammar: 'Grammar', phonology: 'Phonology', family: 'Languages', learning: 'Learning', project: 'Project',
};

/** "Today", "Yesterday", or a date, in the person's own time zone (call in the browser). */
export function dayLabel(iso: string, now = new Date()) {
  const d = new Date(iso), key = (t: Date) => t.toDateString();
  const y = new Date(now); y.setDate(y.getDate() - 1);
  if (key(d) === key(now)) return 'Today';
  if (key(d) === key(y)) return 'Yesterday';
  return d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', ...(d.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}) });
}
export const clock = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
