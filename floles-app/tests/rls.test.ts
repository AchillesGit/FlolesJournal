import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import { test, expect } from 'vitest';

test('SQL installs without touching training and enforces membership on DB and Storage', async () => {
  const db = new PGlite();
  const alice = '10000000-0000-4000-8000-000000000001',
    bob = '10000000-0000-4000-8000-000000000002',
    outsider = '10000000-0000-4000-8000-000000000003',
    entry = '20000000-0000-4000-8000-000000000001',
    photo = '30000000-0000-4000-8000-000000000001';
  try {
    await db.exec(
      `create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);alter table storage.objects enable row level security;grant usage on schema storage to authenticated;grant select,insert,delete on storage.objects to authenticated;create table public.training_state(user_id uuid,data jsonb);insert into public.training_state values('${alice}','{"untouched":true}');insert into auth.users values('${alice}'),('${bob}'),('${outsider}');`,
    );
    await db.exec(
      await readFile(
        new URL('../supabase/schema.sql', import.meta.url),
        'utf8',
      ),
    );
    await db.exec(await readFile(
      new URL('../supabase/migrations/20261226201409_floles_recipe_icons_24.sql', import.meta.url), 'utf8',
    ));
    await db.exec(
      `insert into floles_members values('${alice}',1,'A'),('${bob}',2,'B');`,
    );
    async function as(id: string | null) {
      await db.exec(
        `reset role;set request.jwt.claim.sub='${id || ''}';set role ${id ? 'authenticated' : 'anon'};`,
      );
    }
    await as(outsider);
    expect((await db.query('select * from floles_entries')).rows).toHaveLength(
      0,
    );
    expect((await db.query('select * from floles_members')).rows).toHaveLength(
      0,
    );
    await expect(
      db.exec(
        "insert into floles_entries(title,entry_date,body) values('Denied','2026-01-01','Text')",
      ),
    ).rejects.toThrow();
    await expect(
      db.exec(`insert into floles_members values('${outsider}',1,'No')`),
    ).rejects.toThrow();
    await expect(
      db.exec(
        `insert into storage.objects(bucket_id,name) values('floles-images','${entry}/${photo}.webp')`,
      ),
    ).rejects.toThrow();
    await as(null);
    await expect(db.exec('select * from floles_entries')).rejects.toThrow();
    await as(alice);
    await db.exec(`insert into floles_recipes(title,ingredients,steps,portions,kcal,icon)
      values('Cookie','[{"name":"Mehl","amountWithUnit":"100 g"}]',array['Backen'],2,400,23)`);
    await expect(db.exec('update floles_recipes set icon=24')).rejects.toThrow();
    await db.exec('delete from floles_recipes');
    await db.exec(
      `insert into floles_entries(id,title,entry_date,body) values('${entry}','Together','2026-01-01','Text');insert into storage.objects(bucket_id,name) values('floles-images','${entry}/${photo}.webp');insert into floles_entry_images(id,entry_id,object_path,position,width,height,bytes) values('${photo}','${entry}','${entry}/${photo}.webp',0,800,600,1000);`,
    );
    await expect(
      db.exec(
        `insert into storage.objects(bucket_id,name) values('other-bucket','${entry}/${photo}.webp')`,
      ),
    ).rejects.toThrow();
    await expect(
      db.exec(`update floles_members set display_name='escalation'`),
    ).rejects.toThrow();
    await as(bob);
    expect((await db.query('select * from floles_entries')).rows).toHaveLength(
      1,
    );
    expect((await db.query('select * from storage.objects')).rows).toHaveLength(
      1,
    );
    await db.exec(
      `update floles_entries set title='Shared edit' where id='${entry}';delete from floles_entries where id='${entry}';`,
    );
    expect(
      (await db.query('select * from floles_entry_images')).rows,
    ).toHaveLength(0);
    expect(
      (await db.query('select object_path from floles_storage_cleanup')).rows,
    ).toEqual([{ object_path: `${entry}/${photo}.webp` }]);
    await as(outsider);
    expect((await db.query('select * from storage.objects')).rows).toHaveLength(
      0,
    );
    expect(
      (await db.query('select * from floles_storage_cleanup')).rows,
    ).toHaveLength(0);
    await as(alice);
    await db.exec(
      `delete from storage.objects where bucket_id='floles-images';delete from floles_storage_cleanup;`,
    );
    await db.exec('reset role');
    expect((await db.query('select data from training_state')).rows).toEqual([
      { data: { untouched: true } },
    ]);
    expect(
      (
        await db.query(
          "select public from storage.buckets where id='floles-images'",
        )
      ).rows,
    ).toEqual([{ public: false }]);
  } finally {
    await db.close();
  }
}, 30000);
