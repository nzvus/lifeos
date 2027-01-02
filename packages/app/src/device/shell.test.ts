/**
 * The page's side of the service worker (`shell.ts`, W-237 A2): which of its two addresses each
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
    /** How many times the new worker is asked before it takes its place. */
    waits = 0,
  ) => {
    if (level) store.set("lifeos.locale", level);
    else store.delete("lifeos.locale");
    vi.stubGlobal("location", { search });
    const caches = new Set(["pausa", "oggi-now", "oggi-1"]);
    const active = now === null ? null : { scriptURL: "https://app.test" + now };
    const registered: string[] = [];
    let left = waits;
    const waiting = {
      postMessage: (m: unknown) => void (m === "now" && (left -= 1)),
    };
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
            ? { active, waiting: registered.length && left ? waiting : null }
            : undefined,
        register: async (to: string) => void registered.push(to),
        addEventListener: () => {},
      },
    });
    const { tendShell } = await import("./shell");
    await tendShell();
    return { registered, caches: [...caches], ...(waits && { left }) };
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
  it("a worker kept waiting for its place is asked again until it has it", async () => {
    const got = await tended("oggi", "?locale=no", "/sw.js?oggi", 3);
    expect(got).toEqual({ registered: ["/sw.js"], caches: ["pausa"], left: 0 });
  });
});
