import { describe, expect, it } from "vitest";
import type { DayItem } from "@/core/day";
import { kindRegistry } from "@/core/kinds";
import { intakeSlots, intakeTrend, type CompoundContext } from "./compounds";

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

describe("an assunzione is the pasto's box without voto (Q-33; OBJ-02, ATT-64, FD-65)", () => {
  it("a coffee alone: one «Composti» slot, its caffeine against the day's 400 mg", () => {
    const slots = intakeSlots(
      item("intake", [line("espresso", "40")]),
      ctx({ espresso: { caffeine: "212" } }),
    );
    expect(slots.map((s) => s.key)).toEqual(["compound"]);
    const s = slots[0]!;
    if (!("nutrients" in s)) throw new Error("not a nutrients slot");
    const items = s.nutrients.micros?.groups[0]?.items ?? [];
    expect(items.map((x) => [x.name, Math.round(x.v), x.t])).toEqual([
      ["Caffeina", 85, 400],
    ]);
  });

  it("with energy it stays a meal (its compounds are pills); none: no slot", () => {
    const c = ctx({ latte: { caffeine: "5" }, acqua: {} });
    expect(intakeSlots(item("meal", [line("latte", "200", { kcal: "46" })]), c)).toEqual(
      [],
    );
    expect(intakeSlots(item("intake", [line("acqua", "200")]), c)).toEqual([]);
  });

  it("a coffee in the day's frame: the day's caffeine once drunk (his Q-36 (a), MOD-56)", () => {
    const at = new Date("2026-11-09T13:00:00Z");
    const c = {
      ...ctx({ espresso: { caffeine: "212" } }),
      doses: [
        { at: new Date("2026-11-09T07:00:00Z"), mg: 100 },
        { at, mg: 85 },
        { at: new Date("2026-11-09T18:00:00Z"), mg: 85 },
      ],
    };
    const s = intakeSlots(
      { ...item("intake", [line("espresso", "40")]), start: at },
      c,
    )[0]!;
    if (!("nutrients" in s)) throw new Error("not a nutrients slot");
    expect(Math.round(s.nutrients.micros!.groups[0]!.items[0]!.v)).toBe(185);
  });

  it("its andamento: the last 14 days of its compound, today last (his Q-35 (a); ATT-14)", () => {
    const c = ctx({ mono: { creatine: "100" } });
    const t = intakeTrend(
      item("intake", [line("mono", "3.4")]),
      c,
      new Map([["creatine", new Set(["2026-11-09", "2026-11-07"])]]),
      "2026-11-09",
    );
    expect(t?.cells).toHaveLength(14);
    expect(t?.cells.slice(-3)).toEqual(["done", "missed", "done"]);
    expect(t?.aria).toBe("Creatina: presa 2 giorni su 14");
  });
});
