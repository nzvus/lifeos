import { describe, expect, it } from "vitest";
import type { PricedDay } from "@lifeos/core/energy";
import { burnText, dayPieces, daySpend, rowBurns, tuneOf, withSpend } from "./burn";

const r = (low: number, high: number) => ({ low, high });
// F joins numbers and units with no-break spaces.
const plain = (s: string | null) => s?.replace(/\u00a0/g, " ") ?? null;
// A day priced like 27 Oct: base, 15 000 steps, the Push (energy-day.md §8).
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

describe("burnText", () => {
  it("rounds a range to 10 kcal", () => {
    expect(plain(burnText(r(254, 377)))).toBe("≈ 250–380 kcal");
  });
  it("never narrower than ±15 %: a point becomes a range", () => {
    expect(plain(burnText(r(240, 240)))).toBe("≈ 200–280 kcal");
  });
  it("says nothing under 10 kcal or without a range", () => {
    expect(burnText(r(0, 4))).toBeNull();
    expect(burnText(null)).toBeNull();
  });
});

describe("rowBurns", () => {
  it("a session shows its own cost (not × 0.75), the steps under «steps»", () => {
    const m = rowBurns(day);
    expect(m.get("push")).toEqual(r(339, 503));
    expect(m.get("steps")).toEqual(r(452, 598));
  });
});

describe("daySpend — the day's spend for the kcal bar's balance (W-14, Q-61 (a); BD-32)", () => {
  it("a past day: the middle of its total, ± never under 15 %, no «finora»", () => {
    // total 2.841–3.328: middle 3.084,5; ± max(243,5, 3.084,5 × 0,15 = 462,7)
    const s = daySpend(day, null);
    expect(s.end).toBeCloseTo(3084.5, 1);
    expect(s.sd).toBeCloseTo(462.675, 2);
    expect(s.sofar).toBeNull();
  });
  // the day runs from 04:00; noon is a third of it
  const midnight = new Date("2026-10-27T00:00:00Z").getTime();
  const noon = {
    minute: 720,
    minuteOf: (t: Date) => (t.getTime() - midnight) / 60_000,
    frame: { at: 240, end: 1680 },
  };
  it("today at noon, nothing with an hour: the day's total with the clock (MOD-65 by rate)", () => {
    // no reading and no session has an hour: 3.084,5 × 8 h ÷ 24 h
    expect(daySpend(day, noon).sofar).toBeCloseTo(3084.5 / 3, 1);
  });
  it("a session with its span is spent where it was, not with the clock (MOD-65)", () => {
    const at = (h: number) => new Date(midnight + h * 3_600_000);
    const timed = {
      ...day,
      sessions: [{ ...day.sessions[0]!, start: at(18), end: at(19) }],
    };
    // 315,5 kcal wait for 18:00: (3.084,5 − 315,5) ÷ 3 by noon, all of it by 19:00
    expect(daySpend(timed, noon).sofar).toBeCloseTo((3084.5 - 315.5) / 3, 1);
    expect(daySpend(timed, { ...noon, minute: 19 * 60 }).sofar).toBeCloseTo(
      ((3084.5 - 315.5) * 15) / 24 + 315.5,
      1,
    );
  });
  it("at the day's end «finora» is the day's total: totals = parts (MOD-65 WHEN 1)", () => {
    expect(daySpend(day, { ...noon, minute: 1679.999 }).sofar).toBeCloseTo(3084.5, 0);
  });
  it("withSpend puts it on the day's kcal row, «finora» at the minute of the day", () => {
    const n = { kcal: { v: 1200, t: 2100 }, macros: [] };
    const k = withSpend(n, day, noon, null, null).kcal!;
    expect(k.spend!.sofar).toBeCloseTo(3084.5 / 3, 1);
    expect(withSpend(n, null, noon, null, null)).toBe(n);
    expect(withSpend({ macros: [] }, day, noon, null, null).kcal).toBeUndefined();
  });
  it("sessions still planned go into the day's end", () => {
    // 3.041–3.628: middle 3.334,5
    expect(daySpend(day, noon, { count: 1, prior: r(200, 300) }).end).toBeCloseTo(
      3334.5,
      1,
    );
  });
});

describe("dayPieces", () => {
  it("base, the day from the hours on feet, steps, training, digesting", () => {
    const rows = dayPieces(day);
    expect(rows.map((e) => e.title)).toEqual([
      "Base (a riposo)",
      "La giornata",
      "Passi",
      "Allenamento",
      "Digerire",
    ]);
    expect(plain(rows[1]!.meta ?? "")).toBe(
      "3,5 h in piedi, tua mediana di 14 giorni · per lo più seduto",
    );
  });
  it("the pieces add up to the day: base + day + steps + training (digesting is inside the day factor)", () => {
    const p = day.prior;
    const everyday = p.baseline.low - p.bmr - p.tef!.low;
    expect(p.bmr + everyday + p.tef!.low + p.steps!.low + p.training.low).toBeCloseTo(
      p.total.low,
      6,
    );
  });
});

describe("one calibrated number (ledger BODY-30)", () => {
  // The week learnt 2.663 ± 276 where its priors said 2.865: k ≈ 0,93.
  const tune = tuneOf({ expenditureKcal: 2663, sigmaKcal: 276, priorKcal: 2865 })!;

  it("calibrates by learnt ÷ priors, and refuses without both or when absurd", () => {
    expect(tune.k).toBeCloseTo(0.9295, 3);
    expect(tuneOf({ expenditureKcal: 2663 })).toBeNull();
    expect(tuneOf({ expenditureKcal: 2663, priorKcal: 1000 })).toBeNull();
    expect(tuneOf(null)).toBeNull();
  });

  it("the day's spend is one number with the week's ± in proportion", () => {
    // mid 3.084,5 × 0,9295 = 2.867; ± 2.867 × 276 / 2.663 ≈ 297
    const s = daySpend(day, null, null, tune);
    expect(s.end).toBeCloseTo(2867, 0);
    expect(s.sd).toBeCloseTo(297.2, 0);
  });

  it("each piece and row is one number scaled the same way, and the base says so", () => {
    expect(plain(burnText(r(254, 377), tune))).toBe("≈ 290 kcal");
    expect(plain(dayPieces(day, tune)[0]!.value ?? null)).toBe("1.670 kcal");
    expect(plain(dayPieces(day, tune)[0]!.meta ?? null)).toContain(
      "tarato sulle tue pesate (× 0,93)",
    );
  });
});
