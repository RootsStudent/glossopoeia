import Link from 'next/link';
import { AuthShell } from '@/components/AuthShell';
import { requestReset } from '../actions';

export const metadata = { title: 'Reset password' };

export default async function Forgot({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <AuthShell title="Reset your password" lede="We’ll email you a link to choose a new one." error={error}>
      <form action={requestReset} className="au-form">
        <label className="w-label" htmlFor="email">Email<input id="email" name="email" type="email" required autoComplete="email" className="w-input" /></label>
        <div className="au-acts"><Link href="/login">Back to sign in</Link><button className="w-btn primary">Send link</button></div>
      </form>
    </AuthShell>
  );
}
