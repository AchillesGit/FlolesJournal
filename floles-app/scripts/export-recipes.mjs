import { neon } from "@neondatabase/serverless";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  privateWrite,
  outsideRepo,
  digest,
  normalizeRecipes,
} from "./audit-export.mjs";
try {
  const url = process.env.NEON_DATABASE_URL;
  if (!url)
    throw Error(
      "NEON_DATABASE_URL fehlt. Den rotierten Zugang nur über die lokale Umgebung bereitstellen.",
    );
  const dest = outsideRepo(process.argv[2] || "");
  if (!process.argv[2]) throw Error("Ausgabedatei fehlt.");
  const parsed = new URL(url);
  if (!parsed.hostname.endsWith(".neon.tech"))
    throw Error("Kein Neon-Hostname. Datenquelle zuerst prüfen.");
  // One SELECT statement gives Recipe and Ingredient a single consistent snapshot.
  const sql = neon(url);
  const [result] = await sql.transaction(
    [
      sql`select coalesce(jsonb_agg(to_jsonb(r) || jsonb_build_object('ingredients',(select coalesce(jsonb_agg(to_jsonb(i) order by i.id),'[]'::jsonb) from "Ingredient" i where i."recipeId"=r.id)) order by r.id),'[]'::jsonb) as recipes from "Recipe" r`,
    ],
    { isolationLevel: "RepeatableRead", readOnly: true },
  );
  const recipes = result[0].recipes;
  const normalized = normalizeRecipes({ recipes });
  if (normalized.issues.length)
    throw Error(
      "Exportdaten enthalten ungültige Datensätze. Kein Import freigegeben.",
    );
  const data = {
    version: 1,
    source: "Neon floles-recipes",
    exported_at: new Date().toISOString(),
    recipes,
  };
  await privateWrite(dest, data);
  const checksum = digest(await readFile(dest));
  await privateWrite(dest + ".checksum.json", {
    sha256: checksum,
    recipes: recipes.length,
    ingredients: recipes.reduce((sum, r) => sum + r.ingredients.length, 0),
  });
  console.log(
    JSON.stringify({
      recipes: recipes.length,
      out: resolve(dest),
      sha256: checksum,
    }),
  );
} catch (error) {
  // Provider errors can contain connection details. Never echo the raw error.
  console.error(
    error instanceof Error &&
      /^(NEON_DATABASE_URL|Ausgabedatei|Kein Neon|Exportdaten|Private Migrationsdateien)/.test(
        error.message,
      )
      ? error.message
      : "Neon-Export fehlgeschlagen. Zugang, Netzwerkfreigabe und Tabellen prüfen. Es wurden keine Quelldaten verändert.",
  );
  process.exitCode = 1;
}
