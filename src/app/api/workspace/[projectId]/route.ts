import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { convertProject } from '@/lib/studio-convert';

const MAX_BYTES = 4 * 1024 * 1024;
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

async function context(projectId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!/^[0-9a-f-]{36}$/i.test(projectId)) return { error: json({ error: 'not found' }, 404) } as const;
  const { data: project } = await supabase.from('projects').select('id, name, visibility').eq('id', projectId).maybeSingle();
  // published projects can be read by anyone; everything else needs an account
  if (!user) {
    if (project?.visibility === 'public') return { supabase, user: null, project, role: 'guest' } as const;
    return { error: json({ error: 'sign in required' }, 401) } as const;
  }
  if (!project) return { error: json({ error: 'not found' }, 404) } as const;
  const { data: role } = await supabase.rpc('project_role_of', { pid: projectId });
  return { supabase, user, project, role: (role as string | null) ?? 'viewer' } as const;
}

export async function GET(_req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const ctx = await context(projectId);
  if ('error' in ctx) return ctx.error;
  const { supabase, project, role } = ctx;
  const { data: ws, error } = await supabase.from('workspaces').select('data, version').eq('project_id', projectId).maybeSingle();
  if (error) return json({ error: error.message }, 500);
  if (ws) return json({ data: ws.data, version: ws.version, role, name: project.name, published: project.visibility === 'public' });
  // first time in the studio: bring over anything made with the earlier screens
  const converted = await convertProject(supabase, projectId, project.name).catch(() => null);
  if (converted && role !== 'viewer' && role !== 'guest') {
    const { data: v } = await supabase.rpc('save_workspace', { p_project_id: projectId, p_data: converted, p_base_version: 0, p_force: false });
    return json({ data: converted, version: typeof v === 'number' && v > 0 ? v : 0, role, name: project.name });
  }
  return json({ data: converted, version: 0, role, name: project.name, published: project.visibility === 'public' });
}

export async function PUT(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const ctx = await context(projectId);
  if ('error' in ctx) return ctx.error;
  if (ctx.role === 'viewer' || ctx.role === 'guest') return json({ error: ctx.role === 'guest' ? 'sign in required' : 'view only' }, ctx.role === 'guest' ? 401 : 403);
  const text = await req.text();
  if (text.length > MAX_BYTES) return json({ error: 'This project is too large to save (over 4 MB).' }, 413);
  let body: { data?: unknown; baseVersion?: number; force?: boolean; activity?: unknown };
  try { body = JSON.parse(text); } catch { return json({ error: 'bad request' }, 400); }
  const data = body.data as { langs?: unknown } | undefined;
  if (!data || typeof data !== 'object' || !Array.isArray(data.langs)) return json({ error: 'bad workspace' }, 400);
  const { data: v, error } = await ctx.supabase.rpc('save_workspace', {
    p_project_id: projectId, p_data: data, p_base_version: Number(body.baseVersion) || 0, p_force: !!body.force,
  });
  if (error) return json({ error: error.message }, error.code === '42501' ? 403 : 500);
  if (typeof v === 'number' && v < 0) return json({ error: 'conflict', version: -v }, 409);
  // what the save changed, for the activity list on Home. Best effort: a missing database
  // function or a malformed item never affects the save itself.
  if (Array.isArray(body.activity) && body.activity.length) {
    await ctx.supabase.rpc('record_activity', { p_project_id: projectId, p_items: body.activity.slice(0, 40) }).then(() => null, () => null);
  }
  return json({ version: v });
}
