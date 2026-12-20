import Link from 'next/link';
import { AuthShell } from '@/components/AuthShell';
import { signUp } from '../actions';

export const metadata = { title: 'Create account' };

export default async function SignUp({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <AuthShell title="Create your account" lede="and start your first language" error={error}
      foot={<>Already have an account? <Link href="/login">Sign in</Link></>}>
      <form action={signUp} className="au-form">
        <label className="w-label" htmlFor="display_name">Your name<input id="display_name" name="display_name" className="w-input" autoComplete="name" /></label>
        <label className="w-label" htmlFor="email">Email<input id="email" name="email" type="email" required autoComplete="email" className="w-input" /></label>
        <label className="w-label" htmlFor="password">Password<input id="password" name="password" type="password" minLength={8} required autoComplete="new-password" className="w-input" /><small className="au-note">At least 8 characters</small></label>
        <p className="au-note">By creating an account you agree to the <Link href="/terms">terms of use</Link> and to how your data is handled in the <Link href="/privacy">privacy notice</Link>.</p>
        <div className="au-acts"><span /><button className="w-btn primary">Create account</button></div>
      </form>
    </AuthShell>
  );
}
