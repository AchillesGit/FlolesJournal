import { readFile } from "node:fs/promises";
const config = JSON.parse(
  await readFile(
    new URL("../public-client-config.json", import.meta.url),
    "utf8",
  ),
);
const url = process.env.VITE_SUPABASE_URL || config.url,
  key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || config.publishableKey;
let validKey = key?.startsWith("sb_publishable_");
if (key?.startsWith("eyJ")) {
  try {
    validKey =
      JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString())
        .role === "anon";
  } catch {
    validKey = false;
  }
}
if (url !== "https://htziqaxhhlcihknmjxzo.supabase.co" || !validKey) {
  console.error(
    "Build gestoppt: Zielprojekt und öffentlicher Publishable-/Anon-Key müssen korrekt gesetzt sein. Keine Secret-/Service-Role-Schlüssel verwenden.",
  );
  process.exitCode = 1;
} else console.log("Öffentliche Supabase-Konfiguration geprüft.");
