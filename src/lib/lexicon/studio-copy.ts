/* Turns a studio project (one JSON document) into rows for the relational dictionary.
   Each word gets the modern headword and IPA the studio shows, worked out with the studio's own
   sound-change engine, plus its earlier forms stage by stage and the rules that changed it.
   Compounds, loans and inherited words become relationships. Nothing is dropped: settings the
   dictionary has no place for yet (rules, lessons, inflection tables) travel with the language as
   "legacy" data, and the studio document itself is never changed. */

// eslint-disable-next-line @typescript-eslint/no-require-imports
const SE = require('../../../public/studio/evolve.js') as { makeEngine: (cfg: unknown) => Engine };

interface Engine {
  derive: (proto: string, opts?: Record<string, unknown>) => { was: string; ipa: string; form: string; stages?: { name: string; form: string }[]; steps?: { n: number; text: string; before: string; after: string }[] };
  compileWordRules?: (list: unknown[], base: Record<string, unknown>) => { error?: string }[];
  spell?: (form: string) => { was: string; ipa: string };
}
type J = Record<string, any>;   // eslint-disable-line @typescript-eslint/no-explicit-any

const POS_FULL: Record<string, string> = {
  N: 'Noun', Vt: 'Transitive verb', Vi: 'Intransitive verb', A: 'Adjective', ADV: 'Adverb', PRON: 'Pronoun', CONJ: 'Conjunction', DET: 'Determiner',
  NUM: 'Numeral', PREP: 'Preposition', POST: 'Postposition', INTJ: 'Interjection', PART: 'Particle', AFF: 'Affix', V: 'Verb',
};

export interface StudioEntry { key: string; headword: string; pos?: string; senses: J[]; prons: J[]; notes?: string; fields: J; tags: string[]; ety?: J; created_at?: string }
export interface StudioLanguage {
  key: string; name: string; native_name?: string; classification?: string; description?: string; family?: string; writing_system?: string;
  phonology_summary?: string; legacy: J; pos: { key: string; name: string; abbr: string }[]; fields: { key: string; name: string; kind: string; options: string[] }[];
  grammar: { title: string; body: string }[]; entries: StudioEntry[];
}
export interface StudioPlan {
  languages: StudioLanguage[];
  parents: { key: string; parent: string }[];
  relations: { from_lang: string; from: string; to_lang: string; to: string; kind: string; note?: string }[];
}

const lower = (s: string) => s.replace(/[A-ZĀĒĪŌŪÀ-ÞĂ-Ž]/g, c => c.toLowerCase());
const iso = (t: unknown) => (typeof t === 'number' && t > 0 ? new Date(t).toISOString() : undefined);

