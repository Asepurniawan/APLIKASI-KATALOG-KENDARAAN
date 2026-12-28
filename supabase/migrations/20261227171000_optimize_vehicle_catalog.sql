create index if not exists vehicles_approved_catalog_order_idx
  on public.vehicles (created_at desc, external_id desc)
  where listing_status = 'approved';

create index if not exists vehicles_approved_type_catalog_order_idx
  on public.vehicles (vehicle_type, created_at desc, external_id desc)
  where listing_status = 'approved';

drop policy if exists "Public can view approved vehicle listings"
  on public.vehicles;

create policy "Public can view approved vehicle listings"
  on public.vehicles for select
  to anon, authenticated
  using (
    (select public.is_admin())
    or exists (
      select 1
      from public.showrooms s
      where s.id = vehicles.showroom_id
        and s.owner_id = (select auth.uid())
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

analyze public.vehicles;
