import { describe, expect, it } from "vitest";
import type { NutrientsData } from "@lifeos/kit";
import { period, periodPills, rowKcal, trainingOf, weightChange } from "./period";

const day = (kcal: number, protein: number, t = 2000): NutrientsData => ({
  kcal: { v: kcal, t },
  macros: [{ key: "protein", v: protein, t: 150 }],
  limits: [{ key: "salt", v: 5, t: 6 }],
});

describe("«Il periodo»", () => {
  it("averages the days with something eaten, and lists every day", () => {
    const p = period([
      { day: "2026-10-15", nutrients: day(2000, 140) },
      { day: "2026-10-16", nutrients: day(0, 0) },
      { day: "2026-10-17", nutrients: day(2400, 160, 2200) },
      { day: "2026-10-18", nutrients: null },
    ]);
    expect(p.logged).toBe(2);
    expect(p.nutrients).toEqual({
      kcal: { v: 2200, t: 2100 },
      macros: [{ key: "protein", v: 150, t: 150 }],
      limits: [{ key: "salt", v: 5, t: 6 }],
    });
    expect(p.rows.map((r) => r.kcal)).toEqual([2000, null, 2400, null]);
    expect(period([{ day: "2026-10-18", nutrients: null }]).nutrients).toBeNull();
  });

  it("a day said roughly: its row the range, the mean its middle and «≈», its grams the log's (BD-46)", () => {
    const p = period([
      { day: "2026-10-15", nutrients: day(2000, 140) },
      {
        day: "2026-10-16",
        nutrients: day(1640, 60),
        rough: { low: null, high: 7000 },
      },
      { day: "2026-10-17", nutrients: day(0, 0), rough: { low: 3000, high: 3000 } },
      { day: "2026-10-18", nutrients: null },
    ]);
    expect(p.rows.map(rowKcal)).toEqual([
      "2.000 / 2.000\u00a0kcal",
      "≈\u00a01.640–7.000\u00a0kcal",
      "≈\u00a03.000\u00a0kcal",
      "—",
    ]);
    expect(p.logged).toBe(3);
    expect(p.nutrients!.kcal).toEqual({
      v: (2000 + 4320 + 3000) / 3,
      t: 2000,
      about: true,
    });
    expect(p.nutrients!.macros[0]!.v).toBe(100);
    const alone = period([
      { day: "2026-10-18", nutrients: null, rough: { low: null, high: 3000 } },
    ]);
    // with none logged it is a day with food, its middle the mean
    const empty = period([
      { day: "2026-10-18", nutrients: day(0, 0), rough: { low: null, high: 2500 } },
      { day: "2026-10-19", nutrients: day(0, 0) },
    ]);
    expect([empty.logged, empty.nutrients!.kcal]).toEqual([
      1,
      { v: 1250, t: 2000, about: true },
    ]);
    expect([alone.logged, alone.nutrients, alone.rows.map(rowKcal)]).toEqual([
      1,
      null,
      ["≈\u00a00–3.000\u00a0kcal"],
    ]);
  });
});

describe("the period's weight", () => {
  it("compares the first and the last week's means", () => {
    const w = weightChange([
      { day: "2026-09-20", kg: 80 },
      { day: "2026-09-22", kg: 79 },
      { day: "2026-10-14", kg: 78 },
      { day: "2026-10-16", kg: 77 },
    ]);
    expect(w).toEqual({ from: 79.5, to: 77.5, delta: -2, n: 4 });
    expect(weightChange([{ day: "2026-10-16", kg: 77 }])).toBeNull();
  });
});

describe("the period's training", () => {
  it("adds the sessions, sets and minutes, and gives sessions per week", () => {
    const days = Array.from({ length: 14 }, (_, i) =>
      i % 2 === 0
        ? { sessions: 1, workSets: 12, minutes: 60 }
        : { sessions: 0, workSets: 0, minutes: 0 },
    );
    expect(trainingOf(days)).toEqual({
      sessions: 7,
      workSets: 84,
      minutes: 420,
      perWeek: 3.5,
    });
  });
});

describe("the period box's pills", () => {
  it("sessions, mean sleep (warn under 7 h), the weight's way", () => {
    const night = (h: number) => ({
      day: "d",
      start: new Date(0),
      end: new Date(h * 3_600_000),
    });
    const pills = periodPills({
      sessions: 4,
      nights: [night(6.5), night(7)],
      weight: { from: 77.04, to: 76.31 },
    });
    expect(pills.map((p) => [p.t.replace(/\u00a0/g, " "), p.state])).toEqual([
      ["4 sessioni", undefined],
      ["sonno 6,8 h", "warn"],
      ["peso 77 → 76,3", undefined],
    ]);
    expect(periodPills({ sessions: 0, nights: [], weight: null })).toEqual([]);
  });
});
