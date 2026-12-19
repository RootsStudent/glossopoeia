import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compile, run } from '../lexicon/sound/phono/notation';
import { BASE_SYMBOLS, FEATURE_NAMES, Inventory, segText } from '../lexicon/sound/phono/features';
import { EXAMPLE_SETS, exampleDocument } from '../lexicon/sound/phono/examples';
import { compileAny, defaultConfig, normalize } from '../lexicon/sound/engine';
import { fromAdvanced, fromClassic, fromSimple } from '../lexicon/sound/phono/convert';

const ok = (doc: string) => { const p = compile(doc); assert.deepEqual(p.diagnostics.filter(d => d.severity === 'error'), [], doc); return p; };
const out = (doc: string, words: string[]) => { const p = ok(doc); return words.map(w => run(p, w).output); };
const errors = (doc: string) => compile(doc).diagnostics.filter(d => d.severity === 'error');

/* ── IPA, segments and Unicode ── */
test('IPA is split into segments with their diacritics, tie bars and suprasegmentals', () => {
  const inv = new Inventory();
  const segs = (w: string) => inv.segment(w).map(segText);
  assert.deepEqual(segs('pʰat͡sa'), ['pʰ', 'a', 't͡s', 'a']);
  assert.deepEqual(segs('ˈkʷaːnã'), ['ˈ', 'kʷ', 'aː', 'n', 'ã']);
  assert.deepEqual(segs('ŋ̊ç'), ['ŋ̊', 'ç']);
  assert.deepEqual(segs('k͜p'), ['k͡p'], 'the tie bar below is read as the tie bar above');
  assert.deepEqual(segs('ʧaʤ'), ['t͡ʃ', 'a', 'd͡ʒ'], 'affricate ligatures become tie-bar affricates');
  assert.deepEqual(segs('ma˥˩'), ['m', 'a˥˩'], 'tone letters belong to the sound before them');
  assert.deepEqual(segs('a.ka ta').length, 7);
  assert.equal(inv.segment('ʘ')[0].feats?.click, '+');
});
test('precomposed and decomposed Unicode give the same result', () => {
  const nfc = 'ã'.normalize('NFC'), nfd = 'ã'.normalize('NFD');
  assert.notEqual(nfc, nfd);
  assert.deepEqual(out('ã > o', [nfc, nfd]), ['o', 'o']);
  assert.deepEqual(out('a > ã'.normalize('NFD'), ['a']), ['ã'.normalize('NFC')]);
  assert.deepEqual(out('V > [+long] / _#', ['ç' + 'e']), ['çeː']);
});
test('every built-in symbol has a complete feature bundle, and bundles are distinct', () => {
  const seen = new Map<string, string>();
  for (const s of BASE_SYMBOLS) {
    for (const f of FEATURE_NAMES) assert.ok(['+', '-', '0'].includes(s.bundle[f]), `${s.sym} ${f}`);
    const k = FEATURE_NAMES.map(f => s.bundle[f]).join('');
    if (s.sym !== 'ɡ') assert.ok(!seen.has(k), `${s.sym} has the same features as ${seen.get(k)}`);
    seen.set(k, s.sym);
  }
});

