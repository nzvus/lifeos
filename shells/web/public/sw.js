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

/*
 * A worker takes the place at once, but for a changed file where Oggi is kept already (a deploy):
 * it waits till no page is open. Taken at once, Chrome stops the one before in the middle of a
 * page load, and a script asked for in that moment is lost (W-237 (8)).
 */
const keeps = (address) => /[?&]oggi(?:[=&]|$)/.test(address ?? "");
self.addEventListener("install", () => {
  if (keeps(self.location?.href) && keeps(self.registration?.active?.scriptURL)) return;
  return self.skipWaiting();
});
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

/*
 * Oggi kept on the device (W-237 A2), only when this file is registered as `/sw.js?oggi`
 * (`packages/app/src/device/shell.ts`: the switch's level «oggi»). As `/sw.js` nothing below
 * runs: no `fetch` handler, no cache.
 *
 * Kept, one cache a build (`oggi-<the page's hash>`): the page of the app that holds nothing of
 * the user's (`/locale`, asked for with no cookie, so the server cannot know whose it is), what
 * it names — scripts, styles, icons, the manifest, the device's worker, the engine's files and
 * the barcode reader's — and what those scripts and styles name in turn. The list is read from
 * the page itself, so it is always that build's. Any other answer is never kept: no `/api`, no
 * other page, nothing asked with his session.
 *
 * A new build (looked for at each page load, «renew») is kept beside the old one, and only once
 * every file of it is here does Oggi open on it; one file missing, and the old one stays. The
 * build before stays one more look, for a page still open on it: then it goes.
 */
