import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';
import { expect, test, vi } from 'vitest';

async function worker({ member = true, user = true, jobs = [] as any[], send = vi.fn(async () => ({ statusCode: 201 })) } = {}) {
  const source = await readFile(new URL('../supabase/functions/floles-push/index.ts', import.meta.url), 'utf8');
  const config = { dispatchToken: 'server-only-token', vapid: { publicKey: 'public', privateKey: 'private' } };
  const rpc = vi.fn(async (name: string) => ({ data: name === 'floles_push_configuration' ? config : name === 'floles_claim_push' ? jobs : null, error: null }));
  const db = { rpc, auth: { getUser: vi.fn(async () => ({ data: { user: user ? { id: 'alice' } : null }, error: null })) },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: member ? { user_id: 'alice' } : null, error: null }) }) }) }) };
  let handler!: (req: Request) => Promise<Response>;
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, {
    exports: {}, Response, URL, Deno: { env: { get: () => 'server-env' }, serve: (fn: typeof handler) => { handler = fn; } },
    require: (name: string) => name === '@supabase/supabase-js' ? { createClient: () => db } :
      { default: { setVapidDetails: vi.fn(), sendNotification: send, generateVAPIDKeys: vi.fn() } },
  });
  return { handler, rpc, send };
}
const request = (headers = {}, body = { action: 'public-key' }) => new Request('https://example.com', {
  method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body),
});
test('public key endpoint validates JWT and membership and never returns server secrets', async () => {
  const { handler, rpc } = await worker();
  expect((await handler(request())).status).toBe(401);
  expect((await handler(request({ 'x-floles-dispatch': 'wrong' }))).status).toBe(401);
  const rejected = await worker({ member: false });
  expect((await rejected.handler(request({ authorization: 'Bearer user-token' }))).status).toBe(403);
  const invalid = await worker({ user: false });
  expect((await invalid.handler(request({ authorization: 'Bearer invalid' }))).status).toBe(401);
  const response = await handler(request({ authorization: 'Bearer user-token' }));
  expect(await response.json()).toEqual({ publicKey: 'public' });
  expect(rpc.mock.calls.some(c => c[0] === 'floles_claim_push')).toBe(false);
});
test('dispatcher sends only to approved push hosts, acknowledges success, expires invalid subscriptions, retries outages', async () => {
  const jobs = ['https://web.push.apple.com/a', 'https://fcm.googleapis.com/b', 'https://updates.push.services.mozilla.com/c',
    'https://127.0.0.1/private', 'https://push.apple.com.evil.example/a', 'https://user:pass@web.push.apple.com/a',
    'https://web.push.apple.com:444/a'].map((endpoint, index) => ({ id: String(index), lease: 'lease',
      payload: { title: 'Update', route: '/journal/123' }, subscription: { endpoint, keys: {} } }));
  const send = vi.fn().mockResolvedValueOnce({ statusCode: 201 })
    .mockRejectedValueOnce({ statusCode: 410 }).mockRejectedValueOnce(new Error('Network failed'));
  const { handler, rpc } = await worker({ jobs, send });
  const response = await handler(request({ 'x-floles-dispatch': 'server-only-token' }));
  expect(await response.json()).toEqual({ processed: 7, sent: 1 });
  expect(send).toHaveBeenCalledTimes(3);
  const finishes = rpc.mock.calls.filter(c => c[0] === 'floles_finish_push') as any[];
  expect(finishes.map(c => c[1].status).sort()).toEqual([201, 400, 400, 400, 400, 410, 503]);
});

test('service worker shows push and opens the exact article within the GitHub Pages base path', async () => {
  const source = await readFile(new URL('../public/sw.js', import.meta.url), 'utf8');
  const handlers: Record<string, (event: any) => void> = {};
  const showNotification = vi.fn(), openWindow = vi.fn();
  const client = { url: 'https://achillesgit.github.io/FlolesJournal/#/', navigate: vi.fn(), focus: vi.fn(), postMessage: vi.fn() };
  const self = { registration: { scope: 'https://achillesgit.github.io/FlolesJournal/', showNotification },
    clients: { matchAll: async () => [client], openWindow },
    addEventListener: (name: string, handler: any) => { handlers[name] = handler; } };
  vm.runInNewContext(source, { self, URL });
  let done: Promise<any> = Promise.resolve();
  const route = '/rezepte/20000000-0000-4000-8000-000000000001';
  handlers.push({ data: { json: () => ({ title: 'Bob hat ein Rezept erstellt', body: 'Soup', route }) }, waitUntil: (p: Promise<any>) => { done = p; } });
  await done;
  expect(showNotification.mock.calls[0][1].data.route).toBe(route);
  handlers.notificationclick({ notification: { close: vi.fn(), data: { route } }, waitUntil: (p: Promise<any>) => { done = p; } });
  await done;
  expect(client.navigate).toHaveBeenCalledWith('https://achillesgit.github.io/FlolesJournal/#' + route);
  expect(client.focus).toHaveBeenCalled();
  expect(openWindow).not.toHaveBeenCalled();
  handlers.push({ data: { json: () => ({ route: 'https://evil.example' }) }, waitUntil: (p: Promise<any>) => { done = p; } });
  await done;
  expect(showNotification.mock.calls[1][1].data.route).toBe('/journal');
  self.clients.matchAll = async () => [];
  handlers.notificationclick({ notification: { close: vi.fn(), data: { route } }, waitUntil: (p: Promise<any>) => { done = p; } });
  await done;
  expect(openWindow).toHaveBeenCalledWith('https://achillesgit.github.io/FlolesJournal/#' + route);
});
