begin;
-- Explicit denial documents the default-deny design of these server-only tables.
-- Owner-run private functions retain access; no browser role gains any grants.
create policy floles_no_client_config on floles_private.push_config
 for all to anon,authenticated using(false) with check(false);
create policy floles_no_client_clock on floles_private.journal_clock
 for all to anon,authenticated using(false) with check(false);
create policy floles_no_client_jobs on floles_private.push_jobs
 for all to anon,authenticated using(false) with check(false);
commit;
