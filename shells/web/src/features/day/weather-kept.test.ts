/** The weather kept on a device (W-237): never one day's on another, nor one city's on another. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  isFresh,
  keepWeather,
  keptWeather,
  samePlace,
  type DayWeather,
} from "./weather-kept";

const BOLOGNA = { name: "Bologna", latitude: 44.5, longitude: 11.3 };
const of = (nowC: number, p = BOLOGNA): DayWeather => ({
  p,
  hour: 18,
  w: { nowC } as DayWeather["w"],
});
const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("the weather a device keeps", () => {
  it("each day its own, the last that came; a day never asked for has none", () => {
    keepWeather("2026-12-16", of(9), 1);
    keepWeather("2026-12-15", of(4), 2);
    keepWeather("2026-12-16", of(11), 3);
    expect(keptWeather("2026-12-16", BOLOGNA)?.w.nowC).toBe(11);
    expect(keptWeather("2026-12-15", BOLOGNA)?.w.nowC).toBe(4);
    expect(keptWeather("2026-12-14", BOLOGNA)).toBeNull();
  });

  it("the city changed: what was kept is another place's", () => {
    keepWeather("2026-12-16", of(9), 1);
    expect(keptWeather("2026-12-16", { ...BOLOGNA, latitude: 45.4 })).toBeNull();
    expect(samePlace(BOLOGNA, { ...BOLOGNA })).toBe(true);
  });

  it("two weeks of days, the newest answers; a text that is no list is none", () => {
    for (let n = 1; n <= 20; n++)
      keepWeather("2026-12-" + String(n).padStart(2, "0"), of(n), n);
    expect(keptWeather("2026-12-06", BOLOGNA)).toBeNull();
    expect(keptWeather("2026-12-07", BOLOGNA)?.w.nowC).toBe(7);
    store.set([...store.keys()][0]!, "{no");
    expect(keptWeather("2026-12-07", BOLOGNA)).toBeNull();
  });

  it("fresh within the hour it speaks of, and an hour from when it came", () => {
    const it_ = { ...of(9), at: 1_000 };
    expect(isFresh(it_, 18, 2_000)).toBe(true);
    expect(isFresh(it_, 19, 2_000)).toBe(false);
    expect(isFresh(it_, 18, 1_000 + 3_600_000)).toBe(false);
    expect(isFresh(null, 18, 2_000)).toBe(false);
  });
});
