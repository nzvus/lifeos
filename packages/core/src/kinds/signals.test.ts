/**
 * `partOf` (MOD-65, Q-541 (a)): each signal picks exactly the entry types its selects named
 * before (the path's step 3, rule 2), and the night's sleep keeps the old 18:00 rule.
 */
import { describe, expect, it } from "vitest";
import { entriesOf, partOf } from "./signals";
import { BUILTIN_KINDS } from "./builtins";

const keys = BUILTIN_KINDS.map((k) => k.key);
const picks = (test: ReturnType<typeof partOf>) =>
  keys.filter((key) => test({ kind: { key }, start: "x", minute: 20 * 60 }));

describe("partOf", () => {
  it("picks the keys the selects named", () => {
    expect(picks(partOf("water_day"))).toEqual(["water"]);
    expect(picks(partOf("weight_trend"))).toEqual(["weigh_in"]);
    expect(picks(partOf("steps_day"))).toEqual(["steps"]);
    expect(picks(partOf("sessions_done"))).toEqual(["session"]);
    expect(picks(partOf("kcal_eaten", "meals"))).toEqual(["meal"]);
    expect(picks(partOf("kcal_eaten")).sort()).toEqual(["intake", "meal"]);
  });

  it("the food's stock: purchases and counts, a purchase brings some in (Q-542 (a))", () => {
    expect(picks(partOf("food_stock")).sort()).toEqual(["purchase", "stock_count"]);
    expect(entriesOf("food_stock", "in")).toEqual(["purchase"]);
    expect(entriesOf("food_stock", "sets")).toEqual(["stock_count"]);
  });

  it("picks the assunzioni alone as `taken.ts` named them (15 Dec)", () => {
    expect(picks(partOf("kcal_eaten", "intakes"))).toEqual(["intake"]);
  });

  it("takes the night's sleep as the old rule did: a start, from 18:00", () => {
    const night = partOf("night_sleep");
    const old = (i: { kind: { key: string }; start?: unknown; minute?: number | null }) =>
      i.kind.key === "sleep" && !!i.start && (i.minute ?? 0) >= 18 * 60;
    for (const key of ["sleep", "nap"])
      for (const start of [null, "2026-12-14T22:00"])
        for (const minute of [null, 0, 17 * 60 + 59, 18 * 60, 23 * 60])
          expect(night({ kind: { key }, start, minute })).toBe(
            old({ kind: { key }, start, minute }),
          );
  });

  it("with `anyStart` takes the night's sleep at any start, as `context.ts` named it (15 Dec)", () => {
    const night = partOf("night_sleep", undefined, { anyStart: true });
    for (const key of keys)
      for (const minute of [null, 0, 17 * 60, 23 * 60])
        expect(night({ kind: { key }, start: null, minute })).toBe(key === "sleep");
  });

  it("throws on a signal not derived from entries, or a part it lacks", () => {
    expect(() => partOf("weather")).toThrow();
    expect(() => partOf("nope")).toThrow();
    expect(() => partOf("water_day", "meals")).toThrow();
  });
});
