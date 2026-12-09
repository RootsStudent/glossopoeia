// stdin: {cfg, words:[{proto, after, irr}], jobs:[{w, t, after:[rules]}]} → stdout: {base:[was], cells:[was]}
const W = require('../../public/studio/evolve.js');
const inp = JSON.parse(require('fs').readFileSync(0, 'utf8'));
const cfg = inp.cfg, eng = W.makeEngine(cfg);
if (eng.errors.length) { console.error(JSON.stringify(eng.errors)); process.exit(1); }
const Vset = new Set(cfg.classes.split('\n')[0].split('=')[1].trim().split(/\s+/));
const opts = inp.words.map(w => {
  const o = {}; if (w.after) o.after = w.after;
  if (w.irr && w.irr.length) { const x = eng.compileWordRules(w.irr.map(r => ({ y: r.y, rule: r.rule })), { proto: w.proto, after: w.after }); const bad = x.filter(z => z.error); if (bad.length) o.err = bad[0].error + ' in ' + bad[0].text; o.extra = x.filter(z => !z.error); }
  return o;
});
function tmpl(t, base) {
  return t.trim().split(/\s+/).map(wd => wd.split('+').map(m => {
    if (m === 'V') return base;
    if (m === 'V~') { const c = Array.from(base); if (c.length && Vset.has(c[c.length - 1])) c.pop(); return c.join(''); }
    const k = m.match(/^V-(\d+)$/); if (k) { const c = Array.from(base); return c.slice(0, Math.max(0, c.length - +k[1])).join(''); }
    return m;
  }).join('')).join(' ');
}
const AE = {};
const base = inp.words.map((w, i) => { try { if (opts[i].err) return '!' + opts[i].err; return eng.derive(w.proto, opts[i]).was; } catch (e) { return '!' + e; } });
const cells = inp.jobs.map(j => {
  try {
    const w = inp.words[j.w], o = opts[j.w];
    if (j.t === 'V') return base[j.w];
    const d = eng.derive(tmpl(j.t, w.proto.toLowerCase()), o);
    if (!j.after || !j.after.length) return d.was;
    const k = j.after.join('\n');
    AE[k] = AE[k] || W.makeEngine({ classes: cfg.classes, stress: cfg.stress, input: '', roman: '', ipa: '', items: j.after.map(x => ({ t: 'r', text: x, on: true })) });
    const f2 = AE[k].applyRules(d.form); return f2 === d.form ? d.was : eng.spell(f2).was;
  } catch (e) { return '!' + e; }
});
process.stdout.write(JSON.stringify({ base, cells }));
