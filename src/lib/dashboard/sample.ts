import type { LibProject } from '@/lib/library';
import type { DashActivity, DashboardData, DashLanguage } from './types';

/* Sample data for the demonstration state of the Home dashboard: design reviews, screenshots and
   component previews. It is never shown to a real account (load.ts reads only the database), and the
   dashboard marks it with a "Sample data" notice whenever it is used. */

export function sampleDashboard(now = Date.now()): DashboardData {
  const ago = (h: number) => new Date(now - h * 3600e3).toISOString();
  const P = (o: Partial<LibProject> & { id: string; name: string }): LibProject => ({
    description: null, ownerId: 'me', ownerName: 'me', mine: true, folderId: null, visibility: 'private', updatedAt: ago(5), deletedAt: null,
    color: null, languages: [], words: 0, starred: false, archivedAt: null, category: null, ...o,
  });
  const projects: LibProject[] = [
    P({ id: 'p-namarai', name: 'Namarai', category: 'Constructed language', color: 'teal', starred: true, updatedAt: ago(0.6),
      description: 'An agglutinative language of a river people: phonology and grammar in development.', languages: ['Namarai'], words: 412 }),
    P({ id: 'p-proto', name: 'Proto-Namarai', category: 'Historical reconstruction', color: 'rust', updatedAt: ago(27),
      description: 'The reconstructed ancestor of Namarai and its two sisters, with dated sound changes.', languages: ['Proto-Namarai', 'Old Namarai', 'Hill Namarai'], words: 655 }),
    P({ id: 'p-examplish', name: 'Examplish', category: 'Language', color: 'blue', updatedAt: ago(70),
      description: 'Starter language for exploring grammatical structures.', languages: ['Examplish', 'Coastal Examplish'], words: 96 }),
    P({ id: 'p-asl', name: 'Signed lexicon notes', category: 'Research project', color: 'plum', updatedAt: ago(24 * 9), mine: false, ownerName: 'Mara Ortiz', ownerId: 'mara',
      description: 'Shared documentation of handshape-based compounds.', languages: ['Valley Sign'], words: 88 }),
  ];
  const L = (o: Partial<DashLanguage> & { projectId: string; id: string; name: string }): DashLanguage => ({
    projectName: projects.find(p => p.id === o.projectId)!.name, native: null, kind: null, script: null, family: null, parent: null,
    entries: 0, rules: 0, stages: 0, grammar: 0, paradigms: 0, lessons: 0, phonology: false, updatedAt: projects.find(p => p.id === o.projectId)!.updatedAt, ...o,
  });
  const languages: DashLanguage[] = [
    L({ projectId: 'p-namarai', id: 'nam', name: 'Namarai', native: 'Namaraì', kind: 'Constructed language', script: 'Namarai abugida', family: 'Namaric', entries: 412, rules: 0, grammar: 9, paradigms: 4, lessons: 2, phonology: true }),
    L({ projectId: 'p-proto', id: 'pn', name: 'Proto-Namarai', kind: 'Proto-language', family: 'Namaric', entries: 655, rules: 31, stages: 4, grammar: 3, paradigms: 1, phonology: true }),
    L({ projectId: 'p-proto', id: 'on', name: 'Old Namarai', kind: 'Historical stage', family: 'Namaric', parent: 'Proto-Namarai', entries: 655, rules: 12, stages: 2, phonology: true, updatedAt: ago(30) }),
    L({ projectId: 'p-proto', id: 'hn', name: 'Hill Namarai', kind: 'Daughter language', family: 'Namaric', parent: 'Proto-Namarai', entries: 640, rules: 8, stages: 1, phonology: true, updatedAt: ago(52) }),
    L({ projectId: 'p-examplish', id: 'examplish', name: 'Examplish', native: 'Ezamblis', kind: 'Constructed language (starter)', script: 'Latin alphabet', family: 'Examplic languages', entries: 48, rules: 6, stages: 4, grammar: 6, paradigms: 2, lessons: 3, phonology: true }),
    L({ projectId: 'p-examplish', id: 'coastal', name: 'Coastal Examplish', kind: 'Daughter language', script: 'Latin alphabet', family: 'Examplic languages', parent: 'Examplish', entries: 48, rules: 3, stages: 2, paradigms: 2, phonology: true }),
    L({ projectId: 'p-asl', id: 'vs', name: 'Valley Sign', kind: 'Sign language', script: 'Sign notation', entries: 88, grammar: 2, phonology: false }),
  ];
  const A = (id: string, projectId: string, kind: string, h: number, o: Partial<DashActivity> = {}): DashActivity => ({
    id, projectId, projectName: projects.find(p => p.id === projectId)!.name, actor: null, mine: true, kind, lang: null, langName: null,
    n: 1, sample: [], href: '#', at: ago(h), ...o,
  });
  const activity: DashActivity[] = [
    A('a1', 'p-namarai', 'entry.add', 0.6, { langName: 'Namarai', n: 6, sample: ['sùvan', 'mirè', 'talu'] }),
    A('a2', 'p-namarai', 'grammar.edit', 1.5, { langName: 'Namarai', sample: ['Evidentiality'] }),
    A('a3', 'p-namarai', 'phon.edit', 3, { langName: 'Namarai' }),
    A('a4', 'p-proto', 'rule.edit', 27, { langName: 'Proto-Namarai', n: 2, sample: ['{p t k} > {b d g} / V _ V', 'h > * / _ #'] }),
    A('a5', 'p-proto', 'family.edit', 28, { langName: null }),
    A('a6', 'p-asl', 'entry.add', 30, { langName: 'Valley Sign', n: 3, sample: ['FLAT-HAND.RIVER', 'CLAW.STONE'], actor: 'Mara Ortiz', mine: false }),
    A('a7', 'p-examplish', 'lesson.done', 70, { langName: 'Examplish', sample: ['Nature'] }),
    A('a8', 'p-examplish', 'import.add', 75, { langName: 'Examplish', n: 48 }),
  ];
  return {
    user: { name: 'Aria Okafor', firstName: 'Aria' }, projects, archivedCount: 1, languages, activity,
    notes: [
      { id: 'n1', body: 'Try a vowel-harmony rule for Namarai suffixes: front/back, with i neutral.', projectId: 'p-namarai', langId: 'nam', langName: 'Namarai', pinned: true, updatedAt: ago(2) },
      { id: 'n2', body: 'Words still needed: “ferry”, “ford”, “to wade”. Check whether Proto-Namarai *tal- can supply them.', projectId: 'p-proto', langId: 'pn', langName: 'Proto-Namarai', pinned: false, updatedAt: ago(30) },
      { id: 'n3', body: 'Is the inferential evidential a clitic or a suffix? It attaches to the last word of the clause.', projectId: null, langId: null, langName: null, pinned: false, updatedAt: ago(80) },
    ],
    learning: {
      streak: 4, lastStudied: (() => { const d = new Date(now); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; })(),
      courses: [
        { projectId: 'p-examplish', projectName: 'Examplish', lang: 'examplish', name: 'Examplish', lessons: [{ id: 'l1', title: 'Nature', best: 92 }, { id: 'l2', title: 'People and home', best: 75 }, { id: 'l3', title: 'Actions', best: null }] },
        { projectId: 'p-namarai', projectName: 'Namarai', lang: 'nam', name: 'Namarai', lessons: [{ id: 'l1', title: 'Greetings', best: null }, { id: 'l2', title: 'The river', best: null }] },
      ],
    },
    invites: [],
    featured: [
      { id: 'f1', name: 'Kelic family', description: 'A reconstructed family of five languages across three millennia.', ownerName: 'Rowan Hale', languages: ['Proto-Kelic', 'Old Kelic', 'Varn', 'Esk', 'Lowland Kelic'], words: 4820 },
      { id: 'f2', name: 'Tlönic', description: 'A verbless language after Borges: nouns built from adjectives.', ownerName: 'J. Mbeki', languages: ['Tlönic'], words: 312 },
    ],
    ready: { summaries: true, activity: true, notes: true, archive: true },
    sample: true,
  };
}
