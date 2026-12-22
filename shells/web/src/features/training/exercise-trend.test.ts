import { describe, expect, it } from "vitest";
import type { IsoDate } from "@lifeos/core/engines/time";
import { exerciseTrend, trendData } from "./exercise-trend";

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

describe("a day with no forza says what was done (W-218, Q-580 (a))", () => {
  type Row = [reps: number | null, kg: string | null, durationS?: number];
  const day = (d: string, best: number | null, rows: Row[]) => ({
    day: d as IsoDate,
    best,
    sets: rows.map(([reps, loadKg, durationS]) => ({
      reps,
      loadKg,
      rir: null,
      durationS: durationS ?? null,
    })),
  });
  const says = (...days: ReturnType<typeof day>[]) => {
    const strength = trendData(exerciseTrend(days, new Map())!, { fam: "train" })
      .lines[0]!;
    // no forza is made up for it
    expect(strength.values).toEqual(days.map((x) => x.best));
    return strength.says!.map(
      (x) =>
        x &&
        [x.text, x.was]
          .filter(Boolean)
          .join(" was ")
          .replace(/\u00a0/g, " "),
    );
  };
  it("its best serie's reps at the load, the last time's beside at the same load only", () => {
    expect(
      says(
        day("2026-11-01", null, [[12, "25"]]),
        day("2026-11-05", null, [
          [11, "25"],
          [14, "25"],
        ]),
        day("2026-11-09", null, [[12, "27.5"]]),
      ),
    ).toEqual(["12 × 25 kg", "14 × 25 kg was 12", "12 × 27,5 kg"]);
  });
  it("a day with a forza says it, the last time's beside when it had one", () => {
    expect(
      says(
        day("2026-11-01", 80, [[10, "60"]]),
        day("2026-11-05", 84, [[5, "72"]]),
        day("2026-11-09", null, [[15, "60"]]),
        day("2026-11-12", 80, [[10, "60"]]),
      ),
    ).toEqual(["80 kg", "84 kg was 80", "15 × 60 kg", "80 kg"]);
  });
  it("no load: the reps, or the seconds; nothing done to say, nothing said", () => {
    expect(
      says(
        day("2026-11-01", null, [[15, null]]),
        day("2026-11-05", null, [[18, "0"]]),
        day("2026-11-09", null, [[null, null, 40]]),
        day("2026-11-12", null, [[null, null]]),
      ),
    ).toEqual(["15 rip", "18 rip was 15", "0:40", null]);
  });
});