/* ── features ── */
test('feature rules change one feature and keep place, manner and diacritics', () => {
  assert.deepEqual(out('[-voice] > [+voice] / V_V', ['apa', 'ata', 'aka', 'asa', 'aθa', 'aʃa', 'atʰa', 'pa']), ['aba', 'ada', 'aga', 'aza', 'aða', 'aʒa', 'adʰa', 'pa']);
  assert.deepEqual(out('[+syllabic] > [+nasal] / _[+nasal]', ['tan', 'taːn']), ['tãn', 'tãːn']);
  assert.deepEqual(out('V > [+long] / _#', ['tã', 'ta˥']), ['tãː', 'taː˥']);
  assert.deepEqual(out('[-sonorant, -continuant] > [+continuant] / V_V', ['apa', 'ata', 'aka', 'aba', 'aga']), ['aɸa', 'aθa', 'axa', 'aβa', 'aɣa']);
  assert.deepEqual(out('[+syllabic] > [+back] / _#', ['te', 'ti', 'ta']), ['tɤ', 'tɯ', 'tɑ'], '[+back] also makes a front vowel non-front');
  assert.deepEqual(out('[+syllabic, -back] > [+round]', ['i', 'e']), ['y', 'ø']);
  assert.deepEqual(out('k > [+front, -back] / _i', ['ki']), ['ci']);
  assert.deepEqual(out('[-syllabic] > [+high, +front] / _i', ['ti']), ['tʲi'], 'palatalization by features adds ʲ where no letter exists');
  assert.deepEqual(out('[+consonantal] > [+nasal] / _#', ['tab']), ['tam']);
});
test('feature names: abbreviations work, unknown names are reported with a suggestion', () => {
  assert.deepEqual(out('[-voi, -son] > [+voi] / V_V', ['apa']), ['aba']);
  const e = errors('[-voic] > [+voice] / V_V');
  assert.equal(e.length, 1);
  assert.match(e[0].msg, /Unknown feature: voic\. Did you mean voice\?/);
  assert.deepEqual([e[0].col, e[0].end], [2, 6], 'the error covers the feature name');
  assert.match(errors('a > [+high, +low]')[0].msg, /both \+high and \+low/);
});
test('α-variables: agreement and assimilation', () => {
  assert.deepEqual(out('[-sonorant] > [αvoice] / _[-sonorant, αvoice]', ['akda', 'agta', 'apsa']), ['agda', 'akta', 'apsa']);
  assert.deepEqual(out('[+nasal] > [αlabial, βcoronal, γdorsal] / _[-syllabic, αlabial, βcoronal, γdorsal]', ['anpa', 'anka', 'amta']), ['ampa', 'aŋka', 'anta']);
  assert.match(errors('a > [αvoice]')[0].msg, /α has no value/);
});
test('custom features, symbols and diacritics', () => {
  assert.deepEqual(out('feature glottalic\nsymbol ɓ = ɓ[+glottalic]\n[+glottalic] > b', ['aɓa']), ['aba']);
  assert.deepEqual(out('symbol ts = t͡s\nts > s / _#', ['ats', 'atsa']), ['as', 'atsa'], 'a declared digraph is one segment');
  assert.deepEqual(out('diacritic ◌̄ = [+long]\nV[+long] > [-long] / _CC', ['āttā']), ['attā']);
  assert.match(errors('feature 9x')[0].msg, /feature name/);
});

