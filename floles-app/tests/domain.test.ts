import { describe, it, expect } from 'vitest';
import { flattenIngredients, foodIcons, groupIngredients, scaledAmount, validateEntry, validateRecipe } from '../src/domain';
import { fitDimensions } from '../src/images';
import { collectPages } from '../src/pagination';
import { createDemo } from '../src/api';

describe('dates and amounts remain faithful to source', () => {
  it('scales simple decimal amounts, retaining free text, fractions and ranges', () => {
    expect(scaledAmount('200 g', 2, 3)).toBe('300 g');
    expect(scaledAmount('1,5 EL', 2, 1)).toBe('0,75 EL');
    for (const s of [
      'nach Geschmack',
      '½ TL',
      '1/2 TL',
      '1–2 EL',
      '1-2 EL',
      '2 x 200 g',
      '',
    ])
      expect(scaledAmount(s, 2, 4)).toBe(s);
  });
  it('rejects invalid calendar dates without shifting them', () => {
    for (const date of ['2025-02-29', '2026-04-31', '2026-01-00', 'garbage'])
      expect(() =>
        validateEntry({ title: 'Tag', body: 'Text', entry_date: date }),
      ).toThrow();
    expect(() =>
      validateEntry({ title: 'Tag', body: 'Text', entry_date: '2024-02-29' }),
    ).not.toThrow();
  });
  it('does not upscale images or exceed 1600 px', () => {
    expect(fitDimensions(4000, 3000)).toEqual({ width: 1600, height: 1200 });
    expect(fitDimensions(100, 300)).toEqual({ width: 100, height: 300 });
    expect(fitDimensions(3000, 4000)).toEqual({ width: 1200, height: 1600 });
  });
  it('groups ingredients by section and keeps recipes without sections unchanged', () => {
    const plain = [{ name: 'Mehl', amountWithUnit: '100 g' }, { name: 'Salz', amountWithUnit: '' }];
    expect(groupIngredients(plain)).toEqual([{ title: null, ingredients: plain }]);
    expect(flattenIngredients(groupIngredients(plain))).toEqual(plain);
    const mixed = [
      plain[0],
      { name: 'Sahne', amountWithUnit: '1 EL', section: 'Soße' },
      { name: 'Senf', amountWithUnit: '', section: 'Soße' },
    ];
    expect(groupIngredients(mixed).map((g) => [g.title, g.ingredients.length])).toEqual([[null, 1], ['Soße', 2]]);
    expect(flattenIngredients(groupIngredients(mixed))).toEqual(mixed);
    expect(flattenIngredients([{ title: '  ', ingredients: [mixed[1]] }])).toEqual([{ name: 'Sahne', amountWithUnit: '1 EL' }]);
  });
  it('rejects empty ingredient names, invalid icons and fractional portions', () => {
    const r = {
      title: 'Pasta',
      ingredients: [{ name: 'Pasta', amountWithUnit: '100 g' }],
      steps: ['Kochen'],
      portions: 2,
      kcal: 200,
      icon: 0,
      tags: [],
    };
    expect(() => validateRecipe(r)).not.toThrow();
    for (const change of [
      { icon: foodIcons.length },
      { portions: 1.5 },
      { ingredients: [{ name: ' ', amountWithUnit: '' }] },
      { steps: [' '] },
    ])
      expect(() => validateRecipe({ ...r, ...change })).toThrow();
  });
});
describe('complete loading and demo isolation', () => {
  it('follows cursors beyond the server row cap', async () => {
    const source = Array.from({ length: 1003 }, (_, n) => ({
      id: String(n).padStart(6, '0'),
    }));
    const result = await collectPages(async (after) =>
      source.filter((x) => after === null || x.id > after).slice(0, 37),
    );
    expect(result).toEqual(source);
  });
  it('does not silently return partial data after a page error', async () => {
    await expect(
      collectPages(async (after) => {
        if (after) throw Error('offline');
        return [{ id: 'a' }];
      }),
    ).rejects.toThrow('offline');
  });
  it('supports independent demo CRUD without contacting Supabase', async () => {
    const a = createDemo(),
      b = createDemo();
    const e = await a.saveEntry({
      title: 'Neu',
      entry_date: '2026-01-01',
      body: 'Text',
    });
    expect((await a.entries()).find((x) => x.id === e.id)).toBeTruthy();
    expect((await b.entries()).find((x) => x.id === e.id)).toBeUndefined();
    await a.saveEntry(
      { title: 'Geändert', entry_date: e.entry_date, body: e.body },
      e.id,
    );
    expect((await a.entries()).find((x) => x.id === e.id)?.title).toBe(
      'Geändert',
    );
    await a.deleteEntry(e.id);
    expect((await a.entries()).find((x) => x.id === e.id)).toBeUndefined();
  });
});
