/* Writes the generated parts of the sound change documentation from the engine's own tables,
   so the reference can't drift from what the engine does:
     src/content/docs/sc-reference.md   features, symbols, diacritics, built-in classes
     src/content/docs/sc-examples.md    the three example sets
   Run:  npx tsx scripts/gen-phono-docs.ts   (the tests check the files are up to date) */
import fs from 'node:fs';
import path from 'node:path';
import { ALL_FEATURES, BASE_SYMBOLS, DIACRITICS, SUPRA_NAMES } from '../src/lib/lexicon/sound/phono/features';
import { BUILTIN_CLASSES } from '../src/lib/lexicon/sound/phono/notation';
import { EXAMPLE_SETS } from '../src/lib/lexicon/sound/phono/examples';

const hex = (s: string) => [...s].map(c => 'U+' + c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')).join(' ');
const onCircle = (ch: string) => (/^\p{M}+$/u.test(ch) ? '◌' + ch : ch);
const cell = (s: string) => s.replace(/\|/g, '\\|');

export function referenceDoc(): string {
  const o: string[] = [];
  o.push('# Notation reference', '');
  o.push('Every feature, symbol, diacritic and built-in class the sound changer knows, listed from the sound changer itself. For how to use them, see [Features and natural classes](sc-features) and [IPA, diacritics and Unicode](sc-ipa).', '');
  o.push('## Statements', '');
  o.push('| Statement | Meaning |', '|---|---|');
  const st: [string, string][] = [
    ['`target > change / environment`', 'A rule: the target becomes the change in the given environment. The environment is optional.'],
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
    ['`stress penult`', 'Puts primary stress on every word: `first`, `second`, `last`, `penult`, `antepenult`, or `clear`; add `unless stressed` to keep marked stress. See [Stress and syllable weight](#stress-and-syllable-weight).'],
    ['`stress penult if heavy else antepenult`', 'Stress that depends on syllable weight. `first heavy` and `last heavy` pick the first or last heavy syllable.'],
    ['`stress secondary alternate`', 'Secondary stress: `alternate` (every second syllable from the main stress; add `left` or `right` for one side), `first`, `last`, `heavy`, or `clear`.'],
    ['`weight coda`', 'Which syllables are heavy (two moras): `weight long` (long vowels and diphthongs, the default) or `weight coda` (closed syllables too).'],
    ['`read x > y` · `write x > y`', 'Spelling read before the rules, and written after them.'],
    ['`// comment` · `# comment`', 'Comments: `//` anywhere, `#` at the start of a line.'],
  ];
  for (const [a, b] of st) o.push(`| ${a} | ${cell(b)} |`);
  o.push('', '## Inside rules', '');
  o.push('| Notation | Meaning | Where |', '|---|---|---|');
  const syn: [string, string, string][] = [
    ['`p` `t͡s` `aː`', 'IPA sounds, with their diacritics', 'anywhere'],
    ['`[+voice, -sonorant]`', 'A feature matrix: sounds with all these values; after the arrow, a change of these features', 'anywhere'],
    ['`[=voice]` `[!voice]`', 'Agreement: the same (=) or the opposite (!) value as the sound matched by `=voice` elsewhere in the rule', 'anywhere'],
    ['`[x=back, x!front]`', 'A named variable: a lowercase letter before `=` or `!` links different features, here backness to the opposite frontness', 'anywhere'],
    ['`[=place]` `[=manner]` `[=laryngeal]`', 'Agreement in a whole group of features at once: `N > [=place] / _[=place, -syllabic]`', 'anywhere'],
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
    ['`+` `.` `ˈ` `ˌ`', 'A morpheme boundary, syllable break or stress mark written in the word. Rules look through them unless they mention one, which then requires it there: `t > d / _+V`', 'environment'],
  ];
  for (const [a, b, c] of syn) o.push(`| ${a} | ${cell(b)} | ${c} |`);

  o.push('', '## Features', '');
  o.push('Values are `+`, `-`, or not specified (consonants have no value for [tense]; non-coronals none for [anterior] and [distributed]). Abbreviations work anywhere a feature name does.', '');
  o.push('Every place and manner of articulation also has a name you can use as a feature: `[+bilabial]`, `[+velar]`, `[+plosive]`, `[+fricative]`, `[+obstruent]`. So b is `[+voice, +bilabial, +plosive]`. Before the arrow, `[+velar]` matches every velar consonant and `[-velar]` every other sound. After the arrow, `[+velar]` moves the sound to the velar place and keeps its manner and voicing (`[+velar] > [+palatal] / _[+front]` turns k into c and g into ɟ); `[+fricative]` keeps place and voicing (`[+plosive, +voice] > [+fricative] / V_V` turns b d g into β ð ɣ). A name with − can’t be used after the arrow, because it doesn’t say what the sound becomes. Opposites such as `obstruent` and `voiceless` are the same as `[-sonorant]` and `[-voice]`.', '');
  o.push('| Feature | Abbreviations | Group | Meaning |', '|---|---|---|---|');
  for (const f of ALL_FEATURES) o.push(`| \`${f.name}\` | ${(f.aliases ?? []).map(a => '`' + a + '`').join(' ')} | ${f.group} | ${cell(f.desc)} |`);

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
  o.push('', '## Stress and syllable weight', '');
  o.push('Stress is written in the word with ˈ (primary) and ˌ (secondary) before the syllable, and read as features of its vowel:', '');
  o.push('| Feature or class | Meaning |', '|---|---|');
  for (const [a, b] of [
    ['`[+stress]`, `STRESSED`', 'Primary stress. `V > [+stress]` moves the ˈ mark to that vowel; the word’s other primary stress goes.'],
    ['`[+secondary]`, `SECONDARY`', 'Secondary stress. `V > [+secondary]` puts a ˌ mark before the syllable; `[-secondary]` removes it.'],
    ['`[-stress, -secondary]`, `UNSTRESSED`', 'No stress.'],
    ['`[+heavy]`, `HEAVY`', 'A heavy syllable: two moras. A long vowel (aː) or a diphthong (ai, au, ai̯) is always heavy; after `weight coda`, so is any closed syllable (one ending in a consonant). Weight follows from the word, so it is matched but not changed: change [+long] or the consonants instead.'],
    ['`[-heavy]`, `[+light]`, `LIGHT`', 'A light syllable: one mora.'],
    ['`[+closed]`, `CLOSED`', 'A closed syllable: one that ends in a consonant. `[-closed]` and `OPEN` are open syllables. Like weight, it follows from the word.'],
  ] as [string, string][]) o.push(`| ${a} | ${cell(b)} |`);
  o.push('', 'Syllables are found from the vowels: each consonant cluster between vowels gives its last consonant (or an obstruent and a liquid or glide) to the next syllable and the rest to the one before.', '');
  o.push('Statements that place stress on every word:', '');
  o.push('| Statement | What it does |', '|---|---|');
  for (const [a, b] of [
    ['`stress penult`', 'Primary stress on the second-last syllable. Also `first`, `second`, `last`, `antepenult`. A word too short for the place takes the nearest syllable.'],
    ['`weight coda` then `stress penult if heavy else antepenult`', 'Latin: the penult if it is heavy, otherwise the antepenult. Choices are tried in order.'],
    ['`stress last heavy else first`', 'The last heavy syllable; in a word with none, the first syllable.'],
    ['`stress first heavy else last`', 'The first heavy syllable, or else the last.'],
    ['`stress penult unless stressed`', 'Leaves words that already have a primary stress alone.'],
    ['`stress secondary alternate`', 'Secondary stress on every second syllable counting away from the primary stress, on both sides. `alternate left` and `alternate right` do one side only.'],
    ['`stress secondary first` / `last`', 'Secondary stress on the first (or last) syllable, unless that is next to the primary stress.'],
    ['`stress secondary heavy`', 'Secondary stress on every heavy syllable without primary stress.'],
    ['`stress clear` · `stress secondary clear`', 'Remove all primary (or secondary) stress marks.'],
  ] as [string, string][]) o.push(`| ${a} | ${cell(b)} |`);
  o.push('', 'Rules then use stress and weight like any other feature: `[+stress, -heavy] > [+long]` lengthens stressed vowels in light syllables, `UNSTRESSED > ə / _#` reduces unstressed final vowels, and `[+secondary] > [+stress]` turns secondary stress into primary.', '');
  o.push('', '## Tone', '');
  o.push('Tone marks on a vowel are features. A vowel has one tone: giving it a new one replaces the old.', '');
  o.push('| Mark | Feature |', '|---|---|');
  for (const [m, f] of [['á', 'hightone'], ['ā', 'midtone'], ['à', 'lowtone'], ['ǎ', 'rising'], ['â', 'falling']]) o.push(`| ${m} | \`[+${f}]\` |`);
  o.push('', 'Extra-high and extra-low marks (ő ȁ), other contours and tone letters (˥ ˦ ˧ ˨ ˩) are kept with the vowel and matched as written. Write `diacritic ◌̄ = [+long]` to use the macron for length instead of mid tone.', '');
  o.push('', '## Stress and boundaries', '');
  o.push('| Mark | Unicode | Name |', '|---|---|---|');
  for (const [c, n] of Object.entries(SUPRA_NAMES)) o.push(`| ${cell(c)} | ${hex(c)} | ${n} |`);
  o.push('', 'These are transparent to rules: `p > b / V_V` matches across a stress mark or syllable break, which stays in place. Mention one in an environment to require it, e.g. `ˈC*_` for the vowel of a stressed syllable.', '');
  return o.join('\n');
}

export function examplesDoc(): string {
  const o: string[] = [];
  o.push('# Example sets', '');
  o.push('Three collections of sound changes that show the notation at work, from single substitutions to functions with parameters. They are not languages: each example is a small, self-contained process. Open **Examples** below the editor to load a set; its words appear under **Test words**, each checked against the result given here. Every example below is run by Glossopoeia’s tests, so the results shown are exactly what the sound changer produces.', '');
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