/* ── classes, variables, environments ── */
test('built-in and declared natural classes', () => {
  assert.deepEqual(out('N > 0 / _#', ['tan', 'tal']), ['ta', 'tal']);
  assert.deepEqual(out('O > [-voice] / _#', ['tad', 'taz', 'tal']), ['tat', 'tas', 'tal']);
  assert.deepEqual(out('class Labials = [labial]\nLabials > 0 / _#', ['tap', 'tam', 'taf', 'tat']), ['ta', 'ta', 'ta', 'tat']);
  assert.deepEqual(out('class HighVowels = [+syllabic, +high]\nHighVowels > ə / _#', ['ti', 'tu', 'te']), ['tə', 'tə', 'te']);
  assert.deepEqual(out('class Stops = p t k\nclass Voiced = b d g\nStops > Voiced / V_V', ['apataka']), ['abadaga'], 'classes written as lists pair up in order');
  assert.deepEqual(out('V[+high] > [-high] / _#', ['ti', 'ta']), ['te', 'ta'], 'a class restricted by features');
  assert.match(errors('class Stops = [-continuant]\nStops > {b d}')[0].msg, /defined by features/);
});
test('variables are values; names are case-sensitive and undefined names are reported', () => {
  assert.deepEqual(out('let VOICELESS = [-voice]\nVOICELESS > [+voice] / V_V', ['aka']), ['aga']);
  assert.deepEqual(out('let CLUSTER = s t\nCLUSTER > ʃ', ['asta']), ['aʃa'], 'a variable can hold a sequence');
  const e = errors('Q > p');
  assert.match(e[0].msg, /Undefined name: Q/);
  assert.match(errors('let x = a')[0].msg, /capital letter/);
  assert.match(errors('let A = B\nlet B = A\nA > p')[0].msg, /refers to itself/);
});
test('environments: edges, optional parts, gaps, repetition, negation, several places and exceptions', () => {
  assert.deepEqual(out('s > h / #_', ['sasa']), ['hasa']);
  assert.deepEqual(out('e > 0 / _#', ['tare']), ['tar']);
  assert.deepEqual(out('a > e / _(C)i', ['tai', 'tapi', 'tappi']), ['tei', 'tepi', 'tappi']);
  assert.deepEqual(out('a > e / _…i', ['tapali', 'tapalu']), ['tepeli', 'tapalu']);
  assert.deepEqual(out('a > e / _C*i', ['tappi', 'tapu']), ['teppi', 'tapu']);
  assert.deepEqual(out('k > x / _!V', ['akta', 'aka', 'ak']), ['axta', 'aka', 'ak']);
  assert.deepEqual(out('s > h / #_, V_V', ['sasa', 'asta']), ['haha', 'asta']);
  assert.deepEqual(out('s > h / V_V unless _i', ['asa', 'asi']), ['aha', 'asi']);
  assert.deepEqual(out('s > h unless _#', ['sas']), ['has']);
  assert.deepEqual(out('V > 0 / VC_CV', ['kalida']), ['kalda']);
  assert.match(errors('p > b / V_V_V')[0].msg, /Only one _/);
  assert.match(errors('p > b / V#_')[0].msg, /outer end/);
  assert.match(errors('p > b / VV')[0].msg, /no _/);
});
test('stress: placing it, matching it and moving it', () => {
  assert.deepEqual(out('stress penult', ['pataka', 'ta', 'kasa mira', 'pa.ta.ka']), ['paˈtaka', 'ˈta', 'ˈkasa ˈmira', 'paˈta.ka']);
  assert.deepEqual(out('stress first', ['paˈtaka', 'patra', 'astra']), ['ˈpataka', 'ˈpatra', 'ˈastra']);
  assert.deepEqual(out('stress antepenult', ['kalidus']), ['ˈkalidus']);
  assert.deepEqual(out('stress last unless stressed', ['paˈtaka', 'pataka']), ['paˈtaka', 'pataˈka']);
  assert.deepEqual(out('stress clear', ['paˈtaka']), ['pataka']);
  // onsets: one consonant, or an obstruent with a liquid
  assert.deepEqual(out('stress last', ['pakta', 'patra', 'aka']), ['pakˈta', 'paˈtra', 'aˈka']);
  // the [stress] feature, and the built-in classes
  assert.deepEqual(out('stress penult\nUNSTRESSED > ə / _#', ['pataka']), ['paˈtakə']);
  assert.deepEqual(out('stress penult\nSTRESSED > [+long]', ['pataka']), ['paˈtaːka']);
  assert.deepEqual(out('[+syllabic, +stress] > [+long]', ['paˈtaka']), ['paˈtaːka']);
  assert.deepEqual(out('stress antepenult\nV[-stress] > 0 / VC_CV', ['kalidus']), ['ˈkaldus']);
  // changing [stress] moves the mark
  assert.deepEqual(out('stress first\nV > [+stress] / _#', ['pataka']), ['pataˈka']);
  assert.deepEqual(out('V[+stress] > [-stress]', ['ˈpataka']), ['pataka']);
  const p = ok('p > [+stress]');
  assert.ok(run(p, 'pa').warnings.some(w => /not a vowel/.test(w.msg)));
  assert.match(errors('stress frist')[0].msg, /stress first/);
});
test('stress marks and syllable breaks are transparent to rules and stay in place', () => {
  assert.deepEqual(out('p > b / V_V', ['aˈpa', 'a.pa']), ['aˈba', 'a.ba']);
  assert.deepEqual(out('e > ie / ˈC*_', ['ˈpede', 'peˈde']), ['ˈpiede', 'peˈdie']);
  assert.deepEqual(out('V > 0 / _#', ['ˈtaka.ta']), ['ˈtaka.t']);
});

