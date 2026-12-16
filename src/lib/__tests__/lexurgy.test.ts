import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compileLsc } from '../lexicon/sound/lexurgy';

const run = (lsc: string, words: string[]) => {
  const { sc, errors } = compileLsc(lsc);
  assert.deepEqual(errors, []);
  return words.map(w => { const r = sc!.runWord(w); assert.equal(r.error, null); return r.output; });
};

test('simple rules, lists and environments', () => {
  assert.deepEqual(run(`
Class vowel {a, e, i, o, u}
voicing:
    {p, t, k} => {b, d, g} / @vowel _ @vowel
final-loss:
    @vowel => * / _ $ // @vowel _
`, ['apata', 'kitoa', 'pak']), ['abad', 'kidoa', 'pak']);
});

test('expressions in one rule apply at once; earlier ones take priority', () => {
  assert.deepEqual(run(`
swap:
    a => e
    e => a
cluster:
    st => s
    ts => t
`, ['tea', 'stats']), ['tae', 'set']);  // stats → stets (swap) → set
});

test('features, symbols and diacritics', () => {
  assert.deepEqual(run(`
Feature voice(*unvoiced, voiced)
Feature manner(stop, fricative)
Feature +long
Diacritic ː [+long]
Symbol p [stop]
Symbol b [voiced stop]
Symbol f [fricative]
Symbol v [voiced fricative]
spirantize:
    [stop] => [fricative] / a _ a
lengthen:
    a => [+long] / _ $
`, ['aba', 'apa', 'pa']), ['avaː', 'afaː', 'paː']);
});

test('feature variables copy values', () => {
  assert.deepEqual(run(`
Feature place(labial, coronal, velar)
Feature manner(stop, nasal)
Symbol p [labial stop]
Symbol t [coronal stop]
Symbol k [velar stop]
Symbol m [labial nasal]
Symbol n [coronal nasal]
Symbol ŋ [velar nasal]
assimilate:
    [nasal] => [$place] / _ [stop $place]
`, ['anpa', 'imka', 'unta']), ['ampa', 'iŋka', 'unta']);
});

test('captures, repeaters and negation', () => {
  assert.deepEqual(run(`
Class cons {p, t, k, s, n, r}
Class vowel {a, i, u}
degeminate:
    @cons$1 $1 => $1 *
metathesis:
    r @vowel$1 => $1 r / _ @cons
cluster:
    @cons => * / _ @cons+ @vowel
not-after-s:
    k => x / !s _
`, ['atta', 'arak', 'karta', 'starka', 'aski']), ['ata', 'aarx', 'kata', 'taxa', 'axi']);  // arak → aark (metathesis) → aarx
});

test('Then and Else blocks', () => {
  assert.deepEqual(run(`
chain:
    a => b
    Then:
    b => c
fallback:
    x => y
    Else:
    c => d
`, ['ab', 'xc']), ['dd', 'yc']);
});

test('propagate, deferred and cleanup rules', () => {
  assert.deepEqual(run(`
harmony propagate:
    e => i / i _
    e => i / i [] _
merge defer:
    ii => i
no-h cleanup:
    h => *
use:
    :merge
add-h:
    a => ha
`, ['ieee', 'iia']), ['ii', 'ia']);  // ieee → iiie → iiii (propagate) → ii (merge); h is cleaned up at once
});

test('syllables, stress and <syl>', () => {
  assert.deepEqual(run(`
Feature (syllable) +stress
Diacritic ˈ (before) [+stress]
Class vowel {a, e, i, o, u}
Class cons {p, t, k, m, n, s, l, r}
Syllables:
    @cons? @vowel @cons?
penult:
    <syl> => [+stress] / _ <syl> $
`, ['kamina', 'salata', 'ko']), ['ka.ˈmi.na', 'sa.ˈla.ta', 'ko']);
});

test('deromanizer, intermediate romanizer and romanizer', () => {
  const { sc } = compileLsc(`
Deromanizer:
    sh => ʃ
palatal:
    s => ʃ / _ i
Romanizer-old:
    unchanged
loss:
    i => * / _ $
Romanizer:
    ʃ => sh
`);
  const r = sc!.runWord('shasi');
  assert.equal(r.output, 'shash');
  assert.equal(r.phonetic, 'ʃaʃ');
  assert.deepEqual(r.stages, [{ name: 'old', form: 'ʃaʃi' }]);
  assert.deepEqual(r.trace.map(t => t.rule), ['deromanizer', 'palatal', 'loss', 'romanizer']);
});

test('multiple words and word boundaries', () => {
  assert.deepEqual(run(`
final:
    t => d / _ $
join:
    $$ => * / n _ a
`, ['pat kat', 'un aka']), ['pad kad', 'unaka']);
});

test('errors point at their line', () => {
  const { sc, errors } = compileLsc('Class v {a, e}\n\nbroken:\n    [nope] => a\n');
  assert.equal(sc, null);
  assert.equal(errors[0].line, 4);
  assert.match(errors[0].msg, /nope/);
});
