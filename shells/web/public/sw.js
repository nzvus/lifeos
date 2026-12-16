/*
 * The pausa's push (W-132, Q-555 (a); gym proposal «Round 21»). The page keeps the running
 * pausa's end and whether it is on screen in the cache entry STATE (`pausa-push.ts`); a push
 * whose end is not the current one (the next set started, − / + moved it), or that comes while the
 * page is on screen (it beeped itself), is shown silent and closed at once — a push must show a
 * notification. Otherwise «Pausa finita», with the phone's sound and a buzz; a tap opens the gym.
 */
const STATE = "/__pausa-state";

async function current() {
  try {
    const r = await (await caches.open("pausa")).match(STATE);
    return r ? await r.json() : null;
  } catch {
    return null;
  }
}

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  e.waitUntil(
    (async () => {
      let endAt = null;
      try {
        endAt = e.data ? e.data.json().endAt : null;
      } catch {
        endAt = null;
      }
      const s = await current();
      const ring = s && s.endAt === endAt && !s.visible;
      if (!ring) {
        await self.registration.showNotification("Pausa", { tag: "pausa", silent: true });
        const shown = await self.registration.getNotifications({ tag: "pausa" });
        shown.forEach((n) => n.close());
        return;
      }
      await self.registration.showNotification("Pausa finita", {
        body: "Tocca per la prossima serie",
        tag: "pausa",
        renotify: true,
        vibrate: [300, 100, 300],
        icon: "/icon-192.png",
        badge: "/icon-192.png",
        data: { url: s.url || "/" },
      });
    })(),
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "/";
  e.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const open = all.find(
        (c) => new URL(c.url).pathname === new URL(url, self.location.origin).pathname,
      );
      if (open) return open.focus();
      return self.clients.openWindow(url);
    })(),
  );
});