// read as a text: the push above must work whatever stands here
if (keeps(self.location?.href)) {
  const SHELL = "/locale";
  const KEPT = "oggi-";
  /** Which build is whole and in use: a cache's name, in a cache of its own. */
  const NOW = "/__oggi-now";
  const NOW_IN = KEPT + "now";
  /** Its own address too: a move there with no network ends as a page load. */
  const DAY = /^\/(locale|oggi(\/\d{4}-\d{2}-\d{2})?)$/;
  const FILE = /^\/(_next\/static\/|device\/|icon|apple-icon|manifest\.webmanifest)/;
  /** The files' names are their bytes' (or the build's own copy): what follows «?» says nothing. */
  const ANY = { ignoreSearch: true, ignoreVary: true };

  const inUse = async () => {
    const r = await (await caches.open(NOW_IN)).match(NOW);
    return r ? r.text() : null;
  };
  const builds = async () =>
    (await caches.keys()).filter((n) => n.startsWith(KEPT) && n !== NOW_IN);

  /** What a text of the build names: the page's own list, scripts and styles by their paths. */
  const named = (text, at) => {
    const out = new Set();
    const list = /<meta name="lifeos-files" content="([^"]*)"/.exec(text);
    for (const f of list ? list[1].split(" ") : []) if (f) out.add(f);
    for (const [f] of text.matchAll(/static\/(?:chunks|media|css)\/[\w~.()-]+\.\w+/g))
      out.add("/_next/" + f);
    for (const [, f] of text.matchAll(
      /<link [^>]*href="(\/(?:icon|apple-icon|manifest)[^"]*)"/g,
    ))
      out.add(f);
    if (at.includes(".webmanifest"))
      for (const [, f] of text.matchAll(/"src":\s*"(\/[^"]+)"/g)) out.add(f);
    if (at.endsWith(".css"))
      for (const [, f] of text.matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
        const u = new URL(f, new URL(at, self.location.origin));
        if (u.origin === self.location.origin && u.protocol !== "data:")
          out.add(u.pathname);
      }
    return out;
  };

  /**
   * The page with a copy of its first script (`EARLY`, `(device)/layout.tsx`) above its
   * stylesheets: a script waits for every stylesheet before it, and this one starts the worker.
   * The one in its place then does nothing.
   */
  const raised = (html) => {
    const early = /<script data-early=[^>]*>[^<]*<\/script>/.exec(html);
    return early ? html.replace(/<meta charSet="utf-8"\/>/, (m) => m + early[0]) : html;
  };

  const renew = async () => {
    const page = await fetch(SHELL, { credentials: "omit", cache: "no-cache" });
    if (!page.ok || page.redirected) return;
    const html = await page.text();
    const sum = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(html));
    const hash = [...new Uint8Array(sum).slice(0, 8)].map((b) =>
      b.toString(16).padStart(2, "0"),
    );
    const name = KEPT + hash.join("");
    const was = await inUse();
    if (name === was) {
      for (const n of await builds()) if (n !== name) await caches.delete(n);
      return;
    }
    const mine = await caches.open(name);
    const files = named(html, SHELL);
    // a set grows while it is read: what a script names is taken after it
    for (const f of files) {
      let r = await mine.match(f);
      if (!r) {
        // the same name is the same bytes, but for the few with a plain name
        const same = /^\/(_next\/static|device)\//.test(f);
        r = same ? await caches.match(f, ANY) : undefined;
        r ??= await fetch(f, { credentials: "omit" });
        const html = (r.headers.get("content-type") || "").startsWith("text/html");
        if (!r.ok || r.redirected || html) throw new Error("not whole: " + f);
        await mine.put(f, r.clone());
      }
      if (/\.(js|css|webmanifest)$/.test(f))
        for (const more of named(await r.text(), f)) files.add(more);
    }
    await mine.put(
      SHELL,
      new Response(raised(html), {
        headers: { "content-type": "text/html; charset=utf-8" },
      }),
    );
    // turned off meanwhile (`/sw.js` took the registration): nothing stays
    const { active } = self.registration;
    if (!active || active.scriptURL !== self.location.href)
      return void (await caches.delete(name));
    await (await caches.open(NOW_IN)).put(NOW, new Response(name));
    for (const n of await builds()) if (n !== name && n !== was) await caches.delete(n);
  };

  let going = null;
  self.addEventListener("message", (e) => {
    if (e.data !== "renew") return;
    going ??= renew()
      .catch(() => {
        // no network, or a deploy in the middle: what is kept stays, the next page load asks again
      })
      .finally(() => (going = null));
    e.waitUntil(going);
  });

  /**
   * The kept page with Oggi already drawn in it (`packages/app/src/device/painted.ts`), for this
   * minute, by this build's worker; else the page as it is. The file may be emptied while it is
   * read (a write in another tab): read twice, it must say the same.
   */
  const HOLE = '<div id="lifeos-early"></div>';
  const withDay = async (kept) => {
    const plain = kept.clone();
    try {
      const root = await navigator.storage.getDirectory();
      const at = await root.getFileHandle("lifeos.painted");
      const [html, file] = await Promise.all([kept.text(), at.getFile()]);
      const head = async (f) => new Uint32Array(await f.slice(0, 8).arrayBuffer());
      const [length, check] = await head(file);
      if (!length || check !== ~length >>> 0 || !html.includes(HOLE)) return plain;
      const it = JSON.parse(await file.slice(8, 8 + length).text());
      const now = Date.now() + it.ahead;
      const part = it.parts.find((p) => p.from <= now && now <= p.to);
      if (!part || !html.includes(it.build)) return plain;
      const from = 8 + length + part.at;
      const day = await file.slice(from, from + part.size).text();
      const [again, too] = await head(await at.getFile());
      if (again !== length || too !== check) return plain;
      const body = html.replace(HOLE, () => HOLE.replace("><", () => ">" + day + "<"));
      return new Response(body, { headers: plain.headers });
    } catch {
      return plain;
    }
  };

  /**
   * Oggi's page for its address. `via=server`: the page could not draw from the device and asks
   * the server; with no answer it comes back, and says so. `locale`: the switch, the server's too.
   */
  const day = async (request, asked) => {
    const name = await inUse();
    const kept = name ? await (await caches.open(name)).match(SHELL) : undefined;
    if (!kept) return fetch(request);
    const { pathname, search } = new URL(request.url);
    if (pathname === "/oggi" && !search) return withDay(kept);
    if (!asked.has("via") && !asked.has("locale")) return kept;
    return fetch(request).catch(() => kept);
  };
  const file = async (request) => (await caches.match(request, ANY)) || fetch(request);

  self.addEventListener("fetch", (e) => {
    const { request } = e;
    const url = new URL(request.url);
    if (request.method !== "GET" || url.origin !== self.location.origin) return;
    if (request.mode === "navigate") {
      // `fatto`, `previsto`: just written on the server, which has it first
      const mine = [...url.searchParams.keys()].every((k) =>
        ["apri", "via", "locale"].includes(k),
      );
      if (DAY.test(url.pathname) && mine) e.respondWith(day(request, url.searchParams));
    } else if (FILE.test(url.pathname)) e.respondWith(file(request));
  });
}
