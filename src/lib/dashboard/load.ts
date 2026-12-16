import { loadLibrary } from '@/lib/library';
import { studioUrl } from '@/lib/studio';
import { learningFromWorkspace, summarizeWorkspace } from './summarize';
import type { DashActivity, DashboardData, DashCourse, DashFeatured, DashInvite, DashLanguage, DashNote } from './types';

type Sb = { from: (t: string) => any; rpc: (fn: string, args?: Record<string, unknown>) => any };   // eslint-disable-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;   // eslint-disable-line @typescript-eslint/no-explicit-any

/** How many recent projects are read directly when the summary functions are not installed yet. */
const FALLBACK_PROJECTS = 6;

/**
 * Loads the Home dashboard from the database. Every part has its own fallback, so a database
 * that has not had the latest update still gets a complete, truthful page:
 *  - languages and lessons are read from the most recent projects' content directly;
 *  - activity is limited to "edited the project" lines taken from modification dates;
 *  - notes are kept in the browser (the component handles that, flagged by ready.notes).
 */
export async function loadDashboard(supabase: Sb, user: { id: string; email?: string | null }): Promise<DashboardData> {
  const [lib, profileRes, sumRes, actRes, notesRes, learnRes, invRes, featRes] = await Promise.all([
    loadLibrary(supabase, user.id),
    supabase.from('profiles').select('display_name, username').eq('id', user.id).maybeSingle(),
    supabase.rpc('my_language_summaries'),
    supabase.rpc('my_activity', { p_limit: 80 }),
    supabase.from('user_notes').select('id, body, project_id, lang_id, lang_name, pinned, updated_at').order('pinned', { ascending: false }).order('updated_at', { ascending: false }).limit(50),
    supabase.rpc('my_learning'),
    supabase.rpc('my_invitations'),
    supabase.rpc('explore_projects', { p_q: '', p_sort: 'popular', p_limit: 8, p_offset: 0, p_only_favorites: false }),
  ]);

  const projects = lib.projects;
  const pname = new Map(projects.map(p => [p.id, p.name]));
  const live = new Set(projects.map(p => p.id));

  // languages, and lessons when the summaries are missing
  let languages: DashLanguage[] = [];
  let courses: DashCourse[] = [];
  let streak = 0, lastStudied: string | null = null;
  const summariesReady = !sumRes.error;
  const learnLatest = (learn: Row) => {
    const last = typeof learn.last === 'string' && learn.last ? learn.last : null;
    // learner state lives in each project; the most recent day studied wins
    if (last && (!lastStudied || dayValue(last) > dayValue(lastStudied))) { lastStudied = last; streak = Number(learn.streak) || 0; }
  };
  if (summariesReady) {
    languages = ((sumRes.data ?? []) as Row[]).filter(r => live.has(r.project_id)).map(r => ({
      projectId: r.project_id, projectName: pname.get(r.project_id) ?? '', id: r.lang_id, name: r.name ?? 'Untitled',
      native: r.native, kind: r.kind, script: r.script, family: r.family, parent: r.parent,
      entries: r.entries ?? 0, rules: r.rules ?? 0, stages: r.stages ?? 0, grammar: r.grammar ?? 0, paradigms: r.paradigms ?? 0,
      lessons: r.lessons ?? 0, phonology: !!r.phonology, updatedAt: r.updated_at,
    }));
    for (const r of (learnRes.data ?? []) as Row[]) {
      if (!live.has(r.project_id)) continue;
      const done = (r.learn?.done ?? {}) as Record<string, { best?: number }>;
      learnLatest(r.learn ?? {});
      for (const c of (r.courses ?? []) as Row[]) {
        courses.push({
          projectId: r.project_id, projectName: pname.get(r.project_id) ?? '', lang: c.lang, name: c.name,
          lessons: ((c.lessons ?? []) as Row[]).map(x => {
            const rec = done[String(c.lang).replace(/^site-/, '') + ':' + x.id];
            return { id: x.id, title: x.title ?? 'Lesson', best: rec && typeof rec.best === 'number' ? rec.best : null };
          }),
        });
      }
    }
  } else {
    const recent = [...projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, FALLBACK_PROJECTS);
    const { data: docs } = recent.length
      ? await supabase.from('workspaces').select('project_id, data').in('project_id', recent.map(p => p.id))
      : { data: [] };
    for (const p of recent) {
      const doc = ((docs ?? []) as Row[]).find(d => d.project_id === p.id);
      if (!doc) continue;
      languages.push(...summarizeWorkspace(p.id, p.name, p.updatedAt, doc.data));
      const l = learningFromWorkspace(p.id, p.name, doc.data);
      courses.push(...l.courses); learnLatest(l.learn);
    }
  }

  // dictionaries: languages copied from a project open in their dictionary; languages made in the dictionary are added
  const [lxRes, srcRes] = await Promise.all([
    supabase.rpc('lx_my_languages', { p_include_deleted: false }),
    supabase.from('lx_languages').select('id, source').not('source', 'is', null),
  ]);
  if (!lxRes.error) {
    const byId = new Map(((lxRes.data ?? []) as Row[]).filter(r => !r.archived_at).map(r => [r.id as string, r]));
    const bySource = new Map<string, string>();
    for (const r of (srcRes.error ? [] : srcRes.data ?? []) as Row[]) if (r.source?.project && r.source?.lang && byId.has(r.id)) bySource.set(`${r.source.project}|${r.source.lang}`, r.id);
    const linked = new Set<string>();
    for (const l of languages) { const id = bySource.get(`${l.projectId}|${l.id}`); if (id) { l.lxId = id; linked.add(id); const r = byId.get(id)!; l.entries = Math.max(l.entries, Number(r.entries) || 0); if (r.updated_at > l.updatedAt) l.updatedAt = r.updated_at; } }
    for (const r of byId.values()) {
      if (linked.has(r.id)) continue;
      languages.push({
        projectId: r.project_id ?? '', projectName: r.project_name ?? 'Standalone language', id: r.id, name: r.name ?? 'Untitled',
        native: r.native_name ?? null, kind: null, script: null, family: r.family ?? null, parent: r.parent_name ?? null,
        entries: Number(r.entries) || 0, rules: 0, stages: 0, grammar: 0, paradigms: 0, lessons: 0, phonology: false, updatedAt: r.updated_at, lxId: r.id,
      });
    }
  }

  // activity
  const activityReady = !actRes.error;
  let activity: DashActivity[];
  if (activityReady) {
    activity = ((actRes.data ?? []) as Row[]).filter(r => live.has(r.project_id)).map(r => {
      const d = (r.detail ?? {}) as Row, n = Number(d.n) || 1;
      const hash = (n === 1 ? d.target || d.area : d.area || d.target) || '';
      return {
        id: String(r.id), projectId: r.project_id, projectName: r.project_name ?? '',
        actor: r.user_id === user.id ? null : (r.user_name ?? 'A collaborator'), mine: r.user_id === user.id,
        kind: r.detail ? r.action : 'legacy', lang: d.lang || null, langName: d.langName || null, n,
        sample: Array.isArray(d.sample) ? d.sample.map(String) : [],
        href: studioUrl(r.project_id) + (typeof hash === 'string' && hash.startsWith('#/') ? hash : ''),
        at: r.at, text: r.detail ? null : (r.summary ?? r.action),
      };
    });
  } else activity = [];
  // projects edited with no recorded activity yet still show up, from their modification date
  const covered = new Set(activity.map(a => a.projectId));
  for (const p of projects) {
    if (covered.has(p.id)) continue;
    activity.push({ id: 'p-' + p.id, projectId: p.id, projectName: p.name, actor: null, mine: p.mine, kind: 'project.edit',
      lang: null, langName: null, n: 1, sample: [], href: studioUrl(p.id), at: p.updatedAt });
  }
  activity.sort((a, b) => b.at.localeCompare(a.at));

  // notes
  const notesReady = !notesRes.error;
  const notes: DashNote[] = notesReady ? ((notesRes.data ?? []) as Row[]).map(r => ({
    id: r.id, body: r.body ?? '', projectId: r.project_id, langId: r.lang_id, langName: r.lang_name, pinned: !!r.pinned, updatedAt: r.updated_at,
  })) : [];

  const invites: DashInvite[] = invRes.error ? [] : ((invRes.data ?? []) as Row[]).map(r => ({
    token: r.token, role: r.role, projectName: r.project_name, invitedBy: r.invited_by, createdAt: r.created_at,
  }));
  const featured: DashFeatured[] = featRes.error ? [] : ((featRes.data ?? []) as Row[]).map(r => ({
    id: r.id, name: r.name, description: r.description, ownerName: r.owner_name, languages: r.languages ?? [], words: r.words ?? 0,
  }));

  const display = ((profileRes.data?.display_name ?? '') as string).trim() || (profileRes.data?.username as string | undefined) || (user.email ?? '').split('@')[0] || 'there';
  return {
    user: { name: display, firstName: display.split(/\s+/)[0] },
    projects, archivedCount: lib.archived.length, languages, activity: activity.slice(0, 80), notes,
    learning: { streak, lastStudied, courses },
    invites, featured,
    ready: { summaries: summariesReady, activity: activityReady, notes: notesReady, archive: lib.archiveReady },
  };
}

/** "2026-12-4" → a sortable number. */
function dayValue(s: string) { const [y, m, d] = s.split('-').map(Number); return (y || 0) * 10000 + (m || 0) * 100 + (d || 0); }
