import { describe, expect, it } from "vitest";
import type { IsoDate } from "@lifeos/core/engines/time";
import { exerciseTrend } from "./exercise-trend";

const set = { reps: 10, loadKg: "50", rir: null };
const s = (day: string, n: number, best: number | null, id?: string) => ({
  day: day as IsoDate,
  sets: Array.from({ length: n }, () => set),
  best,
  ...(id ? { sessionId: id } : {}),
});

describe("an esercizio's time chart (VIS-115, TR-21, TR-25)", () => {
  it("its sessions oldest first: Forza, working sets in 7 days, the session's voto", () => {
    const t = exerciseTrend(
      [
        s("2026-11-30", 3, 70, "c"),
        s("2026-11-20", 3, 66, "a"),
        s("2026-11-25", 4, 68.04, "b"),
      ],
      new Map([
        ["a", 80],
        ["c", 100],
      ]),
    )!;
    expect(t.days).toEqual(["2026-11-20", "2026-11-25", "2026-11-30"]);
    expect(t.forza).toEqual([66, 68, 70]);
    // 25 Nov: its own 4 and 20 Nov's 3 (5 days before); 30 Nov: 25's 4 + its 3, 20 Nov is 10 days back
    expect(t.volume).toEqual([3, 7, 7]);
    expect(t.voto).toEqual([80, null, 100]);
  });
  it("only the 90 days up to its newest; under two sessions, no chart", () => {
    const t = exerciseTrend(
      [s("2026-11-30", 3, 70), s("2026-11-29", 3, 70), s("2026-08-01", 3, 50)],
      new Map(),
    )!;
    expect(t.days).toEqual(["2026-11-29", "2026-11-30"]);
    expect(exerciseTrend([s("2026-11-30", 3, 70)], new Map())).toBeNull();
  });
});
