import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const W = createRequire(import.meta.url)('../../../public/studio/evolve.js');

const base = () => ({ ...W.defaultConfig(), items: [] as any[] });
const eng = (rules: string[], extra: Record<string, string> = {}) =>
  W.makeEngine({ ...base(), ...extra, items: rules.map(t => ({ t: 'r', text: t, note: '', on: true })) });
const run = (rules: string[], w: string, extra = {}) => { const e = eng(rules, extra); assert.deepEqual(e.errors, []); return e.applyRules(w); };

const EX = createRequire(import.meta.url)('../../../public/studio/examplish.json');
test('the Examplish languages still derive as before', () => {
  const want: Record<string, [string, string][]> = {
    'examplish-simple': [['kalo', 'kal'], ['tunu', 'tun'], ['mesi', 'mesh'], ['pela', 'pel'], ['rika', 'rig'], ['simo', 'sim']],
    'examplish-middle': [['tamu', 'tamu'], ['kepa', 'chevă'], ['diro', 'diru'], ['teko', 'teghu'], ['pati', 'padi'], ['sumi', 'sumi']],
    'examplish-complex': [['kāna', 'kānna'], ['ikesi', 'ikesi'], ['oroto', 'aroto'], ['sumbe', 'sumbe'], ['etaka', 'etaka'], ['malōsa', 'malōssa']],
  };
  for (const [id, pairs] of Object.entries(want)) {
    const L = EX.langs.find((x: any) => x.id === id);
    const e = W.makeEngine(L.cfg);
    assert.deepEqual(e.errors, [], id);
    for (const [proto, now] of pairs) assert.equal(e.derive(proto).was, now, `${id}: ${proto}`);
  }
});
test('a new language starts with no sound changes', () => {
  const c = W.defaultConfig();
  assert.deepEqual(c.items, []);
  assert.equal(W.makeEngine(c).derive('pata').was, 'pata');
});
test('feature matrices: voicing between vowels', () => {
  assert.equal(run(['[voiceless stop] > [voiced] / V _ V'], 'apata'), 'abada');
  assert.equal(run(['[voiceless stop] > [voiced] / V _ V'], 'patak'), 'padak');
});
test('feature matrices pick the closest sound (p → f, t → s)', () => {
  assert.equal(run(['[voiceless stop] > [fricative] / V _ V'], 'apata'), 'afasa');
});
test('feature classes: [labial], [sonorant], negation', () => {
  assert.equal(run(['[labial] > m / _ #'], 'tap'), 'tam');
  assert.equal(run(['[!stressed vowel] > ∅ / C _ C'], 'katAma'.toLowerCase().replace('a', 'A')), 'kAtma');
});
test('stress is a feature: [stressed] vowels', () => {
  assert.equal(run(['[stressed] > [high]'], 'kOta'), 'kUta');
});
test('syllable breaks with $', () => {
  assert.equal(run(['k > h / _ $'], 'akta'), 'ahta');
  assert.equal(run(['k > h / _ $'], 'kata'), 'kata');
});
test('left-to-right and right-to-left application', () => {
  assert.equal(run(['a > b / a _'], 'aaa'), 'abb');
  assert.equal(run(['ltr: a > b / a _'], 'aaa'), 'aba');
  assert.equal(run(['rtl: a > b / _ a'], 'aaa'), 'aba');
});
test('propagate repeats until nothing changes', () => {
  assert.equal(run(['e > i / _ i'], 'eei'), 'eii');
  assert.equal(run(['propagate: e > i / _ i'], 'eei'), 'iii');
});
test('cleanup rules keep applying after later rules', () => {
  assert.equal(run(['h > ∅ / _ #', 's > h / _ #'], 'tas'), 'tah');
  assert.equal(run(['cleanup: h > ∅ / _ #', 's > h / _ #'], 'tas'), 'ta');
});
test('else: the first alternative that changes the word wins', () => {
  assert.equal(run(['k > c / _ i else k > g / _ a'], 'ka'), 'ga');
  assert.equal(run(['k > c / _ i else k > g'], 'ki'), 'ci');
});
test('declared features and symbols', () => {
  const extra = { classes: 'V = a e i o u ā A E I O U\nC = p t k s m n', features: 'Feature +long\nSymbol ā: vowel low central unround +long' };
  assert.equal(run(['[+long] > [-long] / _ #'], 'kā', extra), 'ka');
  assert.equal(run(['[+long] > [-long] / _ #'], 'kāta', extra), 'kāta');
});
test('helpful errors for unknown features and bad prefixes', () => {
  assert.match(eng(['[squishy] > [voiced]']).errors[0].msg, /Unknown feature/);
  assert.match(eng(['ltr rtl: a > b']).errors[0].msg, /not both/);
});
test('spelling rules may have environments', () => {
  const e = eng([], { roman: 's > z / V _ V\nc > ch' });
  assert.equal(e.spell('asa').was, 'aza');
  assert.equal(e.spell('sac').was, 'sach');
});

