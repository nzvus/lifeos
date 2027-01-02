/**
 * The taps made on the day drawn ahead (`looks.ts`, W-237, W-279): done on the same piece, or said
 * not to be if they may write.
 */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  KEPT_TAPS,
  takeUndone,
  tapsAgain,
  tapsMade,
  tapsOnNext,
  tapsTold,
} from "./looks";

const page = globalThis as { lifeosTaps?: unknown };
const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
  });
  vi.stubGlobal("document", { visibilityState: "visible" });
});
afterEach(() => {
  delete page.lifeosTaps;
  vi.unstubAllGlobals();
});

type Tap = [string, number, number, number, boolean];
const tap = (name: string, nth: number, of: number, writes = true, ago = 0): Tap => [
  name,
  nth,
  of,
  Date.now() - ago,
  writes,
];

/** The live day with these pieces to press, each by its name; answers what was pressed. */
function press(names: string[]): number[] {
  const done: number[] = [];
  const all = names.map((name, n) => ({
    getAttribute: () => (n % 2 ? name : null),
    textContent: name,
    click: () => done.push(n),
  }));
  const main = { querySelectorAll: () => all } as never;
  tapsMade(main);
  tapsMade(main);
  return done;
}
const pressed = (names: string[], taps: Tap[]) => {
  page.lifeosTaps = taps;
  return press(names);
};

it("is done once, on the one of its name in its order, whatever came before it", () => {
  expect(pressed(["meteo", "Fatto", "+250", "Fatto"], [tap("Fatto", 1, 2)])).toEqual([3]);
  expect(pressed(["a", "b"], [tap("b", 0, 1), tap("a", 0, 1)])).toEqual([1, 0]);
  expect(takeUndone()).toBe(false);
});
it("is not done when it is gone, or when more or fewer have its name; said once if it writes", () => {
  for (const [names, one] of [
    [["a"], tap("b", 0, 1)],
    [["Fatto"], tap("Fatto", 0, 2)],
    [["Fatto", "Fatto"], tap("Fatto", 0, 1)],
  ] as [string[], Tap][]) {
    expect(pressed(names, [one])).toEqual([]);
    expect([takeUndone(), takeUndone()]).toEqual([true, false]);
    expect(pressed(names, [[...one.slice(0, 4), false] as unknown as Tap])).toEqual([]);
    expect(takeUndone()).toBe(false);
  }
});
it("left by a page closed: done at once by the next, said and not done when it is late", () => {
  store.set(KEPT_TAPS, JSON.stringify([tap("a", 0, 1)]));
  expect(takeUndone()).toBe(false);
  expect(press(["a"])).toEqual([0]);
  expect(store.size).toBe(0);
  store.set(KEPT_TAPS, JSON.stringify([tap("a", 0, 1, true, 6 * 60_000)]));
  expect(press(["a"])).toEqual([]);
  expect(takeUndone()).toBe(true);
  // and on a page that is not the day
  store.set(KEPT_TAPS, JSON.stringify([tap("a", 0, 1, true, 6 * 60_000)]));
  expect([takeUndone(), takeUndone()]).toEqual([true, false]);
});
it("with no day to come it is said, and done only if tried again", () => {
  page.lifeosTaps = [tap("a", 0, 1), tap("apri", 0, 1, false)];
  tapsTold();
  expect(takeUndone()).toBe(true);
  expect(press(["a", "apri"])).toEqual([]);
  tapsAgain();
  expect(press(["a", "apri"])).toEqual([0]);
  expect(store.size).toBe(0);
});
it("on the server's page: made only once the page is alive; never alive, said", () => {
  vi.useFakeTimers();
  const done: string[] = [];
  const glass: Record<string, unknown> = {
    getAttribute: () => "a",
    click: () => done.push("a"),
  };
  const main = { closest: () => null, querySelectorAll: () => [glass] };
  vi.stubGlobal("document", {
    visibilityState: "visible",
    querySelectorAll: () => [main],
  });
  page.lifeosTaps = [tap("a", 0, 1)];
  tapsOnNext();
  vi.advanceTimersByTime(1000);
  expect(done).toEqual([]);
  glass["__reactProps$x"] = {};
  vi.advanceTimersByTime(1000);
  expect(done).toEqual(["a"]);
  delete glass["__reactProps$x"];
  page.lifeosTaps = [tap("a", 0, 1)];
  tapsOnNext();
  vi.advanceTimersByTime(40_000);
  expect([done.length, takeUndone()]).toEqual([1, true]);
  vi.useRealTimers();
});
