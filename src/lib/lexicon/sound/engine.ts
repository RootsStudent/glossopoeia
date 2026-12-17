/* Sound changes for the dictionary. Two rule systems:
   - Lexurgy-style rule files (src/lib/lexicon/lexurgy.ts), the default;
   - the studio's classic rule list (public/studio/evolve.js), kept for languages that already use it.
   compileAny() gives one interface over both, so the Sound changes page and derivation don't care which. */
import type { SoundConfig } from '../client';
import { compileLsc, type RunResult } from './lexurgy';
import { simpleToLsc } from './simple';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const SE = require('../../../../public/studio/evolve.js') as {
  defaultConfig: () => SoundConfig;
  makeEngine: (cfg: SoundConfig) => Engine;
};

export interface Derivation { was: string; ipa: string; form: string; stages: { name: string; form: string }[]; steps: { n: number; text: string; before: string; after: string }[] }
export interface Engine { derive: (w: string, o?: Record<string, unknown>) => Derivation; errors: { idx?: number; n?: number; text?: string; msg?: string; error?: string }[] | string[]; ruleCount: number }
export interface Development { headword: string; ipa: string; forms: { label: string; form: string }[]; steps: string[]; trace?: { rule: string; before: string; after: string }[]; warnings?: string[] }
export interface Runner { develop: (word: string) => Development; ruleCount: number }
export interface CompileError { line?: number; idx?: number; msg: string }

export const defaultConfig = (): SoundConfig => ({ ...SE.defaultConfig(), items: [], mode: 'simple', lsc: '', simple: '' });

export function normalize(c: Partial<SoundConfig> | null | undefined): SoundConfig {
  const d = defaultConfig();
  const items: SoundConfig['items'] = Array.isArray(c?.items) ? c!.items.filter(it => it && (it.t === 's' || it.t === 'r')).map(it => (it.t === 's' ? { t: 's' as const, name: String(it.name ?? ''), years: it.years ? String(it.years) : undefined } : { t: 'r' as const, text: String(it.text ?? ''), note: it.note ? String(it.note) : undefined, on: it.on !== false })) : [];
  // languages saved before Lexurgy rules existed keep their classic rules
  const mode: SoundConfig['mode'] = c?.mode === 'lexurgy' || c?.mode === 'studio' || c?.mode === 'simple' ? c.mode : items.length ? 'studio' : 'simple';
  return {
    mode, lsc: typeof c?.lsc === 'string' ? c.lsc : '', simple: typeof c?.simple === 'string' ? c.simple : '',
    classes: typeof c?.classes === 'string' ? c.classes : d.classes, stress: typeof c?.stress === 'string' ? c.stress : d.stress,
    input: c?.input ?? '', roman: c?.roman ?? '', ipa: c?.ipa ?? '', features: c?.features ?? '', items,
  };
}

/* ── classic studio rules ── */
export function compile(cfg: SoundConfig): { engine: Engine | null; errors: string[] } {
  try {
    const engine = SE.makeEngine(cfg);
    const errors = (engine.errors ?? []).map(e => (typeof e === 'string' ? e : `${e.n != null ? `Rule ${e.n}: ` : ''}${e.msg ?? e.error ?? e.text ?? 'error'}`));
    return { engine, errors };
  } catch (e) { return { engine: null, errors: [(e as Error).message] }; }
}

