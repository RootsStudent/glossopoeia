/* The studio's sound-change engine (public/studio/evolve.js), used by the dictionary's Sound changes page.
   Configuration: classes ("V = a e i", "C = p t k"), stress (penult, initial, final, antepenult),
   spelling maps (input, roman, ipa: "č > tʃ" lines), feature declarations, and an ordered list of
   rules and stage markers. */
import type { SoundConfig } from './client';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const SE = require('../../../public/studio/evolve.js') as {
  defaultConfig: () => SoundConfig;
  makeEngine: (cfg: SoundConfig) => Engine;
};

export interface Derivation { was: string; ipa: string; form: string; stages: { name: string; form: string }[]; steps: { n: number; text: string; before: string; after: string }[] }
export interface Engine { derive: (w: string, o?: Record<string, unknown>) => Derivation; errors: { idx?: number; n?: number; text?: string; msg?: string; error?: string }[] | string[]; ruleCount: number }

export const defaultConfig = (): SoundConfig => ({ ...SE.defaultConfig(), items: [] });

export function normalize(c: Partial<SoundConfig> | null | undefined): SoundConfig {
  const d = defaultConfig();
  return {
    classes: typeof c?.classes === 'string' ? c.classes : d.classes, stress: typeof c?.stress === 'string' ? c.stress : d.stress,
    input: c?.input ?? '', roman: c?.roman ?? '', ipa: c?.ipa ?? '', features: c?.features ?? '',
    items: Array.isArray(c?.items) ? c!.items.filter(it => it && (it.t === 's' || it.t === 'r')).map(it => (it.t === 's' ? { t: 's' as const, name: String(it.name ?? ''), years: it.years ? String(it.years) : undefined } : { t: 'r' as const, text: String(it.text ?? ''), note: it.note ? String(it.note) : undefined, on: it.on !== false })) : [],
  };
}

export function compile(cfg: SoundConfig): { engine: Engine | null; errors: string[] } {
  try {
    const engine = SE.makeEngine(cfg);
    const errors = (engine.errors ?? []).map(e => (typeof e === 'string' ? e : `${e.n != null ? `Rule ${e.n}: ` : ''}${e.msg ?? e.error ?? e.text ?? 'error'}`));
    return { engine, errors };
  } catch (e) { return { engine: null, errors: [(e as Error).message] }; }
}

const lower = (s: string) => s.toLowerCase();
/** A word's development: the new headword and IPA, its earlier forms (oldest first) and each change. */
export function develop(engine: Engine, word: string) {
  const dv = engine.derive(word, {});
  const headword = (dv.was || lower(word)).trim();
  const forms: { label: string; form: string }[] = [];
  for (const st of dv.stages ?? []) {
    const f = lower(String(st.form ?? ''));
    if (!f || forms.some(x => x.form === f)) continue;
    forms.push({ form: f, label: st.name === 'Proto' ? 'Source' : st.name });
  }
  while (forms.length && (forms[forms.length - 1].form === lower(dv.form ?? '') || forms[forms.length - 1].form === headword)) forms.pop();
  const steps = (dv.steps ?? []).map(s => `${s.text}: ${lower(s.before)} → ${lower(s.after)}`);
  return { headword, ipa: (dv.ipa ?? '').replace(/^\[|\]$/g, ''), forms, steps };
}
