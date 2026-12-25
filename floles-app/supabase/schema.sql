-- Initial schema installed via floles_initial_private_app. Do not rerun.
-- No changes to training tables, auth users/configuration or global grants.
begin;
create schema if not exists floles_private;
revoke all on schema floles_private from public, anon;
grant usage on schema floles_private to authenticated;

create table public.floles_members (
 user_id uuid primary key references auth.users(id) on delete cascade,
 slot smallint not null unique check (slot in (1,2)),
 display_name text not null check(length(btrim(display_name)) between 1 and 80)
);
alter table public.floles_members enable row level security;
-- Internal membership lookup deliberately bypasses only membership-table RLS.
-- No arguments, fixed search_path, no user-editable metadata, no public API RPC.
create function floles_private.is_member() returns boolean language sql stable security definer
set search_path = '' as $$
 select exists(select 1 from public.floles_members where user_id = (select auth.uid()))
$$;
revoke all on function floles_private.is_member() from public, anon;
grant execute on function floles_private.is_member() to authenticated;
create policy floles_members_read on public.floles_members for select to authenticated using ((select floles_private.is_member()));
revoke all on public.floles_members from anon, authenticated;
grant select on public.floles_members to authenticated;

create table public.floles_entries (
 id uuid primary key default gen_random_uuid(),
 legacy_id text unique,
 title text not null check(length(btrim(title)) between 1 and 100),
 entry_date date not null,
 body text not null check(length(btrim(body)) > 0),
 modified_by uuid references auth.users(id) on delete set null,
 updated_at timestamptz not null default now()
);
create index floles_entries_date on public.floles_entries(entry_date desc,id);
create table public.floles_recipes (
 id uuid primary key default gen_random_uuid(),
 legacy_id text unique,
 title text not null check(length(btrim(title)) between 1 and 150),
 ingredients jsonb not null check(jsonb_typeof(ingredients)='array' and jsonb_array_length(ingredients)>0),
 steps text[] not null check(cardinality(steps)>0 and array_position(steps,null) is null),
 portions integer not null check(portions between 1 and 1000),
 kcal integer not null check(kcal>=0),
 icon smallint not null check(icon between 0 and 15),
 tags text[] not null default '{}',
 created_at timestamptz not null default now()
);
create table public.floles_entry_images (
 id uuid primary key default gen_random_uuid(),
 legacy_id text unique,
 entry_id uuid not null references public.floles_entries(id) on delete cascade,
 object_path text not null unique,
 position integer not null check(position>=0),
 width integer not null check(width between 1 and 1600),
 height integer not null check(height between 1 and 1600),
 bytes integer not null check(bytes between 1 and 358400),
 check(object_path ~ ('^'||entry_id::text||'/[0-9a-f-]{36}\.webp$'))
);
create index floles_entry_images_entry on public.floles_entry_images(entry_id,position,id);
-- Storage is not transactional with PostgreSQL. Retain every deleted path until
-- Storage removal succeeds, so a failed network request can be retried safely.
create table public.floles_storage_cleanup (
 id uuid primary key default gen_random_uuid(),
 object_path text not null unique check(object_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.webp$'),
 queued_at timestamptz not null default now()
);
create function floles_private.enqueue_photo_cleanup() returns trigger language plpgsql security invoker
set search_path = '' as $$ begin
 insert into public.floles_storage_cleanup(object_path) values(old.object_path) on conflict(object_path) do nothing;
 return old;
end $$;
revoke all on function floles_private.enqueue_photo_cleanup() from public, anon;
create trigger floles_photo_cleanup before delete on public.floles_entry_images for each row execute function floles_private.enqueue_photo_cleanup();
create function floles_private.stamp_entry() returns trigger language plpgsql security invoker
set search_path = '' as $$ begin
 -- Imports run with a privileged role and explicitly preserve legacy timestamps.
 if auth.uid() is not null then new.updated_at=now();new.modified_by=auth.uid();end if;
 return new;
end $$;
revoke all on function floles_private.stamp_entry() from public, anon;
create trigger floles_entry_stamp before insert or update on public.floles_entries for each row execute function floles_private.stamp_entry();

do $$ declare t text; begin
 foreach t in array array['floles_entries','floles_recipes','floles_entry_images'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from anon, authenticated',t);
  execute format('grant select,insert,update,delete on public.%I to authenticated',t);
  execute format('create policy floles_member_access on public.%I for all to authenticated using ((select floles_private.is_member())) with check ((select floles_private.is_member()))',t);
 end loop;
end $$;
alter table public.floles_storage_cleanup enable row level security;
revoke all on public.floles_storage_cleanup from anon,authenticated;
grant select,insert,delete on public.floles_storage_cleanup to authenticated;
create policy floles_cleanup_read on public.floles_storage_cleanup for select to authenticated using ((select floles_private.is_member()));
create policy floles_cleanup_insert on public.floles_storage_cleanup for insert to authenticated with check ((select floles_private.is_member()));
create policy floles_cleanup_delete on public.floles_storage_cleanup for delete to authenticated using ((select floles_private.is_member()));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('floles-images','floles-images',false,358400,array['image/webp']);
create policy floles_images_read on storage.objects for select to authenticated
using (bucket_id='floles-images' and (select floles_private.is_member()));
create policy floles_images_insert on storage.objects for insert to authenticated
with check (bucket_id='floles-images' and (select floles_private.is_member())
 and exists (select 1 from public.floles_entries e where e.id::text=split_part(name,'/',1))
 and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.webp$');
create policy floles_images_delete on storage.objects for delete to authenticated
using (bucket_id='floles-images' and (select floles_private.is_member()));
-- No UPDATE/upsert grant: immutable random paths prevent accidental replacement.
commit;
