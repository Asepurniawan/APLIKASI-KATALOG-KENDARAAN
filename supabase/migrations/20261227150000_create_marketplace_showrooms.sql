create table if not exists public.showrooms (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 100),
  phone text not null check (char_length(btrim(phone)) between 8 and 30),
  address text not null check (char_length(btrim(address)) between 8 and 300),
  city text not null check (char_length(btrim(city)) between 2 and 100),
  description text not null check (char_length(btrim(description)) between 10 and 1000),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'suspended')),
  review_note text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists showrooms_status_created_idx
  on public.showrooms (status, created_at desc);

grant execute on function public.is_admin() to anon;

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
    and is_active
  limit 1;
$$;

alter table public.showrooms enable row level security;
revoke all on table public.showrooms from anon, authenticated;
grant select on table public.showrooms to anon, authenticated;
grant update on table public.showrooms to authenticated;

drop policy if exists "Public can view approved showrooms" on public.showrooms;
create policy "Public can view approved showrooms"
  on public.showrooms for select
  to anon, authenticated
  using (
    status = 'approved'
    or owner_id = auth.uid()
    or public.is_admin()
  );

drop policy if exists "Admins can update showrooms" on public.showrooms;
create policy "Admins can update showrooms"
  on public.showrooms for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create or replace function public.submit_showroom_application(
  p_name text,
  p_phone text,
  p_address text,
  p_city text,
  p_description text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  requesting_user_id uuid := auth.uid();
  existing_showroom_id uuid;
  existing_status text;
begin
  if requesting_user_id is null then
    raise exception 'Silakan masuk untuk mengajukan showroom.';
  end if;

  if not exists (
    select 1
    from public.profiles
    where id = requesting_user_id and is_active
  ) then
    raise exception 'Akun tidak aktif atau profil belum tersedia.';
  end if;

  if char_length(btrim(coalesce(p_name, ''))) not between 2 and 100
    or char_length(btrim(coalesce(p_phone, ''))) not between 8 and 30
    or char_length(btrim(coalesce(p_address, ''))) not between 8 and 300
    or char_length(btrim(coalesce(p_city, ''))) not between 2 and 100
    or char_length(btrim(coalesce(p_description, ''))) not between 10 and 1000
  then
    raise exception 'Lengkapi data showroom dengan benar sebelum dikirim.';
  end if;

  select id, status
  into existing_showroom_id, existing_status
  from public.showrooms
  where owner_id = requesting_user_id
  for update;

  if found then
    if existing_status in ('pending', 'approved') then
      raise exception 'Pengajuan showroom Anda masih aktif.';
    end if;
    if existing_status = 'suspended' then
      raise exception 'Showroom ini sedang dinonaktifkan. Hubungi administrator.';
    end if;

    update public.showrooms
    set
      name = btrim(p_name),
      phone = btrim(p_phone),
      address = btrim(p_address),
      city = btrim(p_city),
      description = btrim(p_description),
      status = 'pending',
      review_note = null,
      updated_at = timezone('utc', now())
    where id = existing_showroom_id;

    return existing_showroom_id;
  end if;

  insert into public.showrooms (
    owner_id, name, phone, address, city, description
  )
  values (
    requesting_user_id,
    btrim(p_name),
    btrim(p_phone),
    btrim(p_address),
    btrim(p_city),
    btrim(p_description)
  )
  returning id into existing_showroom_id;

  return existing_showroom_id;
end;
$$;

revoke all on function public.submit_showroom_application(text, text, text, text, text)
  from public;
grant execute on function public.submit_showroom_application(text, text, text, text, text)
  to authenticated;

alter table public.vehicles
  add column if not exists showroom_id uuid
    references public.showrooms(id) on delete set null;

alter table public.vehicles
  add column if not exists listing_status text not null default 'approved';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'vehicles_listing_status_check'
      and conrelid = 'public.vehicles'::regclass
  ) then
    alter table public.vehicles
      add constraint vehicles_listing_status_check
      check (listing_status in ('pending', 'approved', 'rejected', 'hidden', 'sold'));
  end if;
end $$;

revoke update on table public.vehicles from authenticated;
grant update (name, brand, vehicle_type, price, description, image_url)
  on table public.vehicles to authenticated;

create index if not exists vehicles_showroom_status_created_idx
  on public.vehicles (showroom_id, listing_status, created_at desc);

drop policy if exists "Authenticated users can read vehicles" on public.vehicles;
drop policy if exists "Public can view approved vehicle listings" on public.vehicles;
create policy "Public can view approved vehicle listings"
  on public.vehicles for select
  to anon, authenticated
  using (
    public.is_admin()
    or exists (
      select 1
      from public.showrooms s
      where s.id = vehicles.showroom_id
        and s.owner_id = auth.uid()
        and s.status = 'approved'
    )
    or (
      listing_status = 'approved'
      and (
        showroom_id is null
        or exists (
          select 1
          from public.showrooms s
          where s.id = vehicles.showroom_id
            and s.status = 'approved'
        )
      )
    )
  );

