'use client';
import { useMemo, useState } from 'react';
import type { DashActivity } from '@/lib/dashboard/types';
import { describe, dayLabel, clock, type Area } from '@/lib/dashboard/activity';
import { Icon, type IconName } from '@/components/icons';
import { useMounted } from './shared';

const AREA_ICON: Record<Area, IconName> = {
  lexicon: 'dictionary', sound: 'soundchange', grammar: 'grammar', phonology: 'phonology', family: 'family', learning: 'cap', project: 'folder',
};
const FILTERS: { key: string; label: string; areas: Area[] }[] = [
  { key: 'all', label: 'All', areas: [] },
  { key: 'lex', label: 'Lexicon', areas: ['lexicon'] },
  { key: 'sound', label: 'Sound changes', areas: ['sound', 'phonology'] },
  { key: 'gram', label: 'Grammar', areas: ['grammar'] },
  { key: 'other', label: 'Other', areas: ['family', 'learning', 'project'] },
];

/* What happened recently, newest first and grouped by day. Every line opens the place it describes. */
export function ActivityFeed({ items, ready }: { items: DashActivity[]; ready: boolean }) {
  const mounted = useMounted();
  const [filter, setFilter] = useState('all');
  const [who, setWho] = useState<'all' | 'me'>('all');
  const [n, setN] = useState(8);
  const others = items.some(i => !i.mine && i.actor);
  const rows = useMemo(() => items.map(a => ({ a, d: describe(a) })).filter(({ a, d }) => {
    const f = FILTERS.find(x => x.key === filter)!;
    return (filter === 'all' || f.areas.includes(d.area)) && (who === 'all' || a.mine);
  }), [items, filter, who]);
  const visible = rows.slice(0, n);
  let lastDay = '';

  return (
    <section className="d-sec d-activity" aria-labelledby="h-activity">
      <div className="d-sec-h"><h2 id="h-activity">Recent activity</h2>
        {others && (
          <div className="w-seg d-who" role="group" aria-label="Whose changes">
            <button type="button" aria-pressed={who === 'all'} onClick={() => setWho('all')}>Everyone</button>
            <button type="button" aria-pressed={who === 'me'} onClick={() => setWho('me')}>Mine</button>
          </div>
        )}
      </div>
      {items.length > 0 && (
        <div className="d-chips sm" role="group" aria-label="Show">
          {FILTERS.map(f => <button key={f.key} type="button" aria-pressed={filter === f.key} onClick={() => { setFilter(f.key); setN(8); }}>{f.label}</button>)}
        </div>
      )}
      {items.length === 0 ? (
        <p className="d-quiet">Nothing yet. Changes you make in your projects, such as new entries, sound changes and grammar sections, are listed here.</p>
      ) : rows.length === 0 ? (
        <p className="d-quiet">Nothing of this kind recently.</p>
      ) : (
        <ol className="d-feed">
          {visible.map(({ a, d }) => {
            const day = mounted ? dayLabel(a.at) : '';
            const head = day !== lastDay ? (lastDay = day) : null;
            return (
              <li key={a.id}>
                {head && <h3 className="d-day">{head}</h3>}
                <a href={a.href} className="d-act">
                  <span className={'d-act-ic a-' + d.area} aria-hidden><Icon name={AREA_ICON[d.area]} /></span>
                  <span className="d-act-body">
                    <span className="d-act-t">{a.actor && <b>{a.actor} · </b>}{d.text}
                      {d.quote.length > 0 && <> <span className={d.area === 'sound' ? 'd-q mono' : 'd-q'}>{d.quote.join(', ')}{a.n > d.quote.length ? '…' : ''}</span></>}
                    </span>
                    <span className="d-act-m">{[a.langName, a.projectName].filter(Boolean).filter((x, i, arr) => arr.indexOf(x) === i).join(' · ')}{mounted && <> · <time dateTime={a.at}>{clock(a.at)}</time></>}</span>
                  </span>
                </a>
              </li>
            );
          })}
        </ol>
      )}
      {rows.length > n && <button type="button" className="d-showall" onClick={() => setN(x => x + 12)}>Show more</button>}
      {!ready && <p className="d-foot">Detailed activity (entries, rules, grammar) is recorded once the latest database update is installed. Until then, only project edits are listed.</p>}
    </section>
  );
}