const lower = (s: string) => s.toLowerCase();
/** A word's development under classic rules: the new headword and IPA, its earlier forms (oldest first) and each change. */
export function develop(engine: Engine, word: string): Development {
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

/* ── Lexurgy rules ── */
export function lexurgyDevelopment(r: RunResult, hasRomanizer: boolean, labels: Record<string, string> = {}): Development {
  const headword = r.output.trim();
  const name = (n: string) => labels[n] ?? (n === 'deromanizer' ? 'reading the spelling' : n === 'romanizer' ? 'writing the result' : n.replace(/-/g, ' '));
  const forms: { label: string; form: string }[] = [{ label: 'Source', form: r.input.trim() }];
  for (const s of r.stages) if (s.form && !forms.some(f => f.form === s.form)) forms.push({ label: name(s.name), form: s.form });
  while (forms.length && forms[forms.length - 1].form === headword) forms.pop();
  if (forms.length === 1 && forms[0].form === headword) forms.pop();
  return {
    headword,
    ipa: hasRomanizer ? r.phonetic.trim() : '',
    forms,
    steps: r.trace.map(t => `${name(t.rule)}: ${t.before} → ${t.after}`),
    trace: r.trace.map(t => ({ ...t, rule: name(t.rule) })),
    warnings: r.warnings,
  };
}

export function compileAny(cfg: SoundConfig): { runner: Runner | null; errors: CompileError[] } {
  if (cfg.mode === 'studio') {
    const { engine, errors } = compile(cfg);
    const errs: CompileError[] = ((engine?.errors ?? []) as { idx?: number; msg?: string }[]).filter(e => typeof e === 'object').map(e => ({ idx: e.idx, msg: e.msg ?? 'error' }));
    if (!engine) return { runner: null, errors: errors.map(msg => ({ msg })) };
    return { runner: { develop: w => develop(engine, w), ruleCount: engine.ruleCount }, errors: errs.length ? errs : errors.map(msg => ({ msg })) };
  }
  let text = cfg.lsc ?? '', labels: Record<string, string> = {}, lineMap: number[] | null = null;
  if (cfg.mode === 'simple') {
    const t = simpleToLsc(cfg.simple ?? '');
    if (t.errors.length) return { runner: null, errors: t.errors };
    text = t.lsc; labels = t.labels; lineMap = t.lines;
  }
  const { sc, errors: raw } = compileLsc(text);
  // in the simple notation, say how to declare a feature of your own
  const errors = cfg.mode === 'simple' ? raw.map(e => {
    const m = /^Unknown feature value "[+-]?([\w-]+)"$/.exec(e.msg);
    return m ? { ...e, msg: `Unknown feature “${m[1]}”. Declare it with its pairs of sounds, e.g. Feature ${m[1]}: a e i > ā ē ī` } : e;
  }) : raw;
  if (!sc) return { runner: null, errors: lineMap ? errors.map(e => ({ ...e, line: e.line ? lineMap![e.line - 1] : undefined })) : errors };
  const hasRom = !!sc.rom;
  return {
    runner: {
      ruleCount: sc.ruleCount,
      develop: (w: string) => {
        const r = sc.runWord(w);
        if (r.error) throw new Error(r.error);
        return lexurgyDevelopment(r, hasRom, labels);
      },
    },
    errors: [],
  };
}

/* ── a starting point for new rule files ── */
export const LSC_EXAMPLE = `# Sound changes in Lexurgy notation. Lines starting with # are comments.
# Declarations come first, then rules, which apply top to bottom.

Feature (syllable) +stress
Diacritic ˈ (before) [+stress]

Class vowel {a, e, i, o, u}
Class consonant {p, t, k, b, d, g, f, θ, x, m, n, s, l, r, tʃ}
Class stop {p, t, k}
Class voiced {b, d, g}

# How source spellings are read (optional)
Deromanizer:
    {ph, th, kh} => {f, θ, x}

# Words are divided into syllables automatically
Syllables:
    @consonant? @vowel @consonant?

# Stress the first syllable
stress:
    <syl> => [+stress] / $ _

# Stops become voiced between vowels
lenition:
    @stop => @voiced / @vowel _ @vowel

# Unstressed final vowels are lost
apocope:
    @vowel&[-stress] => * / _ $

# The form at this point is shown as an intermediate stage
Romanizer-middle:
    unchanged

# k before front vowels
palatalization:
    k => tʃ / _ {e, i}

# How results are spelled (optional): no stress marks or syllable breaks
Romanizer:
    tʃ => ch
    Then:
    [+stress] => [-stress]
    . => *
`;

/* ── classic rules → Lexurgy text (best effort; anything it can't translate is left as a comment) ── */
export function studioToLsc(cfg: SoundConfig): string {
  const out: string[] = ['# Converted from the classic rule list. Check each rule: the two notations differ in places.', ''];
  const classes = new Map<string, string[]>();
  for (const line of (cfg.classes || '').split(/\n/)) {
    const m = /^\s*([A-Za-z][A-Za-z0-9]*)\s*=\s*(.+)$/.exec(line);
    if (m) classes.set(m[1], m[2].trim().split(/[\s,]+/).filter(Boolean));
  }
  for (const [n, v] of classes) out.push(`Class ${n} {${v.join(', ')}}`);
  if (classes.size) out.push('');
  const mapRules = (text: string) => text.split(/\n/).map(l => /^\s*(.+?)\s*>\s*(.+?)\s*$/.exec(l)).filter(Boolean).map(m => `    ${m![1]} => ${m![2]}`);
  const der = mapRules(cfg.input || '');
  if (der.length) out.push('Deromanizer:', ...der, '');
  const conv = (s: string) => {
    let t = s.trim();
    t = t.replace(/\s*>\s*/, ' => ').replace(/#/g, '$').replace(/∅/g, '*');
    t = t.replace(/\{([^{}]*)\}/g, (_m, inner: string) => `{${inner.trim().split(/[\s,]+/).filter(Boolean).join(', ')}}`);
    t = t.replace(/(^|[\s{,(_/])([A-Z][A-Za-z0-9]*)(?=$|[\s},)_/])/g, (m, pre: string, name: string) => (classes.has(name) ? `${pre}@${name}` : m));
    return t;
  };
  let n = 0;
  for (const it of cfg.items) {
    if (it.t === 's') {
      const name = (it.name || 'stage').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'stage';
      out.push(`Romanizer-${name}:`, '    unchanged', '');
      continue;
    }
    n++;
    const raw = it.text.trim();
    if (!raw) continue;
    const prefix = it.on ? '' : '# (switched off) ';
    if (!/>/.test(raw) || /^re\s/.test(raw)) { out.push(`# rule ${n} could not be converted: ${raw}`, ''); continue; }
    if (it.note) out.push(`# ${it.note}`);
    out.push(`${prefix}rule-${n}:`, `${prefix}    ${conv(raw)}`, '');
  }
  const rom = mapRules(cfg.roman || '');
  if (rom.length) out.push('Romanizer:', ...rom, '');
  return out.join('\n');
}

/* ── classic rules → simple notation (nearly the same notation; built-in commands are left as notes) ── */
export function studioToSimple(cfg: SoundConfig): string {
  const out: string[] = ['# Converted from the classic rule list.', ''];
  for (const line of (cfg.classes || '').split(/\n/)) { const m = /^\s*([A-Za-z][A-Za-z0-9]*)\s*=\s*(.+)$/.exec(line); if (m) out.push(`${m[1]} = ${m[2].trim()}`); }
  out.push('');
  for (const line of (cfg.input || '').split(/\n/)) { const m = /^\s*(.+?)\s*>\s*(.+?)\s*$/.exec(line); if (m) out.push(`Read: ${m[1]} > ${m[2]}`); }
  const stress = ({ penult: 'penult', initial: 'first', final: 'last', antepenult: 'antepenult' } as Record<string, string>)[cfg.stress];
  let n = 0;
  for (const it of cfg.items) {
    if (it.t === 's') { out.push('', `== ${it.name || 'Stage'} ==`, ''); continue; }
    n++;
    const raw = it.text.trim();
    if (!raw) continue;
    if (it.note) out.push(`# ${it.note}`);
    if (!/>/.test(raw) || /^re\s/.test(raw)) { out.push(`# rule ${n} could not be converted: ${raw}`); continue; }
    out.push(`${it.on ? '' : '# (switched off) '}${raw}`);
  }
  out.push('');
  for (const line of (cfg.roman || '').split(/\n/)) { const m = /^\s*(.+?)\s*>\s*(.+?)\s*$/.exec(line); if (m) out.push(`Write: ${m[1]} > ${m[2]}`); }
  if (stress) out.splice(2, 0, `# The classic rules stressed the ${stress} syllable; to use it, add “Syllables: (C) V (C)” and “Stress: ${stress}”.`);
  return out.join('\n').replace(/\n{3,}/g, '\n\n');
}
