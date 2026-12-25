import { it, expect } from 'vitest';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

it('imports through the real SDK, verifies object content, resumes without duplicates and stops on conflicts', () => {
  const dir = mkdtempSync(join(tmpdir(), 'floles-apply-'));
  try {
    const user = '10000000-0000-4000-8000-000000000001',
      entry = '20000000-0000-4000-8000-000000000001',
      photo = '30000000-0000-4000-8000-000000000001';
    const sourceHash = createHash('sha256').update('fixture').digest('hex'),
      blob = Buffer.from('test-only-image-content'),
      checksum = createHash('sha256').update(blob).digest('hex');
    writeFileSync(join(dir, sourceHash + '.webp'), blob);
    const prepared = {
      issues: [],
      journal_sha256: 'fixture',
      entries: [
        {
          id: entry,
          legacy_id: 'firebase:entry',
          title: 'Together',
          entry_date: '2026-01-01',
          body: 'Original text',
          modified_by: user,
          updated_at: '2026-01-01T12:00:00.000Z',
        },
      ],
      recipes: [
        {
          id: '40000000-0000-4000-8000-000000000001',
          legacy_id: 'neon:1',
          title: 'Pasta',
          ingredients: [{ name: 'Pasta', amountWithUnit: '100 g' }],
          steps: ['Cook'],
          portions: 2,
          kcal: 200,
          icon: 0,
          tags: [],
          created_at: '2026-01-01T12:00:00.000Z',
        },
      ],
      photos: [
        {
          id: photo,
          legacy_id: 'firebase:entry:photo:0',
          entry_id: entry,
          entry_key: 'entry',
          position: 0,
          source_hash: sourceHash,
          object_path: entry + '/' + photo + '.webp',
        },
      ],
    };
    writeFileSync(join(dir, 'prepared.json'), JSON.stringify(prepared));
    writeFileSync(
      join(dir, 'compressed.json'),
      JSON.stringify({
        images: [
          {
            entry_key: 'entry',
            position: 0,
            source_hash: sourceHash,
            status: 'compressed',
            local_file: 'not-on-this-machine.webp',
            bytes: blob.length,
            width: 1,
            height: 1,
            sha256: checksum,
          },
        ],
      }),
    );
    const statePath = join(dir, 'state.json');
    writeFileSync(
      statePath,
      JSON.stringify({
        members: [
          { user_id: user },
          { user_id: '10000000-0000-4000-8000-000000000002' },
        ],
        tables: {
          floles_entries: [],
          floles_recipes: [],
          floles_entry_images: [],
        },
        objects: {},
        uploads: 0,
      }),
    );
    const transport = join(dir, 'mock.mjs');
    writeFileSync(
      transport,
      String.raw`
import {readFile,writeFile} from 'node:fs/promises';
const file=process.env.FLOLES_MOCK_STATE;
const save=state=>writeFile(file,JSON.stringify(state));
globalThis.fetch=async (input,init)=>{
 const req=new Request(input,init),url=new URL(req.url),state=JSON.parse(await readFile(file,'utf8'));
 const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json',...headers}});
 if(url.pathname==='/rest/v1/floles_members')return json(state.members);
 if(url.pathname.startsWith('/rest/v1/')){
  const table=url.pathname.split('/').pop();if(!state.tables[table])throw Error('Unexpected table');
  if(req.method==='POST'){state.tables[table].push(await req.json());await save(state);return json(null,201);}
  let rows=state.tables[table];const filter=url.searchParams.get('legacy_id');
  if(filter?.startsWith('eq.'))rows=rows.filter(r=>r.legacy_id===filter.slice(3));
  if(filter?.startsWith('in.')){const ids=filter.slice(4,-1).split(',').map(s=>s.replace(/^"|"$/g,''));rows=rows.filter(r=>ids.includes(r.legacy_id));}
  if(req.method==='HEAD')return new Response(null,{status:200,headers:{'content-range':'0-0/'+rows.length}});
  return json(rows);
 }
 if(url.pathname.startsWith('/storage/v1/object/')){
  const path=url.pathname.split('/floles-images/')[1];if(!path)throw Error('Unexpected bucket');
  if(req.method==='GET')return state.objects[path]?new Response(Buffer.from(state.objects[path],'base64'),{headers:{'content-type':'image/webp'}}):json({message:'Not found',statusCode:'404'},404);
  if(req.method==='POST'){if(state.objects[path])return json({message:'Duplicate'},409);state.objects[path]=Buffer.from(await req.arrayBuffer()).toString('base64');state.uploads++;await save(state);return json({Key:path},200);}
 }
 throw Error('Unexpected request path: '+url.pathname);
};
`,
    );
    const cli = fileURLToPath(
      new URL('../scripts/migrate.mjs', import.meta.url),
    );
    const report = join(dir, 'report.json');
    const run = () =>
      execFileSync(
        process.execPath,
        [
          '--import',
          transport,
          cli,
          join(dir, 'prepared.json'),
          join(dir, 'compressed.json'),
          report,
          '--apply',
          '--confirm-cutover',
          '--confirm-author-mapping',
        ],
        {
          encoding: 'utf8',
          stdio: 'pipe',
          env: {
            ...process.env,
            FLOLES_MOCK_STATE: statePath,
            FLOLES_IMAGE_DIR: dir,
            SUPABASE_URL: 'https://htziqaxhhlcihknmjxzo.supabase.co',
            SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_test-only',
          },
        },
      );
    run();
    expect(JSON.parse(readFileSync(report, 'utf8'))).toMatchObject({
      status: 'verified',
      completed: { entries: 1, recipes: 1, images: 1 },
    });
    run();
    const state = JSON.parse(readFileSync(statePath, 'utf8'));
    expect(state.uploads).toBe(1);
    expect(state.tables.floles_entries).toHaveLength(1);
    expect(state.tables.floles_entry_images).toHaveLength(1);
    state.tables.floles_entries[0].body = 'Later edit';
    writeFileSync(statePath, JSON.stringify(state));
    expect(run).toThrow();
    expect(JSON.parse(readFileSync(report, 'utf8')).status).toBe('incomplete');
    expect(
      JSON.parse(readFileSync(statePath, 'utf8')).tables.floles_entries[0].body,
    ).toBe('Later edit');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}, 30000);
