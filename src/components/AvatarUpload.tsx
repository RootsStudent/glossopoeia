'use client';
import { useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { saveAvatarPath } from '@/app/(app)/actions';

export function AvatarUpload({ userId, initialUrl }: { userId: string; initialUrl: string | null }) {
  const [url, setUrl] = useState(initialUrl);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function upload(file: File) {
    if (!file.type.startsWith('image/')) return setError('Choose an image file.');
    if (file.size > 2 * 1024 * 1024) return setError('Images must be under 2 MB.');
    setBusy(true); setError(null);
    const supabase = createClient();
    const path = `${userId}/avatar-${Date.now()}.${file.name.split('.').pop()?.toLowerCase() ?? 'png'}`;
    const { error: e } = await supabase.storage.from('avatars').upload(path, file, { upsert: false, contentType: file.type });
    if (e) { setError(e.message); setBusy(false); return; }
    await saveAvatarPath(path);
    setUrl(supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl);
    setBusy(false);
  }

  return (
    <div className="flex items-center gap-4">
      {url
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={url} alt="Your profile picture" className="h-16 w-16 rounded-full object-cover" />
        : <span className="h-16 w-16 rounded-full bg-line" aria-hidden />}
      <div className="flex gap-2">
        <button type="button" className="btn-outline" disabled={busy} onClick={() => input.current?.click()}>{busy ? 'Uploading…' : 'Upload picture'}</button>
        {url && <button type="button" className="btn-ghost" disabled={busy} onClick={async () => { await saveAvatarPath(null); setUrl(null); }}>Remove</button>}
      </div>
      <input ref={input} type="file" accept="image/*" hidden onChange={e => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ''; }} />
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}
