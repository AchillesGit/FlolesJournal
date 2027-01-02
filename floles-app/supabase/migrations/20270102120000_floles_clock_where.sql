-- Supabase loads safeupdate for API sessions, which rejects any UPDATE without a
-- WHERE clause, even inside security definer triggers. Creating a journal entry
-- therefore failed. Target the single clock row explicitly.
create or replace function floles_private.queue_change() returns trigger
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
     update floles_private.journal_clock set last_entry_at=now(),next_reminder_at=now()+interval '7 days' where singleton;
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

create or replace function floles_private.queue_reminder(at_time timestamptz default now()) returns void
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
   due + (floor(extract(epoch from (at_time-due))/345600)::integer+1)*interval '4 days'
 where singleton;
end $$;
