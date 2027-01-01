import { describe, expect, it } from "vitest";
import type { PricedDay } from "@lifeos/core/energy";
import type { FoodTargets } from "@lifeos/core/day";
import { dayEnergy } from "./day-energy";

const r = (low: number, high: number) => ({ low, high });
// The 27 Oct day of burn.test.ts: base, 15 000 steps, the Push.
const day: PricedDay = {
  day: "2026-10-27",
  feet: { hours: 3.5, source: "median" },
  sessions: [{ id: "push", burn: r(339, 503), prior: r(254, 377), tail: r(20, 40) }],
  steps: { total: 15000, readings: [{ at: null, steps: 15000 }], spans: [], usual: null },
  meals: [],
  sleeps: [],
  prior: {
    bmr: 1800,
    baseline: r(2115, 2313),
    tef: r(180, 220),
    steps: r(452, 598),
    training: r(274, 417),
    total: r(2841, 3328),
  },
};
const midnight = new Date("2026-10-27T00:00:00Z").getTime();
const at = (h: number) => new Date(midnight + h * 3_600_000);
const clock = (minute: number) => ({
  minute,
  minuteOf: (t: Date) => (t.getTime() - midnight) / 60_000,
  frame: { at: 240, end: 1680 },
});
const meal = (key: string, kcal: number, h: number, planned = false) => ({
  key,
  name: key,
  kcal,
  planned,
  sub: "lunch",
  start: at(h),
  macros: { protein: { high: 30 }, carbs: { x: 60 }, fat: { y: 20 } },
});
const base = {
  pasti: [meal("a", 600, 8), meal("b", 800, 13, true)],
  kcal: { t: 2400 },
  tone: "var(--heat-good)",
  priced: day,
  planned: null,
  tune: null,
  targets: null,
  lanes: [],
};

describe("dayEnergy — the day card's energy (PRD-23, MOD-63, MOD-65; W-47 task 4)", () => {
  it("totals = parts: the bar's pieces are the hours' pieces at the day's end, adding up to the consumo", () => {
    const { e, hours } = dayEnergy({ ...base, now: null, frameNow: clock(720) });
    const sum = e.parts.reduce((a, p) => a + p.kcal, 0);
    expect(sum).toBeCloseTo(e.spend!.end, 4);
    expect(e.parts.map((p) => p.key)).toEqual([
      "base",
      "giornata",
      "passi",
      "allenamento",
      "digerire",
    ]);
    hours!.pieces.forEach((p, i) =>
      expect(p.pts.at(-1)![1]).toBeCloseTo(e.parts[i]!.kcal, 6),
    );
  });

  it("a session still planned is its own hatched part after «allenamento», from now to the day's end (Q-248 (a))", () => {
    const planned = { count: 1, prior: r(300, 400) };
    const { e, hours } = dayEnergy({
      ...base,
      planned,
      now: clock(720),
      frameNow: clock(720),
    });
    // totals = parts, as daySpend counts it
    expect(e.parts.reduce((a, p) => a + p.kcal, 0)).toBeCloseTo(e.spend!.end, 4);
    const keys = e.parts.map((p) => p.key);
    expect(keys[keys.indexOf("allenamento") + 1]).toBe("allenamento-previsto");
    const plan = e.parts.find((p) => p.planned)!;
    expect(plan.kcal).toBeGreaterThan(349);
    const pts = hours!.pieces.find((p) => p.planned)!.pts;
    expect(pts.find(([m]) => m === 720)![1]).toBe(0);
    expect(pts.at(-1)![1]).toBeCloseTo(plan.kcal, 6);
  });

  it("no session planned, no planned part, whatever two sums of the parts give (slice 3c, 4 Oct)", () => {
    for (const planned of [null, { count: 0, prior: r(300, 400) }]) {
      const { e, hours } = dayEnergy({
        ...base,
        planned,
        now: null,
        frameNow: clock(720),
      });
      expect(e.parts.some((p) => p.planned)).toBe(false);
      expect(hours!.pieces.some((p) => p.planned)).toBe(false);
    }
  });

  it("each pasto at its minute with its kcal split by macro; planned kept; meals only where timed", () => {
    const { e, hours } = dayEnergy({ ...base, now: null, frameNow: clock(720) });
    expect(e.pasti[0]!.m).toBe(480);
    expect(e.pasti[0]!.mk).toEqual({ protein: 120, carbs: 240, fat: 180, fiber: 0 });
    expect(e.pasti[1]!.planned).toBe(true);
    expect(hours!.meals.map((q) => q.m)).toEqual([480, 780]);
  });

  it("FD-21: the gap's range is the one the targets carry; none without a goal", () => {
    const of = (targets: Parameters<typeof dayEnergy>[0]["targets"]) =>
      dayEnergy({ ...base, targets, now: null, frameNow: clock(720) }).e.range;
    const t = { from: "week", since: "2026-10-26", kcal: 2400 } as FoodTargets;
    expect(of({ ...t, basis: { range: [80, 210] } })).toEqual([80, 210]);
    expect(of({ ...t, basis: {} })).toBeNull();
    expect(of(null)).toBeNull();
  });

  it("W-271: whose the target is, as the targets say it; not known, nothing", () => {
    const of = (targets: FoodTargets | null) =>
      dayEnergy({ ...base, targets, now: null, frameNow: clock(720) }).e;
    const t = { from: "week", since: "2026-10-26", kcal: 2400 } as FoodTargets;
    expect(of({ ...t, basis: { deficitFrom: "pace" } }).whose).toBe("weight");
    expect(of({ ...t, from: "day" }).whose).toBe("own");
    expect(of(t)).not.toHaveProperty("whose");
    expect(of(null)).not.toHaveProperty("whose");
  });

  it("without a priced day: the eaten alone, no hours", () => {
    const { e, hours } = dayEnergy({
      ...base,
      priced: null,
      now: null,
      frameNow: clock(720),
    });
    expect([e.spend, e.parts, hours]).toEqual([null, [], null]);
  });
});
