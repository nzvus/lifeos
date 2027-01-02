/**
 * The page's side of the service worker (`tend.ts`, W-237 A2): which of its two addresses each
 * level of the switch registers, what it empties, and that the new worker is seen to its place.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.resetModules();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("the switch's service worker (Q-585 (a), W-237 A2)", () => {
  /** The browser's service worker side: what the page registers, and the caches it empties. */
  const tended = async (
    level: string | null,
    search: string,
    now: string | null,
    /** How many workers sent find their place not free. */
    stuck = 0,
    /** A build the old worker keeps while the new one comes. */
    late = false,
  ) => {
    if (level) store.set("lifeos.locale", level);
    else store.delete("lifeos.locale");
    vi.stubGlobal("location", { search });
    const caches = new Set(["pausa", "oggi-now", "oggi-1"]);
    const active = now === null ? null : { scriptURL: "https://app.test" + now };
    const registered: string[] = [];
    const waiting = {};
    vi.stubGlobal("caches", {
      keys: async () => [...caches],
      delete: async (n: string) => caches.delete(n),
    });
    vi.stubGlobal("navigator", {
      serviceWorker: {
        controller: active,
        ready: Promise.resolve({ active: { scriptURL: "", postMessage: () => {} } }),
        getRegistration: async () =>
          active
            ? {
                active,
                waiting: registered.length && registered.length <= stuck ? waiting : null,
              }
            : undefined,
        register: async (to: string) => {
          registered.push(to);
          if (late) caches.add("oggi-2");
        },
        addEventListener: () => {},
      },
    });
    const { tendShell } = await import("./tend");
    await tendShell();
    return { registered, caches: [...caches] };
  };
  const all = ["pausa", "oggi-now", "oggi-1"];
  it("off and «on»: no service worker is registered, the push's stays as it is", async () => {
    for (const level of [null, "on"])
      for (const now of [null, "/sw.js"]) {
        vi.resetModules();
        expect(await tended(level, "", now)).toEqual({ registered: [], caches: all });
      }
  });
  it("«oggi»: the push's file registered as the one that keeps the app", async () => {
    const got = await tended("oggi", "", "/sw.js");
    expect(got).toEqual({ registered: ["/sw.js?oggi"], caches: all });
  });
  it("turned off: the push's own again, its cache kept, the app's gone", async () => {
    const got = await tended("oggi", "?locale=no", "/sw.js?oggi");
    expect(got).toEqual({ registered: ["/sw.js"], caches: ["pausa"] });
  });
  it("a worker whose place is not free is sent again, each time at a new address", async () => {
    const off = await tended("oggi", "?locale=no", "/sw.js?oggi", 2);
    expect(off.registered).toEqual(["/sw.js", "/sw.js?1", "/sw.js?2"]);
    vi.resetModules();
    const on = await tended("oggi", "", "/sw.js", 2);
    expect(on.registered).toEqual(["/sw.js?oggi", "/sw.js?oggi&1", "/sw.js?oggi&2"]);
  });
  it("one that stands at a numbered address is the app's keeper, and keeps it", async () => {
    const on = await tended("oggi", "", "/sw.js?oggi&1");
    expect(on.registered).toEqual(["https://app.test/sw.js?oggi&1"]);
    vi.resetModules();
    // a deploy's changed file waits for the pages to close: nothing more is sent
    const changed = await tended("oggi", "", "/sw.js?oggi&1", 2);
    expect(changed.registered).toEqual(["https://app.test/sw.js?oggi&1"]);
    vi.resetModules();
    const off = await tended("oggi", "?locale=no", "/sw.js?oggi&1");
    expect(off).toEqual({ registered: ["/sw.js"], caches: ["pausa"] });
  });
  it("a build kept while the switch goes off does not stay", async () => {
    const got = await tended("oggi", "?locale=no", "/sw.js?oggi", 0, true);
    expect(got.caches).toEqual(["pausa"]);
  });
});
