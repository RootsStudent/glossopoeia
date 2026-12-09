import { NextResponse } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';

// Handles email confirmation, password-recovery and OAuth redirects.
// Supports both the PKCE `code` flow and the `token_hash` flow; the latter also
// works when the email link opens in a different browser from the one used to sign up.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const tokenHash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type') as EmailOtpType | null;
  const nextParam = url.searchParams.get('next') ?? '/dashboard';
  const next = nextParam.startsWith('/') && !nextParam.startsWith('//') ? nextParam : '/dashboard';
  const supabase = await createClient();

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) return NextResponse.redirect(new URL(next, url.origin));
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, url.origin));
  }
  // Supabase confirms the address before redirecting here, so signing in usually works
  // even when this browser could not finish the handshake (e.g. link opened in a mail app).
  return NextResponse.redirect(new URL('/login?notice=' + encodeURIComponent(
    'Your email is probably confirmed. Sign in with your email and password.'), url.origin));
}