/* ── change kinds ── */
test('deletion, insertion, lists, metathesis, references and multiple diacritics', () => {
  assert.deepEqual(out('0 > e / #_sC', ['sta', 'ta']), ['esta', 'ta']);
  assert.deepEqual(out('{p t k} > {b d g} / V_V', ['apataka']), ['abadaga']);
  assert.deepEqual(out('{a e i} > {e i aj}', ['tapeti']), ['tepitaj'], 'the changes in one rule happen at once');
  assert.deepEqual(out('r V > 2 1 / C_C', ['brid']), ['bird']);
  assert.deepEqual(out('V s > 1[+long] / _C', ['nisdos']), ['niːdos']);
  assert.deepEqual(out('C > 1 1 / V_V', ['ata']), ['atta']);
  assert.deepEqual(out('k > t͡ʃ / _[+front, +syllabic]', ['ki', 'ka']), ['t͡ʃi', 'ka']);
  assert.match(errors('p b > [+voice]')[0].msg, /one target part per change part/);
  assert.match(errors('{p t} > {b d g}')[0].msg, /3 items/);
  assert.match(errors('C V > 3 1')[0].msg, /no part 3/);
  assert.match(errors('0 > e')[0].msg, /needs an environment/);
});
test('the arrow is always >', () => {
  for (const r of ['p => b', 'p -> b', 'p → b']) assert.match(errors(r)[0].msg, /Write the arrow as  >/, r);
  assert.deepEqual(out('p>b/V_V', ['apa']), ['aba']);
});
test('indices: the same sound wherever the number appears', () => {
  assert.deepEqual(out('V1 V1 V1 > V1[+long]', ['taaa', 'taea', 'tooo']), ['taː', 'taea', 'toː']);
  assert.deepEqual(out('V1 V1 > V1[+long]', ['taa', 'tae']), ['taː', 'tae']);
  assert.deepEqual(out('C1 C1 > C1 / V_V', ['atta', 'atka']), ['ata', 'atka'], 'degemination');
  assert.deepEqual(out('V1 > 0 / _C V1', ['tapa', 'tapo']), ['tpa', 'tapo'], 'an index in the environment');
  assert.deepEqual(out('[+syllabic]1 [+syllabic]1 > [+syllabic]1[+long]', ['taa']), ['taː'], 'on a matrix');
  assert.deepEqual(out('V1 C V2 > V2 C V1', ['tapo']), ['topa'], 'swapping two vowels; C stays');
  assert.deepEqual(out('class V1 = a\nV1 > o', ['a']), ['o'], 'a defined name wins');
  assert.match(errors('V > V1')[0].msg, /Index 1 isn’t matched/);
});
test('rule order: each rule applies to the output of the one before', () => {
  assert.deepEqual(out('p > b / V_V\nb > β / V_V', ['apa']), ['aβa']);
  assert.deepEqual(out('b > β / V_V\np > b / V_V', ['apa']), ['aba']);
});
test('application options: left to right, right to left and repeat', () => {
  assert.deepEqual(out('e > i / i…_', ['ieee']), ['iiii']);
  assert.deepEqual(out('e > i / i_', ['ieee']), ['iiee'], 'simultaneous: only the e right after the i');
  assert.deepEqual(out('e > i / i_ @ltr', ['ieee']), ['iiii'], 'left to right: each change feeds the next');
  assert.deepEqual(out('e > i / _i @rtl', ['eeei']), ['iiii']);
  assert.deepEqual(out('e > i / _i', ['eeei']), ['eeii']);
  assert.deepEqual(out('aa > a @repeat', ['aaaa']), ['a']);
  assert.match(errors('a > e @fast')[0].msg, /Unknown option @fast/);
});

