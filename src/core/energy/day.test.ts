import { describe, expect, it } from "vitest";
import {
  activitySteps,
  daySteps,
  offSpanRate,
  plannedSessionCost,
  priceDay,
  priceSession,
} from "./day";

const run = (cardioM: number | null) => ({
  id: "r",
  day: "2026-10-28",
  minutes: 28,
  exercises: [{ pattern: "run", cardio: true, cardioMin: 28, cardioM, sets: [] }],
});

describe("priceSession (energy-day.md §5, activity.md §5)", () => {
  it("a run with its distance goes by ACSM: 5 km in 28 min at 77 kg ≈ 10,2 net MET × 28 min", () => {
    const s = priceSession(run(5000), { kg: 77, bmr: 1800 });
    // (11.2 ± 10 % − 1) × 77 kg × 28/60 h
    expect(s.burn.low).toBeCloseTo((11.2 * 0.9 - 1) * 77 * (28 / 60), -1);
    expect(s.burn.high).toBeCloseTo((11.2 * 1.1 - 1) * 77 * (28 / 60), -1);
    expect(s.prior.low).toBeCloseTo(s.burn.low * 0.75, 6);
  });
  it("without a distance, the mode's MET band (run 8–11)", () => {
    const s = priceSession(run(null), { kg: 77, bmr: 1800 });
    expect(s.burn.low).toBeCloseTo(7 * 77 * (28 / 60), 6);
    expect(s.burn.high).toBeCloseTo(10 * 77 * (28 / 60), 6);
  });
});

describe("activitySteps (activity.md §8)", () => {
  it("a 5 km run in 28 min: 165 steps a minute; a 2 km walk by the stride of 183 cm", () => {
    expect(activitySteps([run(5000)], 183)).toBe(4620);
    const walk = {
      ...run(2000),
      exercises: [
        { pattern: "walk", cardio: true, cardioMin: 25, cardioM: 2000, sets: [] },
      ],
    };
    expect(activitySteps([walk], 183)).toBe(Math.round(2000 / (0.415 * 1.83)));
  });
  it("a bike or a run with no distance takes nothing out", () => {
    const bike = {
      ...run(10000),
      exercises: [
        { pattern: "bike", cardio: true, cardioMin: 30, cardioM: 10000, sets: [] },
      ],
    };
    expect(activitySteps([bike, run(null)], 183)).toBe(0);
  });
});

describe("plannedSessionCost", () => {
  it("the median length of the sessions read, 3,5–5 MET net of rest, × 0,75 for the day", () => {
    const done = [53, 63, 40].map((minutes, i) => ({
      ...run(null),
      id: "s" + i,
      minutes,
    }));
    const c = plannedSessionCost(done, 77);
    expect(c.minutes).toBe(53);
    expect(c.burn.low).toBeCloseTo(2.5 * 77 * (53 / 60), 6);
    expect(c.prior.high).toBeCloseTo(4 * 77 * (53 / 60) * 0.75, 6);
  });
  it("no session read: 60 min", () => {
    expect(plannedSessionCost([], 77).minutes).toBe(60);
  });
});

