-- Fix: profile-picture upload failed with "new row violates row-level security policy".
-- Uploading with upsert also needs SELECT on storage.objects, which avatars lacked.
create policy "avatars readable" on storage.objects for select using (bucket_id = 'avatars');

-- Make the media policies safe for paths whose first folder isn't a project id.
create or replace function public.storage_project_id(name text) returns uuid
language sql immutable as $$
  select case when (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$' then ((storage.foldername(name))[1])::uuid end
$$;
drop policy if exists "media viewers read" on storage.objects;
drop policy if exists "media editors write" on storage.objects;
drop policy if exists "media editors update" on storage.objects;
drop policy if exists "media editors delete" on storage.objects;
create policy "media viewers read" on storage.objects for select
  using (bucket_id = 'media' and public.can_view(public.storage_project_id(name)));
create policy "media editors write" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and public.can_edit(public.storage_project_id(name)));
create policy "media editors update" on storage.objects for update to authenticated
  using (bucket_id = 'media' and public.can_edit(public.storage_project_id(name)));
create policy "media editors delete" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and public.can_edit(public.storage_project_id(name)));
