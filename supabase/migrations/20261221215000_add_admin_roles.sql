create sequence if not exists public.profiles_external_id_seq;
create sequence if not exists public.vehicles_external_id_seq;

select setval(
  'public.profiles_external_id_seq',
  greatest(coalesce((select max(external_id) from public.profiles), 0), 100000) + 1,
  false
);

select setval(
  'public.vehicles_external_id_seq',
  greatest(coalesce((select max(external_id) from public.vehicles), 0), 100000) + 1,
  false
);

alter table public.profiles
  alter column external_id set default nextval('public.profiles_external_id_seq');

alter table public.vehicles
  alter column external_id set default nextval('public.vehicles_external_id_seq');

alter table public.profiles
  add column if not exists role text;

update public.profiles
set role = 'user'
where role is null;

alter table public.profiles
  alter column role set default 'user',
  alter column role set not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_role_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_role_check check (role in ('user', 'admin'));
  end if;
end $$;

create or replace function public.current_profile_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role
  from public.profiles
  where id = auth.uid()
  limit 1;
$$;

revoke all on function public.current_profile_role() from public;
grant execute on function public.current_profile_role() to authenticated;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_profile_role() = 'admin', false);
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

insert into public.profiles (id, name, email, role)
select
  u.id,
  coalesce(
    nullif(u.raw_user_meta_data->>'name', ''),
    split_part(u.email, '@', 1),
    'Pengguna'
  ),
  coalesce(u.email, ''),
  'user'
from auth.users u
on conflict (id) do update set
  name = excluded.name,
  email = excluded.email;

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name, email, role)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data->>'name', ''),
      split_part(new.email, '@', 1),
      'Pengguna'
    ),
    coalesce(new.email, ''),
    'user'
  )
  on conflict (id) do update set
    name = excluded.name,
    email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

alter table public.profiles enable row level security;
revoke all on table public.profiles from anon, authenticated;
grant select, insert, update on table public.profiles to authenticated;

drop policy if exists "Authenticated users can read profiles" on public.profiles;
drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile"
  on public.profiles for select
  to authenticated
  using (id = auth.uid());

drop policy if exists "Admins can read profiles" on public.profiles;
create policy "Admins can read profiles"
  on public.profiles for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Users can create own profile" on public.profiles;
create policy "Users can create own profile"
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid() and role = 'user');

drop policy if exists "Users can update own non-role profile" on public.profiles;
create policy "Users can update own non-role profile"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and role = public.current_profile_role()
  );

drop policy if exists "Admins can manage profiles" on public.profiles;
create policy "Admins can manage profiles"
  on public.profiles for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

alter table public.vehicles enable row level security;
revoke all on table public.vehicles from anon, authenticated;
grant select on table public.vehicles to anon, authenticated;
grant insert, update, delete on table public.vehicles to authenticated;

drop policy if exists "Admins can insert vehicles" on public.vehicles;
create policy "Admins can insert vehicles"
  on public.vehicles for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Admins can update vehicles" on public.vehicles;
create policy "Admins can update vehicles"
  on public.vehicles for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete vehicles" on public.vehicles;
create policy "Admins can delete vehicles"
  on public.vehicles for delete
  to authenticated
  using (public.is_admin());

alter table public.delivery_orders
  drop constraint if exists delivery_orders_status_check;

alter table public.delivery_orders
  add constraint delivery_orders_status_check
  check (status in ('pending', 'processing', 'completed', 'cancelled'));

revoke all on table public.delivery_orders from anon, authenticated;
grant select, insert on table public.delivery_orders to authenticated;
grant update on table public.delivery_orders to authenticated;

drop policy if exists "Admins can view delivery requests" on public.delivery_orders;
create policy "Admins can view delivery requests"
  on public.delivery_orders for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins can update delivery requests" on public.delivery_orders;
create policy "Admins can update delivery requests"
  on public.delivery_orders for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());
