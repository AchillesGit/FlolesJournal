import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const base =
  process.env.TEST_PRODUCTION_URL || "http://127.0.0.1:4302/FlolesJournal/";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  headless: true,
  args: ["--no-sandbox"],
});
const context = await browser.newContext();
const page = await context.newPage();
page.setDefaultTimeout(10000);
const id = "10000000-0000-4000-8000-000000000002",
  now = new Date().toISOString();
const user = {
  id,
  aud: "authenticated",
  role: "authenticated",
  email: "invitation-test@example.invalid",
  email_confirmed_at: now,
  confirmed_at: now,
  invited_at: now,
  created_at: now,
  updated_at: now,
  app_metadata: { provider: "email", providers: ["email"] },
  user_metadata: {},
};
const token =
  [
    { alg: "HS256", typ: "JWT" },
    {
      sub: id,
      aud: "authenticated",
      role: "authenticated",
      exp: Math.floor(Date.now() / 1000) + 3600,
      iat: Math.floor(Date.now() / 1000),
    },
  ]
    .map((v) => Buffer.from(JSON.stringify(v)).toString("base64url"))
    .join(".") + ".test-only";
await context.addInitScript(id => localStorage.setItem(`die-floles-push-intro-v1:${id}`, 'seen'), id);
let passwordUpdated = false;
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.route(
  "https://htziqaxhhlcihknmjxzo.supabase.co/**",
  async (route) => {
    const req = route.request(),
      url = new URL(req.url());
    let body;
    if (url.pathname === "/auth/v1/user") {
      if (req.method() === "PUT") {
        assert.equal(req.postDataJSON().password, "Test-only-Password-123!");
        passwordUpdated = true;
      }
      body = user;
    } else if (url.pathname === "/rest/v1/floles_members")
      body = [{ user_id: id, display_name: "Test", slot: 2 }];
    else if (
      ["/rest/v1/floles_entries", "/rest/v1/floles_recipes", "/rest/v1/floles_occasions", "/rest/v1/floles_push_subscriptions"].includes(
        url.pathname,
      )
    )
      body = [];
    else throw Error("Unexpected mocked Auth request path: " + url.pathname);
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  },
);
try {
  await page.goto(
    base +
      "#access_token=" +
      token +
      "&refresh_token=test-only&expires_in=3600&token_type=bearer&type=invite",
  );
  await page.getByRole("heading", { name: "Willkommen bei Die Floles" }).waitFor();
  await page.getByText(user.email, { exact: true }).waitFor();
  await page
    .getByLabel("Neues Passwort", { exact: true })
    .fill("Test-only-Password-123!");
  await page
    .getByLabel("Passwort wiederholen", { exact: true })
    .fill("Different-test-only-password!");
  await page.getByRole("button", { name: "Passwort speichern" }).click();
  await page
    .getByRole("alert")
    .getByText("Die Passwörter stimmen nicht überein.")
    .waitFor();
  assert.equal(passwordUpdated, false);
  await page
    .getByLabel("Passwort wiederholen", { exact: true })
    .fill("Test-only-Password-123!");
  await page.getByRole("button", { name: "Passwort speichern" }).click();
  await page.getByRole("heading", { name: "Das Journal" }).waitFor();
  assert.equal(passwordUpdated, true);
  assert.equal(new URL(page.url()).hash, "#/");
  assert.deepEqual(errors, []);
  console.log(
    "Einladungslink: SDK-Callback, Kontozuordnung, Passwortbestätigung und Übergang in die App mit gemocktem Backend bestanden. Keine echte Einladung versendet.",
  );
} finally {
  await browser.close();
}
