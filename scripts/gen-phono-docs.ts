/* Writes the generated parts of the sound change documentation from the engine's own tables,
   so the reference can't drift from what the engine does:
     src/content/docs/sc-reference.md   features, symbols, diacritics, built-in classes
     src/content/docs/sc-examples.md    the three example sets
   Run:  npx tsx scripts/gen-phono-docs.ts   (the tests check the files are up to date) */
import fs from 'node:fs';
import path from 'node:path';
import { BASE_SYMBOLS, DIACRITICS, FEATURES, SUPRA_NAMES } from '../src/lib/lexicon/sound/phono/features';
import { BUILTIN_CLASSES } from '../src/lib/lexicon/sound/phono/notation';
import { EXAMPLE_SETS } from '../src/lib/lexicon/sound/phono/examples';

const hex = (s: string) => [...s].map(c => 'U+' + c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')).join(' ');
const onCircle = (ch: string) => (/^\p{M}+$/u.test(ch) ? '◌' + ch : ch);
const cell = (s: string) => s.replace(/\|/g, '\\|');

export function referenceDoc(): string {
  const o: string[] = [];
  o.push('# Notation reference', '');
  o.push('Every feature, symbol, diacritic and built-in class the sound change engine knows, taken directly from the engine. For how to use them, see [Features and natural classes](sc-features) and [IPA, diacritics and Unicode](sc-ipa).', '');
  o.push('## Statements', '');
  o.push('| Statement | Meaning |', '|---|---|');
  const st: [string, string][] = [
    ['`target > change / environment`', 'A rule. `->` and `→` work as arrows too. The environment is optional.'],
    ['`… unless environment`', 'An exception: the rule does not apply there.'],
    ['`… @ltr` `@rtl` `@repeat`', 'Application options, at the end of a rule.'],
    ['`== Name ==` or `section Name`', 'A section. Its result is kept as an earlier form.'],
    ['`class Name = …`', 'A natural class: features, sounds, lists or other classes.'],
    ['`let NAME = …`', 'A variable: any value (a sound, a sequence, a matrix, a list).'],
    ['`func name(%a, %b):`', 'A function. Its rules are indented on the lines below.'],
    ['`name(x, y)`', 'A call: runs the function’s rules with `%a` = x and `%b` = y.'],
    ['`feature name`', 'A binary feature of your own; every sound starts as `[-name]`.'],
    ['`symbol x = …`', 'A sound of your own, or a digraph treated as one sound.'],
    ['`diacritic ◌̄ = [+long]`', 'What a diacritic or modifier letter means.'],
    ['`stress penult`', 'Puts stress on every word: `first`, `second`, `last`, `penult`, `antepenult`, or `clear`; add `unless stressed` to keep marked stress.'],
    ['`read x > y` · `write x > y`', 'Spelling read before the rules, and written after them.'],
    ['`// comment` · `# comment`', 'Comments: `//` anywhere, `#` at the start of a line.'],
  ];
  for (const [a, b] of st) o.push(`| ${a} | ${cell(b)} |`);
  o.push('', '## Inside rules', '');
  o.push('| Notation | Meaning | Where |', '|---|---|---|');
  const syn: [string, string, string][] = [
    ['`p` `t͡s` `aː`', 'IPA sounds, with their diacritics', 'anywhere'],
    ['`[+voice, -sonorant]`', 'A feature matrix: sounds with all these values; after the arrow, a change of these features', 'anywhere'],
    ['`[αvoice]` `[-αvoice]`', 'Agreement: the same (or opposite) value as another α in the rule', 'anywhere'],
    ['`V` `STOP` `Name`', 'A class or variable (names start with a capital letter)', 'anywhere'],
    ['`V[+high]`', 'A class restricted by features', 'anywhere'],
    ['`{p t k}` `{a, ei, 0}`', 'A list: any one of the items; lists before and after the arrow pair up in order', 'anywhere'],
    ['`0` `∅`', 'Nothing: `0` alone before the arrow inserts, after it deletes', 'target, change'],
    ['`1` `2[+long]`', 'The first, second … part of the target (metathesis, copying, lengthening)', 'change'],
    ['`V1` `[+syllabic]1`', 'An index: the same sound wherever the same number appears; after the arrow, that sound', 'anywhere'],
    ['`_`', 'Where the target is', 'environment'],
    ['`#`', 'A word edge', 'environment'],
    ['`(C)`', 'Optional', 'environment'],
    ['`…` `...`', 'Anything in between (within the word)', 'environment'],
    ['`C*`', 'Any number, including none', 'environment'],
    ['`!V`', 'Any one sound that is not a V', 'environment'],
    ['`,`', 'Separates environments: `/ #_, V_V`', 'environment'],
    ['`%x`', 'A parameter, inside a function', 'function bodies'],
  ];
  for (const [a, b, c] of syn) o.push(`| ${a} | ${cell(b)} | ${c} |`);

  o.push('', '## Features', '');
  o.push('Values are `+`, `-`, or not specified (consonants have no value for [tense]; non-coronals none for [anterior] and [distributed]). Abbreviations work anywhere a feature name does.', '');
  o.push('| Feature | Abbreviations | Group | Meaning |', '|---|---|---|---|');
  for (const f of FEATURES) o.push(`| \`${f.name}\` | ${(f.aliases ?? []).map(a => '`' + a + '`').join(' ')} | ${f.group} | ${cell(f.desc)} |`);

  o.push('', '## Built-in classes', '');
  o.push('| Class | Definition | Contains |', '|---|---|---|');
  for (const [n, def, d] of BUILTIN_CLASSES) o.push(`| \`${n}\` | \`${def}\` | ${cell(d)} |`);
  o.push('', 'Define a class with the same name to replace a built-in one in your rules.');

  o.push('', '## Consonants', '');
  o.push('| Symbol | Unicode | Description | Features (+) |', '|---|---|---|---|');
  for (const s of BASE_SYMBOLS.filter(x => x.kind === 'consonant')) o.push(`| ${s.sym} | ${hex(s.sym)} | ${s.desc} | ${Object.entries(s.bundle).filter(([, v]) => v === '+').map(([f]) => f).join(', ')} |`);
  o.push('', '## Vowels', '');
  o.push('| Symbol | Unicode | Description | Features (+) |', '|---|---|---|---|');
  for (const s of BASE_SYMBOLS.filter(x => x.kind === 'vowel')) o.push(`| ${s.sym} | ${hex(s.sym)} | ${cell(s.desc)} | ${Object.entries(s.bundle).filter(([, v]) => v === '+').map(([f]) => f).join(', ')} |`);

  o.push('', '## Diacritics and modifier letters', '');
  o.push('Marks with features change the sound’s features; the others are kept with the sound, matched as written, and carried through every change.', '');
  o.push('| Mark | Unicode | Name | Feature effect |', '|---|---|---|---|');
  for (const d of DIACRITICS) o.push(`| ${onCircle(d.ch)} | ${hex(d.ch)} | ${cell(d.name)}${d.note ? ` (${cell(d.note)})` : ''} | ${Object.keys(d.effect).length ? Object.entries(d.effect).map(([f, v]) => '`' + v + f + '`').join(' ') : 'kept as written'}${d.coronalOnly ? ' (on coronals)' : ''} |`);
  o.push('', '## Stress and boundaries', '');
  o.push('| Mark | Unicode | Name |', '|---|---|---|');
  for (const [c, n] of Object.entries(SUPRA_NAMES)) o.push(`| ${cell(c)} | ${hex(c)} | ${n} |`);
  o.push('', 'These are transparent to rules: `p > b / V_V` matches across a stress mark or syllable break, which stays in place. Mention one in an environment to require it, e.g. `ˈC*_` for the vowel of a stressed syllable.', '');
  return o.join('\n');
}

export function examplesDoc(): string {
  const o: string[] = [];
  o.push('# Example sets', '');
  o.push('Three collections of sound changes that show the notation at work, from single substitutions to functions with parameters. They are not languages: each example is a small, self-contained process. Open **Examples** below the editor to load a set; its words appear under **Test words**, each checked against the result given here. Every example below is run by Glossopoeia’s tests, so the results shown are exactly what the engine produces.', '');
  for (const set of EXAMPLE_SETS) {
    o.push(`## ${set.title}`, '', set.about, '');
    for (const ex of set.examples) {
      o.push(`### ${ex.title}`, '', ex.about, '', '```', ex.code, '```', '');
      o.push('| Input | Output |', '|---|---|');
      for (const [a, b] of ex.words) o.push(`| ${a} | ${b} |`);
      o.push('', `**Why:** ${ex.why}`, '');
    }
  }
  return o.join('\n');
}

if (process.argv[1] && /gen-phono-docs/.test(process.argv[1])) {
  const dir = path.join(process.cwd(), 'src/content/docs');
  fs.writeFileSync(path.join(dir, 'sc-reference.md'), referenceDoc());
  fs.writeFileSync(path.join(dir, 'sc-examples.md'), examplesDoc());
  console.log('wrote sc-reference.md and sc-examples.md');
}
