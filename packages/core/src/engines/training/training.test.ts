import { describe, expect, it } from "vitest";
import { addDays } from "../time/date";
import {
  deloadSuggestion,
  expectedSetS,
  paceVerdict,
  readiness,
  restAfter,
  restVerdict,
} from "./rests";
import type { SetForFlags } from "./sets";
import { dayBest, dayE1rm, duplicateSessions, e1rm, setFlags, totalLoad } from "./sets";

describe("e1RM (TR-21)", () => {
  it("Epley on the reps, RIR never added; 1–12 reps only", () => {
    expect(e1rm(8, 80)).toBeCloseTo(101.33, 2);
    expect(e1rm(13, 80)).toBeNull();
    expect(e1rm(0, 80)).toBeNull();
    expect(e1rm(5, 0)).toBeNull();
  });
  it("a day's forza stimata comes from its best serie, only when that has 1–10 reps (TR-21, Q-443 (a))", () => {
    // the best set has 8 reps: its e1RM
    expect(
      dayE1rm([
        { reps: 8, kg: 80 },
        { reps: 10, kg: 70 },
      ]),
    ).toBeCloseTo(101.33, 2);
    // the best set has 12 reps (60 × 1,4 = 84 over 60 × 10 → 80): none, never the weaker set
    expect(
      dayE1rm([
        { reps: 12, kg: 60 },
        { reps: 10, kg: 60 },
      ]),
    ).toBeNull();
    // a longer set that is weaker leaves the short one's
    expect(
      dayE1rm([
        { reps: 15, kg: 20 },
        { reps: 6, kg: 60 },
      ]),
    ).toBeCloseTo(72, 2);
    expect(dayE1rm([{ reps: 11, kg: 40 }])).toBeNull();
    expect(dayE1rm([{ reps: 10, kg: 0 }])).toBeNull();
    // that best set itself, whatever its reps (Q-580 (a)); the shorter on a tie, so it keeps one
    expect(
      dayBest([
        { reps: 10, kg: 60 },
        { reps: 12, kg: 60 },
      ]),
    ).toEqual({ reps: 12, kg: 60 });
    expect(
      dayE1rm([
        { reps: 15, kg: 80 },
        { reps: 6, kg: 100 },
      ]),
    ).toBeCloseTo(120, 5);
    expect(dayBest([{ reps: 10, kg: 0 }])).toBeNull();
  });
  it("a load is stored as the total: per dumbbell and per side count twice", () => {
    expect(totalLoad({ kg: 22.5, as: "perDumbbell" })).toBe(45);
    expect(totalLoad({ kg: 30, as: "perSide" })).toBe(60);
    expect(totalLoad({ kg: 100, as: "total" })).toBe(100);
  });
});

describe("flags asked before saving", () => {
  const set = (
    exercise: string,
    reps: number,
    kg: number,
    muscles = ["chest"],
  ): SetForFlags => ({
    exercise,
    muscles,
    reps,
    kg,
  });
  it("a jump of 60 % or more on the trend: per dumbbell or total?", () => {
    const trend = new Map([["press", 40]]);
    // 22.5 per dumbbell typed as a total of 45 would be fine; 70 is not.
    expect(setFlags([set("press", 8, 30)], trend)).toEqual([]);
    expect(setFlags([set("press", 8, 60)], trend)).toEqual([
      { type: "jump", exercise: "press", byPct: 90 }, // e1RM 8 × 60 = 76 against 40
    ]);
  });
  it("reps beyond what the load allows", () => {
    const trend = new Map([["squat", 120]]);
    // At 100 kg, the trend allows ≈ 6 reps to failure: 30 is implausible, 10 is a good day.
    expect(setFlags([set("squat", 10, 100, ["quads"])], trend)).toEqual([]);
    expect(setFlags([set("squat", 30, 100, ["quads"])], trend)).toEqual([
      { type: "implausibleReps", exercise: "squat", reps: 30, plausibleMax: 12 },
    ]);
  });
  it("tonnage out of proportion with the session's exercises for the same muscles", () => {
    const sets = [
      set("bench", 8, 60),
      set("incline", 10, 40),
      set("fly", 12, 14),
      set("dips", 10, 400),
    ];
    expect(setFlags(sets, new Map())).toEqual([
      { type: "tonnage", exercise: "dips", perSet: 4000, medianPerSet: 400 },
    ]);
  });
  it("warm-ups are not checked; a new exercise has no trend to jump from", () => {
    expect(
      setFlags([{ ...set("press", 8, 99), warmup: true }], new Map([["press", 40]])),
    ).toEqual([]);
    expect(setFlags([set("new", 8, 200)], new Map())).toEqual([]);
  });
  it("duplicated sessions: same day, routine and sets", () => {
    const sets = [{ exercise: "bench", reps: 8, kg: 60 }];
    const flags = duplicateSessions([
      { id: "a", day: "2026-10-17", routine: "push", sets },
      { id: "b", day: "2026-10-17", routine: "push", sets },
      { id: "c", day: "2026-10-18", routine: "push", sets },
    ]);
    expect(flags).toEqual([{ type: "duplicate", session: "b", of: "a" }]);
  });
});

