alter table public.showrooms
  add column if not exists logo_url text;

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'showroom-logos',
  'showroom-logos',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

revoke update on table public.showrooms from authenticated;
grant update (logo_url, status, review_note, updated_at)
  on table public.showrooms to authenticated;

drop policy if exists "Showroom owners can update their approved store logo"
  on public.showrooms;
create policy "Showroom owners can update their approved store logo"
  on public.showrooms for update
  to authenticated
  using (owner_id = auth.uid() and status = 'approved')
  with check (owner_id = auth.uid() and status = 'approved');

drop policy if exists "Showroom owners can upload their store logo"
  on storage.objects;
create policy "Showroom owners can upload their store logo"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'showroom-logos'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (
      select 1
      from public.showrooms s
      where s.owner_id = auth.uid()
        and s.status = 'approved'
    )
  );

drop policy if exists "Showroom owners can replace their store logo"
  on storage.objects;
create policy "Showroom owners can replace their store logo"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'showroom-logos'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'showroom-logos'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (
      select 1
      from public.showrooms s
      where s.owner_id = auth.uid()
        and s.status = 'approved'
    )
  );

drop policy if exists "Showroom owners can delete their store logo"
  on storage.objects;
create policy "Showroom owners can delete their store logo"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'showroom-logos'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (
      select 1
      from public.showrooms s
      where s.owner_id = auth.uid()
        and s.status = 'approved'
    )
  );

create table if not exists public.marketplace_announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 3 and 120),
  body text not null check (char_length(btrim(body)) between 10 and 2000),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists marketplace_announcements_created_idx
  on public.marketplace_announcements (created_at desc);

alter table public.marketplace_announcements enable row level security;
revoke all on table public.marketplace_announcements from anon, authenticated;
grant select on table public.marketplace_announcements to anon, authenticated;
grant insert, update, delete
  on table public.marketplace_announcements to authenticated;

drop policy if exists "Public can read marketplace announcements"
  on public.marketplace_announcements;
create policy "Public can read marketplace announcements"
  on public.marketplace_announcements for select
  to anon, authenticated
  using (true);

drop policy if exists "Admins can manage marketplace announcements"
  on public.marketplace_announcements;
create policy "Admins can manage marketplace announcements"
  on public.marketplace_announcements for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create table if not exists public.app_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (
    kind in (
      'showroom_application',
      'showroom_status',
      'vehicle_new',
      'announcement'
    )
  ),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  route text not null default '/notifications',
  entity_id uuid,
  created_at timestamptz not null default timezone('utc', now()),
  read_at timestamptz
);

create index if not exists app_notifications_recipient_created_idx
  on public.app_notifications (recipient_id, created_at desc);

create index if not exists app_notifications_unread_idx
  on public.app_notifications (recipient_id, created_at desc)
  where read_at is null;

alter table public.app_notifications enable row level security;
revoke all on table public.app_notifications from anon, authenticated;
grant select on table public.app_notifications to authenticated;
grant update (read_at) on table public.app_notifications to authenticated;

drop policy if exists "Users can read their notifications"
  on public.app_notifications;
create policy "Users can read their notifications"
  on public.app_notifications for select
  to authenticated
  using (recipient_id = auth.uid());

drop policy if exists "Users can mark their notifications as read"
  on public.app_notifications;
create policy "Users can mark their notifications as read"
  on public.app_notifications for update
  to authenticated
  using (recipient_id = auth.uid())
  with check (recipient_id = auth.uid());

create table if not exists public.marketplace_notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  vehicle_new boolean not null default true,
  announcements boolean not null default true,
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.marketplace_notification_preferences enable row level security;
revoke all on table public.marketplace_notification_preferences from anon, authenticated;
grant select, insert, update
  on table public.marketplace_notification_preferences to authenticated;

drop policy if exists "Users can manage their marketplace notification preferences"
  on public.marketplace_notification_preferences;
