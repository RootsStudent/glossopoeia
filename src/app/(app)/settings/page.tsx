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
    <div className="mx-auto max-w-2xl space-y-8 fade-in">
      <header><p className="eyebrow">Account</p><h1 className="font-display text-xl">Settings</h1></header>
      {error && <p role="alert" className="rounded-md border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger">{error}</p>}
      {saved && <p className="rounded-md border border-accent/30 bg-accent/5 px-3 py-2 text-sm text-accent">Saved.</p>}

      <section className="space-y-4">
        <h2 className="font-display text-[15px]">Profile</h2>
        <AvatarUpload userId={user.id} initialUrl={avatarUrl} />
        <form action={saveProfile} className="space-y-4">
          <div><label className="label" htmlFor="display_name">Display name</label><input id="display_name" name="display_name" defaultValue={profile?.display_name ?? ''} className="input" /></div>
          <div><label className="label" htmlFor="username">Username</label><input id="username" name="username" defaultValue={profile?.username ?? ''} pattern="[a-z0-9_]{3,32}" className="input" placeholder="lowercase, 3–32 characters" /></div>
          <div><label className="label" htmlFor="bio">Bio</label><textarea id="bio" name="bio" defaultValue={profile?.bio ?? ''} rows={3} className="input" /></div>
          <button className="btn-primary">Save profile</button>
        </form>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-[15px]">Preferences</h2>
        <PreferenceControls initialGoal={profile?.settings?.daily_goal_xp ?? 30} />
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-[15px]">Sign-in</h2>
        <p className="text-sm text-muted">Signed in as {user.email}</p>
        <div className="flex flex-wrap gap-2">
          <Link href="/settings/password" className="btn-outline">Change password</Link>
          <form action="/auth/signout" method="post"><button className="btn-outline">Sign out</button></form>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-[15px]">Delete account</h2>
        <p className="text-sm text-muted">This permanently deletes your account, your profile and every project you own, including all their languages. Projects other people shared with you are not affected. Export anything you want to keep first (in a project, open Settings and data, then Export a backup).</p>
        <form action={deleteAccount} className="flex flex-wrap gap-2">
          <input name="confirm" aria-label="Type DELETE to confirm" placeholder="Type DELETE to confirm" className="input max-w-xs" autoComplete="off" required />
          <button className="btn-danger">Delete my account</button>
        </form>
      </section>
    </div>
  );
}
