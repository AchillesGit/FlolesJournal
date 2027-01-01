import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const base = process.env.TEST_PRODUCTION_URL || 'http://127.0.0.1:4302/FlolesJournal/';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] });
const id = '10000000-0000-4000-8000-000000000001';
const entry = { id: '20000000-0000-4000-8000-000000000001', title: 'Push-Testtag', entry_date: '2026-01-01', body: 'Test', modified_by: id, updated_at: new Date().toISOString() };
const user = { id, aud: 'authenticated', role: 'authenticated', email: 'test@example.invalid', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
const token = [{ alg: 'HS256', typ: 'JWT' }, { sub: id, aud: 'authenticated', role: 'authenticated', exp: Math.floor(Date.now()/1000)+3600 }]
  .map(v => Buffer.from(JSON.stringify(v)).toString('base64url')).join('.')+'.test';
let saved = null, deleted = false;
const errors = [];
async function setup(context) {
  await context.addInitScript(({ user, token }) => {
    localStorage.setItem('floles-auth-v1', JSON.stringify({ access_token: token, refresh_token: 'test', expires_at: Math.floor(Date.now()/1000)+3600, expires_in: 3600, token_type: 'bearer', user }));
  }, { user, token });
  await context.route('https://htziqaxhhlcihknmjxzo.supabase.co/**', async route => {
    const req = route.request(), path = new URL(req.url()).pathname;
    let body;
    if (path === '/auth/v1/user') body = user;
    else if (path === '/rest/v1/floles_members') body = [{ user_id: id, display_name: 'Test', slot: 1 }];
    else if (path === '/rest/v1/floles_occasions') body = [];
    else if (path === '/rest/v1/floles_entries') body = new URL(req.url()).searchParams.get('id') ? [] : [entry];
    else if (['/rest/v1/floles_recipes', '/rest/v1/floles_entry_images'].includes(path)) body = [];
    else if (path === '/functions/v1/floles-push') body = { publicKey: Buffer.alloc(65, 1).toString('base64url') };
    else if (path === '/rest/v1/floles_push_subscriptions') {
      if (req.method() === 'POST') { saved = req.postDataJSON(); body = null; }
      else if (req.method() === 'DELETE') { deleted = true; body = null; }
      else body = saved ? [{ id: 'subscription' }] : [];
    } else throw Error('Unexpected mocked path: '+path);
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
}
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await setup(context);
  await context.addInitScript(() => {
    let subscription = null;
    const reg = { pushManager: {
      getSubscription: async () => subscription,
      subscribe: async () => (subscription = { endpoint: 'https://web.push.apple.com/test',
        toJSON: () => ({ keys: { p256dh: 'a'.repeat(87), auth: 'a'.repeat(22) } }),
        unsubscribe: async () => { subscription = null; return true; } }),
    } };
    // Browser integration test mocks OS permission and provider registration only.
    window.__pushPermissionRequests = 0;
    let permission = 'default';
    Object.defineProperty(Notification, 'permission', { get: () => permission });
    Object.defineProperty(Notification, 'requestPermission', { value: async () => { window.__pushPermissionRequests++; permission = 'granted'; return permission; } });
    Object.defineProperty(navigator.serviceWorker, 'register', { value: async () => reg });
    Object.defineProperty(navigator.serviceWorker, 'getRegistration', { value: async () => reg });
    Object.defineProperty(navigator.serviceWorker, 'ready', { value: Promise.resolve(reg) });
  });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(base+'#/journal/'+entry.id);
  await page.getByRole('heading', { name: entry.title, exact: true }).waitFor({ timeout: 10000 }).catch(async error => {
    console.log('Mocked push UI state:', await page.locator('body').innerText(), errors);
    throw error;
  });
  await page.getByRole('heading', { name: 'Möchtest du Mitteilungen erhalten?' }).waitFor();
  assert.equal(await page.evaluate(() => window.__pushPermissionRequests), 0);
  await page.getByRole('button', { name: 'Später', exact: true }).click();
  await page.reload();
  await page.getByRole('heading', { name: entry.title, exact: true }).waitFor();
  assert.equal(await page.getByRole('dialog').count(), 0);
  await page.getByRole('link', { name: 'Einstellungen', exact: true }).click();
  await page.getByText('Mitteilungen', { exact: true }).click();
  await page.getByRole('button', { name: 'Mitteilungen aktivieren', exact: true }).click();
  await page.getByText('Mitteilungen sind auf diesem Gerät aktiviert.', { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => window.__pushPermissionRequests), 1);
  assert.equal(saved.user_id, id);
  assert.equal(saved.endpoint, 'https://web.push.apple.com/test');
  await page.getByRole('button', { name: 'Mitteilungen deaktivieren', exact: true }).click();
  await page.getByText('Mitteilungen sind auf diesem Gerät deaktiviert.', { exact: true }).waitFor();
  assert.equal(deleted, true);
  await page.evaluate(id => localStorage.removeItem(`die-floles-push-intro-v1:${id}`), id);
  await page.reload();
  await page.getByRole('button', { name: 'Mitteilungen erlauben', exact: true }).click();
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => window.__pushPermissionRequests), 1);
  // Receiving a click on an existing window refreshes data and selects its detail route.
  await page.evaluate(route => navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data: { type: 'floles-open', route } })), '/journal/'+entry.id);
  await page.getByRole('heading', { name: entry.title, exact: true }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await page.screenshot({ path: 'artifacts/push-settings-iphone.png', fullPage: true });
  await context.close();
  const ios = await browser.newContext({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1', viewport: { width: 390, height: 844 } });
  await setup(ios);
  const iphone = await ios.newPage();
  await iphone.goto(base);
  await iphone.getByRole('link', { name: 'Einstellungen', exact: true }).click();
  await iphone.getByText('Mitteilungen', { exact: true }).click();
  await iphone.getByText(/Auf dem iPhone: In Safari/).waitFor();
  assert.equal(await iphone.getByRole('button', { name: 'Mitteilungen aktivieren', exact: true }).count(), 0);
  assert.deepEqual(errors, []);
  console.log('Push UI: enable/disable, stored owner, detail link, refresh and iPhone installation guidance passed. No real push sent.');
} finally { await browser.close(); }
