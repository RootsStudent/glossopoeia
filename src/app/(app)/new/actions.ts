'use server';
import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/supabase/server';

/* Creating a language or a project: every "New language" and "New project" in the app ends here. */

export type FlowWhat = 'constructed' | 'proto' | 'daughter' | 'natural' | 'family' | 'other';
export type FlowStart = 'basic' | 'empty' | 'guided' | 'import' | 'duplicate' | 'derive';
export interface FlowInput {
  what: FlowWhat; kindOther?: string;
  name: string; native?: string; description?: string;
  project: string;            // a project id, 'none', or 'new'
  projectName?: string;       // for a new project
  parent?: string;            // a daughter language's parent
  start: FlowStart; from?: string;   // the language to copy
  proto?: boolean; protoName?: string;   // a family: its first language
}

const KIND: Record<FlowWhat, string | null> = { constructed: 'Constructed', proto: 'Proto-language', daughter: 'Daughter language', natural: 'Natural', family: null, other: null };
const POS_STARTER: [string, string][] = [['Noun', 'n.'], ['Verb', 'v.'], ['Adjective', 'adj.'], ['Adverb', 'adv.'], ['Pronoun', 'pron.'], ['Preposition', 'prep.'], ['Conjunction', 'conj.'], ['Particle', 'part.'], ['Interjection', 'interj.'], ['Numeral', 'num.']];
const clip = (s: string | undefined, n: number) => { const t = (s ?? '').trim(); return t ? t.slice(0, n) : null; };

export async function createFromFlow(i: FlowInput): Promise<{ href?: string; error?: string }> {
  const { supabase, user } = await requireUser();
  const name = clip(i.name, 120);
  if (!name) return { error: 'Give it a name.' };
  const description = clip(i.description, 20000);

  async function newProject(pname: string, desc: string | null, category: string): Promise<string> {
    const row: Record<string, unknown> = { owner_id: user.id, name: pname.slice(0, 200), description: desc, category };
    let { data, error } = await supabase.from('projects').insert(row).select('id').single();
    if (error && /category/.test(error.message)) { delete row.category; ({ data, error } = await supabase.from('projects').insert(row).select('id').single()); }
    if (error || !data) throw new Error(error?.message ?? 'The project could not be created.');
    return data.id as string;
  }
  async function newLanguage(row: Record<string, unknown>, pos: boolean): Promise<string> {
    const { data, error } = await supabase.from('lx_languages').insert({ owner_id: user.id, ...row }).select('id').single();
    if (error || !data) throw new Error(error?.message ?? 'The language could not be created.');
    if (pos) await supabase.from('lx_pos').insert(POS_STARTER.map(([n, abbr], position) => ({ language_id: data.id, name: n, abbr, position })));
    return data.id as string;
  }

  try {
    // a language family (or any group of languages) is a project, optionally with its first language
    if (i.what === 'family') {
      const pid = await newProject(name, description, 'Language family');
      if (i.proto) {
        const lid = await newLanguage({ project_id: pid, name: clip(i.protoName, 120) ?? `Proto-${name}`.slice(0, 120), classification: 'Proto-language' }, i.start !== 'empty');
        revalidatePath('/dashboard');
        return { href: `/l/${lid}/dictionary` };
      }
      revalidatePath('/dashboard');
      return { href: `/p/${pid}` };
    }

    let project: string | null = i.project && i.project !== 'none' && i.project !== 'new' ? i.project : null;
    if (i.project === 'new') project = await newProject(clip(i.projectName, 200) ?? name, null, 'Language');
    const classification = KIND[i.what] ?? clip(i.kindOther, 60);
    const parent = i.what === 'daughter' && i.parent ? i.parent : null;

    if (i.start === 'duplicate') {
      if (!i.from) return { error: 'Choose the language to copy.' };
      const { data, error } = await supabase.rpc('lx_duplicate_language', { p_src: i.from, p_name: name, p_project: project, p_native: clip(i.native, 120), p_description: description, p_classification: classification });
      if (error) return { error: /lx_duplicate_language|function/.test(error.message) ? 'Copying a language isn’t available yet. Create it empty or with common parts of speech instead.' : error.message };
      if (parent) await supabase.from('lx_languages').update({ parent_id: parent }).eq('id', data as string);
      revalidatePath('/dashboard');
      return { href: `/l/${data as string}/dictionary` };
    }

    const id = await newLanguage({ project_id: project, name, native_name: clip(i.native, 120), classification, description, parent_id: parent }, i.start === 'basic' || i.start === 'guided' || i.start === 'derive');
    revalidatePath('/dashboard');
    const page = i.start === 'guided' ? 'pronunciation?guide=1' : i.start === 'import' ? 'import' : i.start === 'derive' ? 'sound-changes' : 'dictionary';
    return { href: `/l/${id}/${page}` };
  } catch (x) {
    return { error: (x as Error).message };
  }
}
