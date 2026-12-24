/**
 * The page's side of the device's end (DT-60; change `2026-12-18-acqua-local`, slice 9 «Seen on
 * the way»): when the worker says `failed` (the store did not open) or `off` (a newer tab's worker
 * took it, `hold.ts`), an ask waiting for it answers `off` at once — the page then takes the
 * server's way — and no worker starts again in this page. Before, such an ask waited for ever.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FromWorker } from "./worker";

class FakeWorker {
  static made: FakeWorker[] = [];
  onmessage: ((e: { data: FromWorker }) => void) | null = null;
  sent: unknown[] = [];
  ended = false;
  constructor() {
    FakeWorker.made.push(this);
  }
  postMessage(m: unknown) {
    this.sent.push(m);
  }
  terminate() {
    this.ended = true;
  }
  say(m: FromWorker) {
    this.onmessage?.({ data: m });
  }
}

const store = new Map<string, string>([["lifeos.locale", "on"]]);

beforeEach(() => {
  FakeWorker.made = [];
  vi.resetModules();
  vi.stubEnv("LIFEOS_DEVICE_WORKER", "/device/w/worker-x.js");
  vi.stubGlobal("Worker", FakeWorker);
  vi.stubGlobal("location", { search: "" });
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
  });
  vi.stubGlobal("document", { addEventListener: () => {}, visibilityState: "visible" });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const read = {
  do: "read",
  day: "2026-12-18",
  now: "2026-12-18T12:00:00Z",
  say: {},
} as never;

describe("the device's end on the page (DT-60)", () => {
  for (const word of [{ off: "taken" }, { failed: "store held" }] as FromWorker[]) {
    it(`«${Object.keys(word)[0]}»: the waiting ask answers off, the worker ends, none starts again`, async () => {
      const { ask, deviceOn, startDevice, heard } = await import("./start");
      startDevice();
      const w = FakeWorker.made[0]!;
      expect(deviceOn()).toBe(true);
      const words: FromWorker[] = [];
      heard((m) => words.push(m));
      const waiting = ask(read);
      w.say(word);
      await expect(waiting).resolves.toEqual({ off: true });
      expect(w.ended).toBe(true);
      expect(deviceOn()).toBe(false);
      expect(words).toEqual([word]);
      await expect(ask(read)).resolves.toEqual({ off: true });
      // a water box mounted later asks it to start: it stays off until the page is loaded again
      startDevice();
      expect(FakeWorker.made).toHaveLength(1);
    });
  }

  it("a state word keeps it on", async () => {
    const { ask, deviceOn, startDevice } = await import("./start");
    startDevice();
    const w = FakeWorker.made[0]!;
    const waiting = ask(read);
    w.say({ state: { at: "loading" } });
    expect(deviceOn()).toBe(true);
    w.say({ answer: 1, value: { off: true } });
    await expect(waiting).resolves.toEqual({ off: true });
    expect(w.ended).toBe(false);
  });

  it("an act: asked by its number, answered apart from an ask; off when the worker goes", async () => {
    const { ask, askAct, heard, startDevice } = await import("./start");
    const act = {
      name: "addWater",
      args: ["2026-12-18", 250],
      now: "2026-12-18T12:00:00Z",
    };
    await expect(askAct(act)).resolves.toEqual({ off: true });
    startDevice();
    const w = FakeWorker.made[0]!;
    const words: FromWorker[] = [];
    heard((m) => words.push(m));
    const box = ask(read);
    const one = askAct(act);
    expect(w.sent.at(-1)).toEqual({ ask: 2, act });
    const value = { value: { id: "x", undo: "device:t" }, wrote: true, ms: 3 };
    w.say({ actAnswer: 2, value });
    await expect(one).resolves.toEqual(value);
    // its answer is no word of the device's state
    expect(words).toEqual([]);
    const two = askAct(act);
    w.say({ off: "taken" });
    await expect(two).resolves.toEqual({ off: true });
    await expect(box).resolves.toEqual({ off: true });
  });
});
