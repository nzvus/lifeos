import { describe, expect, it } from "vitest";
import type { DayItem } from "@lifeos/core/day";
import { kindRegistry } from "@lifeos/core/kinds";
import { F } from "@lifeos/kit";
import { creatineTrend, intakeDose, type CompoundContext } from "./compounds";

const reg = kindRegistry();
const item = (kind: string, lines: DayItem["lines"]): DayItem => ({
  id: "x",
  kind: reg.get(kind),
  family: reg.get(kind).family,
  subcategory: null,
  status: "done",
  start: null,
  end: null,
  minute: null,
  item: null,
  blockId: null,
  values: {},
  lines,
  children: [],
  sets: [],
  money: null,
  fulfils: null,
  tags: [],
  source: "import",
  confidence: "1",
  note: "",
});
const line = (itemId: string, quantity: string, values: Record<string, string> = {}) => ({
  id: itemId,
  name: itemId,
  itemId,
  productId: null,
  quantity,
  unit: "g",
  values,
});
const ctx = (compounds: Record<string, Record<string, string>>): CompoundContext => ({
  compounds: new Map(Object.entries(compounds)),
  doses: [],
  bed: null,
  creatine: null,
});

describe("an assunzione's dose is its instrument (§273; Q-33, ATT-64, FD-65, FOOD-40)", () => {
  it("a coffee alone: the tile filled to the day's caffeine against 400 mg, grown to the body's curve", () => {
    const at = new Date("2026-10-15T06:30:00Z");
    const c: CompoundContext = {
      ...ctx({ espresso: { caffeine: "212" } }),
      doses: [{ at, mg: 85 }],
      bed: { at: new Date("2026-10-15T21:30:00Z"), known: true },
      timeOf: (d) => d.toISOString().slice(11, 16),
    };
    const d = intakeDose(item("intake", [line("espresso", "40")]), c)!;
    expect(d.gauge.share).toBeCloseTo(85 / 400);
    expect(d.gauge.tone).toBeUndefined();
    // 85 mg at 06:30, bed at 21:30: 15 h = three half-lives, ≈ 11 mg left — ottimo
    expect(d.at.value).toBe(F.approx(11));
    expect(d.at.say).toBe("a letto: ottimo");
    const [ground, facts] = d.at.levels[0]!.panels;
    expect(ground?.p).toBe("ground");
    if (ground?.p !== "ground") throw new Error("no ground");
    expect(Math.max(...ground.smooth)).toBeCloseTo(85);
    expect(facts).toEqual({
      p: "facts",
      facts: [
        { v: F.num(21, "%"), w: "dei 400 mg" },
        { v: "≤ 12:30", w: "ultimo caffè" },
      ],
    });
  });

  it("a coffee after its own last hour: «ultimo caffè» turns to warn, as the pill does (W-155, FD-65)", () => {
    const at = new Date("2026-10-15T14:00:00Z");
    const c: CompoundContext = {
      ...ctx({ espresso: { caffeine: "212" } }),
      doses: [{ at, mg: 85 }],
      bed: { at: new Date("2026-10-15T21:30:00Z"), known: true },
      timeOf: (d) => d.toISOString().slice(11, 16),
    };
    const late = { ...item("intake", [line("espresso", "40")]), start: at };
    const facts = intakeDose(late, c)!.at.levels[0]!.panels[1];
    expect(facts).toMatchObject({
      facts: [{ w: "dei 400 mg" }, { v: "≤ 12:30", w: "ultimo caffè", tone: "warn" }],
    });
    const early = { ...late, start: new Date("2026-10-15T12:30:00Z") };
    const f2 = intakeDose(early, c)!.at.levels[0]!.panels[1];
    if (f2?.p !== "facts") throw new Error("no facts");
    expect(f2.facts[1]!.tone).toBeUndefined();
  });

  it("creatine alone: the tile filled to the stores, its trend an arrow; open, the «%» tile its bar, no chart (W-120)", () => {
    const history = Array.from({ length: 14 }, (_, k) => 0.48 + k * 0.01);
    const c: CompoundContext = {
      ...ctx({ creatina: { creatine: "100" } }),
      creatine: { stores: 0.61, trend: "up", sinceDose: 0, history },
    };
    const d = intakeDose(item("intake", [line("creatina", "3.4")]), c)!;
    expect(d.gauge).toEqual({
      share: 0.61,
      label: "scorte ≈ 61 % · in aumento",
      trend: "up",
    });
    // the number is the tank's, the say only the trend: each fact once (his §272)
    expect([d.at.value, d.at.unit, d.at.say]).toEqual(["61", "%", "in aumento"]);
    expect(d.at.fill).toBe(0.61);
    expect(d.at.levels).toEqual([]);
  });

  it("with energy it stays a meal (its compounds are pills); none: no instrument", () => {
    const c = ctx({ latte: { caffeine: "5" }, acqua: {} });
    expect(
      intakeDose(item("meal", [line("latte", "200", { kcal: "46" })]), c),
    ).toBeNull();
    expect(intakeDose(item("intake", [line("acqua", "200")]), c)).toBeNull();
  });
});

describe("Creatine's stores on Trend (Q-250 (a))", () => {
  const st = {
    stores: 0.97,
    trend: "up" as const,
    sinceDose: 0,
    history: [0.5, 0.7, 0.9, 0.97],
  };
  it("one point a day up to the day, in %, full a band; the stores and their arrow at the head", () => {
    const t = creatineTrend(st, "2026-11-30");
    expect(t.days).toEqual(["2026-11-27", "2026-11-28", "2026-11-29", "2026-11-30"]);
    expect(t.lines[0]!.values).toEqual([50, 70, 90, 97]);
    expect(t.lines[0]!.band).toEqual([100, 100]);
    expect(t.head).toEqual({ value: "97", unit: "%", arrow: "up", tone: "good" });
  });
  it("running empty is a warning", () => {
    expect(creatineTrend({ ...st, trend: "empty" }, "2026-11-30").head!.tone).toBe(
      "warn",
    );
  });
});
