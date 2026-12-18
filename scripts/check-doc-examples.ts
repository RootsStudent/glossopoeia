/* Prints every documented example whose result differs: npx tsx scripts/check-doc-examples.ts src/content/docs/*.md */
import { readFileSync } from 'node:fs';
import { compile, run } from '../src/lib/lexicon/sound/phono/notation';
import { docExamples } from './doc-examples';
if (process.argv[2]) for (const f of process.argv.slice(2)) {
  for (const ex of docExamples(readFileSync(f, 'utf8'))) {
    const p = compile(ex.code);
    const errs = p.diagnostics.filter(d => d.severity === 'error');
    if (errs.length) console.log(`${f}:${ex.line} ERRORS`, errs.map(e => `${e.line}: ${e.msg}`).join(' | '));
    for (const [w, want] of ex.rows) { const got = run(p, w).output; if (got !== want) console.log(`${f}:${ex.line}  ${w}: expected ${want}, got ${got}`); }
  }
}
