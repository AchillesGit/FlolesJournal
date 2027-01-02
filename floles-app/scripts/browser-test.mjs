import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const base = process.env.TEST_BASE_URL || "http://127.0.0.1:4301/";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  headless: true,
  args: ["--no-sandbox"],
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 1100 },
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await mkdir("artifacts", { recursive: true });
try {
  await page.goto(base);
  await page.getByRole("button", { name: "Demo ansehen" }).click();
  await page.getByRole("heading", { name: "Das Journal" }).waitFor();
  await page.screenshot({
    path: "artifacts/start-desktop.png",
    fullPage: true,
  });
  await page.getByRole('button', { name: 'Journalaktionen', exact: true }).click();
  await page
    .getByRole("button", { name: "Neuer Eintrag", exact: true })
    .click();
  await page.getByLabel("Titel", { exact: true }).fill("Unser Testtag");
  await page.getByLabel("Datum", { exact: true }).fill("2026-03-01");
  await page
    .getByLabel("Unsere Geschichte")
    .fill("Eine Erinnerung mit\nmehreren Zeilen.");
  await page.getByRole("button", { name: "Erinnerung speichern" }).click();
  await page
    .getByRole("heading", { name: "Unser Testtag", exact: true })
    .waitFor();
  await page.getByRole("button", { name: "Eintragsaktionen", exact: true }).click();
  await page.getByRole("button", { name: "Bearbeiten", exact: true }).click();
  await page
    .getByLabel("Titel", { exact: true })
    .fill("Unser geänderter Testtag");
  await page
    .getByLabel("Bilder hinzufügen", { exact: true })
    .setInputFiles(["public/icon-512.png", "public/icon-192.png"]);
  await page.getByRole("button", { name: "Erinnerung speichern" }).click();
  await page
    .getByRole("heading", { name: "Unser geänderter Testtag" })
    .waitFor();
  // Editor tiles: undo a removal, then replace the first picture.
  await page.getByText("Bild 1 von 2").waitFor();
  const firstUrl = await page.locator('.photo-button [data-offset="0"] img').getAttribute("src");
  await page.getByRole("button", { name: "Eintragsaktionen", exact: true }).click();
  await page.getByRole("button", { name: "Bearbeiten", exact: true }).click();
  await page.getByRole("button", { name: "Bild 1 entfernen" }).click();
  await page.getByRole("button", { name: "Bild 1 behalten" }).click();
  await page.getByRole("button", { name: "Bild 1 entfernen" }).click();
  await page.getByLabel("Bilder hinzufügen", { exact: true })
    .setInputFiles(["public/icon-192.png", "public/icon-512.png"]);
  await page.getByRole("button", { name: "Bild 4 entfernen" }).click();
  assert.equal(await page.locator(".photo-tile").count(), 3);
  await page.getByRole("button", { name: "Erinnerung speichern" }).click();
  await page.locator("dialog").waitFor({ state: "detached" });
  await page.getByText("Bild 1 von 2").waitFor();
  await page.waitForFunction((url) => {
    const src = document.querySelector('.photo-button [data-offset="0"] img')?.getAttribute("src");
    return src && src !== url;
  }, firstUrl);
  await page.getByRole("button", { name: "Bild 1 vergrößern" }).click();
  await page.getByRole("dialog").getByRole("img").waitFor();
  assert.equal(await page.evaluate(() => {
    const event = new Event('gesturestart', { bubbles: true, cancelable: true });
    document.querySelector('.lightbox').dispatchEvent(event);
    return event.defaultPrevented;
  }), false);
  await page.getByRole("button", { name: "Schließen", exact: true }).click();
  const displayed = page.locator('.photo-button [data-offset="0"] img');
  const original = await displayed.getAttribute("src");
  const box = await page.locator(".photo-button").boundingBox();
  await page.mouse.move(box.x + box.width * .8, box.y + 100);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * .2, box.y + 100, { steps: 10 });
  await page.mouse.up();
  await page.getByText("Bild 2 von 2").waitFor();
  assert.notEqual(await displayed.getAttribute("src"), original);
  assert.equal(await page.getByText("Bild 2 löschen").count(), 0);
  await page.getByRole("button", { name: "Eintragsaktionen" }).click();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Bild 2 löschen" }).click();
  await page.locator(".photo-count").waitFor({ state: "detached" });
  assert.equal(await displayed.getAttribute("src"), original);
  await page.getByRole("button", { name: "Eintragsaktionen" }).click();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Bild 1 löschen" }).click();
  await page.locator(".gallery").waitFor({ state: "detached" });
  await page.getByRole("link", { name: "Journal", exact: true }).click();
  await page.getByRole('button', { name: 'Journalaktionen', exact: true }).click();
  await page
    .getByRole("textbox", { name: "Journal durchsuchen" })
    .fill("Testtag");
  await page.getByRole('button', { name: 'Ergebnisse anzeigen', exact: true }).click();
  assert.equal(await page.locator(".entry-card").count(), 1);
  await page.getByRole("link", { name: /Unser geänderter Testtag/ }).click();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Eintragsaktionen", exact: true }).click();
  await page.getByRole("button", { name: "Eintrag löschen", exact: true }).click();
  await page
    .getByRole("heading", { name: "Das Journal", exact: true })
    .waitFor();
  await page.getByRole("link", { name: "Rezepte", exact: true }).click();
  await page.getByRole('button', { name: 'Rezeptaktionen', exact: true }).click();
  await page.getByRole("button", { name: "Neues Rezept", exact: true }).click();
  assert.equal(await page.locator('.icon-picker button').count(), 24);
  await page.getByRole('button', { name: 'Food-Icon 24: 🍪', exact: true }).click();
  await page.getByLabel("Titel", { exact: true }).fill("Apfelsalat");
  await page.getByLabel("kcal im gesamten Rezept").fill("600");
  await page.getByRole("textbox", { name: "Menge Zutat 1" }).fill("200 g");
  await page.getByRole("textbox", { name: "Name Zutat 1" }).fill("Apfel");
  await page
    .getByRole("textbox", { name: "Schritt 1" })
    .fill("Alles schneiden.");
  await page.getByRole("button", { name: "Rezept speichern" }).click();
  await page
    .getByRole("heading", { name: "Apfelsalat", exact: true })
    .waitFor();
  await page.getByText("300 kcal pro Portion", { exact: false }).waitFor();
  assert.equal(await page.locator('.big-food').innerText(), '🍪');
  assert.equal(await page.getByText('UNSER LIEBLINGSREZEPT', { exact: true }).count(), 0);
  assert.equal(await page.getByText(/Freitextmengen/).count(), 0);
  await page.getByRole("button", { name: "Mehr Portionen" }).click();
  assert.ok(await page.getByText("300 g", { exact: true }).isVisible());
  await page.getByRole("button", { name: "Rezeptaktionen", exact: true }).click();
  await page.getByRole("button", { name: "Bearbeiten", exact: true }).click();
  await page.getByLabel("Titel", { exact: true }).fill("Apfelsalat mit Zimt");
  // Sections: add, move between them, remove a heading without losing ingredients.
  await page.getByRole("button", { name: "Zutat hinzufügen", exact: true }).click();
  await page.getByRole("textbox", { name: "Name Zutat 2" }).fill("Joghurt");
  await page.getByRole("button", { name: "Sektion hinzufügen" }).click();
  const sectionName = page.getByRole("textbox", { name: "Name Sektion 2" });
  assert.ok(await sectionName.evaluate((e) => e === document.activeElement));
  await sectionName.fill("Für die Soße");
  await page.getByRole("combobox", { name: "Zutat 2 verschieben" }).selectOption({ label: "Für die Soße" });
  assert.equal(await page.locator(".ingredient-row").count(), 2);
  await page.getByRole("button", { name: "Sektion hinzufügen" }).click();
  await page.getByRole("textbox", { name: "Name Sektion 3" }).fill("Topping");
  await page.getByRole("textbox", { name: "Name Zutat 3" }).fill("Zimt");
  await page.getByRole("button", { name: /Überschrift Topping entfernen/ }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator(".ingredient-section").first().scrollIntoViewIfNeeded();
  await page.screenshot({ path: "artifacts/sections-editor-mobile.png" });
  assert.ok(await page.locator("dialog").evaluate((e) => e.scrollWidth <= e.clientWidth));
  await page.getByRole("button", { name: "Rezept speichern" }).click();
  await page.getByRole("heading", { name: "Apfelsalat mit Zimt" }).waitFor();
  assert.deepEqual(await page.locator(".ingredients h3").allTextContents(), ["Für die Soße"]);
  assert.deepEqual(await page.locator(".ingredients ul").evaluateAll((uls) =>
    uls.map((ul) => [...ul.querySelectorAll("span")].map((e) => e.textContent))), [["Apfel"], ["Joghurt", "Zimt"]]);
  await page.screenshot({ path: "artifacts/sections-detail-mobile.png", fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.getByRole("link", { name: "Rezepte", exact: true }).click();
  await page.locator('.recipe-group > h2').first().waitFor();
  assert.deepEqual(await page.locator('.recipe-group > h2').allTextContents(), ['A', 'Z']);
  await page.getByRole('button', { name: 'Rezeptaktionen', exact: true }).click();
  assert.equal(await page.getByRole('dialog').getByRole('searchbox').count(), 0);
  await page.getByRole('button', { name: 'Ergebnisse anzeigen', exact: true }).click();
  await page.getByRole('searchbox', { name: 'Rezepte durchsuchen' }).fill('Apfel');
  assert.deepEqual(await page.locator('.recipe-group > h2').allTextContents(), ['A']);
  assert.equal(await page.locator(".recipe-card").count(), 1);
  await page.getByRole("link", { name: /Apfelsalat mit Zimt/ }).click();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Rezeptaktionen", exact: true }).click();
  await page.getByRole("button", { name: "Rezept löschen", exact: true }).click();
  await page
    .getByRole("heading", { name: "Lieblingsrezepte", exact: true })
    .waitFor();
  // Actual browser image compression, dimensions and format; unreadable files fail explicitly.
  // The second run imitates Safari, whose canvas returns PNG when asked for WebP.
  for (const safari of [false, true]) {
  const imageResult = await page.evaluate(async (safari) => {
    if (safari) {
      const toBlob = HTMLCanvasElement.prototype.toBlob;
      HTMLCanvasElement.prototype.toBlob = function (done, type, quality) {
        toBlob.call(this, done, type === "image/webp" ? "image/png" : type, quality);
      };
    }
    const { compressImage, thumbnailImage } = await import("/src/images.ts");
    const c = document.createElement("canvas");
    c.width = 2400;
    c.height = 1800;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#edb9ad";
    ctx.fillRect(0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, "image/png"));
    const compressed = await compressImage(
      new File([blob], "test.png", { type: "image/png" }),
    );
    let unsupported = false;
    try {
      await compressImage(new File(["x"], "test.heic", { type: "image/heic" }));
    } catch {
      unsupported = true;
    }
    const noise = ctx.createImageData(640, 480);
    for (let i = 0; i < noise.data.length; i += 4) {
      noise.data[i] = Math.random() * 256; noise.data[i+1] = Math.random() * 256;
      noise.data[i+2] = Math.random() * 256; noise.data[i+3] = 255;
    }
    c.width = 640; c.height = 480; ctx.putImageData(noise, 0, 0);
    const noisy = await new Promise(r => c.toBlob(r, 'image/png'));
    const thumb = await thumbnailImage(noisy);
    const thumbBitmap = await createImageBitmap(thumb);
    const thumbWidth = thumbBitmap.width; thumbBitmap.close();
    return {
      thumbBytes: thumb.size, thumbWidth, thumbType: thumb.type,
      width: compressed.width,
      height: compressed.height,
      type: compressed.blob.type,
      bytes: compressed.blob.size,
      unsupported,
    };
  }, safari);
  assert.equal(imageResult.width, 1600);
  assert.equal(imageResult.height, 1200);
  assert.equal(imageResult.type, "image/webp");
  assert.ok(imageResult.bytes <= 350 * 1024);
  assert.ok(imageResult.unsupported);
  assert.ok(imageResult.thumbBytes <= 32768);
  assert.ok(imageResult.thumbWidth <= 320);
  assert.equal(imageResult.thumbType, 'image/webp');
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("link", { name: "Die Floles · Journal" }).click();
  if (await page.getByRole("button", { name: "Hinweis schließen" }).count())
    await page.getByRole("button", { name: "Hinweis schließen" }).click();
  await page.screenshot({ path: "artifacts/start-iphone.png", fullPage: true });
  // Continue without a reload to validate the mobile forms.
  await page.getByRole("link", { name: "Rezepte", exact: true }).click();
  await page.getByRole('button', { name: 'Rezeptaktionen', exact: true }).click();
  await page.getByRole("button", { name: "Neues Rezept", exact: true }).click();
  assert.equal(
    await page
      .locator("dialog")
      .evaluate((el) => el.scrollWidth > el.clientWidth),
    false,
  );
  await page.screenshot({
    path: "artifacts/rezept-form-iphone.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Abbrechen", exact: true }).click();
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  assert.deepEqual(errors, []);
  console.log(
    "Browser: Journal-/Rezept-CRUD, Suche, Portionen, Bildkompression und mobile Layouts bestanden.",
  );
} finally {
  await browser.close();
}
