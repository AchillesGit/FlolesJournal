begin;
-- Yearly personal dates for the dog icon. The dates themselves are entered
-- administratively and never belong in this public repository.
create table public.floles_occasions (
 id uuid primary key default gen_random_uuid(),
 kind text not null check(kind in ('geburtstag','hundegeburtstag','jahrestag')),
 month smallint not null check(month between 1 and 12),
 day smallint not null check(day between 1 and 31),
 unique(kind,month,day),
 -- 2024 is a leap year, so 29 February is valid and 31 April is not.
 check(make_date(2024,month,day) is not null)
);
alter table public.floles_occasions enable row level security;
revoke all on public.floles_occasions from public,anon,authenticated;
grant select on public.floles_occasions to authenticated;
create policy floles_occasions_read on public.floles_occasions for select to authenticated
 using ((select floles_private.is_member()));
commit;
