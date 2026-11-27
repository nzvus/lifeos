import { describe, expect, it } from "vitest";
import { DEFAULT_TIMING } from "@/core/engines/training";
import { adviseExercise } from "@/core/training";
import type { HistorySession, HistorySet } from "@/core/training/history";
import { exerciseVoti, pastProgressions } from "./session-score";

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
const session = (day: string, reps: number[]): HistorySession => ({
  day,
  sessionId: "s" + day,
  before: 0,
  place: 0,
  sets: reps.map((r) => set(r, "60")),
});

// R-298 (3): his usual progressione, each past session against what was proposed from the ones
// before it (MOD-43 history reference, TR-30).
describe("pastProgressions (MOD-43, TR-30)", () => {
  const advise = (_: string, h: readonly HistorySession[]) =>
    adviseExercise({
      pattern: "horizontal_press",
      unilateral: false,
      history: h,
      timing: { ...DEFAULT_TIMING, learnt: {} } as never,
    });
  it("one share per past session, oldest first, the last six", () => {
    const days = ["01", "03", "05", "07", "09", "11", "13", "15"];
    const h = days.map((d, i) => session("2026-11-" + d, [8 + (i % 2), 7, 6]));
    const out = pastProgressions(new Map([["press", h]]), advise);
    expect(out).toHaveLength(6);
    for (const x of out) expect(x === null || (x >= 0 && x <= 1)).toBe(true);
  });
  it("nothing to compare, no share", () => {
    expect(pastProgressions(new Map(), advise)).toEqual([]);
  });
});

// A5, his §141 and 27 Nov: an esercizio's own voto in each session, the session's criteria on it
describe("exerciseVoti (A5; Q-57 (a))", () => {
  const advise = (_: string, h: readonly HistorySession[]) =>
    adviseExercise({
      pattern: "horizontal_press",
      unilateral: false,
      history: h,
      timing: { ...DEFAULT_TIMING, learnt: {} } as never,
    });
  it("one voto per session with work sets, newest first, each 0–100", () => {
    const h = ["01", "04", "08"].map((d) => session("2026-11-" + d, [10, 9, 8]));
    const out = exerciseVoti(new Map([["press", h]]), advise, {} as never).get("press")!;
    expect(out.map((x) => x.day)).toEqual(["2026-11-08", "2026-11-04", "2026-11-01"]);
    for (const x of out) {
      expect(x.score.value).toBeGreaterThanOrEqual(0);
      expect(x.score.value).toBeLessThanOrEqual(100);
    }
  });
  it("a session of warm-ups only has none", () => {
    const warm = {
      ...session("2026-11-02", [10]),
      sets: [{ ...set(10, "20"), warmup: true }],
    };
    expect(
      exerciseVoti(new Map([["press", [warm]]]), advise, {} as never).get("press"),
    ).toEqual([]);
  });
});
