import { describe, expect, it } from "vitest";
import type { DayItem } from "@/core/day";
import { kindRegistry } from "@/core/kinds";
import { intakeSlots, type CompoundContext } from "./compounds";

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
});