/* ── functions ── */
test('functions without parameters', () => {
  assert.deepEqual(out('func intervocalic-voicing():\n    [-voice] > [+voice] / V_V\n\nintervocalic-voicing()', ['ata']), ['ada']);
});
test('functions with parameters: sounds, classes, matrices and lists', () => {
  const f = 'func voicing-between(%x, %y):\n    [-voice] > [+voice] / %x_%y\n';
  assert.deepEqual(out(f + 'voicing-between(p, s)', ['ptsa', 'atsa']), ['pdsa', 'atsa']);
  assert.deepEqual(out(f + 'voicing-between(V, V)', ['ata']), ['ada']);
  assert.deepEqual(out(f + 'voicing-between([+nasal], {a e})', ['anta', 'antu']), ['anda', 'antu']);
  assert.deepEqual(out('func shift(%a, %b):\n    %a > %b\nshift({p t}, {f θ})', ['pata']), ['faθa']);
  assert.deepEqual(out('func lengthen(%v):\n    %v > [+long] / _#\nlengthen(V[-high])', ['ta', 'ti']), ['taː', 'ti']);
});
test('a list as an argument runs the function once per item', () => {
  const f = 'func lenite(%x):\n    %x > [+continuant] / V_V\n';
  assert.deepEqual(out(f + 'lenite({p, t, k})', ['apataka', 'aba']), ['aɸaθaxa', 'aba']);
  // in order: each call sees the result of the one before
  const g = 'func shift(%a, %b):\n    %a > %b\n';
  assert.deepEqual(out(g + 'shift({a, e}, {e, i})', ['ta', 'te']), ['ti', 'ti'], 'a > e, then e > i');
  assert.deepEqual(out(g + 'shift({p t k}, {f θ x})', ['pata']), ['faθa'], 'lists are taken item by item together');
  assert.deepEqual(out(g + 'shift({p, t}, b)', ['pat']), ['bab'], 'other arguments repeat for each item');
  assert.match(errors(g + 'shift({p, t}, {f, θ, x})')[0].msg, /2 and 3 items/);
  // a list held by a variable is passed whole
  assert.deepEqual(out('let L = {a e}\n' + g + 'shift(L, o)', ['tae']), ['too']);
  const p = ok(f + 'lenite({p, t})');
  assert.deepEqual(run(p, 'apata').trace.map(t => t.label), ['lenite(p) › %x > [+continuant] / V_V', 'lenite(t) › %x > [+continuant] / V_V']);
  assert.equal(run(p, 'apata', { func: 'lenite' }).output, 'aɸaθa');
});
test('functions calling functions, and parameters scoped to their function', () => {
  assert.deepEqual(out('func voice(%c):\n    %c[-voice] > [+voice] / V_V\nfunc spirantize(%c):\n    %c[+voice] > [+continuant] / V_V\nfunc lenite(%c):\n    voice(%c)\n    spirantize(%c)\nlenite(STOP)', ['apa', 'aka']), ['aβa', 'aɣa']);
  // %x inside a word or a class name is never touched: only whole %names are parameters
  assert.deepEqual(out('class X = s\nfunc f(%x):\n    %x > X / _#\nf(t)', ['at']), ['as']);
  assert.match(errors('a > %x')[0].msg, /only inside a func/);
  assert.match(errors('func f(%x):\n    %y > a\nf(b)')[0].msg, /no parameter %y/);
  assert.match(errors('func f(%x):\n    %x > a\nf(b, c)')[0].msg, /takes 1 argument/);
  assert.match(errors('func f():\n    g()\nfunc g():\n    f()\nf()')[0].msg, /calls itself/);
  assert.match(errors('lenite(p)')[0].msg, /Undefined function: lenite/);
  assert.match(errors('func Bad():\n    a > b')[0].msg, /lowercase/);
});

/* ── documents ── */
test('sections are stages, comments are ignored, statements report useful errors', () => {
  const p = ok('// a comment\n# also a comment\n== Old ==\np > b / V_V // trailing comment\n== Middle ==\nb > v / V_V');
  const r = run(p, 'apa');
  assert.equal(r.output, 'ava');
  assert.deepEqual(r.stages, [{ name: 'Old', form: 'aba' }, { name: 'Middle', form: 'ava' }]);
  assert.equal(r.trace.length, 2);
  assert.deepEqual(r.trace.map(t => t.line), [4, 6]);
  assert.match(errors('clas X = a')[0].msg, /Did you mean class/);
  assert.match(errors('hello world')[0].msg, /Not a rule/);
  // an error in one rule leaves the others running
  const p2 = compile('p > b / V_V\nq > [+bad]\nt > d / V_V');
  assert.equal(p2.ok, false);
  assert.equal(run(p2, 'apata').output, 'abada');
});
test('running part of a document: lines, a section or a function', () => {
  const p = ok('== A ==\np > b\n== B ==\nt > d\nfunc f():\n    k > g\nf()');
  assert.equal(run(p, 'pkt', { lines: [2, 2] }).output, 'bkt');
  assert.equal(run(p, 'pkt', { section: 'B' }).output, 'pgd', 'f() is called inside section B');
  assert.equal(run(p, 'pkt', { func: 'f' }).output, 'pgt');
});
test('spelling in and out', () => {
  const p = ok('read ch > t͡ʃ\nt͡ʃ > ʃ / V_V\nwrite ʃ > sh');
  const r = run(p, 'acha');
  assert.equal(r.output, 'aʃa');
  assert.equal(r.spelled, 'asha');
});
test('warnings: impossible matrices, unknown symbols and closest matches', () => {
  const p = compile('[+click, +nasal, +syllabic] > a');
  assert.ok(p.diagnostics.some(d => d.severity === 'warning' && /never matches/.test(d.msg)));
  assert.ok(compile('ꙮ > a').diagnostics.some(d => d.severity === 'warning' && /not an IPA symbol/.test(d.msg)));
  const r = run(ok('[+syllabic] > [+click]'), 'a');
  assert.ok(r.warnings.some(w => /closest/.test(w.msg)));
});