drop policy if exists "Admins can insert vehicles" on public.vehicles;
create policy "Admins can insert vehicles"
  on public.vehicles for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Showroom owners can insert pending listings" on public.vehicles;
create policy "Showroom owners can insert pending listings"
  on public.vehicles for insert
  to authenticated
  with check (
    listing_status = 'pending'
    and exists (
      select 1
      from public.showrooms s
      where s.id = vehicles.showroom_id
        and s.owner_id = auth.uid()
        and s.status = 'approved'
    )
  );

drop policy if exists "Showroom owners can update their listings" on public.vehicles;
create policy "Showroom owners can update their listings"
  on public.vehicles for update
  to authenticated
  using (
    exists (
      select 1
      from public.showrooms s
      where s.id = vehicles.showroom_id
        and s.owner_id = auth.uid()
        and s.status = 'approved'
    )
  )
  with check (
    exists (
      select 1
      from public.showrooms s
      where s.id = vehicles.showroom_id
        and s.owner_id = auth.uid()
        and s.status = 'approved'
    )
  );

drop policy if exists "Showroom owners can delete their listings" on public.vehicles;
create policy "Showroom owners can delete their listings"
  on public.vehicles for delete
  to authenticated
  using (
    exists (
      select 1
      from public.showrooms s
      where s.id = vehicles.showroom_id
        and s.owner_id = auth.uid()
        and s.status = 'approved'
    )
  );

create or replace function public.protect_showroom_listing()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_admin() then
    return new;
  end if;

  if tg_op = 'UPDATE'
    and current_setting('app.marketplace_order_creation', true) = 'on'
    and old.listing_status = 'approved'
    and new.listing_status = 'sold'
  then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.listing_status <> 'pending'
      or new.showroom_id is null
      or not exists (
        select 1
        from public.showrooms s
        where s.id = new.showroom_id
          and s.owner_id = auth.uid()
          and s.status = 'approved'
      )
    then
      raise exception 'Listing harus berasal dari showroom Anda yang sudah disetujui.';
    end if;
  else
    if new.id is distinct from old.id
      or new.external_id is distinct from old.external_id
      or new.showroom_id is distinct from old.showroom_id
      or new.listing_status is distinct from old.listing_status
    then
      raise exception 'Pemilik showroom tidak dapat mengubah identitas atau status moderasi listing.';
    end if;

    if not exists (
      select 1
      from public.showrooms s
      where s.id = old.showroom_id
        and s.owner_id = auth.uid()
        and s.status = 'approved'
    ) then
      raise exception 'Showroom tidak aktif atau bukan milik Anda.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists protect_showroom_listing on public.vehicles;
create trigger protect_showroom_listing
  before insert or update on public.vehicles
  for each row execute function public.protect_showroom_listing();

create or replace function public.handle_profile_deactivation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.is_active and not new.is_active then
    update public.showrooms
    set
      status = 'suspended',
      review_note = 'Akun pemilik dinonaktifkan oleh administrator.',
      updated_at = timezone('utc', now())
    where owner_id = new.id
      and status = 'approved';

    update public.vehicles
    set listing_status = 'hidden'
    where showroom_id in (
      select id from public.showrooms where owner_id = new.id
    )
      and listing_status <> 'sold';
  end if;
  return new;
end;
$$;

drop trigger if exists on_profile_deactivated on public.profiles;
create trigger on_profile_deactivated
  after update of is_active on public.profiles
  for each row execute function public.handle_profile_deactivation();

alter table public.delivery_orders
  add column if not exists showroom_id uuid
    references public.showrooms(id) on delete set null;

alter table public.delivery_orders
  add column if not exists payment_method text not null default 'bank_transfer';

alter table public.delivery_orders
  add column if not exists payment_status text not null default 'pending';

alter table public.delivery_orders
  add column if not exists purchase_price bigint;

alter table public.delivery_orders
  add column if not exists payment_simulated_at timestamptz;

update public.delivery_orders o
set purchase_price = v.price
from public.vehicles v
where o.vehicle_id = v.id
  and o.purchase_price is null;

