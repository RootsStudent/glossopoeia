import { AuthShell } from '@/components/AuthShell';
import { requestReset } from '../actions';

export const metadata = { title: 'Reset password' };

export default async function Forgot({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <AuthShell title="Reset your password" error={error}>
      <form action={requestReset} className="space-y-4">
        <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" required className="input" /></div>
        <button className="btn-primary w-full">Send reset link</button>
      </form>
    </AuthShell>
  );
}
