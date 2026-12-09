// stdin: {cfg, items:[{proto, after, irr:[{y,rule}]}]} → stdout: [{was, form, err}]
const W=require('../../public/studio/evolve.js');
const inp=JSON.parse(require('fs').readFileSync(0,'utf8'));
const e=W.makeEngine(inp.cfg);
const out=inp.items.map(it=>{ try{ const o={}; if(it.after) o.after=it.after;
  if(it.irr&&it.irr.length){ const x=e.compileWordRules(it.irr.map(r=>({y:r.y,rule:r.rule})),{proto:it.proto,after:it.after}); const er=x.filter(z=>z.error); if(er.length) return {err:er[0].error}; o.extra=x; }
  const d=e.derive(it.proto,o); return {was:d.was, form:d.form}; }catch(err){ return {err:String(err)}; } });
process.stdout.write(JSON.stringify(out));