describe("his usual steps beyond the spans (BD-40, BD-43, W-172, Q-478 (a); his 9–11 Dec export)", () => {
  const body = { kg: 76.7, heightCm: 183 };
  const t = (d: string, hhmm: string) => new Date(`2026-12-${d}T${hhmm}:00Z`);
  const walk = (d: string, from: string, to: string, m: number) => ({
    id: d + from,
    day: `2026-12-${d}` as const,
    start: t(d, from),
    // his 9 Dec walk ended at 10:58:23, the watch's total typed at 10:58 (AS_IT_ENDS_MS)
    end: new Date(t(d, to).getTime() + (d === "09" ? 23_000 : 0)),
    mode: "walk",
    walkingM: m,
  });
  const night = (d: string, end: string) => ({
    day: `2026-12-${d}` as const,
    start: null,
    end: t(d, end),
  });
  const reading = (d: string, hhmm: string, steps: number) => ({
    day: `2026-12-${d}` as const,
    steps,
    level: null,
    at: t(d, hhmm),
  });
  // his three days: a watch total typed right after the walks
  const rows = {
    steps: [
      reading("09", "10:58", 4529),
      reading("10", "08:45", 7058),
      reading("11", "10:56", 3660),
    ],
    sessions: [],
    trips: [
      walk("09", "10:28", "10:58", 2300),
      walk("10", "06:00", "06:30", 2300),
      walk("10", "07:12", "07:42", 2300),
      walk("11", "09:30", "09:47", 1200),
      walk("11", "10:00", "10:17", 1200),
      walk("12", "09:00", "09:30", 2300),
    ],
    sleeps: [
      night("09", "06:30"),
      night("10", "05:30"),
      night("11", "06:30"),
      night("12", "06:00"),
    ],
  };

  it("learns his rate by the hour awake: the median of his days, inside the standard", () => {
    // a walk of 2.300 m is 3.029 steps: 9 Dec 1.500 in 4,47 h · 10 Dec 1.000 in 3,25 h · 11 Dec 500 in 4,43 h → 336 · 308 · 113
    expect(offSpanRate(rows, "2026-12-12", body)).toBeCloseTo(307.7, 1);
    // fewer than three days: no rate, never an assumed one (BD-40)
    expect(offSpanRate(rows, "2026-12-11", body)).toBeNull();
  });

  it("a day with a walk and no reading after it: the walk plus his usual steps till its end", () => {
    const d = daySteps(rows, "2026-12-12", body);
    // 2.300 m ÷ 0,7595 m = 3.029; 3,5 h awake × 307,7 = 1.077
    expect(d.usual).toEqual({ steps: 1077, perHour: 308 });
    expect(d.total).toBe(3029 + 1077);
  });

  it("a reading after the walks wins: no estimate", () => {
    const d = daySteps(rows, "2026-12-11", body);
    expect(d.usual).toBeNull();
    expect(d.total).toBe(3660);
  });
});

describe("daySteps — readings and spans on foot (BD-40, BD-43; his export, count-of-day R1–R6)", () => {
  const body = { kg: 75.2, heightCm: 183 };
  const at = (hhmm: string) => new Date("2026-11-04T" + hhmm + ":00Z");
  const trip = (
    id: string,
    from: string,
    to: string,
    mode: string,
    walkingM: number | null,
  ) => ({ id, day: "2026-11-04", start: at(from), end: at(to), mode, walkingM });
  const read = (steps: number, hhmm?: string) => ({
    day: "2026-11-04",
    steps,
    level: null,
    at: hhmm ? at(hhmm) : null,
  });

  it("several readings a day: the last is the day's total, never their sum (BD-40)", () => {
    const d = daySteps(
      { steps: [read(10300, "22:00"), read(4200, "13:10")], sessions: [], trips: [] },
      "2026-11-04",
      body,
    );
    expect(d.total).toBe(10300);
    expect(d.readings).toHaveLength(2);
  });

  it("his 4 Nov: trips logged twice and a walk inside one count once, inside the reading (BD-43)", () => {
    const d = daySteps(
      {
        steps: [read(10000)],
        sessions: [],
        trips: [
          trip("a", "15:51", "16:31", "mixed", 750),
          trip("b", "16:17", "16:34", "walk", 1200),
          trip("c", "15:51", "16:31", "mixed", 750),
          trip("d", "16:17", "16:34", "walk", 1200),
        ],
      },
      "2026-11-04",
      body,
    );
    expect(d.total).toBe(10000);
    expect(d.spans.map((s) => s.id)).toEqual(["a"]);
    // 750 m ÷ (0,415 × 1,83 m)
    expect(d.spans[0]!.steps).toBe(988);
  });

  it("a trip that also rides: its part on foot at the usual walking pace; a walk at its own (BD-15)", () => {
    const d = daySteps(
      {
        steps: [],
        sessions: [],
        trips: [
          trip("bus", "08:00", "08:40", "mixed", 750),
          trip("walk", "17:00", "17:30", "walk", 2300),
          trip("car", "19:00", "19:20", "car", null),
        ],
      },
      "2026-11-04",
      body,
    );
    expect(d.spans.map((s) => s.id)).toEqual(["bus", "walk"]);
    // no reading: the spans count alone (R6)
    expect(d.total).toBe(988 + 3029);
    // 750 m at 80 m/min = 9,4 min at 3,29 MET net of 1: (3,29 ± 10 % − 1) × 75,2 kg × 9,4 / 60 h
    const met = (3.5 + 0.1 * 80) / 3.5;
    expect(d.spans[0]!.burn!.low).toBeCloseTo((met * 0.9 - 1) * 75.2 * (9.375 / 60), 6);
    // 2 300 m in 30 min: 76,7 m/min
    const walk = (3.5 + 0.1 * (2300 / 30)) / 3.5;
    expect(d.spans[1]!.burn!.high).toBeCloseTo((walk * 1.1 - 1) * 75.2 * 0.5, 6);
  });

  it("his 1 Oct: a run of 9 900 steps against 4 250 read — the day's total is the run's (Q-90 (a))", () => {
    const d = daySteps(
      {
        steps: [{ day: "2026-10-01", steps: 4250, level: null }],
        sessions: [
          {
            id: "run",
            day: "2026-10-01",
            minutes: 60,
            exercises: [
              { pattern: "run", cardio: true, cardioMin: 60, cardioM: 10000, sets: [] },
            ],
          },
        ],
      },
      "2026-10-01",
      body,
    );
    expect(d.total).toBe(9900);
    expect(d.spans[0]!.burn).toBeNull();
  });

  it("no reading and no span: no steps, never a guess (PRD-22)", () => {
    expect(daySteps({ steps: [], sessions: [] }, "2026-11-04", body).total).toBeNull();
  });
});

