import { createClient } from "@supabase/supabase-js";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { privateWrite, outsideRepo, digest } from "./audit-export.mjs";
const TARGET = "https://htziqaxhhlcihknmjxzo.supabase.co";
const canonical = (value) =>
  Array.isArray(value)
    ? value.map(canonical)
    : value && typeof value === "object"
      ? Object.fromEntries(
          Object.keys(value)
            .sort()
            .map((k) => [k, canonical(value[k])]),
        )
      : value;
const stable = (value) => JSON.stringify(canonical(value));
const canonicalDate = (value) => new Date(value).toISOString();
const equalFields = (actual, expected, fields) =>
  fields.every(
    (k) =>
      stable(k.endsWith("_at") ? canonicalDate(actual[k]) : actual[k]) ===
      stable(k.endsWith("_at") ? canonicalDate(expected[k]) : expected[k]),
  );
async function main() {
  const [preparedPath, compressedPath, reportPath, ...flags] =
    process.argv.slice(2);
  if (!reportPath)
    throw Error(
      "Aufruf: node scripts/migrate.mjs PREPARED_JSON COMPRESSED_MANIFEST_ODER_MINUS BERICHT_JSON [--defer-images] [--apply --confirm-cutover --confirm-author-mapping]",
    );
  const reportFile = outsideRepo(reportPath);
  const prepared = JSON.parse(await readFile(preparedPath, "utf8"));
  const deferImages = flags.includes("--defer-images");
  const compressed = deferImages
    ? null
    : JSON.parse(await readFile(compressedPath, "utf8"));
  if (prepared.issues?.length)
    throw Error(
      "Der Trockenlauf enthält offene Befunde. Benutzerzuordnung, Rezepte und Daten zuerst vervollständigen.",
    );
  const images = [];
  for (const p of deferImages ? [] : prepared.photos) {
    const matches = compressed.images.filter(
      (c) =>
        c.entry_key === p.entry_key &&
        c.position === p.position &&
        c.source_hash === p.source_hash,
    );
    if (matches.length !== 1 || matches[0].status !== "compressed")
      throw Error(
        "Mindestens ein Bild fehlt oder ist nicht eindeutig zugeordnet.",
      );
    const c = matches[0];
    if (!/^[a-f0-9]{64}$/.test(c.source_hash))
      throw Error("Ungültige Bildkennung.");
    const imageFile = process.env.FLOLES_IMAGE_DIR
      ? resolve(process.env.FLOLES_IMAGE_DIR, c.source_hash + ".webp")
      : c.local_file;
    const bytes = await readFile(imageFile);
    if (
      digest(bytes) !== c.sha256 ||
      bytes.length !== c.bytes ||
      c.bytes > 358400 ||
      c.width > 1600 ||
      c.height > 1600
    )
      throw Error("Bildprüfung fehlgeschlagen.");
    const row = Object.fromEntries(
      ["id", "legacy_id", "entry_id", "object_path", "position"].map((k) => [
        k,
        p[k],
      ]),
    );
    Object.assign(row, { width: c.width, height: c.height, bytes: c.bytes });
    images.push({ row, file: imageFile, sha256: c.sha256 });
  }
  // Keep the original URLs and ordering privately for a later recovery/import.
  // These references are not uploaded or marked as successfully migrated.
  if (deferImages) {
    await privateWrite(reportFile + ".deferred-images.json", {
      status: "deferred_by_user",
      journal_sha256: prepared.journal_sha256 ?? null,
      images: prepared.photos,
    });
  }
  const report = {
    mode: flags.includes("--apply") ? "apply" : "dry-run",
    status: "prepared",
    entries: prepared.entries.length,
    recipes: prepared.recipes.length,
    images: images.length,
    image_policy: deferImages ? "deferred" : "included",
    deferred_images: deferImages ? prepared.photos.length : 0,
    image_bytes: images.reduce((sum, p) => sum + p.row.bytes, 0),
    journal_sha256: prepared.journal_sha256 ?? null,
    author_mapping_confirmed: flags.includes("--confirm-author-mapping"),
    cutover_confirmed: flags.includes("--confirm-cutover"),
    completed: { entries: 0, recipes: 0, images: 0 },
    problems: [],
  };
  await privateWrite(reportFile, report);
  if (!flags.includes("--apply")) {
    console.log(JSON.stringify(report));
    return;
  }
  if (
    !flags.includes("--confirm-cutover") ||
    !flags.includes("--confirm-author-mapping")
  )
    throw Error(
      "Schreibpause und Benutzerzuordnung müssen ausdrücklich bestätigt sein.",
    );
  if (
    process.env.SUPABASE_URL !== TARGET ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY
  )
    throw Error(
      "Genaues Zielprojekt und privilegierter Schlüssel fehlen in der lokalen Umgebung.",
    );
  const client = createClient(TARGET, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  function check(error) {
    if (error)
      throw Error(
        "Supabase-Operation fehlgeschlagen. Bericht prüfen; keine Quelldaten werden gelöscht.",
      );
  }
  try {
    const { data: members, error } = await client
      .from("floles_members")
      .select("user_id");
    check(error);
    if (
      members.length !== 2 ||
      prepared.entries.some(
        (e) => !members.some((m) => m.user_id === e.modified_by),
      )
    )
      throw Error(
        "Beide Floles-Mitglieder und alle alten Bearbeiter müssen zugeordnet sein.",
      );
    // Re-running identical data is safe. Divergent existing rows require review;
    // never silently overwrite edits made after an earlier import.
    for (const [table, rows, fields, label] of [
      [
        "floles_entries",
        prepared.entries,
        [
          "id",
          "legacy_id",
          "title",
          "entry_date",
          "body",
          "modified_by",
          "updated_at",
        ],
        "entries",
      ],
      [
        "floles_recipes",
        prepared.recipes,
        [
          "id",
          "legacy_id",
          "title",
          "ingredients",
          "steps",
          "portions",
          "kcal",
          "icon",
          "tags",
          "created_at",
        ],
        "recipes",
      ],
    ]) {
      for (const row of rows) {
        const { data: existing, error } = await client
          .from(table)
          .select("*")
          .eq("legacy_id", row.legacy_id)
          .maybeSingle();
        check(error);
        if (existing) {
          if (!equalFields(existing, row, fields))
            throw Error(
              "Ein bereits importierter Datensatz weicht ab. Konflikt manuell prüfen.",
            );
        } else {
          const { error } = await client.from(table).insert(row);
          check(error);
        }
        report.completed[label]++;
        if (
          report.completed[label] % 25 === 0 ||
          report.completed[label] === rows.length
        )
          console.log(
            `Import ${label}: ${report.completed[label]}/${rows.length}`,
          );
      }
      await privateWrite(reportFile, report);
    }
    for (const image of images) {
      const { data: existing, error } = await client
        .from("floles_entry_images")
        .select("*")
        .eq("legacy_id", image.row.legacy_id)
        .maybeSingle();
      check(error);
      if (existing && !equalFields(existing, image.row, Object.keys(image.row)))
        throw Error("Vorhandene Bildzuordnung weicht ab.");
      let { data: stored, error: storageError } = await client.storage
        .from("floles-images")
        .download(image.row.object_path);
      if (storageError) {
        const { error: uploadError } = await client.storage
          .from("floles-images")
          .upload(image.row.object_path, await readFile(image.file), {
            contentType: "image/webp",
            upsert: false,
          });
        check(uploadError);
        const verify = await client.storage
          .from("floles-images")
          .download(image.row.object_path);
        check(verify.error);
        stored = verify.data;
      }
      if (
        !stored ||
        digest(Buffer.from(await stored.arrayBuffer())) !== image.sha256
      )
        throw Error(
          "Gespeichertes Bild stimmt nicht mit der geprüften Datei überein.",
        );
      if (!existing) {
        const { error } = await client
          .from("floles_entry_images")
          .insert(image.row);
        check(error);
      }
      report.completed.images++;
      if (
        report.completed.images % 10 === 0 ||
        report.completed.images === images.length
      )
        console.log(
          `Bilder geprueft: ${report.completed.images}/${images.length}`,
        );
      await privateWrite(reportFile, report);
    }
    // Final full-field verification for every source record, in small batches to
    // avoid PostgREST caps; exact counts detect missing/extra migration rows.
    for (const [table, rows, fields] of [
      [
        "floles_entries",
        prepared.entries,
        [
          "id",
          "legacy_id",
          "title",
          "entry_date",
          "body",
          "modified_by",
          "updated_at",
        ],
      ],
      [
        "floles_recipes",
        prepared.recipes,
        [
          "id",
          "legacy_id",
          "title",
          "ingredients",
          "steps",
          "portions",
          "kcal",
          "icon",
          "tags",
          "created_at",
        ],
      ],
      [
        "floles_entry_images",
        images.map((i) => i.row),
        [
          "id",
          "legacy_id",
          "entry_id",
          "object_path",
          "position",
          "width",
          "height",
          "bytes",
        ],
      ],
    ]) {
      // A text-only migration makes no assertions about existing image rows.
      if (deferImages && table === "floles_entry_images") continue;
      const { count, error } = await client
        .from(table)
        .select("id", { head: true, count: "exact" })
        .not("legacy_id", "is", null);
      check(error);
      if (count !== rows.length)
        throw Error("Anzahl importierter Datensätze stimmt nicht überein.");
      for (let i = 0; i < rows.length; i += 50) {
        const batch = rows.slice(i, i + 50);
        const { data, error } = await client
          .from(table)
          .select("*")
          .in(
            "legacy_id",
            batch.map((r) => r.legacy_id),
          );
        check(error);
        if (
          data.length !== batch.length ||
          batch.some(
            (expected) =>
              !data.some((actual) => equalFields(actual, expected, fields)),
          )
        )
          throw Error(
            "Abschlussvergleich von Inhalten, Datumswerten oder Reihenfolgen fehlgeschlagen.",
          );
      }
    }
    report.status = deferImages ? "verified_without_images" : "verified";
    await privateWrite(reportFile, report);
    console.log(JSON.stringify(report));
  } catch (error) {
    report.status = "incomplete";
    report.problems.push(error.message);
    await privateWrite(reportFile, report);
    throw error;
  }
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
