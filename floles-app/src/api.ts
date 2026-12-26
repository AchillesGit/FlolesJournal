import { createClient } from '@supabase/supabase-js';
import type { Entry, EntryInput, Recipe, RecipeInput, Photo } from './domain';
import { validateEntry, validateRecipe } from './domain';
import { compressImage, thumbnailImage } from './images';
import { collectPages } from './pagination';
import { isPublicKey } from './public-config';
import { isInvitationLink } from './auth-links';
import publicClientConfig from '../public-client-config.json';
// Capture the intent before the SDK consumes and removes the token fragment.
export const incomingInvitation =
  typeof window !== 'undefined' && isInvitationLink(window.location.hash);
const url =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined) ||
  (import.meta.env.PROD ? publicClientConfig.url : undefined);
const key =
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) ||
  (import.meta.env.PROD ? publicClientConfig.publishableKey : undefined);
export const configured =
  !!url && !!key && !url.includes('YOUR_PROJECT') && isPublicKey(key);
export const supabase = configured
  ? createClient(url!, key!, { auth: { storageKey: 'floles-auth-v1' } })
  : null;
function client() {
  if (!supabase) throw Error('Supabase ist noch nicht eingerichtet.');
  return supabase;
}
function fail(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}
async function allRows<T extends { id: string }>(
  table: string,
  entryId?: string,
): Promise<T[]> {
  return collectPages<T>(async (after) => {
    let q = client().from(table).select('*').order('id').limit(200);
    if (after) q = q.gt('id', after);
    if (entryId) q = q.eq('entry_id', entryId);
    const { data, error } = await q;
    fail(error);
    return data as T[];
  });
}
async function cleanup(paths: string[]) {
  for (let i = 0; i < paths.length; i += 100) {
    const batch = paths.slice(i, i + 100);
    for (const bucket of ['floles-images', 'floles-thumbnails']) {
      const { error } = await client().storage.from(bucket).remove(batch);
      if (error) return 'Gespeichert. Einige Bilddateien warten noch auf die Speicherbereinigung.';
    }
    const { error: queueError } = await client()
      .from('floles_storage_cleanup')
      .delete()
      .in('object_path', batch);
    if (queueError)
      return 'Gespeichert. Die Speicherbereinigung muss noch bestätigt werden.';
  }
}
export interface Backend {
  entries(): Promise<Entry[]>;
  recipes(): Promise<Recipe[]>;
  photos(id: string): Promise<Photo[]>;
  preview(id: string): Promise<Photo | null>;
  setCoverPhoto(entryId: string, photoId: string | null): Promise<void>;
  saveEntry(data: EntryInput, id?: string): Promise<Entry>;
  saveRecipe(data: RecipeInput, id?: string): Promise<Recipe>;
  deleteEntry(id: string): Promise<string | void>;
  deleteRecipe(id: string): Promise<void>;
  addPhoto(id: string, file: File, position: number): Promise<Photo>;
  deletePhoto(photo: Photo): Promise<string | void>;
}
async function userId() {
  const { data, error } = await client().auth.getUser();
  fail(error);
  if (!data.user) throw Error('Bitte erneut anmelden.');
  return data.user.id;
}
export const live: Backend = {
  async entries() {
    return (await allRows<Entry>('floles_entries')).sort(
      (a, b) =>
        b.entry_date.localeCompare(a.entry_date) || a.id.localeCompare(b.id),
    );
  },
  async recipes() {
    return (await allRows<Recipe>('floles_recipes')).sort(
      (a, b) =>
        a.title.localeCompare(b.title, 'de') || a.id.localeCompare(b.id),
    );
  },
  async photos(id) {
    const rows = (await allRows<Photo>('floles_entry_images', id)).sort(
      (a, b) => a.position - b.position || a.id.localeCompare(b.id),
    );
    return Promise.all(
      rows.map(async (p) => {
        const { data, error } = await client()
          .storage.from('floles-images')
          .createSignedUrl(p.object_path, 900);
        fail(error);
        return { ...p, url: data!.signedUrl };
      }),
    );
  },
  async preview(id) {
    // One metadata row and one signed image URL, only when its card approaches view.
    const { data: photo, error } = await client().from('floles_entry_images')
      .select('*').eq('entry_id', id).order('is_cover', { ascending: false })
      .order('position').order('id').limit(1).maybeSingle();
    fail(error);
    if (!photo) return null;
    const { data, error: signedError } = await client().storage
      .from(photo.thumbnail_ready ? 'floles-thumbnails' : 'floles-images')
      .createSignedUrl(photo.object_path, 900);
    fail(signedError);
    return { ...photo, url: data!.signedUrl } as Photo;
  },
  async setCoverPhoto(entryId, photoId) {
    const { error } = await client().rpc('floles_set_cover', { target_entry: entryId, photo_id: photoId });
    fail(error);
  },
  async saveEntry(input, id) {
    validateEntry(input);
    const row = {
      ...input,
      title: input.title.trim(),
      modified_by: await userId(),
    };
    const q = id
      ? client().from('floles_entries').update(row).eq('id', id)
      : client().from('floles_entries').insert(row);
    const { data, error } = await q.select().single();
    fail(error);
    return data as Entry;
  },
  async saveRecipe(input, id) {
    validateRecipe(input);
    const row = { ...input, title: input.title.trim() };
    const q = id
      ? client().from('floles_recipes').update(row).eq('id', id)
      : client().from('floles_recipes').insert(row);
    const { data, error } = await q.select().single();
    fail(error);
    return data as Recipe;
  },
  async deleteEntry(id) {
    const photos = await allRows<Photo>('floles_entry_images', id);
    const { data, error } = await client()
      .from('floles_entries')
      .delete()
      .eq('id', id)
      .select('id')
      .single();
    fail(error);
    if (!data) throw Error('Eintrag nicht mehr verfügbar.');
    return cleanup(photos.map((p) => p.object_path));
  },
  async deleteRecipe(id) {
    const { error } = await client()
      .from('floles_recipes')
      .delete()
      .eq('id', id)
      .select('id')
      .single();
    fail(error);
  },
  async addPhoto(id, file, position) {
    const { blob, width, height } = await compressImage(file);
    const thumb = await thumbnailImage(blob);
    const path = `${id}/${crypto.randomUUID()}.webp`;
    try {
      for (const [bucket, content] of [['floles-images', blob], ['floles-thumbnails', thumb]] as const) {
        const { error } = await client().storage.from(bucket)
          .upload(path, content, { contentType: 'image/webp', upsert: false });
        fail(error);
      }
      const { data, error } = await client().from('floles_entry_images').insert({
        entry_id: id, object_path: path, position, width, height, bytes: blob.size,
        thumbnail_ready: true,
      }).select().single();
      fail(error);
      return data as Photo;
    } catch (error) {
      // The INSERT response may be lost after a successful commit. Read back
      // before cleanup so an uncertain response cannot delete a stored image.
      const { data: stored, error: lookupError } = await client().from('floles_entry_images')
        .select('*').eq('object_path', path).maybeSingle();
      if (stored) return stored as Photo;
      const { error: queueError } = await client().from('floles_storage_cleanup').insert({ object_path: path });
      const cleanupNote = lookupError ? 'Uploadstatus unklar.' : await cleanup([path]);
      if (queueError && cleanupNote)
        throw Error('Upload nicht abgeschlossen. Die Speicherbereinigung muss geprüft werden.');
      throw error;
    }
  },
  async deletePhoto(p) {
    const { error } = await client()
      .from('floles_entry_images')
      .delete()
      .eq('id', p.id)
      .select('id')
      .single();
    fail(error);
    return cleanup([p.object_path]);
  },
};
export function createDemo(): Backend {
  let entries: Entry[] = [
    {
      id: 'sample-entry',
      title: 'Ein Sonntag ohne Pläne',
      entry_date: '2026-05-18',
      body: 'Kaffee auf dem Balkon und endlich wieder Zeit füreinander.\n\nManchmal sind die schönsten Tage die, an denen gar nichts passieren muss.',
      updated_at: new Date().toISOString(),
      modified_by: null,
    },
  ];
  let recipes: Recipe[] = [
    {
      id: 'sample-recipe',
      title: 'Zitronenpasta',
      ingredients: [
        { name: 'Spaghetti', amountWithUnit: '200 g' },
        { name: 'Bio-Zitrone', amountWithUnit: '1' },
        { name: 'Olivenöl', amountWithUnit: '2 EL' },
      ],
      steps: [
        'Nudeln in Salzwasser kochen.',
        'Zitronenabrieb mit Olivenöl erwärmen. Mit etwas Nudelwasser und den Nudeln vermengen.',
      ],
      portions: 2,
      kcal: 520,
      icon: 10,
      tags: ['Schnell', 'Vegetarisch'],
      created_at: new Date().toISOString(),
    },
  ];
  let photos: Photo[] = [];
  return {
    async entries() {
      return [...entries];
    },
    async recipes() {
      return [...recipes].sort((a, b) => a.title.localeCompare(b.title, 'de'));
    },
    async photos(id) {
      return photos.filter((p) => p.entry_id === id);
    },
    async preview(id) {
      return [...photos].filter(p => p.entry_id === id)
        .sort((a,b) => Number(!!b.is_cover)-Number(!!a.is_cover) || a.position-b.position || a.id.localeCompare(b.id))[0] || null;
    },
    async setCoverPhoto(entryId, photoId) {
      if (photoId && !photos.some(p => p.id === photoId && p.entry_id === entryId)) throw Error('Bild nicht verfügbar.');
      photos = photos.map(p => p.entry_id === entryId ? { ...p, is_cover: p.id === photoId } : p);
    },
    async saveEntry(input, id) {
      validateEntry(input);
      const row = {
        ...input,
        id: id || crypto.randomUUID(),
        updated_at: new Date().toISOString(),
        modified_by: null,
      };
      entries = [row, ...entries.filter((e) => e.id !== row.id)];
      return row;
    },
    async saveRecipe(input, id) {
      validateRecipe(input);
      const row = {
        ...input,
        id: id || crypto.randomUUID(),
        created_at: new Date().toISOString(),
      };
      recipes = [row, ...recipes.filter((r) => r.id !== row.id)];
      return row;
    },
    async deleteEntry(id) {
      entries = entries.filter((e) => e.id !== id);
      for (const p of photos.filter((p) => p.entry_id === id))
        URL.revokeObjectURL(p.url!);
      photos = photos.filter((p) => p.entry_id !== id);
    },
    async deleteRecipe(id) {
      recipes = recipes.filter((r) => r.id !== id);
    },
    async addPhoto(id, file, position) {
      const { blob, width, height } = await compressImage(file);
      const photo: Photo = {
        id: crypto.randomUUID(),
        entry_id: id,
        object_path: 'demo',
        position,
        width,
        height,
        bytes: blob.size,
        url: URL.createObjectURL(blob),
      };
      photos.push(photo);
      return photo;
    },
    async deletePhoto(photo) {
      URL.revokeObjectURL(photo.url!);
      photos = photos.filter((p) => p.id !== photo.id);
    },
  };
}
