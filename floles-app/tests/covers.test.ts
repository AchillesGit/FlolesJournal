import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import { expect, test } from 'vitest';
import { createPreviewLoader } from '../src/thumbnails';

test('previews cache within the session, deduplicate requests, and cap simultaneous loads at three', async () => {
  let concurrent = 0, maximum = 0, calls = 0;
  const loader = createPreviewLoader({ preview: async () => {
    calls++; concurrent++; maximum = Math.max(maximum, concurrent);
    await new Promise(resolve => setTimeout(resolve, 2)); concurrent--; return null;
  } });
  await Promise.all([...Array.from({ length: 12 }, (_, i) => loader.load(String(i))), loader.load('0')]);
  expect(calls).toBe(12); expect(maximum).toBe(3);
  expect(await loader.load('0')).toBeNull(); expect(calls).toBe(12);
  loader.clear(); await loader.load('0'); expect(calls).toBe(13);
});
test('failed preview requests can be retried', async () => {
  let calls = 0;
  const loader = createPreviewLoader({ preview: async () => { if (++calls === 1) throw Error('offline'); return null; } });
  await expect(loader.load('a')).rejects.toThrow('offline'); expect(await loader.load('a')).toBeNull();
  expect(calls).toBe(2);
});

test('cover selection belongs to its entry, is atomic, defaults to first, and private thumbnails enforce membership', async () => {
  const db = new PGlite();
  const alice = '10000000-0000-4000-8000-000000000001', outsider = '10000000-0000-4000-8000-000000000002';
  const entry = '20000000-0000-4000-8000-000000000001', other = '20000000-0000-4000-8000-000000000002';
  const a = '30000000-0000-4000-8000-000000000001', b = '30000000-0000-4000-8000-000000000002', foreign = '30000000-0000-4000-8000-000000000003';
  try {
    await db.exec(`create role anon; create role authenticated;
      create schema auth; create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      grant usage on schema auth to authenticated;
      create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
      alter table storage.objects enable row level security; grant usage on schema storage to authenticated; grant select,insert,delete on storage.objects to authenticated;
      insert into auth.users values('${alice}'),('${outsider}');`);
    for (const path of ['schema.sql', 'migrations/20261226084219_floles_journal_covers.sql'])
      await db.exec(await readFile(new URL('../supabase/'+path, import.meta.url), 'utf8'));
    await db.exec(`insert into floles_members values('${alice}',1,'Alice');
      set request.jwt.claim.sub='${alice}'; set role authenticated;
      insert into floles_entries(id,title,entry_date,body) values('${entry}','Entry','2026-01-01','Text'),('${other}','Other','2026-01-01','Text');`);
    for (const [id, parent, position] of [[a, entry, 0], [b, entry, 1], [foreign, other, 0]])
      await db.exec(`insert into floles_entry_images(id,entry_id,object_path,position,width,height,bytes)
        values('${id}','${parent}','${parent}/${id}.webp',${position},800,600,1000);`);
    async function cover() { return (await db.query<{ id: string }>(`select id from floles_entry_images where entry_id='${entry}' order by is_cover desc,position,id limit 1`)).rows[0].id; }
    expect(await cover()).toBe(a);
    await db.exec(`select floles_set_cover('${entry}','${b}');`); expect(await cover()).toBe(b);
    await db.exec(`select floles_set_cover('${entry}','${a}');`); expect(await cover()).toBe(a);
    await expect(db.exec(`select floles_set_cover('${entry}','${foreign}')`)).rejects.toThrow('gehört nicht');
    expect(await cover()).toBe(a);
    await db.exec(`select floles_set_cover('${entry}',null);`); expect(await cover()).toBe(a);
    expect((await db.query('select * from floles_entry_images where is_cover')).rows).toHaveLength(0);
    await db.exec(`select floles_set_cover('${entry}','${b}');delete from floles_entry_images where id='${b}';`);
    expect(await cover()).toBe(a);
    await db.exec(`insert into storage.objects(bucket_id,name) values('floles-thumbnails','${entry}/${a}.webp');`);
    await db.exec(`reset role; set request.jwt.claim.sub='${outsider}'; set role authenticated;`);
    expect((await db.query("select * from storage.objects where bucket_id='floles-thumbnails'")).rows).toHaveLength(0);
    await expect(db.exec(`select floles_set_cover('${entry}','${a}')`)).rejects.toThrow();
    await expect(db.exec(`insert into storage.objects(bucket_id,name) values('floles-thumbnails','${entry}/${foreign}.webp')`)).rejects.toThrow();
    await db.exec('reset role;set role anon');
    await expect(db.exec(`select floles_set_cover('${entry}','${a}')`)).rejects.toThrow();
    await db.exec('reset role');
    expect((await db.query("select public,file_size_limit from storage.buckets where id='floles-thumbnails'")).rows).toEqual([{ public: false, file_size_limit: 32768 }]);
  } finally { await db.close(); }
}, 30000);
