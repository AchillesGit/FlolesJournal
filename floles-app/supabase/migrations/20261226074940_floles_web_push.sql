begin;
-- Floles is isolated from the existing Training app and its push subscriptions.
create table public.floles_push_subscriptions (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.floles_members(user_id) on delete cascade,
 endpoint text not null unique check(length(endpoint) between 20 and 4096 and endpoint ~ '^https://([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com)/'),
 p256dh text not null check(p256dh ~ '^[A-Za-z0-9_-]{87}=?$'),
 auth text not null check(auth ~ '^[A-Za-z0-9_-]{22}={0,2}$'),
 created_at timestamptz not null default now()
);
create index floles_push_owner on public.floles_push_subscriptions(user_id);
alter table public.floles_push_subscriptions enable row level security;
revoke all on public.floles_push_subscriptions from public,anon,authenticated;
grant select,insert,update,delete on public.floles_push_subscriptions to authenticated;
grant all on public.floles_push_subscriptions to service_role;
create policy floles_own_push on public.floles_push_subscriptions for all to authenticated
 using(user_id=(select auth.uid()) and (select floles_private.is_member()))
 with check(user_id=(select auth.uid()) and (select floles_private.is_member()));

create table floles_private.push_config (
 singleton boolean primary key default true check(singleton),
 dispatch_token text not null default (gen_random_uuid()::text || gen_random_uuid()::text),
 vapid jsonb
);
insert into floles_private.push_config(singleton) values(true);
create table floles_private.journal_clock (
 singleton boolean primary key default true check(singleton),
 -- Historical entries have no trustworthy creation timestamp: start at activation.
 last_entry_at timestamptz not null default now(),
 next_reminder_at timestamptz not null default (now()+interval '7 days')
);
insert into floles_private.journal_clock(singleton) values(true);
create table floles_private.push_jobs (
 id uuid primary key default gen_random_uuid(),
 subscription_id uuid not null references public.floles_push_subscriptions(id) on delete cascade,
 payload jsonb not null,
 actor_id uuid,
 reminder boolean not null default false,
 available_at timestamptz not null default now(),
 expires_at timestamptz not null default (now()+interval '24 hours'),
 attempts integer not null default 0,
 lease uuid,
 last_status integer
);
create index floles_push_due on floles_private.push_jobs(available_at);
alter table floles_private.push_config enable row level security;
alter table floles_private.journal_clock enable row level security;
alter table floles_private.push_jobs enable row level security;
revoke all on all tables in schema floles_private from public,anon,authenticated;

create function floles_private.queue_change() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor text; label text; route text;
begin
 -- No historical import notifications; identity comes from the signed-in actor.
 select display_name into actor from public.floles_members where user_id=auth.uid();
 if actor is null then return new; end if;
 if tg_op='UPDATE' then
   if (to_jsonb(new)-'updated_at'-'modified_by') = (to_jsonb(old)-'updated_at'-'modified_by') then return new; end if;
 end if;
 if tg_table_name='floles_entries' then
   label='Journal-Eintrag'; route='/journal/';
   if tg_op='INSERT' then
     update floles_private.journal_clock set last_entry_at=now(),next_reminder_at=now()+interval '7 days';
     delete from floles_private.push_jobs where reminder;
   end if;
 else label='Rezept'; route='/rezepte/'; end if;
 insert into floles_private.push_jobs(subscription_id,actor_id,payload)
 select s.id,auth.uid(),jsonb_build_object(
   'title',actor||' hat '||case when label='Rezept' then 'ein Rezept' else 'einen Journal-Eintrag' end||
       case when tg_op='INSERT' then ' erstellt' else ' bearbeitet' end,
   'body',new.title,'route',route||new.id::text,'tag',gen_random_uuid()::text)
 from public.floles_push_subscriptions s where s.user_id<>auth.uid();
 return new;
end $$;
revoke all on function floles_private.queue_change() from public,anon,authenticated;
create trigger floles_entry_push after insert or update on public.floles_entries
 for each row execute function floles_private.queue_change();
create trigger floles_recipe_push after insert or update on public.floles_recipes
 for each row execute function floles_private.queue_change();

