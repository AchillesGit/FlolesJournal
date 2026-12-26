import { createClient } from "@supabase/supabase-js";
const url = "https://htziqaxhhlcihknmjxzo.supabase.co";
try {
  if (
    process.env.SUPABASE_URL !== url ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY
  )
    throw Error("Zielprojekt und privilegierter Schlüssel fehlen.");
  const apply = process.argv.includes("--apply");
  const client = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  let cursor = null,
    checked = 0,
    removed = 0;
  for (;;) {
    let q = client
      .from("floles_storage_cleanup")
      .select("*")
      .order("id")
      .limit(100);
    if (cursor) q = q.gt("id", cursor);
    const { data, error } = await q;
    if (error) throw Error("Bereinigungsliste konnte nicht geladen werden.");
    if (!data.length) break;
    for (const item of data) {
      const { count, error } = await client
        .from("floles_entry_images")
        .select("id", { head: true, count: "exact" })
        .eq("object_path", item.object_path);
      if (error || count)
        throw Error(
          "Ein vorgemerktes Objekt ist noch zugeordnet oder konnte nicht geprüft werden.",
        );
      checked++;
      if (apply) {
        for (const bucket of ['floles-images', 'floles-thumbnails']) {
          const { error } = await client.storage.from(bucket).remove([item.object_path]);
          if (error) throw Error('Speicherdatei konnte nicht entfernt werden.');
        }
        const { error: deleteError } = await client
          .from("floles_storage_cleanup")
          .delete()
          .eq("id", item.id);
        if (deleteError)
          throw Error("Bereinigung konnte nicht bestätigt werden.");
        removed++;
      }
    }
    cursor = data[data.length - 1].id;
  }
  console.log(
    JSON.stringify({ mode: apply ? "apply" : "dry-run", checked, removed }),
  );
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