/* ── examples and integration ── */
test('every example produces its expected output, alone and as a section of its set', () => {
  for (const set of EXAMPLE_SETS) {
    assert.ok(set.examples.length >= 6, set.id);
    const doc = compile(exampleDocument(set));
    assert.deepEqual(doc.diagnostics.filter(d => d.severity !== 'info'), [], set.id);
    for (const ex of set.examples) {
      assert.ok(ex.title && ex.about && ex.why && ex.words.length >= 2, ex.title);
      const p = ok(ex.code);
      for (const [w, want] of ex.words) {
        assert.equal(run(p, w).output, want.normalize('NFC'), `${ex.title}: ${w}`);
        assert.equal(run(doc, w, { section: ex.title }).output, want.normalize('NFC'), `${ex.title} in its set: ${w}`);
      }
    }
  }
});
/* ── places and manners by name ── */
test('places and manners work as features: matched, and changed keeping the rest', () => {
  assert.deepEqual(out('[+velar] > [+palatal] / _[+front]', ['ki', 'gen', 'ŋi', 'ka']), ['ci', 'ɟen', 'ɲi', 'ka']);
  assert.deepEqual(out('[+plosive, +voice] > [+fricative] / V_V', ['aba', 'ada', 'aga', 'ama']), ['aβa', 'aða', 'aɣa', 'ama']);
  assert.deepEqual(out('[+obstruent] > [+voiceless] / _#', ['bad', 'tag', 'am']), ['bat', 'tak', 'am']);
  assert.deepEqual(out('[+plosive, -velar] > [+glottal] / _#', ['pap', 'tak']), ['paʔ', 'tak']);
  assert.deepEqual(out('[+bilabial] > 0', ['ampa', 'awa']), ['aa', 'awa'], 'w is labiovelar, not bilabial');
  assert.equal(errors('[+velar] > [-velar]').length, 1, 'a name with − says nothing about the result');
  assert.equal(errors('[αvelar] > [+nasal] / _[αvelar]').length, 2, 'names take no α');
  assert.match(BASE_SYMBOLS.find(x => x.sym === 'b')!.desc, /voiced bilabial plosive/);
});

/* ── stress: secondary, weight and moras ── */
test('weight decides stress: long vowels, diphthongs, and closed syllables with weight coda', () => {
  assert.deepEqual(out('weight coda\nstress penult if heavy else antepenult', ['amiːkus', 'faketa', 'fakesta', 'kanis', 'a']), ['aˈmiːkus', 'ˈfaketa', 'faˈkesta', 'ˈkanis', 'ˈa']);
  assert.deepEqual(out('stress penult if heavy else antepenult', ['fakesta', 'fakaita']), ['ˈfakesta', 'faˈkaita'], 'without weight coda only long vowels and diphthongs are heavy');
  assert.deepEqual(out('stress last heavy else first', ['patakaːni', 'patakani']), ['pataˈkaːni', 'ˈpatakani']);
  assert.deepEqual(out('weight coda\nstress penult\nHEAVY > [+long]', ['pasta', 'pata']), ['ˈpaːsta', 'ˈpata']);
  assert.deepEqual(out('weight coda\nstress penult\n[+stress, -heavy] > [+long]', ['pata', 'pasta']), ['ˈpaːta', 'ˈpasta']);
  assert.equal(errors('stress penult heavy').length, 1);
  assert.equal(errors('weight syllables').length, 1);
});
test('secondary stress: placed, matched and changed', () => {
  assert.deepEqual(out('stress penult\nstress secondary alternate', ['patakamanila']), ['ˌpataˌkamaˈnila']);
  assert.deepEqual(out('stress penult\nstress secondary alternate left', ['patakamanilaso']), ['paˌtakaˌmaniˈlaso']);
  assert.deepEqual(out('stress first\nstress secondary last', ['patakamani', 'pata']), ['ˈpatakamaˌni', 'ˈpata']);
  assert.deepEqual(out('[+secondary] > [+stress]', ['ˌpataˈkama']), ['ˈpatakama']);
  assert.deepEqual(out('STRESSED > [+secondary]', ['paˈtaka']), ['paˌtaka']);
  assert.deepEqual(out('SECONDARY > [-secondary]\nUNSTRESSED > ə / _#', ['ˌpataˈkama']), ['pataˈkamə']);
  assert.deepEqual(out('stress secondary clear', ['ˌpataˈkama']), ['pataˈkama']);
});