test('built-in commands', () => {
  const base = { classes: 'V = a e i o u ā ī ə A E I O U Ā Ī Ə\nC = p t k b d g m n ŋ s z f v x ɣ c l r j w', stress: 'penult', input: '', roman: '', ipa: 'ā > aː\nī > iː\nĀ > aː\nĪ > iː', features: '' };
  const run = (rule: string, w: string) => { const e = W.makeEngine({ ...base, items: [{ t: 'r', text: rule, on: true }] }); assert.deepEqual(e.errors, [], rule); return e.derive(w); };
  assert.equal(run('final devoicing', 'kabad').was, 'kabat');
  assert.equal(run('intervocalic voicing', 'pata').was, 'pada');
  assert.equal(run('palatalization', 'kiti').was, 'citi');
  assert.equal(run('vowel reduction', 'banana').was, 'bənanə');
  assert.equal(run('nasal assimilation', 'anpa').was, 'ampa');
  assert.equal(run('apocope', 'banana').was, 'banan');
  assert.equal(run('aphaeresis', 'amina').was, 'mina');
  assert.equal(run('degeminate', 'kotta').was, 'kota');
  assert.equal(run('hiatus', 'kao').was, 'ka');
  assert.equal(run('stress weight', 'amīkus').form, 'amĪkus');
  assert.equal(run('stress weight', 'domina').form, 'dOmina');
});
test('sounds written with ː in the IPA are long without declaring anything', () => {
  const e = W.makeEngine({ classes: 'V = a ā A Ā\nC = k r t', stress: 'penult', input: '', roman: '', ipa: 'ā > aː\nĀ > aː', features: '', items: [{ t: 'r', text: '[+long] > [-long] / _ C C', on: true }] });
  assert.deepEqual(e.errors, []);
  assert.equal(e.derive('kārta').was, 'karta');
});
test('∅ inside a longer result deletes that sound', () => {
  const e = W.makeEngine({ classes: 'V = a o ã õ A O Ã Õ\nC = p k l n', stress: 'penult', input: '', roman: '', ipa: '', features: '', items: [{ t: 'r', text: '{a o A O} n > {ã õ Ã Õ} ∅ / _ #', on: true }] });
  assert.equal(e.derive('kalon').was, 'kalõ');
});
test('* means nothing, ∅ and 0 still work, and ø is an ordinary vowel', () => {
  const run = (rule: string, w: string) => { const e = W.makeEngine({ classes: 'V = a e o ø A E O Ø\nC = p t k s n l', stress: 'penult', input: '', roman: '', ipa: '', features: '', items: [{ t: 'r', text: rule, on: true }] }); assert.deepEqual(e.errors, [], rule); return e.derive(w).was; };
  assert.equal(run('t > * / _ #', 'kat'), 'ka');
  assert.equal(run('* > e / s _ t', 'asta'), 'aseta');
  assert.equal(run('t > ∅ / _ #', 'kat'), 'ka');
  assert.equal(run('t > 0 / _ #', 'kat'), 'ka');
  assert.equal(run('o > ø / _ #', 'kalo'), 'kalø');
  assert.equal(run('{ø Ø} > {e E}', 'pøt'), 'pet');
});
