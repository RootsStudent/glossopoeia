import Link from 'next/link';
import { AuthShell } from '@/components/AuthShell';
import { signIn } from '../actions';

export const metadata = { title: 'Sign in' };

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string; notice?: string; next?: string }> }) {
  const { error, notice, next } = await searchParams;
  return (
    <AuthShell title="Sign in" lede="to continue to your languages" error={error} notice={notice}
      foot={<>New here? <Link href="/signup">Create an account</Link></>}>
      <form action={signIn} className="au-form">
        <input type="hidden" name="next" value={next ?? '/dashboard'} />
        <label className="w-label" htmlFor="email">Email<input id="email" name="email" type="email" required autoComplete="email" className="w-input" /></label>
        <label className="w-label" htmlFor="password">Password<input id="password" name="password" type="password" required autoComplete="current-password" className="w-input" /></label>
        <div className="au-acts"><Link href="/forgot-password">Forgot password?</Link><button className="w-btn primary">Sign in</button></div>
      </form>
    </AuthShell>
  );
}
