/**
 * The notes of taps and writes on the disk at once (`notes.ts`, W-237 (8), ADR-0070): the browser
 * killed leaves `localStorage` older than they are. Over the least of an IndexedDB, its answers in a
 * later task and its transactions one after the other, as the browser's.
 */
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const store = new Map<string, string>();
/** What the disk holds: a transaction's rows come to it together, at its commit. */
const disk = new Map<string, unknown>();
/** The commits so far, each by the ids it put. */
let commits: string[][] = [];

class Transaction {
  oncomplete?: () => void;
  private puts: [string, unknown][] = [];
  private gets: (() => void)[] = [];
  private ready: Promise<void>;
  commit = () => {};
  constructor(before: Promise<void>, ended: (p: Promise<void>) => void) {
    this.ready = before;
    ended(
      new Promise((done) => {
        this.commit = () =>
          setTimeout(() => {
            this.puts.forEach(([id, row]) => disk.set(id, row));
            commits.push(this.puts.map(([id]) => id));
            this.oncomplete?.();
            done();
          });
      }),
    );
  }
  objectStore() {
    const get = (result: () => unknown[]) => {
      const q: { result?: unknown[]; onsuccess?: () => void } = {};
      void this.ready.then(() =>
        setTimeout(() => ((q.result = result()), q.onsuccess?.())),
      );
      return q;
    };
    return {
      put: (row: unknown, id: string) => void this.puts.push([id, row]),
      delete: (id: string) => void disk.delete(id),
      getAllKeys: () => get(() => [...disk.keys()]),
      getAll: () => get(() => [...disk.values()]),
    };
  }
}
let last = Promise.resolve();
const db = { transaction: () => new Transaction(last, (p) => (last = p)) };

const sent: unknown[] = [];
beforeEach(() => {
  [store, disk].forEach((m) => m.clear());
  [commits, sent.length, last] = [[], 0, Promise.resolve()];
  store.set("lifeos.locale", "oggi");
  vi.stubEnv("LIFEOS_DEVICE_WORKER", "/w.js");
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
  });
  vi.stubGlobal("location", { search: "" });
  vi.stubGlobal("document", { addEventListener: () => {}, visibilityState: "visible" });
  vi.stubGlobal("indexedDB", {
    open: () => {
      const q: { result: unknown; onsuccess?: () => void } = { result: db };
      setTimeout(() => q.onsuccess?.());
      return q;
    },
  });
  vi.stubGlobal(
    "Worker",
    class {
      terminate() {}
      postMessage(m: unknown) {
        sent.push([m, commits.length]);
      }
    },
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

/** A page opened anew, its worker begun. */
async function opened() {
  vi.resetModules();
  delete (globalThis as { lifeosNotes?: unknown }).lifeosNotes;
  const [start, looks] = [await import("./start"), await import("./looks")];
  start.startDevice();
  return { ...start, ...looks };
}
const settle = () => new Promise((r) => setTimeout(r, 60));
const act = { name: "addWater", args: ["id"], now: "2026-12-18T12:00:00Z" };
const TAP = ["glass", 0, 1, Date.now(), true, "tap-1"];
const noted = (what?: unknown) => ({ list: "lifeos.taps", at: Date.now(), what });
/** The live day, the glass on it: pressed, it asks its write. */
const day = (press: () => void) =>
  ({
    querySelectorAll: () => [{ getAttribute: () => "glass", click: press }],
  }) as never;

it("a write the browser was killed on is asked by the next page, though its storage forgot it; once", async () => {
  void (await opened()).askAct(act);
  await settle();
  store.delete("lifeos.writes");
  sent.length = 0;
  await opened();
  await settle();
  expect(sent).toMatchObject([[{ act }, expect.any(Number)]]);
});

it("a tap left is done once: its write on the disk with it, and before the worker is asked", async () => {
  disk.set("tap-1", noted(TAP));
  const { tapsMade, askAct } = await opened();
  await settle();
  commits = [];
  const press = vi.fn(() => void askAct(act));
  tapsMade(day(press));
  tapsMade(day(press));
  await settle();
  expect(press).toHaveBeenCalledTimes(1);
  // one commit says both, and the ask came after it
  expect(commits[0]).toEqual(["tap-1", expect.any(String)]);
  expect(sent).toMatchObject([[{ act }, 1]]);
});

it("a tap done is not done again by a page whose storage is older than the disk", async () => {
  disk.set("tap-1", noted());
  store.set("lifeos.taps", JSON.stringify([TAP]));
  const page = globalThis as { lifeosTaps?: unknown };
  for (const own of [undefined, [TAP]]) {
    page.lifeosTaps = own;
    const press = vi.fn();
    (await opened()).tapsMade(day(press));
    await settle();
    expect(press).not.toHaveBeenCalled();
    store.set("lifeos.taps", JSON.stringify([TAP]));
  }
});

it("what was done is forgotten after a day; an IndexedDB that never answers holds nothing up", async () => {
  disk.set("tap-1", { ...noted(), at: Date.now() - 25 * 36e5 });
  await opened();
  await settle();
  expect(disk.size).toBe(0);
  vi.useFakeTimers();
  vi.stubGlobal("indexedDB", { open: () => ({}) });
  store.set("lifeos.taps", JSON.stringify([TAP]));
  const press = vi.fn();
  const loading = opened();
  await vi.runAllTimersAsync();
  (await loading).tapsMade(day(press));
  await vi.advanceTimersByTimeAsync(4000);
  expect(press).toHaveBeenCalledTimes(1);
  vi.useRealTimers();
});