describe("rests", () => {
  it("heavy compounds 2–3 min, other compounds 90–120 s, isolation 60–90 s", () => {
    expect(restAfter({ role: "compound", reps: 5 })).toEqual({ low: 120, high: 180 });
    expect(restAfter({ role: "compound", reps: 8, intensity: 0.86 })).toEqual({
      low: 120,
      high: 180,
    });
    expect(restAfter({ role: "compound", reps: 10 })).toEqual({ low: 90, high: 120 });
    expect(restAfter({ role: "isolation", reps: 12 })).toEqual({ low: 60, high: 90 });
  });
  it("between sides 0–15 s; after a warm-up 60–120 s (TR-12, Q-353 (a))", () => {
    expect(restAfter({ role: "isolation", reps: 12, otherSide: true })).toEqual({
      low: 0,
      high: 15,
    });
    const ramp = [0, 1, 2].map((index) =>
      restAfter({ role: "compound", reps: 5, warmup: { index, of: 3 } }),
    );
    expect(ramp).toEqual([0, 1, 2].map(() => ({ low: 60, high: 120 })));
  });
});

describe("gym mode's timing", () => {
  it("TR-63: a working rest is corta, nella fascia or lunga; a serie lenta or più veloce del solito (Q-352 (a), Q-354 (a))", () => {
    expect([59, 60, 180, 181].map((x) => restVerdict(x))).toEqual([
      "short",
      "in",
      "in",
      "long",
    ]);
    const usual = [4, 4, 4.2, 3.8, 4];
    // over 10 s a rep: lenta, whatever his usual
    expect(paceVerdict({ seconds: 101, reps: 10, usual: [] })).toBe("slow");
    // 2,7 s a rep is under 70 % of his 4 s: «più veloce del solito»
    expect(paceVerdict({ seconds: 27, reps: 10, usual })).toBe("fast");
    // 2,8 s is exactly 70 %: no mark; slower than usual: no mark; fewer than 5 set: no mark
    expect(paceVerdict({ seconds: 28, reps: 10, usual })).toBeNull();
    expect(paceVerdict({ seconds: 80, reps: 10, usual })).toBeNull();
    expect(paceVerdict({ seconds: 20, reps: 10, usual: [4, 4, 4, 4] })).toBeNull();
    // «usual» is his last 20 set (Q-442 (a)): 30 old set at 4 s, then 20 at 2,6 s — 2,5 s is his pace now
    const moved = [...Array<number>(30).fill(4), ...Array<number>(20).fill(2.6)];
    expect(paceVerdict({ seconds: 25, reps: 10, usual: moved })).toBeNull();
    expect(paceVerdict({ seconds: 25, reps: 10, usual: moved.slice(0, 30) })).toBe(
      "fast",
    );
    // the fixed band holds his usual (Q-445 (a), W-162): 10 reps in 2 s is troppo veloce even when
    // that is his habit, and set outside the band never make his «usual»
    const habit = Array<number>(20).fill(0.2);
    expect(paceVerdict({ seconds: 2, reps: 10, usual: habit })).toBe("too_fast");
    expect(paceVerdict({ seconds: 30, reps: 10, usual: habit })).toBeNull();
    expect(paceVerdict({ seconds: 5, reps: 10, usual: [] })).toBeNull();
    expect(paceVerdict({ seconds: 27, reps: 10, usual: [...usual, 0.2, 0.2, 12] })).toBe(
      "fast",
    );
  });

  it("reps × the exercise's learnt seconds per rep, plus the setup", () => {
    const timed = [
      { reps: 10, seconds: 30 },
      { reps: 8, seconds: 28 },
      { reps: 6, seconds: 24 },
    ];
    expect(expectedSetS({ reps: 10, role: "compound", timed })).toEqual({
      seconds: 45,
      learnt: true,
    });
    expect(expectedSetS({ reps: 10, role: "compound", timed: [] })).toEqual({
      seconds: 45,
      learnt: false,
    });
    expect(
      expectedSetS({ reps: 12, role: "isolation", timed: [], setupS: 5 }).seconds,
    ).toBe(38);
  });
});

describe("readiness (v1 ADR-0049)", () => {
  it("a short night, low energy or high stress", () => {
    expect(readiness({ sleptHours: 5.5, energy: 2, stress: 4 })).toEqual([
      "short_night",
      "low_energy",
      "high_stress",
    ]);
    expect(readiness({ sleptHours: 7, energy: 3, stress: 3 })).toEqual([]);
    expect(readiness({ sleptHours: null, energy: null, stress: null })).toEqual([]);
  });
});

describe("deload suggestion", () => {
  const today = "2026-10-17";
  const falling = (from: number) =>
    [0, 5, 10, 14].map((d, i) => ({ day: addDays(today, d - 14), kg: from - i * 2 }));
  const e1rmBy = new Map([
    ["squat", falling(140)],
    ["bench", falling(100)],
    ["row", falling(90)],
    ["curl", [0, 5, 10, 14].map((d) => ({ day: addDays(today, d - 14), kg: 40 }))],
  ]);
  it("e1RM falling on several exercises for two weeks, with low recovery", () => {
    expect(
      deloadSuggestion({ today, e1rm: e1rmBy, lowRecoveryDays: 6, weeklySets: [] }),
    ).toEqual({
      type: "falling",
      exercises: ["bench", "row", "squat"],
    });
    expect(
      deloadSuggestion({ today, e1rm: e1rmBy, lowRecoveryDays: 2, weeklySets: [] }),
    ).toBeNull();
  });
  it("after six weeks of rising volume", () => {
    const rising = [40, 42, 44, 46, 48, 50, 52];
    expect(
      deloadSuggestion({
        today,
        e1rm: new Map(),
        lowRecoveryDays: 0,
        weeklySets: rising,
      }),
    ).toEqual({
      type: "volume",
      weeks: 6,
    });
    expect(
      deloadSuggestion({
        today,
        e1rm: new Map(),
        lowRecoveryDays: 0,
        weeklySets: [40, 42, 41, 44, 46],
      }),
    ).toBeNull();
  });
});
