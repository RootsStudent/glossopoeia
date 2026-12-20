import Link from 'next/link';
import { requireUser } from '@/lib/supabase/server';
import { deleteAccount, saveProfile } from '../actions';
import { AvatarUpload } from '@/components/AvatarUpload';
import { PreferenceControls } from '@/components/PreferenceControls';

export const metadata = { title: 'Account settings' };

export default async function Settings({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const { error, saved } = await searchParams;
  const { supabase, user } = await requireUser();
  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();
  const avatarUrl = profile?.avatar_path ? supabase.storage.from('avatars').getPublicUrl(profile.avatar_path).data.publicUrl : null;
  return (
    <div className="st">
      <header className="dv-head"><h1>Account settings</h1></header>
      {error && <p role="alert" className="w-alert">{error}</p>}
      {saved && <p role="status" className="st-ok">Saved.</p>}

      <section className="st-sec" id="profile" aria-labelledby="st-profile">
        <h2 id="st-profile">Profile</h2>
        <AvatarUpload userId={user.id} initialUrl={avatarUrl} />
        <form action={saveProfile} className="st-form">
          <label className="w-label" htmlFor="display_name">Display name<input id="display_name" name="display_name" defaultValue={profile?.display_name ?? ''} className="w-input" /></label>
          <label className="w-label" htmlFor="username">Username<input id="username" name="username" defaultValue={profile?.username ?? ''} pattern="[a-z0-9_]{3,32}" className="w-input" placeholder="lowercase, 3–32 characters" /></label>
          <label className="w-label" htmlFor="bio">Bio<textarea id="bio" name="bio" defaultValue={profile?.bio ?? ''} rows={3} className="w-input" /></label>
          <div><button className="w-btn primary">Save profile</button></div>
        </form>
      </section>

      <section className="st-sec" aria-labelledby="st-pref">
        <h2 id="st-pref">Appearance</h2>
        <PreferenceControls />
      </section>

      <section className="st-sec" aria-labelledby="st-sign">
        <h2 id="st-sign">Sign-in</h2>
        <p className="st-hint">Signed in as {user.email}</p>
        <div className="st-inline">
          <Link href="/settings/password" className="w-btn">Change password</Link>
          <form action="/auth/signout" method="post"><button className="w-btn">Sign out</button></form>
        </div>
      </section>

      <section className="st-sec st-danger" aria-labelledby="st-del">
        <h2 id="st-del">Delete account</h2>
        <p className="st-hint">This permanently deletes your account, your profile and every project and language you own. Projects other people shared with you are not affected. Export anything you want to keep first, from each language’s Export page.</p>
        <form action={deleteAccount} className="st-inline">
          <input name="confirm" aria-label="Type DELETE to confirm" placeholder="Type DELETE to confirm" className="w-input" autoComplete="off" required />
          <button className="w-btn danger-fill">Delete my account</button>
        </form>
      </section>
    </div>
  );
}
