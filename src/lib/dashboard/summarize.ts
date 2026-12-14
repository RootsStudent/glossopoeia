import type { DashLanguage, DashCourse } from './types';

/* Reads a studio workspace document the same way the database's my_language_summaries() and
   my_learning() do. Used until that database update is run, and for the sample data. */

type Json = Record<string, unknown>;
const arr = (v: unknown): Json[] => (Array.isArray(v) ? (v as Json[]) : []);
const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);

export function summarizeWorkspace(projectId: string, projectName: string, updatedAt: string, data: unknown): DashLanguage[] {
  const d = (data && typeof data === 'object' ? data : {}) as Json;
  const fams = arr(d.families), langs = arr(d.langs);
  return langs.map(l => {
    const cfg = (l.cfg && typeof l.cfg === 'object' ? l.cfg : {}) as Json;
    const items = arr(cfg.items);
    const parentId = (l.parent as Json | null)?.id;
    return {
      projectId, projectName, updatedAt,
      id: String(l.id ?? ''), name: String(l.name ?? 'Untitled'),
      native: str(l.native), kind: str(l.kind), script: str(l.script),
      family: str(fams.find(f => f.id === l.fam)?.name),
      parent: str(langs.find(q => q.id === parentId)?.name),
      entries: arr(l.words).length,
      rules: items.filter(i => i.t === 'r').length,
      stages: items.filter(i => i.t === 's').length,
      grammar: arr(l.grammar).length, paradigms: arr(l.paradigms).length, lessons: arr(l.lessons).length,
      phonology: !!str(cfg.classes),
    };
  });
}

export function learningFromWorkspace(projectId: string, projectName: string, data: unknown): { learn: Json; courses: DashCourse[] } {
  const d = (data && typeof data === 'object' ? data : {}) as Json;
  const learn = (d.learn && typeof d.learn === 'object' ? d.learn : {}) as Json;
  const done = (learn.done && typeof learn.done === 'object' ? learn.done : {}) as Record<string, { best?: number }>;
  const courses = arr(d.langs).filter(l => arr(l.lessons).length).map(l => {
    const lid = String(l.id ?? '');
    return {
      projectId, projectName, lang: lid, name: String(l.name ?? ''),
      lessons: arr(l.lessons).map(x => {
        const rec = done[lid.replace(/^site-/, '') + ':' + String(x.id)];
        return { id: String(x.id), title: String(x.title ?? 'Lesson'), best: rec && typeof rec.best === 'number' ? rec.best : null };
      }),
    };
  });
  return { learn, courses };
}

/** Days in a row with study, as the studio counts it: alive if the last day studied is today or yesterday.
    Call it in the browser, so "today" is the person's own day. The studio writes dates unpadded (2026-12-4). */
export function liveStreak(streak: number, last: string | null, now = new Date()): number {
  if (!last || !streak) return 0;
  const day = (t: Date) => `${t.getFullYear()}-${t.getMonth() + 1}-${t.getDate()}`;
  const y = new Date(now); y.setDate(y.getDate() - 1);
  return last === day(now) || last === day(y) ? streak : 0;
}
