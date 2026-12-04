create table if not exists public.delivery_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete restrict,
  delivery_address text not null
    check (char_length(btrim(delivery_address)) between 8 and 500),
  delivery_latitude double precision,
  delivery_longitude double precision,
  status text not null default 'pending'
    check (status = 'pending'),
  created_at timestamptz not null default timezone('utc', now()),
  constraint delivery_orders_valid_latitude
    check (delivery_latitude is null or delivery_latitude between -90 and 90),
  constraint delivery_orders_valid_longitude
    check (delivery_longitude is null or delivery_longitude between -180 and 180),
  constraint delivery_orders_coordinates_pair
    check ((delivery_latitude is null) = (delivery_longitude is null))
);

create index if not exists delivery_orders_user_created_idx
  on public.delivery_orders (user_id, created_at desc);

alter table public.delivery_orders enable row level security;

revoke all on table public.delivery_orders from anon, authenticated;
grant select, insert on table public.delivery_orders to authenticated;

drop policy if exists "Users can view their own delivery requests"
  on public.delivery_orders;
create policy "Users can view their own delivery requests"
  on public.delivery_orders for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can create their own delivery requests"
  on public.delivery_orders;
create policy "Users can create their own delivery requests"
  on public.delivery_orders for insert
  to authenticated
  with check (auth.uid() = user_id);
