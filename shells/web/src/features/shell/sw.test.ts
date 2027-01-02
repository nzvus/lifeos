/**
 * The service worker (`public/sw.js`), run as a browser would, over made-up files (W-237 A2): as
 * `/sw.js` it is the pausa's push alone — no `fetch` handler, so for the switch's «on» and off a
 * page load meets nothing new; as `/sw.js?oggi` it also keeps Oggi's page and its files, a build
 * whole or not at all, and never an answer that may hold the user's data.
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

const HERE = dirname(new URL(import.meta.url).pathname);
const CODE = readFileSync(resolve(HERE, "../../../public/sw.js"), "utf8");
const ORIGIN = "https://app.test";

type Files = Record<string, string | number>;
const TYPES: [RegExp, string][] = [
  [/\.js$/, "application/javascript"],
  [/\.css$/, "text/css"],
  [/\.wasm$/, "application/wasm"],
  [/^\/(locale|oggi)/, "text/html"],
];

/** A build's files: its page names one script, one style and the device's; the script one more. */
const build = (n: string): Files => ({
  "/locale":
    `<head><meta name="lifeos-files" content="/device/w/worker-${n}.js /device/e-1/pglite.wasm"/>` +
    `<link rel="icon" href="/icon.svg?icon.${n}.svg"/>` +
    `<script src="/_next/static/chunks/main-${n}.js"></script>` +
    `<link rel="stylesheet" href="/_next/static/chunks/style-${n}.css"/></head>`,
  [`/_next/static/chunks/main-${n}.js`]: `load("static/chunks/late-${n}.js")`,
  [`/_next/static/chunks/late-${n}.js`]: "late",
  [`/_next/static/chunks/style-${n}.css`]: `a{src:url(../media/font-${n}.woff2)}`,
  [`/_next/static/media/font-${n}.woff2`]: "font",
  [`/device/w/worker-${n}.js`]: "worker",
  "/device/e-1/pglite.wasm": "engine",
  "/icon.svg": "icon",
});

/** A cache storage in memory; `ignoreSearch` is always asked for by the worker's lookups. */
function cacheStorage() {
  const all = new Map<string, Map<string, Response>>();
  const key = (r: string | Request) => {
    const u = new URL(typeof r === "string" ? r : r.url, ORIGIN);
    return u.pathname;
  };
  const open = async (name: string) => {
    if (!all.has(name)) all.set(name, new Map());
    const m = all.get(name)!;
    return {
      match: async (r: string | Request) => m.get(key(r))?.clone(),
      put: async (r: string | Request, res: Response) => void m.set(key(r), res),
    };
  };
  return {
    all,
    open,
    keys: async () => [...all.keys()],
    delete: async (n: string) => all.delete(n),
    match: async (r: string | Request) => {
      for (const m of all.values()) if (m.has(key(r))) return m.get(key(r))!.clone();
      return undefined;
    },
  };
}

type Heard = Record<string, ((e: unknown) => void)[]>;

function worker(address: string, server: { files: Files | null }, stands = address) {
  const heard: Heard = {};
  const caches = cacheStorage();
  const asked: { path: string; credentials: string }[] = [];
  const url = ORIGIN + address;
  let skips = 0;
  const self = {
    location: { href: url, origin: ORIGIN },
    registration: { active: { scriptURL: ORIGIN + stands } },
    skipWaiting: () => void (skips += 1),
    clients: { claim: () => {} },
    addEventListener: (type: string, f: (e: unknown) => void) =>
      void (heard[type] ??= []).push(f),
  };
  const fetch = async (r: string | Request, init?: RequestInit) => {
    const u = new URL(typeof r === "string" ? r : r.url, ORIGIN);
    asked.push({ path: u.pathname + u.search, credentials: init?.credentials ?? "same" });
    if (!server.files) throw new TypeError("no network");
    const body = server.files[u.pathname];
    if (typeof body !== "string") return new Response("", { status: body ?? 404 });
    const type = TYPES.find(([re]) => re.test(u.pathname))?.[1] ?? "text/plain";
    return new Response(body, { headers: { "content-type": type } });
  };
  runInNewContext(CODE, {
    self,
    caches,
    fetch,
    URL,
    Response,
    TextEncoder,
    Uint8Array,
    crypto: globalThis.crypto,
  });
  const renew = async () => {
    const waits: Promise<unknown>[] = [];
    heard["message"]!.forEach((f) =>
      f({ data: "renew", waitUntil: (p: Promise<unknown>) => waits.push(p) }),
    );
    await Promise.all(waits);
  };
  /** What the worker answers a request with; null: it leaves it to the browser. */
  const ask = async (path: string, more: { mode?: string; method?: string } = {}) => {
    let got: Promise<Response> | null = null;
    const request = { url: ORIGIN + path, method: "GET", mode: "cors", ...more };
    heard["fetch"]?.forEach((f) =>
      f({ request, respondWith: (p: Promise<Response>) => (got = p) }),
    );
    return got && (await (got as Promise<Response>)).text();
  };
  return {
    heard,
    caches,
    asked,
    skipped: () => skips,
    renew,
    ask,
    move: (p: string) => ask(p, { mode: "navigate" }),
  };
}

