import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { studioUrl } from '@/lib/studio';
import { describe } from '@/lib/dashboard/activity';
import type { DashActivity } from '@/lib/dashboard/types';

/* The bell in the top bar: invitations sent to you, projects shared with you in the last 30 days,
   and what collaborators changed in your projects in the last 14 days. Nothing is invented: when the
   database lacks a source (before the latest update), that source is simply left out. */
type Row = Record<string, any>;   // eslint-disable-line @typescript-eslint/no-explicit-any

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ items: [] }, { status: 401 });
  const since30 = new Date(Date.now() - 30 * 864e5).toISOString(), since14 = new Date(Date.now() - 14 * 864e5).toISOString();
  const [inv, mem, act] = await Promise.all([
    supabase.rpc('my_invitations'),
    supabase.from('project_members').select('project_id, role, added_at, projects(name, owner_id)').eq('user_id', user.id).gte('added_at', since30).order('added_at', { ascending: false }).limit(10),
    supabase.rpc('my_activity', { p_limit: 60 }),
  ]);
  const items: { id: string; kind: string; text: string; detail?: string; href: string; at: string }[] = [];
  for (const r of (inv.data ?? []) as Row[]) {
    items.push({ id: 'i' + r.token, kind: 'invite', text: `${r.invited_by} invited you to “${r.project_name}”`, detail: `As ${r.role === 'editor' ? 'an editor' : 'a viewer'}. Open to accept.`, href: '/invite/' + r.token, at: r.created_at });
  }
  for (const r of (mem.data ?? []) as Row[]) {
    const p = Array.isArray(r.projects) ? r.projects[0] : r.projects;
    if (!p || p.owner_id === user.id) continue;
    items.push({ id: 's' + r.project_id, kind: 'share', text: `“${p.name}” was shared with you`, detail: `You can ${r.role === 'editor' ? 'edit' : 'view'} it.`, href: studioUrl(r.project_id), at: r.added_at });
  }
  for (const r of (act.data ?? []) as Row[]) {
    if (r.user_id === user.id || !r.detail || r.at < since14) continue;
    const a: DashActivity = { id: String(r.id), projectId: r.project_id, projectName: r.project_name, actor: r.user_name, mine: false, kind: r.action,
      lang: r.detail.lang || null, langName: r.detail.langName || null, n: Number(r.detail.n) || 1, sample: r.detail.sample ?? [], href: '', at: r.at };
    const d = describe(a), hash = (a.n === 1 ? r.detail.target || r.detail.area : r.detail.area || r.detail.target) || '';
    items.push({ id: 'a' + r.id, kind: 'activity', text: `${r.user_name ?? 'A collaborator'}: ${d.text.charAt(0).toLowerCase() + d.text.slice(1)}`,
      detail: [r.project_name, a.langName].filter(Boolean).join(' · '), href: studioUrl(r.project_id) + (String(hash).startsWith('#/') ? hash : ''), at: r.at });
  }
  items.sort((a, b) => b.at.localeCompare(a.at));
  return NextResponse.json({ items: items.slice(0, 20) }, { headers: { 'Cache-Control': 'no-store' } });
}
