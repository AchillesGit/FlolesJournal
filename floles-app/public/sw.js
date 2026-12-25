// Network only: no private journal, API response, token or photo is cached.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim()),
);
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
          `<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#faf7f1"><title>Floles · Offline</title><body style="background:#faf7f1;color:#685549;font-family:system-ui;text-align:center;padding:20vh 24px"><h1 style="font-family:Georgia">Ein kleiner Moment ohne Netz.</h1><p>Für eure Erinnerungen und Rezepte braucht Floles eine Internetverbindung.</p><p>Verbinde dich wieder und öffne die App erneut.</p><button onclick="location.reload()" style="background:#ad716c;color:white;border:0;border-radius:8px;padding:14px 20px;font:inherit">Erneut versuchen</button></body></html>`,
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
