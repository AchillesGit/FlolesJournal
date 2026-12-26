// Network only: no private journal, API response, token or photo is cached.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim()),
);
self.addEventListener('push', (event) => {
  event.waitUntil((async () => {
    let data = {};
    try { data = event.data?.json() || {}; } catch { /* Show a generic notification. */ }
    const route = /^\/(journal|rezepte)(\/[0-9a-f-]{36})?$/.test(data.route || '')
      ? data.route : '/journal';
    await self.registration.showNotification(data.title || 'Die Floles', {
      body: data.body || 'Es gibt Neuigkeiten in eurem gemeinsamen Zuhause.',
      icon: new URL('dog-icon.png', self.registration.scope).href,
      tag: data.tag || 'floles', data: { route },
    });
  })());
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const route = event.notification.data?.route || '/journal';
    const url = new URL('./#' + route, self.registration.scope);
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if (client.url.startsWith(self.registration.scope)) {
        await client.navigate(url.href);
        await client.focus();
        client.postMessage({ type: 'floles-open', route });
        return;
      }
    }
    await self.clients.openWindow(url.href);
  })());
});
self.addEventListener("fetch", (event) => {
  if (
    event.request.mode !== "navigate" ||
    new URL(event.request.url).origin !== self.location.origin
  )
    return;
  event.respondWith(
    fetch(event.request).catch(
      () =>
        new Response(
          `<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#faf7f1"><title>Die Floles · Offline</title><body style="background:#faf7f1;color:#685549;font-family:system-ui;text-align:center;padding:20vh 24px"><h1 style="font-family:Georgia">Ein kleiner Moment ohne Netz.</h1><p>Für eure Erinnerungen und Rezepte braucht Die Floles eine Internetverbindung.</p><p>Verbinde dich wieder und öffne die App erneut.</p><button onclick="location.reload()" style="background:#ad716c;color:white;border:0;border-radius:8px;padding:14px 20px;font:inherit">Erneut versuchen</button></body></html>`,
          {
            status: 503,
            headers: {
              "Content-Type": "text/html; charset=utf-8",
              "Cache-Control": "no-store",
            },
          },
        ),
    ),
  );
});
