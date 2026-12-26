import type { Backend } from './api';
import type { Photo } from './domain';

/** Session-only cache and a small queue: never fetch a journal's whole gallery. */
export function createPreviewLoader(backend: Pick<Backend, 'preview'>) {
  const cache = new Map<string, { expires: number; value: Promise<Photo | null> }>();
  const waiting: Array<() => void> = [];
  let active = 0;
  async function run(id: string) {
    if (active >= 3) await new Promise<void>(resolve => waiting.push(resolve));
    else active++;
    try { return await backend.preview(id); }
    finally {
      const next = waiting.shift();
      if (next) next(); else active--;
    }
  }
  return {
    clear() { cache.clear(); },
    load(id: string): Promise<Photo | null> {
      const old = cache.get(id);
      if (old && old.expires > Date.now()) return old.value;
      if (cache.size >= 150) cache.delete(cache.keys().next().value!);
      const value = run(id).catch(error => {
        if (cache.get(id)?.value === value) cache.delete(id);
        throw error;
      });
      cache.set(id, { expires: Date.now() + 10 * 60_000, value });
      return value;
    },
  };
}
export type PreviewLoader = ReturnType<typeof createPreviewLoader>;
