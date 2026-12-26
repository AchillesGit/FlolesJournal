begin;
-- Extensions already used by Training; keep existing jobs and credentials intact.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
create function floles_private.push_tick() returns void
language plpgsql security definer set search_path='' as $$
declare token text;
begin
 perform floles_private.queue_reminder();
 delete from floles_private.push_jobs where expires_at<=now() or attempts>=8;
 if exists(select 1 from floles_private.push_jobs where available_at<=now()) then
   select dispatch_token into token from floles_private.push_config where singleton;
   perform net.http_post(
     url:='https://htziqaxhhlcihknmjxzo.supabase.co/functions/v1/floles-push',
     headers:=jsonb_build_object('Content-Type','application/json','x-floles-dispatch',token),
     body:='{}'::jsonb,timeout_milliseconds:=60000);
 end if;
end $$;
revoke all on function floles_private.push_tick() from public,anon,authenticated;
-- Start the first seven-day period when delivery is actually activated.
update floles_private.journal_clock set last_entry_at=now(),next_reminder_at=now()+interval '7 days';
select cron.schedule('floles-push-dispatch','* * * * *','select floles_private.push_tick()');
commit;
