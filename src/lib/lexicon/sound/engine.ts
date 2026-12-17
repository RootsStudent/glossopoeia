/* Sound changes for the dictionary: one notation, the phonological notation in ./phono.
   compileAny() gives the Sound changes page and derivation a runner for a language's rules.
   Rules a language had before this notation stay stored in its configuration (simple, lsc, items);
   ./phono/convert.ts carries them over into the editor when the user asks. */
import type { SoundConfig } from '../client';
import { compile as compilePhono, run as runPhono, type Program } from './phono/notation';

export interface Development { headword: string; ipa: string; forms: { label: string; form: string }[]; steps: string[]; trace?: { rule: string; before: string; after: string }[]; warnings?: string[] }
export interface Runner { develop: (word: string) => Development; ruleCount: number }
export interface CompileError { line?: number; idx?: number; msg: string }

export const defaultConfig = (): SoundConfig => ({ mode: 'phono', code: '', tests: '', simple: '', lsc: '', classes: '', stress: 'penult', input: '', roman: '', ipa: '', features: '', items: [] });

/** a saved configuration, complete; earlier rules are kept exactly as they were saved */
export function normalize(c: Partial<SoundConfig> | null | undefined): SoundConfig {
  const d = defaultConfig();
  const str = (v: unknown, dv: string) => (typeof v === 'string' ? v : dv);
  const items: SoundConfig['items'] = Array.isArray(c?.items) ? c!.items.filter(it => it && (it.t === 's' || it.t === 'r')).map(it => (it.t === 's' ? { t: 's' as const, name: String(it.name ?? ''), years: it.years ? String(it.years) : undefined } : { t: 'r' as const, text: String(it.text ?? ''), note: it.note ? String(it.note) : undefined, on: it.on !== false })) : [];
  return {
    mode: c?.mode === 'phono' || c?.mode === 'simple' || c?.mode === 'lexurgy' || c?.mode === 'studio' ? c.mode
      : items.length ? 'studio' : str(c?.simple, '').trim() ? 'simple' : str(c?.lsc, '').trim() ? 'lexurgy' : 'phono',
    code: str(c?.code, ''), tests: str(c?.tests, ''), simple: str(c?.simple, ''), lsc: str(c?.lsc, ''),
    classes: str(c?.classes, d.classes), stress: str(c?.stress, d.stress), input: str(c?.input, ''), roman: str(c?.roman, ''), ipa: str(c?.ipa, ''), features: str(c?.features, ''),
    items,
  };
}

/** a word's development under the rules */
export function phonoDevelopment(prog: Program, word: string): Development {
  const r = runPhono(prog, word);
  const forms: { label: string; form: string }[] = [{ label: 'Source', form: r.input }];
  for (const s of r.stages) if (s.form && !forms.some(f => f.form === s.form)) forms.push({ label: s.name, form: s.form });
  while (forms.length && forms[forms.length - 1].form === r.output) forms.pop();
  return {
    headword: r.spelled, ipa: r.output, forms,
    steps: r.trace.map(t => `${t.label}: ${t.before} → ${t.after}`),
    trace: r.trace.map(t => ({ rule: t.label, before: t.before, after: t.after })),
    warnings: r.warnings.map(w => w.msg),
  };
}

/** a runner for the rules in the editor; none while they have errors */
export function compileAny(cfg: SoundConfig): { runner: Runner | null; errors: CompileError[] } {
  const prog = compilePhono(cfg.code ?? '');
  const errors = prog.diagnostics.filter(d => d.severity === 'error').map(d => ({ line: d.line, msg: d.msg }));
  if (!prog.ok) return { runner: null, errors };
  return { runner: { develop: w => phonoDevelopment(prog, w), ruleCount: prog.steps.filter(s => s.kind === 'rule').length }, errors: [] };
}
