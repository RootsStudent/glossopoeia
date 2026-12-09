-- Glossopoeia — storage buckets
-- avatars/<user_id>/…   public read, owner write
-- media/<project_id>/…  audio, images, glyphs; follows project permissions

insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true) on conflict do nothing;
insert into storage.buckets (id, name, public, file_size_limit) values ('media', 'media', false, 20971520) on conflict do nothing;

create policy "avatar owner writes" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatar owner updates" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatar owner deletes" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "media viewers read" on storage.objects for select
  using (bucket_id = 'media' and public.can_view(((storage.foldername(name))[1])::uuid));
create policy "media editors write" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and public.can_edit(((storage.foldername(name))[1])::uuid));
create policy "media editors update" on storage.objects for update to authenticated
  using (bucket_id = 'media' and public.can_edit(((storage.foldername(name))[1])::uuid));
create policy "media editors delete" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and public.can_edit(((storage.foldername(name))[1])::uuid));
