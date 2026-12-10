import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const T = createRequire(import.meta.url)('../../../public/studio/tags.js');

const word = (tags: string[], extra: Record<string, unknown> = {}) => ({ tags: new Set(tags), f: {}, pos: 'N', posName: 'Noun', was: 'casa', proto: 'casa', ...extra });

test('tag conditions: and, or, not, brackets and words', () => {
  const w = word(['masculine', 'hard', 'animate']);
  assert.equal(T.test('masculine & hard', w), true);
  assert.equal(T.test('masculine and not hard', w), false);
  assert.equal(T.test('masculine but not hard', word(['masculine'])), true);
  assert.equal(T.test('animate | human', word(['human'])), true);
  assert.equal(T.test('(noun | pronoun) & !inanimate', w), true);
  assert.equal(T.test('masculine hard', w), true);
});
test('tag conditions see properties, parts of speech and spelling', () => {
  const w = word([], { f: { Gender: 'feminine' } });
  assert.equal(T.test('feminine', w), true);
  assert.equal(T.test('Gender=feminine', w), true);
  assert.equal(T.test('Gender!=feminine', w), false);
  assert.equal(T.test('noun & ends:a', w), true);
  assert.equal(T.test('pos:N', w), true);
  assert.equal(T.test('proto:^ca', w), true);
});
test('bad conditions are reported, and automatic tag rules parse', () => {
  assert.ok(T.parse('hard &').error);
  assert.ok(T.parse('(a').error);
  const r = T.parseAuto('feminine = noun & ends:a\n# note\nbroken');
  assert.equal(r.rules.length, 1);
  assert.equal(r.errors.length, 1);
  assert.equal(T.test(r.rules[0].ast, word([])), true);
  assert.equal(T.test(r.rules[0].ast, word([], { was: 'cane' })), false);
  assert.deepEqual(T.splitCond('[masculine & !hard] a > e / _ #'), { cond: 'masculine & !hard', rule: 'a > e / _ #' });
  assert.equal(T.describe('masculine & !hard'), 'masculine and not hard');
});
