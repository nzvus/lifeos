import { describe, expect, it } from "vitest";
import { priceDay } from "./day";
import { DAY_TAGS, dayHours } from "./hours";

const DAY = "2026-11-23";
const midnight = new Date(DAY + "T00:00:00Z").getTime();
const at = (h: number, m = 0) => new Date(midnight + (h * 60 + m) * 60_000);
const minuteOf = (t: Date) => (t.getTime() - midnight) / 60_000;
const frame = { at: 240, end: 1680 };
const p = {
  body: { sex: "male" as const, kg: 76.8, heightCm: 183, age: 30 },
  yesterdayTails: [],
  eatenKcal: 2400,
};
const mid = (r: { low: number; high: number }) => (r.low + r.high) / 2;
const session = {
  id: "push",
  day: DAY,
  minutes: 70,
  start: at(18),
  end: at(19, 10),
  exercises: [
    {
      pattern: "bench_press",
      cardio: false,
      cardioMin: null,
      sets: [{ reps: 8, kg: 70, rir: 2, start: null, end: null }],
    },
  ],
};
const walk = {
  id: "w",
  day: DAY,
  start: at(8),
  end: at(8, 20),
  mode: "walk",
  walkingM: 1500,
};
const read = (steps: number, h?: number) => ({
  day: DAY,
  steps,
  level: null,
  at: h === undefined ? null : at(h),
});

describe("dayHours — a priced day hour by hour (MOD-65)", () => {
  it("at the day's end the spend is the day's total, whatever has an hour (totals = parts)", () => {
    for (const rows of [
      { steps: [read(11000)], sessions: [], trips: [] },
      { steps: [read(4200, 13), read(11000, 22)], sessions: [session], trips: [walk] },
      { steps: [], sessions: [session], trips: [walk] },
    ]) {
      const d = priceDay(rows, DAY, p);
      const hrs = dayHours(d, minuteOf, frame);
      expect(hrs.spentAt(frame.end)).toBeCloseTo(mid(d.prior.total), 6);
      expect(hrs.spentAt(frame.end + 600)).toBeCloseTo(mid(d.prior.total), 6);
      expect(hrs.spentAt(frame.at)).toBe(0);
    }
  });

  it("one closing number a day (his 44 of 50 days): the spend runs with the clock, nothing placed", () => {
    const d = priceDay({ steps: [read(11000)], sessions: [], trips: [] }, DAY, p);
    const hrs = dayHours(d, minuteOf, frame);
    expect(hrs.placed).toBe(0);
    expect(hrs.cuts).toEqual([]);
    expect(hrs.spentAt(240 + 720)).toBeCloseTo(mid(d.prior.total) / 2, 6);
    expect(hrs.stepsAt(1000)).toBe(0);
    expect(hrs.motion).toEqual([{ at: 240, end: 1680, state: "unknown" }]);
  });

  it("readings, a walk and a session: each spent where it happened; the steps by reading", () => {
    const rows = {
      steps: [read(4200, 13), read(11000, 22)],
      sessions: [session],
      trips: [walk],
    };
    const d = priceDay(rows, DAY, p);
    const hrs = dayHours(d, minuteOf, frame, 0.9);
    expect(hrs.placed).toBe(4);
    expect(hrs.readings.map((r) => [r.at, r.step])).toEqual([
      [13 * 60, 4200],
      [22 * 60, 6800],
    ]);
    // the walk's 1 975 steps are placed before any reading, never added to one
    expect(hrs.stepsAt(8 * 60 + 20)).toBe(1975);
    expect(hrs.stepsAt(14 * 60)).toBe(4200);
    expect(hrs.stepsAt(23 * 60)).toBe(11000);
    // the session's hour holds its cost × k on top of the clock's pace
    const before = hrs.spentAt(18 * 60);
    const after = hrs.spentAt(19 * 60 + 10);
    const pace = (hrs.spentAt(3 * 60 + 240) - hrs.spentAt(240 + 120)) / 60;
    expect(after - before).toBeGreaterThan(mid(d.sessions[0]!.prior) * 0.9);
    expect(pace).toBeGreaterThan(0);
    expect(hrs.spentAt(frame.end)).toBeCloseTo(mid(d.prior.total) * 0.9, 6);
    const stateAt = (m: number) => hrs.motion.find((s) => s.at <= m && m < s.end)?.state;
    expect(stateAt(8 * 60 + 5)).toBe("moving");
    expect(stateAt(18 * 60 + 5)).toBe("moving");
    // before the first reading nothing says how he moved: non so (PRD-22)
    expect(stateAt(6 * 60)).toBe("unknown");
    expect(stateAt(23 * 60)).toBe("unknown");
  });
});

