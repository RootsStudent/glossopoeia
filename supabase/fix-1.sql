-- Fix: creating a project failed with "new row violates row-level security policy".
-- The read policy only called can_view(), which cannot see a row inserted by the
-- same statement, so INSERT … RETURNING was rejected. Owners now match directly.
drop policy if exists "view projects" on projects;
create policy "view projects" on projects for select using (owner_id = auth.uid() or can_view(id));