-- Photo-only edits also count. Coalesce with a still-pending entry notification,
-- so adding several photos during one save does not enqueue a push per photo.
create function floles_private.queue_photo_change() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor text; entry_id uuid; entry_title text; route text;
begin
 select display_name into actor from public.floles_members where user_id=auth.uid();
 if actor is null then return null; end if;
 if tg_op='DELETE' then entry_id=old.entry_id; else entry_id=new.entry_id; end if;
 select title into entry_title from public.floles_entries where id=entry_id;
 if entry_title is null then return null; end if; -- Cascading entry deletion.
 route='/journal/'||entry_id::text;
 insert into floles_private.push_jobs(subscription_id,actor_id,payload)
 select s.id,auth.uid(),jsonb_build_object('title',actor||' hat einen Journal-Eintrag bearbeitet',
   'body',entry_title,'route',route,'tag',gen_random_uuid()::text)
 from public.floles_push_subscriptions s where s.user_id<>auth.uid()
 and not exists(select 1 from floles_private.push_jobs j where j.subscription_id=s.id
   and j.actor_id=auth.uid() and j.payload->>'route'=route and j.lease is null
   and j.expires_at>now());
 return null;
end $$;
revoke all on function floles_private.queue_photo_change() from public,anon,authenticated;
create trigger floles_photo_push after insert or update or delete on public.floles_entry_images
 for each row execute function floles_private.queue_photo_change();

-- Fixed-time parameter is private, solely for deterministic boundary tests.
create function floles_private.queue_reminder(at_time timestamptz default now()) returns void
language plpgsql security definer set search_path='' as $$
declare due timestamptz;
begin
 select next_reminder_at into due from floles_private.journal_clock where singleton for update;
 if at_time < due then return; end if;
 -- A delayed worker sends one current reminder, never a backlog of missed days.
 insert into floles_private.push_jobs(subscription_id,payload,reminder)
 select s.id,jsonb_build_object('title','Zeit für eine gemeinsame Erinnerung',
   'body','Euer letzter neuer Journal-Eintrag liegt mindestens 7 Tage zurück. Was möchtet ihr festhalten?',
   'route','/journal','tag','floles-journal-reminder'),true
 from public.floles_push_subscriptions s;
 update floles_private.journal_clock set next_reminder_at=
   due + (floor(extract(epoch from (at_time-due))/345600)::integer+1)*interval '4 days';
end $$;
revoke all on function floles_private.queue_reminder(timestamptz) from public,anon,authenticated;

-- These RPCs are callable exclusively with the server-side service role.
create function public.floles_push_configuration(candidate jsonb default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if candidate is not null then
   update floles_private.push_config set vapid=candidate where singleton and vapid is null;
 end if;
 select jsonb_build_object('vapid',vapid,'dispatchToken',dispatch_token) into result
 from floles_private.push_config where singleton;
 return result;
end $$;
create function public.floles_claim_push() returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 delete from floles_private.push_jobs where expires_at<=now() or attempts>=8;
 with due as (
   select id from floles_private.push_jobs where available_at<=now()
   order by available_at for update skip locked limit 20
 ), claimed as (
   update floles_private.push_jobs j set attempts=attempts+1,
     available_at=now()+interval '5 minutes',lease=gen_random_uuid()
   from due where j.id=due.id returning j.*
 ) select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'lease',c.lease,
   'payload',c.payload,'subscription',jsonb_build_object('endpoint',s.endpoint,
   'keys',jsonb_build_object('p256dh',s.p256dh,'auth',s.auth)))),'[]'::jsonb) into result
 from claimed c join public.floles_push_subscriptions s on s.id=c.subscription_id
 join public.floles_members m on m.user_id=s.user_id;
 return result;
end $$;
create function public.floles_finish_push(job_id uuid,lease_id uuid,status integer) returns void
language plpgsql security definer set search_path='' as $$
begin
 if status in (404,410) then
   delete from public.floles_push_subscriptions where id in
     (select subscription_id from floles_private.push_jobs where id=job_id and lease=lease_id);
 elsif status between 200 and 299 then
   delete from floles_private.push_jobs where id=job_id and lease=lease_id;
 else
   update floles_private.push_jobs set last_status=status,lease=null,
     available_at=now()+least(60*power(2,attempts)::integer,21600)*interval '1 second'
   where id=job_id and lease=lease_id;
 end if;
end $$;
revoke all on function public.floles_push_configuration(jsonb) from public,anon,authenticated;
revoke all on function public.floles_claim_push() from public,anon,authenticated;
revoke all on function public.floles_finish_push(uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.floles_push_configuration(jsonb) to service_role;
grant execute on function public.floles_claim_push() to service_role;
grant execute on function public.floles_finish_push(uuid,uuid,integer) to service_role;
commit;
