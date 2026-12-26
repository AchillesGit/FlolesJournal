import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const base =
  process.env.TEST_PRODUCTION_URL || "http://127.0.0.1:4302/FlolesJournal/";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  headless: true,
  args: ["--no-sandbox"],
});
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
try {
  const response = await page.goto(base + "#/journal");
  assert.equal(response.status(), 200);
  await page.getByRole("button", { name: "Anmelden", exact: true }).waitFor();
  assert.equal(await page.title(), "Die Floles");
  const manifest = await page.evaluate(
    async () =>
      await (
        await fetch(document.querySelector("link[rel=manifest]").href)
      ).json(),
  );
  assert.equal(manifest.name, "Die Floles");
  assert.equal(manifest.display, "standalone");
  for (const icon of manifest.icons) {
    assert.equal(
      (await context.request.get(new URL(icon.src, base).href)).status(),
      200,
    );
  }
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller)
      await new Promise((r) =>
        navigator.serviceWorker.addEventListener("controllerchange", r, {
          once: true,
        }),
      );
  });
  const scope = await page.evaluate(
    async () => (await navigator.serviceWorker.getRegistration()).scope,
  );
  assert.equal(scope, base);
  assert.deepEqual(await page.evaluate(() => caches.keys()), []);
  await page.reload();
  await page.getByRole("button", { name: "Anmelden", exact: true }).waitFor();
  await page.screenshot({ path: "artifacts/login-iphone.png", fullPage: true });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  await context.setOffline(true);
  await page.reload();
  await page
    .getByRole("heading", { name: "Ein kleiner Moment ohne Netz." })
    .waitFor();
  assert.deepEqual(await page.evaluate(() => caches.keys()), []);
  assert.deepEqual(errors, []);
  console.log(
    "PWA: Pages-Unterpfad, Hash-Neuladen, Floles-Manifest/Icons, Worker-Scope, Offline-Hinweis und leere Caches bestanden.",
  );
} finally {
  await browser.close();
}
