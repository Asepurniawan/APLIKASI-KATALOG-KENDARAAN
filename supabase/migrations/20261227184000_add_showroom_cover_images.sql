alter table public.showrooms
  add column if not exists cover_url text;

revoke update on table public.showrooms from authenticated;
grant update (logo_url, cover_url, status, review_note, updated_at)
  on table public.showrooms to authenticated;

drop policy if exists "Showroom owners can update their approved store logo"
  on public.showrooms;
drop policy if exists "Showroom owners can update their approved store profile"
  on public.showrooms;
create policy "Showroom owners can update their approved store profile"
  on public.showrooms for update
  to authenticated
  using (owner_id = auth.uid() and status = 'approved')
  with check (owner_id = auth.uid() and status = 'approved');
