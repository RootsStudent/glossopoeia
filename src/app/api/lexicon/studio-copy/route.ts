import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { chunkPlan, planStudioCopy } from '@/lib/lexicon/studio-copy';

export const maxDuration = 60;
const BUDGET_MS = 7000;
const ID = /^[0-9a-f-]{36}$/i;

/* Copies a studio project into the relational dictionary, a part at a time. The page calls this
   repeatedly with the index of the next part until it answers done. Every part can be repeated
   safely (what is already copied is skipped), so an interrupted copy simply continues. */
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
  const body = await req.json().catch(() => ({})) as { projectId?: string; from?: number };
  if (!body.projectId || !ID.test(body.projectId)) return NextResponse.json({ error: 'Unknown project.' }, { status: 400 });

  const { data: ws, error } = await supabase.from('workspaces').select('data').eq('project_id', body.projectId).maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!ws?.data) return NextResponse.json({ done: true, next: 0, total: 0, totals: { languages: 0, entries: 0, relations: 0, skipped: 0 } });

  const calls = chunkPlan(planStudioCopy(ws.data));
  const start = Date.now(), totals = { languages: 0, entries: 0, relations: 0, skipped: 0 };
  let i = Math.max(0, Math.min(Number(body.from) || 0, calls.length));
  while (i < calls.length && Date.now() - start < BUDGET_MS) {
    const { data, error: e } = await supabase.rpc('lx_import_studio', { p_project: body.projectId, p_payload: calls[i] });
    if (e) {
      const missing = e.code === 'PGRST202' || /lx_import_studio/.test(e.message);
      return NextResponse.json({ error: missing ? 'The dictionary needs the latest database update (supabase/fix-10.sql). Run it in the Supabase SQL editor, then try again.' : e.message, next: i, total: calls.length }, { status: missing ? 409 : 500 });
    }
    for (const k of Object.keys(totals) as (keyof typeof totals)[]) totals[k] += Number((data as Record<string, number>)?.[k]) || 0;
    i++;
  }
  return NextResponse.json({ done: i >= calls.length, next: i, total: calls.length, totals });
}