describe("the service worker (W-237 A2)", () => {
  it("as /sw.js: the push and its turn, no fetch handler and nothing told to keep", () => {
    const w = worker("/sw.js", { files: build("a") });
    expect(Object.keys(w.heard).sort()).toEqual([
      "activate",
      "install",
      "notificationclick",
      "push",
    ]);
    // no `message` either: «renew» is not heard
    expect([w.asked, w.caches.all.size]).toEqual([[], 0]);
    // its place is asked for as it installs: each new address asks once (`device/tend.ts`)
    w.heard["install"]!.forEach((f) => f({}));
    expect(w.skipped()).toBe(1);
  });

  it("a changed file waits for the pages to close only where Oggi is kept already (W-237 (8))", () => {
    const skips = (address: string, stands: string) => {
      const w = worker(address, { files: null }, stands);
      w.heard["install"]!.forEach((f) => f({}));
      return w.skipped();
    };
    expect(skips("/sw.js?oggi", "/sw.js?oggi")).toBe(0);
    expect(skips("/sw.js?oggi&1", "/sw.js?oggi&1")).toBe(0);
    // turned on, and turned off: at once
    expect(skips("/sw.js?oggi", "/sw.js")).toBe(1);
    expect(skips("/sw.js?1", "/sw.js?oggi")).toBe(1);
  });

  it("as /sw.js?oggi: the push too, and the page with all it names, asked with no cookie", async () => {
    const w = worker("/sw.js?oggi", { files: build("a") });
    expect(w.heard["push"]).toHaveLength(1);
    await w.renew();
    const kept = [...w.caches.all.entries()].filter(([n]) => n !== "oggi-now");
    expect(kept).toHaveLength(1);
    expect([...kept[0]![1].keys()].sort()).toEqual(Object.keys(build("a")).sort());
    expect(w.asked.every((x) => x.credentials === "omit")).toBe(true);
  });

  it("with no network the days are the kept page, the files are here, the rest is left alone", async () => {
    const server: { files: Files | null } = { files: build("a") };
    const w = worker("/sw.js?oggi", server);
    await w.renew();
    server.files = null;
    const page = build("a")["/locale"];
    for (const to of [
      "/oggi",
      "/oggi/2026-12-15",
      "/oggi?apri=sonno",
      "/oggi?via=server",
      "/locale",
    ])
      expect(await w.move(to), to).toBe(page);
    expect(await w.ask("/_next/static/chunks/late-a.js")).toBe("late");
    expect(await w.ask("/device/e-1/pglite.wasm")).toBe("engine");
    for (const to of ["/oggi/elenco", "/cibo", "/oggi?fatto=1", "/sign-in"])
      expect(await w.move(to), to).toBeNull();
    for (const path of ["/api/sync", "/api/sync/load", "/oggi"])
      expect(await w.ask(path), path).toBeNull();
    expect(await w.ask("/oggi", { method: "POST" })).toBeNull();
  });

  it("the script that starts the device's worker is kept above the stylesheets too", async () => {
    const early = '<script data-early="">try{a&&b}catch(e){}</script>';
    const page = (up: string) =>
      `<html><head><meta charSet="utf-8"/>${up}` +
      '<link rel="stylesheet" href="/_next/static/chunks/style-a.css"/></head>' +
      `<body>${early}</body></html>`;
    const w = worker("/sw.js?oggi", { files: { ...build("a"), "/locale": page("") } });
    await w.renew();
    expect(await w.move("/oggi")).toBe(page(early));
  });

  it("«via» and the switch's own link ask the server first, when it answers", async () => {
    const server = { files: build("a") };
    const w = worker("/sw.js?oggi", server);
    await w.renew();
    server.files["/oggi"] = "the server's";
    expect(await w.move("/oggi?via=server")).toBe("the server's");
    expect(await w.move("/oggi?locale=no")).toBe("the server's");
    expect(await w.move("/oggi")).toBe(build("a")["/locale"]);
    // what the server drew holds his day: it is in no cache
    for (const m of w.caches.all.values()) expect([...m.keys()]).not.toContain("/oggi");
  });

  it("a new build with one file missing changes nothing; whole, it takes over, none mixed", async () => {
    const server: { files: Files | null } = { files: build("a") };
    const w = worker("/sw.js?oggi", server);
    await w.renew();
    server.files = { ...build("b"), "/_next/static/chunks/late-b.js": 404 };
    await w.renew();
    expect(await w.move("/oggi")).toBe(build("a")["/locale"]);
    expect(await w.ask("/_next/static/chunks/late-a.js")).toBe("late");

    server.files = build("b");
    await w.renew();
    expect(await w.move("/oggi")).toBe(build("b")["/locale"]);
    // a page still open on the build before finds its files until the next look
    expect(await w.ask("/_next/static/chunks/late-a.js")).toBe("late");
    await w.renew();
    const kept = [...w.caches.all.entries()].filter(([n]) => n !== "oggi-now");
    expect(kept).toHaveLength(1);
    expect([...kept[0]![1].keys()].sort()).toEqual(Object.keys(build("b")).sort());
    // the engine did not change: asked of the server once in all
    expect(w.asked.filter((x) => x.path === "/device/e-1/pglite.wasm")).toHaveLength(1);
  });

  it("before anything is kept, a day is the server's as it answers it", async () => {
    const server = { files: { "/oggi": "the server's" } as Files };
    const w = worker("/sw.js?oggi", server);
    expect(await w.move("/oggi")).toBe("the server's");
  });
});