test('tone: features of the vowel, one tone at a time', () => {
  assert.deepEqual(out('V > [+lowtone] / [+obstruent, +voice]_\nV > [+hightone] / [+obstruent, -voice]_\n[+obstruent] > [-voice]', ['ba', 'pa']), ['pà', 'pá']);
  assert.deepEqual(out('V[+hightone] > [+rising] / [+lowtone]C_', ['màná']), ['mànǎ']);
  assert.deepEqual(out('V > [-hightone]', ['á']), ['a']);
  assert.deepEqual(out('V[-hightone, -lowtone, -midtone] > [+hightone] / [+hightone]C*_ @ltr', ['mákata']), ['mákátá']);
});
test('closed and open syllables', () => {
  assert.deepEqual(out('CLOSED > [-long]', ['kaːsta', 'kaːta', 'paːn']), ['kasta', 'kaːta', 'pan']);
  assert.deepEqual(out('stress penult\nOPEN[+stress] > [+long]', ['pata', 'pasta', 'patra']), ['ˈpaːta', 'ˈpasta', 'ˈpaːtra']);
});
test('agreement in a group of features: [αplace], [αlaryngeal]', () => {
  assert.deepEqual(out('[+nasal, -syllabic] > [αplace] / _[-syllabic, αplace]', ['anpa', 'amta', 'anka', 'anfa', 'anca']), ['ampa', 'anta', 'aŋka', 'aɱfa', 'aɲca']);
  assert.deepEqual(out('[+obstruent] > [αlaryngeal] / _[+obstruent, αlaryngeal]', ['abta', 'atba']), ['apta', 'adba']);
  assert.match(errors('N > [+place]')[0].msg, /only used to agree/);
});
test('spelling is read and written longest first, in one pass', () => {
  const p = ok('read c > k\nread ch > t͡ʃ\nwrite t͡ʃ > ch\nwrite k > c\nk > t͡ʃ / _i');
  assert.equal(run(p, 'chica').output, 't͡ʃika');
  assert.equal(run(p, 'cica').spelled, 'chica');
});
test('negation before the target, and undefined names reported whole', () => {
  assert.deepEqual(out('a > e / !V_', ['ka', 'ia']), ['ke', 'ia']);
  assert.match(errors('VOICELESS > [+voice]')[0].msg, /Undefined name: VOICELESS\./);
  assert.deepEqual(errors('p > b / VCV_'), []);
});
test('syllable position, morpheme boundaries, and stress marks at the start of a word', () => {
  assert.deepEqual(out('CODA > 0', ['pasta', 'pat', 'patra']), ['pata', 'pa', 'patra']);
  assert.deepEqual(out('V > 0 / VC_CV\n[+obstruent, +coda] > [-voice]', ['kabida', 'kaba']), ['kapda', 'kaba'], 'resyllabification');
  assert.deepEqual(out('t > d / V_V', ['kat+a']), ['kad+a'], 'a boundary is transparent');
  assert.deepEqual(out('t > d / _+V', ['kat+a', 'kata']), ['kad+a', 'kata'], 'and can be required');
  assert.deepEqual(out('[+nasal, -syllabic] > [αplace] / _+[-syllabic, αplace]', ['in+possibilis']), ['im+possibilis'], 'a matrix after + is a sound of its own');
  assert.deepEqual(out('stress penult\nUNSTRESSED > 0 / #_C', ['eskwira']), ['ˈskwira'], 'no stress mark inside an initial cluster');
});
test('agreement letters agree with themselves, delabialization, empty exceptions', () => {
  assert.deepEqual(out('[+sibilant] > [αanterior, αdistributed] / _…[+sibilant, αanterior, αdistributed] @rtl', ['sakaʃ']), ['sakaʃ']);
  assert.deepEqual(out('[+sibilant] > [αanterior, βdistributed] / _…[+sibilant, αanterior, βdistributed] @rtl', ['sizaʃ']), ['ʃiʒaʃ']);
  assert.deepEqual(out('[+round, -syllabic] > [-round]', ['kʷa', 'pʷa']), ['ka', 'pa']);
  assert.match(errors('p > b / V_V unless')[0].msg, /Nothing after unless/);
});
test('agreement written with the keyboard: =feature, !feature, named variables; Greek letters still read', () => {
  assert.deepEqual(out('[+obstruent] > [=voice] / _[+obstruent, =voice]', ['akda', 'abta', 'anta']), ['agda', 'apta', 'anta']);
  assert.deepEqual(out('[+obstruent] > [αvoice] / _[+obstruent, αvoice]', ['akda', 'abta']), ['agda', 'apta'], 'rules from earlier versions');
  assert.deepEqual(out('[+nasal, -syllabic] > [=place] / _[-syllabic, =place]', ['anpa', 'anka', 'anfa']), ['ampa', 'aŋka', 'aɱfa']);
  assert.deepEqual(out('[+obstruent, +spread] > [!spread] / _…[+obstruent, =spread]', ['tʰrikʰos']), ['trikʰos'], '! is the opposite value');
  assert.deepEqual(out('[+sibilant] > [=anterior, =distributed] / _…[+sibilant, =anterior, =distributed] @rtl', ['sizaʃ']), ['ʃiʒaʃ'], 'each feature agrees separately');
  assert.deepEqual(out('[+syllabic, +high] > [x=back, x!front, =round] / [+syllabic, x=back, =round] C* _ @ltr', ['kuzlirdir', 'gøzlir']), ['kuzlurdur', 'gøzlyr'], 'a named variable links two features');
  assert.match(errors('V > [=round]')[0].msg, /=round has no value/);
  assert.match(errors('N > [=velar]')[0].msg, /can’t be used to agree/);
  assert.match(errors('symbol x = t[=voice]')[0].msg, /can’t be used in a symbol/);
});
test('every example in the documentation gives the result shown', async () => {
  const { readdirSync, readFileSync } = await import('node:fs');
  const { docExamples } = await import('../../../scripts/doc-examples');
  const dir = new URL('../../content/docs/', import.meta.url);
  let n = 0;
  for (const f of readdirSync(dir).filter(x => x.endsWith('.md'))) {
    for (const ex of docExamples(readFileSync(new URL(f, dir), 'utf8'))) {
      const p = compile(ex.code);
      assert.deepEqual(p.diagnostics.filter(d => d.severity === 'error').map(d => d.msg), [], `${f}:${ex.line}`);
      for (const [w, want] of ex.rows) { assert.equal(run(p, w).output, want, `${f}:${ex.line} ${w}`); n++; }
    }
  }
  assert.ok(n > 150, `only ${n} documented results found`);
});

