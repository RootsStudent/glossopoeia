import Link from 'next/link';
import { changePassword } from '../../actions';

export const metadata = { title: 'Change password' };

export default async function Password({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <div className="st narrow">
      <nav className="dv-crumbs" aria-label="Breadcrumb"><Link href="/settings">Account settings</Link><span aria-hidden>›</span><span aria-current="page">Password</span></nav>
      <header className="dv-head"><h1>Choose a new password</h1></header>
      {error && <p role="alert" className="w-alert">{error}</p>}
      <form action={changePassword} className="st-form">
        <label className="w-label" htmlFor="password">New password<input id="password" name="password" type="password" minLength={8} required autoComplete="new-password" className="w-input" /></label>
        <label className="w-label" htmlFor="confirm">Confirm<input id="confirm" name="confirm" type="password" minLength={8} required autoComplete="new-password" className="w-input" /></label>
        <div className="st-inline"><Link href="/settings" className="w-btn">Cancel</Link><button className="w-btn primary">Update password</button></div>
      </form>
    </div>
  );
}
