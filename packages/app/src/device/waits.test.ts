/**
 * The sign of what waits to be sent (W-237): only what is left after a send had its chance. The
 * worker's words as `device.ts` says them.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FromWorker } from "./worker";

const said: FromWorker[] = [];
let ear: (m: FromWorker) => void = () => {};
vi.mock("./start", () => ({
  deviceState: () => said,
  heard: (e: typeof ear) => ((ear = e), () => {}),
}));
const load = async () => {
  vi.resetModules();
  return import("./waits");
};
const syncing = (outbox: number): FromWorker => ({ state: { at: "syncing", outbox } });
const synced = (outbox: number): FromWorker => ({
  state: { at: "synced", mark: 1, outbox },
});
const waiting = (outbox: number): FromWorker => ({
  state: { at: "waiting", why: "offline", retryMs: 5_000, outbox },
});

beforeEach(() => {
  said.length = 0;
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

/** What a page would draw after each word. */
const drawn = async (...words: FromWorker[]) => {
  const { waitsNow } = await load();
  return words.map((m) => (ear(m), waitsNow()));
};

describe("what waits to be sent", () => {
  it("a tick with the network up is never counted", async () => {
    expect(await drawn(syncing(1), synced(0), syncing(2), synced(1), syncing(1))).toEqual(
      [0, 0, 0, 0, 0],
    );
  });

  it("no network: counted, it stands while tried again, and goes once sent", async () => {
    expect(
      await drawn(
        ...[syncing(1), waiting(1), syncing(1), waiting(1), syncing(2), waiting(2)],
        ...[syncing(2), synced(0)],
      ),
    ).toEqual([0, 1, 1, 1, 1, 2, 2, 0]);
  });

  it("nothing of his waits: no network alone says nothing", async () => {
    expect(await drawn(syncing(0), waiting(0))).toEqual([0, 0]);
  });

  it("a send that says nothing for long is counted; one that ends first is not", async () => {
    const { waitsNow, onWaits, LATE_MS } = await load();
    let told = 0;
    const stop = onWaits(() => told++);
    ear(syncing(1));
    vi.advanceTimersByTime(LATE_MS - 1);
    expect(waitsNow()).toBe(0);
    ear(synced(0));
    vi.advanceTimersByTime(LATE_MS);
    expect([waitsNow(), told]).toEqual([0, 0]);
    ear(syncing(3));
    vi.advanceTimersByTime(LATE_MS);
    expect([waitsNow(), told]).toEqual([3, 1]);
    stop();
    ear(synced(0));
    expect([waitsNow(), told]).toEqual([0, 1]);
  });

  it("refused, it still waits; the worker gone, the server draws the day", async () => {
    const stopped: FromWorker = {
      state: { at: "stopped", why: "conflict", detail: "", outbox: 2 },
    };
    expect(await drawn(stopped, { off: "taken" })).toEqual([2, 0]);
  });

  it("come by a move, the words said before count too", async () => {
    said.push(syncing(1), waiting(1));
    const { waitsNow } = await load();
    expect(waitsNow()).toBe(1);
  });
});
