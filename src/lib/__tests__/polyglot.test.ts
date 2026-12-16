import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alphabetCompare, cells, inflect, spellToIpa, type Paradigm } from '../lexicon/polyglot';

const noun: Paradigm = {
  id: 'n', name: 'Noun', pos: null,
  dims: [{ name: 'Number', values: ['singular', 'plural'] }, { name: 'Case', values: ['nominative', 'genitive'] }],
  rules: [
    { id: '1', cells: ['plural'], when: '[aeiou]$', find: '$', replace: 'r' },
    { id: '2', cells: ['plural'], when: '[^aeiou]$', find: '$', replace: 'ar' },
    { id: '4', cells: ['singular genitive'], when: 'a$', find: 'a$', replace: '' },
    { id: '3', cells: ['genitive'], find: '$', replace: 'is' },
    { id: '5', cells: [], cls: 'anim', find: '^', replace: 'o' },
  ],
};

test('cells are every combination of the dimensions', () => {
  assert.deepEqual(cells(noun).map(c => c.key), ['singular nominative', 'singular genitive', 'plural nominative', 'plural genitive']);
});

test('rules apply in order to the cells they name', () => {
  assert.deepEqual(Object.fromEntries(inflect(noun, 'tala', null)), {
    'singular nominative': 'tala', 'singular genitive': 'talis', 'plural nominative': 'talar', 'plural genitive': 'talaris',
  });
  assert.deepEqual(Object.fromEntries(inflect(noun, 'kem', null)), {
    'singular nominative': 'kem', 'singular genitive': 'kemis', 'plural nominative': 'kemar', 'plural genitive': 'kemaris',
  });
  assert.equal(inflect(noun, 'kem', 'anim').get('singular nominative'), 'okem');
});

test('spelling rules read left to right, first match wins', () => {
  const rules = [
    { id: 'a', spelling: 'sh', ipa: 'ʃ' }, { id: 'b', spelling: 's', ipa: 's' }, { id: 'c', spelling: 'c(?=[ei])', ipa: 's' },
    { id: 'd', spelling: 'c', ipa: 'k' }, { id: 'e', spelling: '^h', ipa: '' }, { id: 'f', spelling: '[aeiou]', ipa: '$&' }, { id: 'g', spelling: 'h', ipa: 'h' },
  ];
  assert.deepEqual(spellToIpa(rules, 'Shace'), { ipa: 'ʃase', missing: [] });
  assert.deepEqual(spellToIpa(rules, 'haha'), { ipa: 'aha', missing: [] });
  assert.deepEqual(spellToIpa(rules, 'cax'), { ipa: 'kax', missing: ['x'] });
});

test('a custom alphabet sorts digraphs as one letter', () => {
  const cmp = alphabetCompare('a b c ch d')!;
  assert.deepEqual(['chad', 'dab', 'cud', 'bad', 'cab'].sort(cmp), ['bad', 'cab', 'cud', 'chad', 'dab']);
  assert.equal(alphabetCompare('  '), null);
});
