import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const base = process.env.TEST_PRODUCTION_URL || 'http://127.0.0.1:4303/';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] });
const userId = '10000000-0000-4000-8000-000000000001';
const user = { id: userId, aud: 'authenticated', role: 'authenticated', email: 'scroll@example.invalid', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
const token = [{ alg: 'HS256', typ: 'JWT' }, { sub: userId, aud: 'authenticated', role: 'authenticated', exp: Math.floor(Date.now()/1000)+3600 }].map(x => Buffer.from(JSON.stringify(x)).toString('base64url')).join('.')+'.test';
const entries = Array.from({ length: 60 }, (_, i) => ({ id: 'entry-'+i, title: 'Erinnerung '+i, entry_date: new Date(Date.UTC(2026, 11, 25-i)).toISOString().slice(0, 10), body: 'Unsere Geschichte. '.repeat(500), updated_at: new Date().toISOString(), modified_by: userId }));
const recipes = Array.from({ length: 60 }, (_, i) => ({ id: 'recipe-'+i, title: 'Rezept '+String(i).padStart(2, '0'), ingredients: [{name:'Mehl',amountWithUnit:'100 g'}], steps: ['Kochen'], portions: 2, kcal: 400, icon: i%24, tags: ['Schnell'], created_at: new Date().toISOString() }));

try {
  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 1100 }]) {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await context.addInitScript(({ user, token }) => {
      localStorage.setItem('floles-auth-v1', JSON.stringify({ access_token: token, refresh_token: 'test', expires_at: Math.floor(Date.now()/1000)+3600, expires_in:3600, token_type:'bearer', user }));
      localStorage.setItem(`die-floles-push-intro-v1:${user.id}`, 'seen');
    }, { user, token });
    await page.route('https://htziqaxhhlcihknmjxzo.supabase.co/**', async route => {
      const url = new URL(route.request().url());
      const path = url.pathname;
      const bodies = {
        '/auth/v1/user': user,
        '/rest/v1/floles_members': [{ user_id: userId, display_name: 'Test', slot: 1 }],
        '/rest/v1/floles_occasions': [],
        '/rest/v1/floles_entries': url.searchParams.has('id') ? [] : entries,
        '/rest/v1/floles_recipes': url.searchParams.has('id') ? [] : recipes,
        '/rest/v1/floles_entry_images': [],
        '/rest/v1/floles_push_subscriptions': [],
      };
      assert.ok(path in bodies, 'Unexpected request: '+path);
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(bodies[path]) });
    });
    await page.goto(base+'#/journal');
    await page.getByRole('heading', { name: 'Das Journal', exact: true }).waitFor();
    const journal = page.locator('.section-pane').nth(0);
    const recipePane = page.locator('.section-pane').nth(1);
    const saved = {};
    for (const [section, label, selector, pane, backLabel] of [
      ['journal', 'Journal', '.entry-card', journal, 'Zum Journal'],
      ['rezepte', 'Rezepte', '.recipe-card', recipePane, 'Zu den Rezepten'],
    ]) {
      await page.getByRole('link', { name: label, exact: true }).click();
      await page.locator(selector).first().waitFor();
      for (const back of ['link', 'browser', 'app-bar']) {
        const card = page.locator(selector).nth(35);
        await card.scrollIntoViewIfNeeded();
        const offset = await pane.evaluate(el => el.scrollTop);
        assert.ok(offset > 500, 'Test must start well down the list');
        await page.mouse.move(5, 5);
        const cardY = (await card.boundingBox()).y;
        await card.click();
        await page.locator(section === 'journal' ? '.entry-detail h1' : '.recipe-detail h1').waitFor();
        assert.equal(await page.evaluate(() => window.scrollY), 0, 'Details open at the top');
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        if (back === 'browser') await page.goBack();
        else await page.getByRole('link', { name: back === 'app-bar' ? label : backLabel, exact: true }).click();
        await page.locator(selector).first().waitFor();
        await page.waitForFunction(({ section, offset }) => {
          const pane = document.querySelectorAll('.section-pane')[section === 'journal' ? 0 : 1];
          return pane && Math.abs(pane.scrollTop-offset) <= 1;
        }, { section, offset });
        // A desktop pointer can hover the returning card and apply its -3px hover transform.
        await page.mouse.move(5, 5);
        await page.waitForFunction(({ selector, cardY }) => Math.abs(document.querySelectorAll(selector)[35].getBoundingClientRect().y-cardY) <= 1, { selector, cardY });
        saved[section] = offset;
      }
    }
    // Both offsets must survive even after the pager was removed for another section's detail.
    await page.getByRole('link', { name: 'Journal', exact: true }).click();
    assert.ok(Math.abs(await journal.evaluate(el => el.scrollTop)-saved.journal) <= 1);
    assert.ok(Math.abs(await recipePane.evaluate(el => el.scrollTop)-saved.rezepte) <= 1);
    assert.deepEqual(errors, []);
    await context.close();
  }
  console.log('Scroll restoration: Journal and recipes retain their positions via detail links, browser Back and app bar on mobile and desktop.');
} finally {
  await browser.close();
}
