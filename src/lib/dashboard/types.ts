import type { LibProject } from '@/lib/library';

/* Everything the Home dashboard shows. Filled from the database by load.ts, or from sample.ts for
   the demonstration state; the components never know which. */

export interface DashLanguage {
  projectId: string; projectName: string; id: string; name: string;
  native: string | null; kind: string | null; script: string | null; family: string | null; parent: string | null;
  entries: number; rules: number; stages: number; grammar: number; paradigms: number; lessons: number;
  phonology: boolean; updatedAt: string;
  /** the language's dictionary (lx_languages.id), when it has one: its tools open there */
  lxId?: string | null;
}

export interface DashActivity {
  id: string; projectId: string; projectName: string;
  actor: string | null; mine: boolean;
  kind: string;                 // entry.add, rule.edit, grammar.add, lesson.done, project.edit…
  lang: string | null; langName: string | null;
  n: number; sample: string[];
  href: string; at: string;
  text?: string | null;         // older rows carry a ready-made summary instead
}

export interface DashNote {
  id: string; body: string; projectId: string | null; langId: string | null; langName: string | null;
  pinned: boolean; updatedAt: string;
}

export interface DashLesson { id: string; title: string; best: number | null }
export interface DashCourse { projectId: string; projectName: string; lang: string; name: string; lessons: DashLesson[] }
export interface DashLearning { streak: number; lastStudied: string | null; courses: DashCourse[] }

export interface DashInvite { token: string; role: string; projectName: string; invitedBy: string; createdAt: string }
export interface DashFeatured { id: string; name: string; description: string | null; ownerName: string; languages: string[]; words: number }

export interface DashboardData {
  user: { name: string; firstName: string };
  projects: LibProject[];          // not archived, not in the Trash
  archivedCount: number;
  languages: DashLanguage[];
  activity: DashActivity[];
  notes: DashNote[];
  learning: DashLearning;
  invites: DashInvite[];
  featured: DashFeatured[];
  ready: {
    summaries: boolean;            // false: languages read from the most recent projects only
    activity: boolean;             // false: only "edited the project" lines, from modification dates
    notes: boolean;                // false: notes are kept in this browser until the update is run
    archive: boolean;
  };
  sample?: boolean;                // the demonstration state, never saved
}