test('the dictionary runs the phonological notation and keeps earlier rules stored', () => {
  assert.equal(defaultConfig().mode, 'phono');
  assert.equal(normalize(null).mode, 'phono');
  assert.equal(normalize({ simple: 'p > b' }).simple, 'p > b', 'earlier rules are kept');
  const { runner } = compileAny({ ...defaultConfig(), code: '== Old ==\np > b / V_V\n== New ==\nV > [+long] / _#\nwrite aː > ā' });
  const d = runner!.develop('apa');
  assert.equal(d.headword, 'abā');
  assert.equal(d.ipa, 'abaː');
  assert.deepEqual(d.forms.map(f => f.form), ['apa', 'aba']);
  assert.equal(compileAny({ ...defaultConfig(), code: 'p > [+nope]' }).runner, null);
});
test('earlier rules are carried over into the notation', () => {
  const t = fromSimple('V = a e i\nstop = p t k\nLenition: {p t k} > {b d g} / V _ V\nApocope: V > 0 / C _ #\n== Middle ==\nPalatalization: k => tʃ / _ i\nSyllables: (C) V\nWrite: tʃ > ch');
  const p = compile(t);
  assert.deepEqual(p.diagnostics.filter(d => d.severity === 'error'), [], t);
  assert.equal(run(p, 'kipa').spelled, 'chib');
  assert.match(t, /\/\/ earlier: Syllables/);
  const c = fromClassic({ classes: 'V = a e', items: [{ t: 's', name: 'Old' }, { t: 'r', text: 'p > b / V _ V', on: true }, { t: 'r', text: 'syncope', on: true }] });
  assert.equal(run(compile(c), 'apa').output, 'aba');
  assert.match(fromAdvanced('rule:\n    a => b'), /\/\/ earlier: rule:/);
});
test('the generated documentation is up to date', async () => {
  const fs = await import('node:fs');
  const { referenceDoc, examplesDoc } = await import('../../../scripts/gen-phono-docs');
  assert.equal(fs.readFileSync('src/content/docs/sc-reference.md', 'utf8'), referenceDoc(), 'run: npx tsx scripts/gen-phono-docs.ts');
  assert.equal(fs.readFileSync('src/content/docs/sc-examples.md', 'utf8'), examplesDoc(), 'run: npx tsx scripts/gen-phono-docs.ts');
});
