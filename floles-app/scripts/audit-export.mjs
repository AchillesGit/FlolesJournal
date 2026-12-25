import { readFile, mkdir, writeFile, chmod } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createHash } from "node:crypto";

export const digest = (value) =>
  createHash("sha256").update(value).digest("hex");
export function stableId(source) {
  const h = digest("floles:v1:" + source);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-8${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
export function validDay(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const d = new Date(value + "T00:00:00Z");
  return !isNaN(d) && d.toISOString().slice(0, 10) === value;
}
export function firebaseEntries(root) {
  const entries = root?.entries ?? root;
  if (!entries || Array.isArray(entries) || typeof entries !== "object")
    throw Error("Kein gültiger entries-Export.");
  return Object.entries(entries).sort(([a], [b]) => a.localeCompare(b));
}
export function normalizeJournal(root, mapping = {}) {
  const entries = [],
    photos = [],
    issues = [],
    authors = new Set(),
    paths = new Map();
  for (const [key, e] of firebaseEntries(root)) {
    const id = stableId("firebase:" + key);
    const ref = `firebase:${key}`;
    if (!e || typeof e !== "object") {
      issues.push({ source: ref, code: "invalid_entry" });
      continue;
    }
    if (typeof e.title !== "string" || !e.title.trim() || e.title.length > 100)
      issues.push({ source: ref, code: "invalid_title" });
    if (typeof e.text !== "string" || !e.text.trim())
      issues.push({ source: ref, code: "invalid_text" });
    if (!validDay(e.date)) issues.push({ source: ref, code: "invalid_date" });
    if (
      !validDay(e.modifiedAt) &&
      !(
        typeof e.modifiedAt === "string" &&
        /^\d{4}-\d\d-\d\dT/.test(e.modifiedAt) &&
        !isNaN(new Date(e.modifiedAt))
      )
    )
      issues.push({ source: ref, code: "invalid_modified_at" });
    authors.add(e.modifiedBy);
    if (!mapping[e.modifiedBy])
      issues.push({
        source: ref,
        code: "unmapped_author",
        author: e.modifiedBy,
      });
    entries.push({
      id,
      legacy_id: ref,
      title: e.title,
      entry_date: e.date,
      body: e.text,
      modified_by: mapping[e.modifiedBy] ?? null,
      updated_at: validDay(e.modifiedAt)
        ? e.modifiedAt + "T00:00:00.000Z"
        : e.modifiedAt,
    });
    if (!Array.isArray(e.images ?? [])) {
      issues.push({ source: ref, code: "invalid_images" });
      continue;
    }
    for (const [position, url] of (e.images ?? []).entries()) {
      let bucket, object;
      try {
        const u = new URL(url);
        if (
          u.protocol !== "https:" ||
          u.hostname !== "firebasestorage.googleapis.com"
        )
          throw Error();
        const m = u.pathname.match(/^\/v0\/b\/([^/]+)\/o\/(.+)$/);
        if (!m) throw Error();
        bucket = decodeURIComponent(m[1]);
        object = decodeURIComponent(m[2]);
      } catch {
        issues.push({ source: ref, position, code: "invalid_image_url" });
        continue;
      }
      const photoId = stableId(`${ref}:photo:${position}`),
        legacy_id = `${ref}:photo:${position}`;
      photos.push({
        id: photoId,
        legacy_id,
        entry_id: id,
        entry_key: key,
        position,
        url,
        bucket,
        source_object: object,
        source_hash: digest(url),
        object_path: `${id}/${photoId}.webp`,
      });
      const path = bucket + "/" + object;
      paths.set(path, (paths.get(path) || 0) + 1);
    }
  }
  return {
    version: 1,
    entries,
    photos,
    issues,
    authors: [...authors],
    reused_object_paths: [...paths]
      .filter(([, n]) => n > 1)
      .map(([path, references]) => ({ path, references })),
  };
}
export function normalizeRecipes(root) {
  const source = root?.recipes ?? root;
  if (!Array.isArray(source))
    throw Error("Rezept-Export muss ein recipes-Array enthalten.");
  const rows = [],
    issues = [];
  const ids = new Set();
  for (const r of source) {
    const ref = "neon:" + r.id;
    // Prisma DateTime in this source is TIMESTAMP(3) without timezone, stored as
    // UTC. Keep the raw value in the export and make UTC explicit in the target.
    const timestamp =
      typeof r.createdAt === "string"
        ? r.createdAt.replace(/^(\d{4}-\d\d-\d\d) /, "$1T")
        : r.createdAt;
    const sourceDate =
      typeof timestamp === "string" &&
      /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?$/.test(timestamp)
        ? timestamp + "Z"
        : timestamp;
    const validCreatedAt =
      typeof sourceDate === "string" &&
      /T/.test(sourceDate) &&
      !Number.isNaN(Date.parse(sourceDate));
    if (r.id == null || ids.has(String(r.id)))
      issues.push({ source: ref, code: "missing_or_duplicate_id" });
    ids.add(String(r.id));
    const ingredients = Array.isArray(r.ingredients)
      ? r.ingredients.map((i) => ({
          name: i.name,
          amountWithUnit: i.amountWithUnit ?? "",
        }))
      : [];
    if (
      !r.title?.trim() ||
      r.title.length > 150 ||
      !Number.isInteger(r.portions) ||
      r.portions < 1 ||
      r.portions > 1000 ||
      !Number.isInteger(r.kcal) ||
      r.kcal < 0 ||
      !Number.isInteger(r.icon) ||
      r.icon < 0 ||
      r.icon > 15 ||
      !Array.isArray(r.tags) ||
      r.tags.some((t) => typeof t !== "string") ||
      !Array.isArray(r.steps) ||
      !r.steps.length ||
      r.steps.some((s) => typeof s !== "string" || !s.trim()) ||
      !ingredients.length ||
      ingredients.some(
        (i) =>
          typeof i.name !== "string" ||
          !i.name.trim() ||
          typeof i.amountWithUnit !== "string",
      ) ||
      !validCreatedAt
    )
      issues.push({ source: ref, code: "invalid_recipe" });
    rows.push({
      id: stableId(ref),
      legacy_id: ref,
      title: r.title,
      ingredients,
      steps: r.steps,
      portions: r.portions,
      kcal: r.kcal,
      icon: r.icon,
      tags: r.tags,
      created_at: validCreatedAt
        ? new Date(sourceDate).toISOString()
        : r.createdAt,
    });
  }
  return { recipes: rows, issues };
}
export async function privateWrite(path, data) {
  await mkdir(dirname(path), { recursive: true, mode: 0o700 });
  await writeFile(path, JSON.stringify(data, null, 2) + "\n", { mode: 0o600 });
  await chmod(path, 0o600);
}
export function outsideRepo(path) {
  const repo = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
  const target = resolve(path);
  if (target === repo || target.startsWith(repo + "/"))
    throw Error(
      "Private Migrationsdateien müssen außerhalb des Git-Repositorys liegen.",
    );
  return target;
}
async function main() {
  const [journalPath, outPath, mappingPath, recipesPath] =
    process.argv.slice(2);
  if (!journalPath || !outPath)
    throw Error(
      "Aufruf: node scripts/audit-export.mjs JOURNAL_JSON AUSGABEORDNER [BENUTZER_MAPPING_JSON] [REZEPTE_JSON]",
    );
  const raw = await readFile(journalPath),
    mapping = mappingPath
      ? JSON.parse(await readFile(mappingPath, "utf8"))
      : {};
  const normalized = normalizeJournal(JSON.parse(raw), mapping);
  const recipes = recipesPath
    ? normalizeRecipes(JSON.parse(await readFile(recipesPath, "utf8")))
    : { recipes: [], issues: [{ code: "recipes_export_missing" }] };
  const dir = outsideRepo(outPath);
  const report = {
    journal_entries: normalized.entries.length,
    image_references: normalized.photos.length,
    recipes: recipes.recipes.length,
    journal_sha256: digest(raw),
    authors: normalized.authors,
    reused_object_paths: normalized.reused_object_paths,
    issues: [...normalized.issues, ...recipes.issues],
  };
  await privateWrite(resolve(dir, "prepared.json"), {
    ...normalized,
    journal_sha256: report.journal_sha256,
    recipes: recipes.recipes,
    issues: report.issues,
  });
  await privateWrite(resolve(dir, "audit-report.json"), report);
  console.log(
    JSON.stringify({
      entries: report.journal_entries,
      images: report.image_references,
      recipes: report.recipes,
      issues: report.issues.length,
      out: dir,
    }),
  );
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
)
  main().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
