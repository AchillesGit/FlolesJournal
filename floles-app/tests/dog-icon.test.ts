import { PGlite } from '@electric-sql/pglite';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { expect, test } from 'vitest';
import { dogLook, type Occasion } from '../src/dog-icon';

const at = (iso: string, occasions?: Occasion[]) => {
  const [y, m, d] = iso.split('-').map(Number);
  // Both ends of the local day must agree.
  const early = dogLook(new Date(y, m - 1, d, 0, 0), occasions);
  expect(dogLook(new Date(y, m - 1, d, 23, 59), occasions)).toBe(early);
  return early;
};
test.each([
  ['silvester', '2026-12-30', '2027-01-02'],
  ['valentin', '2027-02-12', '2027-02-14'],
  ['karneval', '2027-02-04', '2027-02-09'],
  ['karneval', '2028-02-24', '2028-02-29'],
  ['ostern', '2027-03-21', '2027-03-29'],
  ['ostern', '2028-04-09', '2028-04-17'],
  ['sommer', '2027-07-15', '2027-08-15'],
  ['oktoberfest', '2026-09-19', '2026-10-04'],
  ['oktoberfest', '2023-09-16', '2023-10-03'],
  ['halloween', '2027-10-25', '2027-10-31'],
  ['weihnachten', '2027-12-01', '2027-12-27'],
])('%s runs from %s to %s', (look, first, last) => {
  const shift = (iso: string, days: number) => new Date(Date.parse(iso) + days * 86_400_000).toISOString().slice(0, 10);
  expect(at(first)).toBe(look); expect(at(last)).toBe(look);
  expect(at(shift(first, -1))).toBeNull(); expect(at(shift(last, 1))).toBeNull();
  expect(existsSync(new URL(`../public/dog/${look}.webp`, import.meta.url))).toBe(true);
});
test('Valentine wins while it overlaps carnival', () => {
  expect(at('2029-02-11')).toBe('karneval'); expect(at('2029-02-12')).toBe('valentin');
});
test('personal dates last four days, win over seasons and may cross New Year', () => {
  const dates: Occasion[] = [{ kind: 'geburtstag', month: 8, day: 1 }, { kind: 'jahrestag', month: 12, day: 30 }, { kind: 'hundegeburtstag', month: 5, day: 5 }];
  expect(at('2027-07-31', dates)).toBe('sommer'); expect(at('2027-08-01', dates)).toBe('geburtstag');
  expect(at('2027-08-04', dates)).toBe('geburtstag'); expect(at('2027-08-05', dates)).toBe('sommer');
  expect(at('2028-01-02', dates)).toBe('jahrestag'); expect(at('2028-01-03', dates)).toBeNull();
  expect(at('2027-05-08', dates)).toBe('hundegeburtstag'); expect(at('2027-05-09', dates)).toBeNull();
  for (const { kind } of dates) expect(existsSync(new URL(`../public/dog/${kind}.webp`, import.meta.url))).toBe(true);
});
test('personal dates are valid, readable by members only and read-only in the browser', async () => {
  const db = new PGlite();
  const alice = '10000000-0000-4000-8000-000000000001', outsider = '10000000-0000-4000-8000-000000000002';
  try {
    await db.exec(`create role anon; create role authenticated;
      create schema auth; create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      grant usage on schema auth to authenticated;
      create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
      insert into auth.users values('${alice}'),('${outsider}');`);
    for (const path of ['schema.sql', 'migrations/20270101180000_floles_occasions.sql'])
      await db.exec(await readFile(new URL('../supabase/' + path, import.meta.url), 'utf8'));
    await db.exec(`insert into floles_members values('${alice}',1,'Alice');
      insert into floles_occasions(kind,month,day) values('geburtstag',2,29);`);
    await expect(db.exec(`insert into floles_occasions(kind,month,day) values('geburtstag',4,31)`)).rejects.toThrow();
    await db.exec(`set request.jwt.claim.sub='${alice}'; set role authenticated;`);
    expect((await db.query('select kind,month,day from floles_occasions')).rows).toEqual([{ kind: 'geburtstag', month: 2, day: 29 }]);
    await expect(db.exec(`insert into floles_occasions(kind,month,day) values('jahrestag',1,1)`)).rejects.toThrow(/permission denied/);
    await db.exec(`set request.jwt.claim.sub='${outsider}'`);
    expect((await db.query('select * from floles_occasions')).rows).toEqual([]);
    await db.exec('reset role; set role anon');
    await expect(db.query('select * from floles_occasions')).rejects.toThrow(/permission denied/);
  } finally { await db.close(); }
});
