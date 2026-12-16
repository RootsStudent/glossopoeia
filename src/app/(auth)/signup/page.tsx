import Link from 'next/link';
import { AuthShell } from '@/components/AuthShell';
import { signUp } from '../actions';

export const metadata = { title: 'Create account' };

export default async function SignUp({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <AuthShell title="Start your first language" error={error}>
      <form action={signUp} className="space-y-4">
        <div><label className="label" htmlFor="display_name">Your name</label><input id="display_name" name="display_name" className="input" autoComplete="name" /></div>
        <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" required autoComplete="email" className="input" /></div>
        <div><label className="label" htmlFor="password">Password</label><input id="password" name="password" type="password" minLength={8} required autoComplete="new-password" className="input" /></div>
        <button className="btn-primary w-full">Create account</button>
        <p className="text-center text-sm text-muted">By creating an account you agree to the <Link href="/terms" className="font-semibold text-accent">terms of use</Link> and to how your data is handled in the <Link href="/privacy" className="font-semibold text-accent">privacy notice</Link>.</p>
      </form>
      <p className="mt-6 text-sm text-muted">Already have an account? <Link href="/login" className="text-accent hover:underline">Sign in</Link></p>
    </AuthShell>
  );
}
