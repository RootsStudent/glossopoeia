import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// Projects for the studio's menu.
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'sign in required' }, { status: 401 });
  const [{ data: projects }, { data: profile }] = await Promise.all([
    supabase.from('projects').select('id, name, owner_id').order('updated_at', { ascending: false }).limit(50),
    supabase.from('profiles').select('display_name').eq('id', user.id).single(),
  ]);
  return NextResponse.json(
    { user: profile?.display_name ?? user.email, projects: (projects ?? []).map(p => ({ id: p.id, name: p.name, shared: p.owner_id !== user.id })) },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