describe("priceDay with tragitti (BD-43, BD-41)", () => {
  const p = {
    body: { sex: "male" as const, kg: 75.2, heightCm: 183, age: 30 },
    yesterdayTails: [],
    eatenKcal: null,
  };
  const steps = [{ day: "2026-11-05", steps: 11000, level: null }];
  const walk = {
    id: "w",
    day: "2026-11-05",
    start: new Date("2026-11-05T17:01:00Z"),
    end: new Date("2026-11-05T17:31:00Z"),
    mode: "walk",
    walkingM: 2300,
  };

  it("a walk's steps leave the reading before it is priced by cadence, and its distance is priced", () => {
    const plain = priceDay({ steps, sessions: [] }, "2026-11-05", p);
    const withWalk = priceDay({ steps, sessions: [], trips: [walk] }, "2026-11-05", p);
    expect(withWalk.steps.total).toBe(11000);
    const cadence = (n: number) =>
      ((n * 0.3) / 110) * ((2.0 + 2.8) / 2) * (75.2 / 60) +
      ((n * 0.7) / 70) * ((1.0 + 1.5) / 2) * (75.2 / 60);
    const mid = (r: { low: number; high: number } | null) => (r!.low + r!.high) / 2;
    expect(mid(plain.prior.steps)).toBeCloseTo(cadence(11000), 6);
    const walked = (((3.5 + 0.1 * (2300 / 30)) / 3.5 - 1) * 75.2) / 2;
    expect(mid(withWalk.prior.steps)).toBeCloseTo(cadence(11000 - 3029) + walked, 6);
    // the pieces still add up to the total (BD-24)
    expect(mid(withWalk.prior.total)).toBeCloseTo(
      mid(withWalk.prior.baseline) + mid(withWalk.prior.steps),
      6,
    );
  });

  it("a day with a walk and no reading has a steps piece: the walk's", () => {
    const d = priceDay({ steps: [], sessions: [], trips: [walk] }, "2026-11-05", p);
    expect(d.steps.total).toBe(3029);
    expect(d.prior.steps!.low).toBeCloseTo(d.steps.spans[0]!.burn!.low, 6);
  });
});
