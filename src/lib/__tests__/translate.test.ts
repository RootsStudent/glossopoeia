import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const C = require('../../../public/studio/translate.js');

const D: Record<string, string> = { dog: 'noun', cat: 'noun', bird: 'noun', big: 'adj', small: 'adj', red: 'adj', yellow: 'adj', see: 'verb', eat: 'verb', house: 'noun', in: 'adp', i: 'pron', we: 'pron' };
const lx = { find: (l: string) => (D[l] ? [{ key: l, cat: D[l] }] : []), pref: () => null };
function run(text: string, rules: any[]) {
  const an = C.analyze(text, lx); C.order(an, rules);
  an.sentences.forEach((s: any) => s.out.forEach((t: any) => (t.form = t.lemma)));
  return an;
}
const words = (an: any) => an.sentences.map((s: any) => s.out.map((t: any) => t.lemma).join(' ')).join(' / ');
function correct(an: any, order: string) {
  const pos = new Map(); const leaves = an.sentences[0].out;
  order.split(' ').forEach((w, i) => { const t = leaves.find((x: any) => x.lemma === w && !pos.has(x)); if (t) pos.set(t, i); });
  return pos;
}

test('keeps English order with nothing learned', () => {
  assert.equal(words(run('The big red dog sees the cat.', [])), 'the big red dog see the cat');
});

test('a colour-word rule carries over to new colour words only', () => {
  const rules: any[] = [];
  const an = run('the big red dog', rules);
  const ch = C.changes(an, correct(an, 'the big dog red'), rules);
  assert.equal(ch.ask.length, 1);
  assert.deepEqual(ch.ask[0].options.map(C.ruleText), ['Adjectives go after the noun.', 'Colour words go after the noun.', '“red” goes after the noun.']);
  C.addRule(rules, ch.ask[0].options[1], 'the big red dog');
  assert.equal(words(run('the small yellow dog', rules)), 'the small dog yellow');
});

test('choosing all adjectives moves every adjective', () => {
  const rules: any[] = [];
  const an = run('the big red dog', rules);
  C.addRule(rules, C.changes(an, correct(an, 'the big dog red'), rules).ask[0].options[0]);
  assert.equal(words(run('the small cat', rules)), 'the cat small');
});

test('clause order is learned without a question', () => {
  const rules: any[] = [];
  const an = run('I see the cat', rules);
  const ch = C.changes(an, correct(an, 'i the cat see'), rules);
  assert.equal(ch.ask.length, 0);
  ch.auto.forEach((r: any) => C.addRule(rules, r));
  assert.equal(words(run('we ate the bird in the house', rules)), 'we the bird eat in the house');
});

test('reads tense, number, negation and case', () => {
  const an = run("The dogs won't see me", []);
  const leaves = an.sentences[0].leaves;
  const see = leaves.find((t: any) => t.lemma === 'see'), dog = leaves.find((t: any) => t.lemma === 'dog'), me = leaves.find((t: any) => t.lemma === 'i');
  assert.equal(see.feat.tense, 'fut'); assert.equal(see.feat.neg, 'yes'); assert.equal(see.feat.num, 'pl');
  assert.equal(dog.feat.num, 'pl'); assert.equal(dog.feat.case, 'nom'); assert.equal(me.feat.case, 'acc');
});

test('picks table cells by their labels', () => {
  assert.equal(C.scoreCell({ num: 'pl', case: 'acc' }, ['Plural', 'Nominative']), null);
  assert.ok(C.scoreCell({ num: 'pl', case: 'acc' }, ['Plural', 'Accusative']).s > C.scoreCell({ num: 'pl', case: 'acc' }, ['Plural', 'Forms']).s);
  assert.equal(C.scoreCell({ tense: 'past' }, ['My']), null);
});

test('prepositions give their noun a case, and "my" can use the pronoun', () => {
  const lx2 = { find: (l: string) => (({ house: 'noun', i: 'pron', see: 'verb', mother: 'noun' } as Record<string, string>)[l] ? [{ key: l, cat: ({ house: 'noun', i: 'pron', see: 'verb', mother: 'noun' } as Record<string, string>)[l] }] : []), pref: () => null };
  const an = C.analyze('my mother sees in the house', lx2);
  const leaves = an.sentences[0].leaves;
  const house = leaves.find((t: any) => t.lemma === 'house'), my = leaves.find((t: any) => t.lw === 'my');
  assert.equal(house.feat.case, 'loc');
  assert.ok(my.possPron); assert.equal(my.feat.case, 'gen');
  assert.ok(C.scoreCell({ case: 'loc', num: 'sg' }, ['Singular', 'Locative']).s > 0);
});
test('"what do you have" makes "what" the object', () => {
  const lx3 = { find: (l: string) => (l === 'have' ? [{ key: l, cat: 'verb' }] : l === 'what' ? [{ key: l, cat: 'pron' }] : []), pref: () => null };
  const an = C.analyze('what do you have', lx3);
  const roles = an.sentences[0].items.map((u: any) => u.role);
  assert.deepEqual(roles, ['obj', 'subj', 'verb']);
});