create policy "Users can manage their marketplace notification preferences"
  on public.marketplace_notification_preferences for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create or replace function public.notify_showroom_application_changes()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.status = 'pending'
    and (
      tg_op = 'INSERT'
      or old.status is distinct from new.status
    )
  then
    insert into public.app_notifications (
      recipient_id, kind, title, body, route, entity_id
    )
    select
      p.id,
      'showroom_application',
      'Pengajuan showroom baru',
      format('%s mengajukan showroom di %s.', new.name, new.city),
      '/admin',
      new.id
    from public.profiles p
    where p.role = 'admin'
      and p.is_active;
  elsif tg_op = 'UPDATE' and old.status is distinct from new.status then
    if new.status = 'approved' then
      insert into public.app_notifications (
        recipient_id, kind, title, body, route, entity_id
      )
      values (
        new.owner_id,
        'showroom_status',
        'Showroom disetujui',
        format('Showroom %s sudah aktif. Anda dapat mulai mengelola toko dan kendaraan.', new.name),
        '/seller',
        new.id
      );
    elsif new.status = 'rejected' then
      insert into public.app_notifications (
        recipient_id, kind, title, body, route, entity_id
      )
      values (
        new.owner_id,
        'showroom_status',
        'Pengajuan showroom perlu diperbaiki',
        coalesce(nullif(btrim(new.review_note), ''), 'Buka pengajuan showroom untuk melihat dan memperbaiki data.'),
        '/showroom-application',
        new.id
      );
    elsif new.status = 'suspended' then
      insert into public.app_notifications (
        recipient_id, kind, title, body, route, entity_id
      )
      values (
        new.owner_id,
        'showroom_status',
        'Showroom dinonaktifkan',
        coalesce(nullif(btrim(new.review_note), ''), 'Hubungi administrator untuk informasi lebih lanjut.'),
        '/showroom-application',
        new.id
      );
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists notify_showroom_application_changes
  on public.showrooms;
create trigger notify_showroom_application_changes
  after insert or update of status on public.showrooms
  for each row execute function public.notify_showroom_application_changes();

create or replace function public.notify_approved_vehicle_listing()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  listing_owner_id uuid;
begin
  if new.listing_status <> 'approved'
    or (
      tg_op = 'UPDATE'
      and old.listing_status = 'approved'
    )
  then
    return new;
  end if;

  if new.showroom_id is not null then
    select s.owner_id
      into listing_owner_id
    from public.showrooms s
    where s.id = new.showroom_id;
  end if;

  insert into public.app_notifications (
    recipient_id, kind, title, body, route, entity_id
  )
  select
    p.id,
    'vehicle_new',
    left(format('Kendaraan baru: %s', new.name), 120),
    left(format('%s %s kini tersedia di Garasi Prime dengan harga Rp %s.', new.brand, new.vehicle_type, new.price), 2000),
    '/',
    new.id
  from public.profiles p
  left join public.marketplace_notification_preferences preferences
    on preferences.user_id = p.id
  where p.is_active
    and coalesce(preferences.vehicle_new, true)
    and p.id is distinct from listing_owner_id;

  return new;
end;
$$;

drop trigger if exists notify_approved_vehicle_listing
  on public.vehicles;
create trigger notify_approved_vehicle_listing
  after insert or update of listing_status on public.vehicles
  for each row execute function public.notify_approved_vehicle_listing();

create or replace function public.notify_marketplace_announcement()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.app_notifications (
    recipient_id, kind, title, body, route, entity_id
  )
  select
    p.id,
    'announcement',
    new.title,
    new.body,
    '/notifications',
    new.id
  from public.profiles p
  left join public.marketplace_notification_preferences preferences
    on preferences.user_id = p.id
  where p.is_active
    and coalesce(preferences.announcements, true);

  return new;
end;
$$;

drop trigger if exists notify_marketplace_announcement
  on public.marketplace_announcements;
create trigger notify_marketplace_announcement
  after insert on public.marketplace_announcements
  for each row execute function public.notify_marketplace_announcement();

do $$
begin
  if exists (
    select 1 from pg_publication where pubname = 'supabase_realtime'
  ) and not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'app_notifications'
  ) then
    alter publication supabase_realtime add table public.app_notifications;
  end if;
end $$;