describe("dayHours — digerire after each pasto (MOD-65, Q-190)", () => {
  const meal = (h: number, m = 0) => ({
    day: DAY,
    kcal: 700,
    estimated: false,
    at: at(h, m),
    protein: 50,
    carbs: 80,
    fat: 20,
  });
  const rows = { steps: [], sessions: [], trips: [] };

  it("each pasto's digerire by its macros, placed after it; the day still adds up", () => {
    const meals = [meal(8), meal(13), meal(23, 30)];
    const d = priceDay(rows, DAY, { ...p, eatenKcal: 2100, meals });
    const hrs = dayHours(d, minuteOf, frame);
    expect(d.meals.map((m) => Math.round(mid(m.tef)))).toEqual([77, 77, 77]); // 40–60 + 16–32 + 0–5,4
    expect(mid(d.prior.tef!)).toBeCloseTo(3 * mid(d.meals[0]!.tef), 6);
    // totals = parts, a pasto at 23:30 included: its tail stays in the day
    expect(hrs.spentAt(frame.end)).toBeCloseTo(mid(d.prior.total), 6);
    // the hour after lunch spends more than the hour before it
    const hour = (h: number) => hrs.spentAt((h + 1) * 60) - hrs.spentAt(h * 60);
    // 19 % of 77 kcal in its first hour, less breakfast's fading tail
    expect(hour(13) - hour(12)).toBeGreaterThan(10);
    // without an hour, a pasto runs with the clock: nothing placed for it
    const none = priceDay(rows, DAY, { ...p, meals: [{ ...meal(8), at: null }] });
    expect(dayHours(none, minuteOf, frame).cuts).toEqual([]);
  });

  it("a pasto with no macros: the mixed share (8–12 %) of its kcal, as before", () => {
    const d = priceDay(rows, DAY, {
      ...p,
      eatenKcal: 700,
      meals: [{ day: DAY, kcal: 700, estimated: true, at: at(13) }],
    });
    expect(d.prior.tef).toEqual({ low: 56, high: 84 });
  });
});

describe("dayHours — the night at its own rate, the steps from waking (MOD-65, Q-190)", () => {
  // his 30 Nov in short: asleep 00:28–06:44 (filed on the day), a first reading of 1 500 at 9:00
  const sleeps = [{ day: DAY, start: at(0, 28), end: at(6, 44) }];
  const rows = {
    steps: [read(1500, 9), read(8000, 21)],
    sessions: [],
    trips: [],
    sleeps,
  };

  it("asleep, the base runs at 0,95 × BMR; the hours awake take the rest; the day adds up", () => {
    const d = priceDay(rows, DAY, p);
    const hrs = dayHours(d, minuteOf, frame);
    const hour = (h: number) => hrs.spentAt((h + 1) * 60) - hrs.spentAt(h * 60);
    expect(hour(5)).toBeCloseTo((0.95 * d.prior.bmr) / 24, 6);
    expect(hour(12)).toBeGreaterThan(hour(5) * 1.2);
    expect(hrs.spentAt(frame.end)).toBeCloseTo(mid(d.prior.total), 6);
    // without a sleep: the clock's even pace, as before
    const none = priceDay({ ...rows, sleeps: [] }, DAY, p);
    const flat = dayHours(none, minuteOf, frame);
    expect(flat.spentAt(5 * 60) - flat.spentAt(4 * 60)).toBeGreaterThan(hour(5));
  });

  it("the first reading's steps start at waking, not at the day's boundary", () => {
    const d = priceDay(rows, DAY, p);
    const hrs = dayHours(d, minuteOf, frame);
    const none = dayHours(priceDay({ ...rows, sleeps: [] }, DAY, p), minuteOf, frame);
    // 4:00–6:44 asleep: no step there, so the hours awake before 9:00 hold them all
    expect(hrs.cuts).toContain(6 * 60 + 44);
    expect(none.cuts).toContain(240);
    expect(hrs.cuts.filter((c) => c > 240 && c < 6 * 60 + 44)).toEqual([]);
  });

  it("the consumo's pieces by hour add up to the spend at every minute, each to its piece (fault 3)", () => {
    for (const r of [
      rows,
      {
        steps: [read(4200, 13), read(11000, 22)],
        sessions: [session],
        trips: [walk],
        sleeps,
      },
      { steps: [read(11000)], sessions: [session], trips: [], sleeps: [] },
    ]) {
      for (const k of [1, 0.9]) {
        const d = priceDay(r, DAY, p);
        const hrs = dayHours(d, minuteOf, frame, k);
        for (let m = frame.at; m <= frame.end; m += 15) {
          const sum = DAY_TAGS.reduce((a, t) => a + hrs.spentAt(m, t), 0);
          expect(sum).toBeCloseTo(hrs.spentAt(m), 6);
        }
        const end = (t: (typeof DAY_TAGS)[number]) => hrs.spentAt(frame.end, t);
        expect(end("base")).toBeCloseTo(d.prior.bmr * k, 6);
        expect(end("passi")).toBeCloseTo(
          mid(d.prior.steps ?? { low: 0, high: 0 }) * k,
          6,
        );
        expect(end("allenamento")).toBeCloseTo(mid(d.prior.training) * k, 6);
        expect(end("digerire")).toBeCloseTo(
          mid(d.prior.tef ?? { low: 0, high: 0 }) * k,
          6,
        );
        expect(end("giornata")).toBeGreaterThan(0);
      }
    }
    // asleep, only the base runs, at the night's rate
    const d = priceDay(rows, DAY, p);
    const hrs = dayHours(d, minuteOf, frame);
    const hour = (t: (typeof DAY_TAGS)[number]) =>
      hrs.spentAt(6 * 60, t) - hrs.spentAt(5 * 60, t);
    expect(hour("base")).toBeCloseTo((0.95 * d.prior.bmr) / 24, 6);
    expect(hour("giornata")).toBeCloseTo(0, 6);
  });
});
