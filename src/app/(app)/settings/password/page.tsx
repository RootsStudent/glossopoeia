import { changePassword } from '../../actions';

export const metadata = { title: 'Change password' };

export default async function Password({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <div className="mx-auto max-w-sm fade-in">
      <h1 className="mb-6 font-display text-3xl">Choose a new password</h1>
      {error && <p role="alert" className="mb-4 rounded-md border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger">{error}</p>}
      <form action={changePassword} className="space-y-4">
        <div><label className="label" htmlFor="password">New password</label><input id="password" name="password" type="password" minLength={8} required autoComplete="new-password" className="input" /></div>
        <div><label className="label" htmlFor="confirm">Confirm</label><input id="confirm" name="confirm" type="password" minLength={8} required autoComplete="new-password" className="input" /></div>
        <button className="btn-primary w-full">Update password</button>
      </form>
    </div>
  );
}
