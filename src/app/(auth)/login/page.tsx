import Link from 'next/link';
import { AuthShell } from '@/components/AuthShell';
import { signIn } from '../actions';

export const metadata = { title: 'Sign in' };

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string; notice?: string; next?: string }> }) {
  const { error, notice, next } = await searchParams;
  return (
    <AuthShell title="Welcome back" error={error} notice={notice}>
      <form action={signIn} className="space-y-4">
        <input type="hidden" name="next" value={next ?? '/dashboard'} />
        <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" required autoComplete="email" className="input" /></div>
        <div>
          <div className="flex items-baseline justify-between"><label className="label" htmlFor="password">Password</label>
            <Link href="/forgot-password" className="text-xs text-accent hover:underline">Forgot?</Link></div>
          <input id="password" name="password" type="password" required autoComplete="current-password" className="input" />
        </div>
        <button className="btn-primary w-full">Sign in</button>
      </form>
      <p className="mt-6 text-sm text-muted">New here? <Link href="/signup" className="text-accent hover:underline">Create an account</Link></p>
    </AuthShell>
  );
}
