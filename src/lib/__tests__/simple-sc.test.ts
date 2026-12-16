import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simpleToLsc, SIMPLE_EXAMPLE } from '../lexicon/sound/simple';
import { compileLsc } from '../lexicon/sound/lexurgy';

const run = (text: string, words: string[]) => {
  const t = simpleToLsc(text);
  assert.deepEqual(t.errors, []);
  const { sc, errors } = compileLsc(t.lsc);
  assert.deepEqual(errors, [], t.lsc);
  return words.map(w => sc!.runWord(w).output);
};

test('classes, word edges, deletion and simultaneous changes', () => {
  assert.deepEqual(run('V = a e i o u\nC = p t k\np > b / V_V\nk > 0 / _#\na > e; e > a\n', ['apak', 'tea']), ['ebe', 'tae']);
});

test('lists, optional sounds, several places and exceptions', () => {
  assert.deepEqual(run('V = a e i\nC = p t s\ns > h / V _ V unless _ i\nt > d / #_, _#\na > o / _ (C) i\n{p t} > {b d} / s _', ['asa', 'asi', 'tat', 'api', 'apsi', 'spa']), ['aha', 'osi', 'dad', 'opi', 'apsi', 'sba']);
});

test('named rules with steps, otherwise and options', () => {
  assert.deepEqual(run('Seq:\n  a > b\n  b > c\nAlt:\n  x > y\n  otherwise c > d\nHarmony (repeat):\n  e > i / i … _\n', ['ab', 'xc', 'ieee']), ['dd', 'yc', 'iiii']);
});

test('syllables, stress, stages and spelling', () => {
  const t = simpleToLsc(SIMPLE_EXAMPLE);
  assert.deepEqual(t.errors, []);
  const { sc } = compileLsc(t.lsc);
  const r = sc!.runWord('phetoki');
  assert.equal(r.output, 'fedog');
  assert.equal(sc!.runWord('kike').phonetic, 'ˈtʃig');
  assert.equal(r.phonetic, 'ˈfe.dog');
  assert.equal(t.labels[r.stages[0].name], 'Middle period');
  assert.ok(r.trace.some(x => t.labels[x.rule] === 'Lenition'));
});

test('problems point at the line that has them', () => {
  const t = simpleToLsc('V = a e\nthis is not a rule\np >\n> b\n');
  assert.deepEqual(t.errors.map(e => e.line), [2, 3, 4]);
  const u = simpleToLsc('V = a e\n\np > [nonsense]\n');
  const { errors } = compileLsc(u.lsc);
  assert.equal(u.lines[errors[0].line - 1], 3);
});
