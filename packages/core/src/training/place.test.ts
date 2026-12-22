import { describe, expect, it } from "vitest";
import { DEFAULT_TIMING } from "../engines/training";
import { addDays, type IsoDate } from "../engines/time";
import { adviseExercise } from "./advice";
import type { HistorySession, HistorySet } from "./history";
import { comparable, mainMuscle, openPlacesOf, placesOf, type InSession } from "./place";

const T0 = Date.parse("2026-03-02T08:00:00Z");
/** Three working sets begun `min` minutes into the session; null: no clock. */
const work = (min: number | null): InSession["sets"] =>
  [0, 1, 2].map((k) => ({
    warmup: false,
    startedAt: min === null ? null : T0 + (min + k * 3) * 60_000,
    endedAt: min === null ? null : T0 + (min + k * 3 + 1) * 60_000,
  }));
const at = (
  id: string,
  muscle: string | null,
  position: number,
  sets: InSession["sets"] = [],
  skipped = false,
): InSession => ({ id, muscle, position, sets, skipped });
const places = (...xs: InSession[]) => Object.fromEntries(placesOf(xs));

describe("an exercise's place in its session (TR-20, Q-638 (a))", () => {
  it("counts the exercises for its main muscle before it, not the session's", () => {
    expect(
      places(
        at("press", "chest", 0, work(0)),
        at("pushdown", "triceps", 1, work(15)),
        at("overhead", "triceps", 2, work(30)),
      ),
    ).toEqual({ press: 0, pushdown: 0, overhead: 1 });
  });
  it("a swapped pair: the sets' clock over the stored position (TR-01)", () => {
    expect(
      places(at("a", "triceps", 0, work(20)), at("b", "triceps", 1, work(0))),
    ).toEqual({ a: 1, b: 0 });
  });
  it("a session with no clock, or one exercise without: the stored position", () => {
    expect(
      places(at("a", "triceps", 0, work(null)), at("b", "triceps", 1, work(null))),
    ).toEqual({ a: 0, b: 1 });
    expect(
      places(at("a", "triceps", 0, work(null)), at("b", "triceps", 1, work(0))),
    ).toEqual({ a: 0, b: 1 });
  });
  it("in the gym: after those begun and those planned before it, again after a reorder", () => {
    // nothing begun: the plan; reordered, the other way
    expect(places(at("a", "abs", 0), at("b", "abs", 1))).toEqual({ a: 0, b: 1 });
    expect(places(at("a", "abs", 1), at("b", "abs", 0))).toEqual({ a: 1, b: 0 });
    // the second one begun first: the first is now second, a third still third
    expect(
      places(at("a", "abs", 0), at("b", "abs", 1, work(0)), at("c", "abs", 2)),
    ).toEqual({ a: 1, b: 0, c: 2 });
  });
  it("opened before one planned earlier: only those begun come before it (W-221)", () => {
    const open = (...xs: InSession[]) => Object.fromEntries(openPlacesOf(xs));
    expect(open(at("a", "abs", 0), at("b", "abs", 1))).toEqual({ a: 0, b: 0 });
    expect(
      open(at("a", "abs", 0), at("b", "abs", 1, work(0)), at("c", "abs", 2)),
    ).toEqual({ a: 1, b: 0, c: 1 });
    expect(
      open(at("a", "abs", 0, work(20)), at("b", "abs", 1, work(0)), at("n", null, 2)),
    ).toEqual({ a: 1, b: 0, n: 0 });
  });
  it("a skipped one, a warm-up alone, a cardio and no muscle tire nothing", () => {
    const warm = work(0).map((s) => ({ ...s, warmup: true }));
    expect(
      places(
        at("skipped", "quads", 0, [], true),
        at("run", mainMuscle({ kind: "cardio", muscles: ["quads"] }), 1, work(0)),
        at("warm", "quads", 2, warm),
        at("squat", "quads", 3, work(20)),
        at("odd", null, 4, work(40)),
      ),
    ).toMatchObject({ run: 0, squat: 0, odd: 0 });
  });
});

const set = (reps: number, kg: string): HistorySet => ({
  reps,
  loadKg: kg,
  rir: null,
  warmup: false,
  side: null,
  durationS: null,
  startedAt: null,
  endedAt: null,
});
const D0: IsoDate = "2026-03-02";
const session = (after: number, place: number, reps: number[]): HistorySession => ({
  day: addDays(D0, after),
  sessionId: "s" + after,
  before: 0,
  place,
  sets: reps.map((r) => set(r, "20")),
});
const advise = (history: HistorySession[], now?: { place: number; day: IsoDate }) =>
  adviseExercise({
    pattern: "triceps_extension",
    unilateral: false,
    history,
    now,
    timing: { ...DEFAULT_TIMING, learnt: {} } as never,
  });
const repsOf = (a: ReturnType<typeof advise>) => a.last.map((s) => s.reps);

describe("the session an exercise starts from (TR-20, TR-24, Q-638 (a))", () => {
  const swapped = [session(0, 0, [14, 13, 12]), session(4, 1, [9, 8, 7])];
  it("a swapped pair: the last one at that place, for «l'ultima volta» and the proposal", () => {
    const now = { place: 0, day: addDays(D0, 8) };
    const a = advise(swapped, now);
    expect(repsOf(a)).toEqual([14, 13, 12]);
    expect(a.proposed).toEqual(advise([swapped[0]!]).proposed);
    expect(repsOf(advise(swapped, { ...now, place: 1 }))).toEqual([9, 8, 7]);
  });
  it("no session at that place: the last one, as before", () => {
    const a = advise(swapped, { place: 2, day: addDays(D0, 8) });
    expect(a).toEqual(advise(swapped));
    expect(repsOf(a)).toEqual([9, 8, 7]);
  });
  it("one six weeks old counts, a day more does not", () => {
    expect(comparable(swapped, { place: 0, day: addDays(D0, 42) })).toEqual([swapped[0]]);
    expect(comparable(swapped, { place: 0, day: addDays(D0, 43) })).toEqual(swapped);
    expect(comparable([], { place: 0, day: D0 })).toEqual([]);
  });
  it("on a synthetic history the miss after a swap falls to nothing", () => {
    // the place changes every other session; second, it always loses the same reps
    const list = Array.from({ length: 12 }, (_, i) => {
      const place = Math.floor(i / 2) % 2;
      return session(i * 4, place, place ? [8, 8, 8] : [13, 13, 13]);
    });
    const miss = (withPlace: boolean) => {
      const swaps = list.flatMap((s, i) => {
        const past = list.slice(0, i);
        // the first time at a place has nothing to be compared with
        if (!past.some((x) => x.place === s.place) || past.at(-1)!.place === s.place)
          return [];
        const a = advise(past, withPlace ? s : undefined);
        return [Math.abs(s.sets[2]!.reps! - a.last[2]!.reps!)];
      });
      expect(swaps.length).toBeGreaterThan(3);
      return swaps.reduce((x, y) => x + y, 0) / swaps.length;
    };
    expect(miss(false)).toBe(5);
    expect(miss(true)).toBe(0);
  });
});