export function planStudioCopy(doc: unknown): StudioPlan {
  const d = (doc && typeof doc === 'object' ? doc : {}) as J;
  const langs: J[] = Array.isArray(d.langs) ? d.langs : [];
  const fams: J[] = Array.isArray(d.families) ? d.families : [];
  const byId = new Map(langs.map(L => [String(L.id), L]));
  const plan: StudioPlan = { languages: [], parents: [], relations: [] };
  const heads = new Map<string, string>();     // "lang:uid" → modern headword, filled as languages are planned

  // parents before daughters, so a daughter's inherited words can name their source's headword
  const depth = (L: J, n = 0): number => (L.parent?.id && byId.has(String(L.parent.id)) && n < 50 ? depth(byId.get(String(L.parent.id))!, n + 1) + 1 : 0);
  const ordered = [...langs].sort((a, b) => depth(a) - depth(b));
  for (const L of ordered) {
    const key = String(L.id), words: J[] = Array.isArray(L.words) ? L.words : [];
    const cfg = (L.cfg && typeof L.cfg === 'object' ? L.cfg : {}) as J;
    let eng: Engine | null = null;
    try { eng = SE.makeEngine(cfg); } catch { eng = null; }
    const startYear = Number(L.start) || 0;
    const lbl = (L.lbl && typeof L.lbl === 'object' ? L.lbl : {}) as J;

    // parts of speech: the studio's own list, then any code the words use
    const customPos: J[] = Array.isArray(L.pos) ? L.pos : [];
    const posName = (code: string) => String(customPos.find(p => p.code === code || p.id === code)?.name ?? POS_FULL[code] ?? code);
    const codes = [...new Set(words.map(w => String(w.pos ?? '')).filter(Boolean))];
    const pos = codes.map(c => ({ key: c, name: posName(c), abbr: c }));

    // custom fields: the studio's definitions, widened by every value actually used, and any field
    // a word uses without a definition (nothing silently discarded)
    const fdefs: J[] = Array.isArray(L.fields) ? L.fields : [];
    const fmap = new Map<string, { key: string; name: string; kind: string; options: Set<string> }>();
    for (const f of fdefs) fmap.set(String(f.name), { key: String(f.name), name: String(f.name), kind: Array.isArray(f.choices) && f.choices.length ? 'choice' : 'text', options: new Set((f.choices ?? []).map(String)) });
    for (const w of words) for (const [k, v] of Object.entries((w.f ?? {}) as J)) {
      if (v == null || v === '') continue;
      if (!fmap.has(k)) fmap.set(k, { key: k, name: k, kind: 'text', options: new Set() });
      const def = fmap.get(k)!; if (def.kind === 'choice') def.options.add(String(v));
    }

    const entries: StudioEntry[] = words.map(w => {
      const proto = String(w.proto ?? '');
      const opts: J = { raw: !!w.raw };
      if (Number(w.entry) > 0) opts.after = Number(w.entry);
      if (eng && Array.isArray(w.irr) && w.irr.length && eng.compileWordRules) {
        try { const x = eng.compileWordRules(w.irr.map((r: J) => ({ y: Number(r.y) - startYear, rule: r.rule })), { proto, after: opts.after ?? null, raw: !!w.raw }).filter(r => !r.error); if (x.length) opts.extra = x; } catch { /* keep the regular form */ }
      }
      let dv: ReturnType<Engine['derive']> | null = null;
      try { dv = eng ? eng.derive(proto, opts) : null; } catch { dv = null; }
      const headword = (dv?.was || lower(proto)).trim() || proto || '?';
      const glosses = String(w.gloss ?? '').split(/\s*;\s*/).map(s => s.trim()).filter(s => s && s !== '?');
      const senses = glosses.map(g => ({ definition: g }));
      const prons = dv?.ipa ? [{ ipa: dv.ipa.replace(/^\[|\]$/g, '') }] : [];
      // earlier forms, oldest first, as the studio's history shows them (its working notation, lowercase)
      const sp = (f: string) => lower(f);
      const forms: J[] = [];
      for (const st of dv?.stages ?? []) {
        const f = sp(String(st.form ?? '')); if (!f || forms.some(x => x.form === f)) continue;
        forms.push({ form: f, label: st.name === 'Proto' ? String(lbl.a || 'Earliest form') : st.name });
      }
      while (forms.length && (forms[forms.length - 1].form === lower(String(dv?.form ?? '')) || forms[forms.length - 1].form === headword)) forms.pop();
      heads.set(key + ':' + String(w.uid), headword);
      const steps = (dv?.steps ?? []).map(s => `${s.text}: ${sp(s.before)} → ${sp(s.after)}`).join('\n');
      const hist: J[] = Array.isArray(w.hist) ? w.hist : [];
      const ety: J = {
        origin: w.inh || w.how === 'loan' ? null : (proto && sp(proto) !== headword ? sp(proto) : null),
        forms, sound_changes: steps || null,
        semantic: hist.length ? hist.map(h => `${h.y ?? ''}${h.y != null ? ': ' : ''}${h.gloss ?? h.text ?? ''}`).join('\n') : null,
      };
      const from = (w.from && typeof w.from === 'object' ? w.from : null) as J | null;
      if (from?.lang) {
        const src = byId.get(String(from.lang));
        const srcUid0 = String(from.id ?? '').split('.m').slice(1).join('.m');
        if (w.inh) { ety.origin = heads.get(String(from.lang) + ':' + srcUid0) || from.was || from.form || null; ety.notes = `Inherited from ${src?.name ?? from.lang}${from.year ? ' around year ' + from.year : ''}.`; }
        else {
          ety.source_language = src?.name ?? String(from.lang);
          ety.borrowing = `Borrowed from ${src?.name ?? from.lang}${from.was || from.form ? ' ' + (from.was || from.form) : ''}${from.year ? ' around year ' + from.year : ''}.`;
        }
        const srcUid = String(from.id ?? '').split('.m').slice(1).join('.m');
        if (srcUid) plan.relations.push({ from_lang: key, from: String(w.uid), to_lang: String(from.lang), to: srcUid, kind: w.inh ? 'inherited_from' : 'borrowed_from' });
      }
      // compounds: link each part to the entry with that form in the same language
      if (w.how === 'comp' && Array.isArray(w.parts)) {
        for (const p of w.parts as J[]) {
          const part = words.find(x => x !== w && x.proto === p[1]);
          if (part) plan.relations.push({ from_lang: key, from: String(w.uid), to_lang: key, to: String(part.uid), kind: 'compound_of', note: p[0] ? String(p[0]) : undefined });
        }
      }
      const fields: J = {};
      for (const [k, v] of Object.entries((w.f ?? {}) as J)) if (v != null && v !== '') fields[k] = v;
      return {
        key: String(w.uid), headword, pos: w.pos ? String(w.pos) : undefined, senses, prons,
        notes: [w.note, w.how === 'loan' && !from ? 'Loanword.' : ''].filter(Boolean).join('\n') || undefined,
        fields, tags: Array.isArray(w.tags) ? w.tags.map(String) : [], ety, created_at: iso(w.t),
      };
    });

    const fam = fams.find(f => f.id === L.fam);
    const legacy: J = { ...L }; delete legacy.words; delete legacy.grammar;
    plan.languages.push({
      key, name: String(L.name ?? 'Untitled'), native_name: L.native || undefined, classification: L.kind || undefined,
      description: L.note || undefined, family: fam?.name || undefined, writing_system: L.script || undefined,
      phonology_summary: [cfg.classes ? `Sound classes:\n${cfg.classes}` : '', cfg.stress ? `Stress: ${cfg.stress}` : '', cfg.syll ? `Syllable: ${cfg.syll}` : ''].filter(Boolean).join('\n\n') || undefined,
      legacy, pos, fields: [...fmap.values()].map(f => ({ key: f.key, name: f.name, kind: f.kind, options: [...f.options] })),
      grammar: (Array.isArray(L.grammar) ? L.grammar : []).map((g: J) => ({ title: String(g.title ?? 'Untitled'), body: String(g.body ?? '') })),
      entries,
    });
    if (L.parent?.id && byId.has(String(L.parent.id))) plan.parents.push({ key, parent: String(L.parent.id) });
  }
  return plan;
}

/** Splits a plan into calls of at most `size` entries; the last call carries parents and relationships. */
export function chunkPlan(plan: StudioPlan, size = 400): J[] {
  const calls: J[] = [];
  for (const L of plan.languages) {
    const { entries, ...meta } = L;
    if (!entries.length) { calls.push({ languages: [{ ...meta, entries: [] }] }); continue; }
    for (let i = 0; i < entries.length; i += size) calls.push({ languages: [{ ...meta, grammar: i === 0 ? meta.grammar : [], entries: entries.slice(i, i + size) }] });
  }
  for (let i = 0; i < Math.max(plan.relations.length, 1); i += 2000) calls.push({ parents: i === 0 ? plan.parents : [], relations: plan.relations.slice(i, i + 2000) });
  return calls;
}