alter table public.delivery_orders
  alter column purchase_price set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'delivery_orders_payment_method_check'
      and conrelid = 'public.delivery_orders'::regclass
  ) then
    alter table public.delivery_orders
      add constraint delivery_orders_payment_method_check
      check (payment_method in ('bank_transfer', 'qris', 'cod'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'delivery_orders_payment_status_check'
      and conrelid = 'public.delivery_orders'::regclass
  ) then
    alter table public.delivery_orders
      add constraint delivery_orders_payment_status_check
      check (payment_status in ('pending', 'simulated_paid'));
  end if;
end $$;

create index if not exists delivery_orders_showroom_created_idx
  on public.delivery_orders (showroom_id, created_at desc);

drop policy if exists "Users can create their own delivery requests"
  on public.delivery_orders;
drop policy if exists "Showroom owners can view their delivery orders"
  on public.delivery_orders;
create policy "Showroom owners can view their delivery orders"
  on public.delivery_orders for select
  to authenticated
  using (
    exists (
      select 1
      from public.showrooms s
      where s.id = delivery_orders.showroom_id
        and s.owner_id = auth.uid()
        and s.status = 'approved'
    )
  );

revoke insert on table public.delivery_orders from authenticated;

create or replace function public.moderate_vehicle_listing(
  p_vehicle_id uuid,
  p_listing_status text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Hanya administrator yang dapat memoderasi listing.';
  end if;
  if p_listing_status not in ('approved', 'rejected', 'hidden') then
    raise exception 'Status moderasi tidak valid.';
  end if;

  update public.vehicles
  set listing_status = p_listing_status
  where id = p_vehicle_id
    and listing_status <> 'sold';

  if not found then
    raise exception 'Listing tidak ditemukan atau sudah terjual.';
  end if;
end;
$$;

revoke all on function public.moderate_vehicle_listing(uuid, text) from public;
grant execute on function public.moderate_vehicle_listing(uuid, text) to authenticated;

create or replace function public.create_simulated_marketplace_order(
  p_vehicle_id uuid,
  p_delivery_address text,
  p_delivery_latitude double precision,
  p_delivery_longitude double precision,
  p_payment_method text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  requesting_user_id uuid := auth.uid();
  selected_price bigint;
  selected_showroom_id uuid;
  created_order_id uuid;
begin
  if requesting_user_id is null then
    raise exception 'Silakan masuk sebelum membuat pesanan.';
  end if;

  if not exists (
    select 1 from public.profiles
    where id = requesting_user_id and is_active
  ) then
    raise exception 'Akun tidak aktif atau profil belum tersedia.';
  end if;

  if char_length(btrim(coalesce(p_delivery_address, ''))) not between 8 and 500 then
    raise exception 'Masukkan alamat pengantaran yang lengkap.';
  end if;
  if p_payment_method is null
    or p_payment_method not in ('bank_transfer', 'qris', 'cod')
  then
    raise exception 'Metode pembayaran simulasi tidak valid.';
  end if;
  if (p_delivery_latitude is null) <> (p_delivery_longitude is null)
    or (p_delivery_latitude is not null and p_delivery_latitude not between -90 and 90)
    or (p_delivery_longitude is not null and p_delivery_longitude not between -180 and 180)
  then
    raise exception 'Koordinat pengantaran tidak valid.';
  end if;

  select v.price, v.showroom_id
  into selected_price, selected_showroom_id
  from public.vehicles v
  where v.id = p_vehicle_id
    and v.listing_status = 'approved'
    and (
      v.showroom_id is null
      or exists (
        select 1
        from public.showrooms s
        where s.id = v.showroom_id
          and s.status = 'approved'
      )
    )
  for update of v;

  if not found then
    raise exception 'Listing kendaraan tidak tersedia atau belum disetujui.';
  end if;

  insert into public.delivery_orders (
    user_id,
    vehicle_id,
    showroom_id,
    delivery_address,
    delivery_latitude,
    delivery_longitude,
    status,
    payment_method,
    payment_status,
    purchase_price,
    payment_simulated_at
  )
  values (
    requesting_user_id,
    p_vehicle_id,
    selected_showroom_id,
    btrim(p_delivery_address),
    p_delivery_latitude,
    p_delivery_longitude,
    'pending',
    p_payment_method,
    'simulated_paid',
    selected_price,
    timezone('utc', now())
  )
  returning id into created_order_id;

  perform set_config('app.marketplace_order_creation', 'on', true);
  update public.vehicles
  set listing_status = 'sold'
  where id = p_vehicle_id;
  perform set_config('app.marketplace_order_creation', 'off', true);

  return created_order_id;
end;
$$;

revoke all on function public.create_simulated_marketplace_order(
  uuid, text, double precision, double precision, text
) from public;
grant execute on function public.create_simulated_marketplace_order(
  uuid, text, double precision, double precision, text
) to authenticated;

do $$
declare
  table_name text;
begin
  if exists (
    select 1 from pg_publication where pubname = 'supabase_realtime'
  ) then
    foreach table_name in array array['profiles', 'showrooms', 'vehicles', 'delivery_orders']
    loop
      if not exists (
        select 1
        from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = table_name
      ) then
        execute format('alter publication supabase_realtime add table public.%I', table_name);
      end if;
    end loop;
  end if;
end $$;
