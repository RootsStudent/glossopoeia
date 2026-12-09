-- Lets a signed-in person delete their own account and everything they own.
-- Projects, folders, memberships and workspaces they own go with it (on delete cascade);
-- invitations they accepted keep existing without them.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'sign in required' using errcode = '42501'; end if;
  update public.project_invitations set accepted_by = null where accepted_by = uid;
  delete from auth.users where id = uid;
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
