/** Fetches every row of a query in pages of 1,000 (Supabase's default cap). */
export async function fetchAll<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await page(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if (!data || data.length < 1000) return out;
  }
}

type Sb = { from: (t: string) => any };   // eslint-disable-line @typescript-eslint/no-explicit-any
/** Projects the user owns or is a member of, newest first. Published projects by other people
 *  are readable too (for Explore), but they don't belong in "your projects". */
export async function myProjects(supabase: Sb, userId: string, cols: string, limit = 500) {
  const { data: mem } = await supabase.from('project_members').select('project_id').eq('user_id', userId);
  const ids = ((mem ?? []) as { project_id: string }[]).map(m => m.project_id).filter(id => /^[0-9a-f-]{36}$/i.test(id));
  const filter = ids.length ? `owner_id.eq.${userId},id.in.(${ids.join(',')})` : `owner_id.eq.${userId}`;
  return supabase.from('projects').select(cols).or(filter).order('updated_at', { ascending: false }).limit(limit) as PromiseLike<{ data: any[] | null; error: { message: string } | null }>;   // eslint-disable-line @typescript-eslint/no-explicit-any
}
