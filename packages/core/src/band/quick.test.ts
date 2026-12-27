import { describe, expect, it } from "vitest";
import { item, line } from "../day/test-day";
import { kindRegistry } from "../kinds";
import { QUICK_KEYS, quickKeyOf } from "./quick";

const COMPOUNDS = new Map([
  ["espresso", { caffeine: "212" }],
  ["powder", { creatine: "100" }],
  ["preworkout", { caffeine: "2000", creatine: "30" }],
]);
const of = (id: string, qty: string, kcal = "0") =>
  line(id, qty, { kcal }, { itemId: id });
const planned = (kind: string, lines = [] as ReturnType<typeof of>[]) =>
  quickKeyOf(item(kind, { status: "planned", lines }), COMPOUNDS);

describe("a planned thing says which quick key of the band it is the same as (W-233, BD-44)", () => {
  it("by its kind: water, weight, mood, a pasto", () => {
    expect(["water", "weigh_in", "checkin", "meal"].map((k) => planned(k))).toEqual([
      "water",
      "weight",
      "mood",
      "meal",
    ]);
  });

  it("by its dose, never its name: a coffee, a creatine, in a pasto too", () => {
    for (const kind of ["intake", "meal"]) {
      expect(planned(kind, [of("espresso", "40")])).toBe("coffee");
      expect(planned(kind, [of("powder", "3.4")])).toBe("creatine");
      expect(planned(kind, [of("preworkout", "10")])).toBe("coffee");
    }
    const named = line("Creatina", "3", { kcal: "0" }, { itemId: "other" });
    expect(planned("intake", [named])).toBeNull();
  });

  it("with energy in it, a pasto stays a pasto and an assunzione has no key", () => {
    const both = [of("powder", "3.4"), of("oats", "80", "370")];
    expect(planned("meal", both)).toBe("meal");
    expect(planned("intake", both)).toBeNull();
  });

  it("every built-in kind: only those five have a key, and every key is of some thing", () => {
    const keyed = kindRegistry().all.filter((k) =>
      planned(k.key, [of("espresso", "40")]),
    );
    expect(keyed.map((k) => k.key).sort()).toEqual([
      "checkin",
      "intake",
      "meal",
      "water",
      "weigh_in",
    ]);
    const all = [
      ...["water", "weigh_in", "checkin", "meal"].map((k) => planned(k)),
      planned("intake", [of("espresso", "40")]),
      planned("intake", [of("powder", "3")]),
    ];
    expect(new Set(all)).toEqual(new Set(QUICK_KEYS));
  });
});
