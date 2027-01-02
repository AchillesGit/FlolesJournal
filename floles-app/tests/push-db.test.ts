import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import { expect, test } from 'vitest';

const alice = '10000000-0000-4000-8000-000000000001';
const bob = '10000000-0000-4000-8000-000000000002';
const outsider = '10000000-0000-4000-8000-000000000003';
const entry = '20000000-0000-4000-8000-000000000001';
const recipe = '20000000-0000-4000-8000-000000000002';
const read = (path: string) => readFile(new URL(path, import.meta.url), 'utf8');

test('push: actor/recipient isolation, reminders at 7/11/15 days, reset only on creation, leases and RLS', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      grant usage on schema auth to authenticated;
      create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
      insert into auth.users values('${alice}'),('${bob}'),('${outsider}');`);
    await db.exec(await read('../supabase/schema.sql'));
    await db.exec(await read('../supabase/migrations/20261226074940_floles_web_push.sql'));
    await db.exec(await read('../supabase/migrations/20261226080410_floles_push_private_policies.sql'));
    await db.exec(await read('../supabase/migrations/20270102120000_floles_clock_where.sql'));
    // Supabase's safeupdate rejects these in API sessions; PGlite does not ship it.
    const sources = (await db.query<any>(`select p.proname, p.prosrc from pg_proc p
      join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('floles_private','public')`)).rows;
    const unsafe = sources.flatMap(({ proname, prosrc }) => prosrc.replace(/--.*$/gm, '').split(';')
      .filter((sql: string) => /\b(update\s+[\w.]+(\s+\w+)?\s+set|delete\s+from)\b/i.test(sql) && !/\bwhere\b/i.test(sql))
      .map(() => proname));
    expect(unsafe).toEqual([]);
    await db.exec(`insert into floles_members values('${alice}',1,'Alice'),('${bob}',2,'Bob');`);
    async function as(id: string) {
      await db.exec(`reset role; set request.jwt.claim.sub='${id}'; set role authenticated;`);
    }
    async function admin() { await db.exec("reset role; set request.jwt.claim.sub='';"); }
    async function jobs() { await admin(); return (await db.query<any>('select * from floles_private.push_jobs')).rows; }
    for (const [id, path] of [[alice, 'alice'], [bob, 'bob'], [bob, 'bob-second-device']]) {
      await as(id);
      await db.exec(`insert into floles_push_subscriptions(user_id,endpoint,p256dh,auth)
        values('${id}','https://web.push.apple.com/${path}','${'a'.repeat(87)}','${'a'.repeat(22)}');`);
    }
    await as(alice);
    expect((await db.query('select * from floles_push_subscriptions')).rows).toHaveLength(1);
    await expect(db.exec('select public.floles_push_configuration()')).rejects.toThrow();
    await expect(db.exec('select public.floles_claim_push()')).rejects.toThrow();
    await expect(db.exec('select * from floles_private.push_jobs')).rejects.toThrow();
    await expect(db.exec(`insert into floles_push_subscriptions(user_id,endpoint,p256dh,auth)
      values('${bob}','https://web.push.apple.com/spoof','${'a'.repeat(87)}','${'a'.repeat(22)}')`)).rejects.toThrow();
    await db.exec(`insert into floles_entries(id,title,entry_date,body)
      values('${entry}','Our day','2020-01-01','Hello');`);
    let rows = await jobs();
    expect(rows).toHaveLength(2); // Both of Bob's devices, none of Alice's.
    expect(rows[0].payload.title).toBe('Alice hat einen Journal-Eintrag erstellt');
    expect(rows[0].payload.route).toBe('/journal/' + entry);
    await as(alice);
    await db.exec(`insert into floles_entry_images(entry_id,object_path,position,width,height,bytes)
      values('${entry}','${entry}/30000000-0000-4000-8000-000000000001.webp',0,800,600,1000);`);
    expect(await jobs()).toHaveLength(2); // Coalesces photos into the entry creation.
    await db.exec('delete from floles_private.push_jobs');
    await as(alice);
    await db.exec(`delete from floles_entry_images where entry_id='${entry}';`);
    expect((await jobs())[0].payload.title).toBe('Alice hat einen Journal-Eintrag bearbeitet');
    await db.exec('delete from floles_private.push_jobs');
    const clockBefore = (await db.query<any>('select * from floles_private.journal_clock')).rows[0];
    await as(bob);
    await db.exec(`update floles_entries set body='Edited' where id='${entry}';`);
    rows = await jobs();
    expect(rows).toHaveLength(1);
    expect(rows[0].payload.title).toBe('Bob hat einen Journal-Eintrag bearbeitet');
    expect((await db.query<any>('select * from floles_private.journal_clock')).rows[0]).toEqual(clockBefore);
    await db.exec('delete from floles_private.push_jobs');
    await as(bob);
    await db.exec(`update floles_entries set body='Edited' where id='${entry}';`);
    expect(await jobs()).toHaveLength(0); // No notification for an unchanged save.
    await as(alice);
    await db.exec(`insert into floles_recipes(id,title,ingredients,steps,portions,kcal,icon)
      values('${recipe}','Soup','[{"name":"Water"}]',array['Cook'],2,100,0);`);
    rows = await jobs();
    expect(rows).toHaveLength(2);
    expect(rows[0].payload.route).toBe('/rezepte/' + recipe);
    await db.exec('delete from floles_private.push_jobs');
    await as(bob);
    await db.exec(`update floles_recipes set title='Better soup' where id='${recipe}';`);
    expect((await jobs())[0].payload.title).toBe('Bob hat ein Rezept bearbeitet');
    await db.exec(`delete from floles_private.push_jobs;
      update floles_private.journal_clock set last_entry_at='2026-01-01T10:00:00Z',next_reminder_at='2026-01-08T10:00:00Z';
      select floles_private.queue_reminder('2026-01-08T09:59:59Z');`);
    expect(await jobs()).toHaveLength(0);
    await db.exec("select floles_private.queue_reminder('2026-01-08T10:00:00Z');");
    expect(await jobs()).toHaveLength(3);
    await db.exec("select floles_private.queue_reminder('2026-01-08T10:00:00Z');");
    expect(await jobs()).toHaveLength(3); // Repeated tick is idempotent.
    await db.exec("select floles_private.queue_reminder('2026-01-12T10:00:00Z');");
    expect(await jobs()).toHaveLength(6);
    await db.exec("select floles_private.queue_reminder('2026-01-16T10:00:00Z');");
    expect(await jobs()).toHaveLength(9);
    await db.exec('delete from floles_private.push_jobs');
    await db.exec("select floles_private.queue_reminder('2026-03-01T10:00:00Z');");
    expect(await jobs()).toHaveLength(3); // No catch-up flood after downtime.
    await as(alice);
    await db.exec("insert into floles_entries(title,entry_date,body) values('Reset','2020-01-01','A new entry');");
    rows = await jobs();
    expect(rows.filter(j => j.reminder)).toHaveLength(0);
    expect(rows).toHaveLength(2);
    const clock = (await db.query<any>("select extract(epoch from (next_reminder_at-last_entry_at))::integer as gap from floles_private.journal_clock")).rows[0];
    expect(clock.gap).toBe(7 * 86400);
    await db.exec('set role service_role');
    const claimed = (await db.query<any>('select public.floles_claim_push() as jobs')).rows[0].jobs;
    expect(claimed).toHaveLength(2);
    expect((await db.query<any>('select public.floles_claim_push() as jobs')).rows[0].jobs).toHaveLength(0);
    await db.exec(`select public.floles_finish_push('${claimed[0].id}','${claimed[0].lease}',201);
      select public.floles_finish_push('${claimed[1].id}','${claimed[1].lease}',410);`);
    expect(await jobs()).toHaveLength(0);
    expect((await db.query('select * from floles_push_subscriptions')).rows).toHaveLength(2);
    await as(outsider);
    expect((await db.query('select * from floles_push_subscriptions')).rows).toHaveLength(0);
    await expect(db.exec('select public.floles_claim_push()')).rejects.toThrow();
    await admin();
    // Privileged historical imports never generate activity notifications.
    await db.exec("insert into floles_entries(title,entry_date,body) values('Import','2020-01-01','Old');");
    expect(await jobs()).toHaveLength(0);
  } finally { await db.close(); }
}, 30000);
