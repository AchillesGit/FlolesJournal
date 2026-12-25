import { describe, it, expect } from 'vitest';
import { fileURLToPath } from 'node:url';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
// Executable migration helpers are also tested as their actual JS modules.
// @ts-ignore the migration CLI is intentionally standalone JavaScript
import {
  normalizeJournal,
  normalizeRecipes,
  stableId,
  outsideRepo,
} from '../scripts/audit-export.mjs';
const root = {
  entries: {
    '-entry': {
      title: 'Ein Tag',
      text: 'Originaltext\nmit Zeilen',
      date: '2024-02-29',
      modifiedAt: '2024-03-01',
      modifiedBy: 'old',
      images: [
        'https://firebasestorage.googleapis.com/v0/b/test.appspot.com/o/images%2Ffoto.jpg?alt=media&token=private',
        'https://firebasestorage.googleapis.com/v0/b/test.appspot.com/o/images%2Ffoto2.jpg?alt=media&token=private2',
      ],
    },
  },
};
describe('migration fidelity', () => {
  it('retains exact text, dates, author mapping and image order with stable IDs', () => {
    const a = normalizeJournal(root, {
        old: '10000000-0000-4000-8000-000000000001',
      }),
      b = normalizeJournal(root, {
        old: '10000000-0000-4000-8000-000000000001',
      });
    expect(a).toEqual(b);
    expect(a.issues).toEqual([]);
    expect(a.entries[0].body).toBe(root.entries['-entry'].text);
    expect(a.entries[0].entry_date).toBe('2024-02-29');
    expect(a.entries[0].updated_at).toBe('2024-03-01T00:00:00.000Z');
    expect(a.photos.map((p) => p.position)).toEqual([0, 1]);
    expect(a.photos.map((p) => p.source_object)).toEqual([
      'images/foto.jpg',
      'images/foto2.jpg',
    ]);
    expect(a.photos[0].object_path).not.toContain('foto.jpg');
    expect(stableId('a')).not.toBe(stableId('b'));
  });
  it('reports absent author mapping, invalid dates and missing images rather than guessing', () => {
    const bad = structuredClone(root);
    bad.entries['-entry'].date = '2024-02-30';
    bad.entries['-entry'].images = ['http://unsafe/image.jpg'];
    const data = normalizeJournal(bad);
    expect(data.issues.map((i) => i.code)).toEqual(
      expect.arrayContaining([
        'unmapped_author',
        'invalid_date',
        'invalid_image_url',
      ]),
    );
  });
  it('keeps recipe free-text amounts, steps, tags and total calories', () => {
    const r = {
      id: 7,
      title: 'Suppe',
      ingredients: [
        { id: 2, name: 'Salz', amountWithUnit: null },
        { id: 3, name: 'Gemüse', amountWithUnit: '1–2 Handvoll' },
      ],
      steps: ['Waschen', 'Kochen'],
      portions: 2,
      kcal: 600,
      icon: 15,
      tags: ['warm'],
      createdAt: '2025-01-01T12:00:00.000',
    };
    const result = normalizeRecipes({ recipes: [r] });
    expect(result.issues).toEqual([]);
    expect(result.recipes[0].ingredients).toEqual([
      { name: 'Salz', amountWithUnit: '' },
      { name: 'Gemüse', amountWithUnit: '1–2 Handvoll' },
    ]);
    expect(result.recipes[0].kcal).toBe(600);
    expect(result.recipes[0].steps).toEqual(r.steps);
    expect(result.recipes[0].created_at).toBe('2025-01-01T12:00:00.000Z');
    const tableExport = normalizeRecipes({
      recipes: [{ ...r, createdAt: '2025-01-01 12:00:00.000' }],
    });
    expect(tableExport.issues).toEqual([]);
    expect(tableExport.recipes[0].created_at).toBe('2025-01-01T12:00:00.000Z');
  });
  it('rejects private export locations within the repository', () => {
    expect(() =>
      outsideRepo(fileURLToPath(new URL('../secrets.json', import.meta.url))),
    ).toThrow();
  });
});

it('explicitly defers photos without losing references or requiring image files', () => {
  const dir = mkdtempSync(join(tmpdir(), 'floles-defer-'));
  try {
    const prepared = normalizeJournal(root, {
      old: '10000000-0000-4000-8000-000000000001',
    });
    prepared.recipes = [];
    const source = join(dir, 'prepared.json'),
      reportPath = join(dir, 'report.json');
    writeFileSync(source, JSON.stringify(prepared));
    const cli = fileURLToPath(
      new URL('../scripts/migrate.mjs', import.meta.url),
    );
    execFileSync(
      process.execPath,
      [cli, source, '-', reportPath, '--defer-images'],
      { encoding: 'utf8' },
    );
    const report = JSON.parse(readFileSync(reportPath, 'utf8'));
    expect(report).toMatchObject({
      mode: 'dry-run',
      status: 'prepared',
      entries: 1,
      images: 0,
      deferred_images: 2,
      image_policy: 'deferred',
    });
    expect(
      JSON.parse(readFileSync(reportPath + '.deferred-images.json', 'utf8'))
        .images,
    ).toEqual(prepared.photos);
    expect(() =>
      execFileSync(
        process.execPath,
        [cli, source, '-', join(dir, 'strict.json')],
        { encoding: 'utf8', stdio: 'pipe' },
      ),
    ).toThrow();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
