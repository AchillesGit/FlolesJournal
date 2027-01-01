export type Ingredient = {
  name: string;
  amountWithUnit: string;
  section?: string;
};
/** Consecutive ingredients sharing a heading; null means no heading. */
export type IngredientGroup = {
  title: string | null;
  ingredients: Ingredient[];
};
export type Entry = {
  id: string;
  title: string;
  entry_date: string;
  body: string;
  updated_at: string;
  modified_by: string | null;
  legacy_id?: string | null;
};
export type Recipe = {
  id: string;
  title: string;
  ingredients: Ingredient[];
  steps: string[];
  portions: number;
  kcal: number;
  icon: number;
  tags: string[];
  created_at: string;
  legacy_id?: string | null;
};
export type Photo = {
  id: string;
  entry_id: string;
  object_path: string;
  position: number;
  width: number;
  height: number;
  bytes: number;
  url?: string;
  is_cover?: boolean;
  thumbnail_ready?: boolean;
};
export type EntryInput = Pick<Entry, 'title' | 'entry_date' | 'body'>;
export type RecipeInput = Pick<
  Recipe,
  'title' | 'ingredients' | 'steps' | 'portions' | 'kcal' | 'icon' | 'tags'
>;
export const foodIcons = [
  '🍌',
  '🥕',
  '🥔',
  '🐟',
  '🍕',
  '🍔',
  '🥩',
  '🍄',
  '🍳',
  '🍚',
  '🍜',
  '🍰',
  '🥄',
  '🍲',
  '🥘',
  '♨️',
  '🥗',
  '🍝',
  '🌮',
  '🍛',
  '🥦',
  '🍞',
  '🥞',
  '🍪',
];
export function scaledAmount(raw: string, from: number, to: number): string {
  // Preserve ranges, fractions and free text rather than inventing a numeric value.
  const match = raw.match(/^\s*(\d+(?:[.,]\d+)?)\s*([^\d/–—-]*)$/u);
  if (!match || from <= 0 || to <= 0) return raw;
  const n = (Number(match[1].replace(',', '.')) * to) / from;
  return `${new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 }).format(n)}${match[2] ? ' ' + match[2].trim() : ''}`;
}
export function groupIngredients(ingredients: Ingredient[]): IngredientGroup[] {
  const groups: IngredientGroup[] = [];
  for (const ingredient of ingredients) {
    const title = ingredient.section?.trim() || null;
    const last = groups.at(-1);
    if (last && last.title === title) last.ingredients.push(ingredient);
    else groups.push({ title, ingredients: [ingredient] });
  }
  return groups;
}
export function flattenIngredients(groups: IngredientGroup[]): Ingredient[] {
  return groups.flatMap(({ title, ingredients }) =>
    ingredients.map(({ section: _, ...ingredient }) => {
      const section = title?.trim();
      return section ? { ...ingredient, section } : ingredient;
    }),
  );
}
export function validateRecipe(r: RecipeInput) {
  if (!r.title.trim() || r.title.length > 150)
    throw new Error('Bitte einen Titel mit maximal 150 Zeichen eingeben.');
  if (!Number.isInteger(r.portions) || r.portions < 1 || r.portions > 1000)
    throw new Error('Portionen müssen zwischen 1 und 1000 liegen.');
  if (!Number.isInteger(r.kcal) || r.kcal < 0)
    throw new Error('Kalorien müssen eine positive ganze Zahl oder 0 sein.');
  if (!r.ingredients.length || r.ingredients.some((i) => !i.name.trim()))
    throw new Error(
      'Bitte mindestens eine Zutat und alle Zutatennamen angeben.',
    );
  if (!r.steps.length || r.steps.some((s) => !s.trim()))
    throw new Error('Bitte mindestens einen Zubereitungsschritt angeben.');
  if (!Number.isInteger(r.icon) || r.icon < 0 || r.icon >= foodIcons.length)
    throw new Error('Bitte ein gültiges Food-Icon wählen.');
}
export function validateEntry(e: EntryInput) {
  if (!e.title.trim() || e.title.length > 100 || !e.body.trim())
    throw new Error('Bitte Titel (maximal 100 Zeichen) und Text ausfüllen.');
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(e.entry_date) ||
    Number.isNaN(Date.parse(e.entry_date)) ||
    new Date(e.entry_date).toISOString().slice(0, 10) !== e.entry_date
  )
    throw new Error('Bitte ein gültiges Datum wählen.');
}
export function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function formatDate(date: string) {
  return new Intl.DateTimeFormat('de-DE', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(date + 'T12:00:00'));
}
