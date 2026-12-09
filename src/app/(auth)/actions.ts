'use server';
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { createClient } from '@/lib/supabase/server';

const back = (path: string, msg: string, extra = '') => redirect(`${path}?error=${encodeURIComponent(msg)}${extra}`);
const safeNext = (n: FormDataEntryValue | null) => (typeof n === 'string' && n.startsWith('/') && !n.startsWith('//') ? n : '/dashboard');

async function origin() {
  const h = await headers();
  return process.env.NEXT_PUBLIC_SITE_URL ?? `${h.get('x-forwarded-proto') ?? 'http'}://${h.get('host')}`;
}

export async function signIn(form: FormData) {
  const supabase = await createClient();
  const next = safeNext(form.get('next'));
  const { error } = await supabase.auth.signInWithPassword({
    email: String(form.get('email') ?? '').trim(), password: String(form.get('password') ?? ''),
  });
  if (error) back('/login', error.message, `&next=${encodeURIComponent(next)}`);
  redirect(next);
}

export async function signUp(form: FormData) {
  const email = String(form.get('email') ?? '').trim();
  const password = String(form.get('password') ?? '');
  const display_name = String(form.get('display_name') ?? '').trim();
  if (password.length < 8) back('/signup', 'Use at least 8 characters for your password.');
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email, password, options: { data: { display_name }, emailRedirectTo: `${await origin()}/auth/callback` },
  });
  if (error) back('/signup', error.message);
  if (!data.session) redirect('/login?notice=' + encodeURIComponent('Check your email to confirm your account, then sign in.'));
  redirect('/dashboard');
}

export async function requestReset(form: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(String(form.get('email') ?? '').trim(), {
    redirectTo: `${await origin()}/auth/callback?next=/settings/password`,
  });
  if (error) back('/forgot-password', error.message);
  redirect('/login?notice=' + encodeURIComponent('If that address has an account, a reset link is on its way.'));
}
