import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

/* Downloads a project's content as the studio's backup file (Import and export → Import a backup reads it). */
export async function GET(_req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(projectId)) return NextResponse.json({ error: 'not found' }, { status: 404 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'sign in required' }, { status: 401 });
  const [{ data: p }, { data: ws }] = await Promise.all([
    supabase.from('projects').select('name').eq('id', projectId).maybeSingle(),
    supabase.from('workspaces').select('data').eq('project_id', projectId).maybeSingle(),
  ]);
  if (!p) return NextResponse.json({ error: 'not found' }, { status: 404 });
  const file = (p.name as string).replace(/[^\p{L}\p{N} _-]+/gu, '').trim().slice(0, 80) || 'project';
  return new NextResponse(JSON.stringify(ws?.data ?? { v: 2, langs: [] }, null, 1), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="${encodeURIComponent(file)}.json"; filename*=UTF-8''${encodeURIComponent(file)}.json`,
      'Cache-Control': 'no-store',
    },
  });
}
