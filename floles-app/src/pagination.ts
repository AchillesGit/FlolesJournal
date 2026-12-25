/** Follow stable UUID cursors until an empty page, even when the server caps rows. */
export async function collectPages<T extends { id: string }>(
  load: (after: string | null) => Promise<T[]>,
): Promise<T[]> {
  const rows: T[] = [];
  let cursor: string | null = null;
  for (;;) {
    const batch = await load(cursor);
    if (!batch.length) return rows;
    const last = batch[batch.length - 1].id;
    if (last === cursor)
      throw new Error(
        'Die Daten konnten nicht vollständig geladen werden. Bitte erneut versuchen.',
      );
    rows.push(...batch);
    cursor = last;
  }
}
