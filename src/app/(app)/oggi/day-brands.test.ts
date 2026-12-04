// A pasto's keeping tiles carry its voto after the tap (stato §30, W-94): each riga the tap reaches
// read again after its new pick, the rest as they are; a tile on shows the pasto as it is.
import { describe, expect, it, vi } from "vitest";
import { eatenWith } from "@/core/food/states";
import type { FoodChoice } from "@/core/food/choices";
import type { DayItem } from "@/core/day/timeline";

vi.mock("server-only", () => ({}));
const { keepingVoti } = await import("./day-brands");

const cibo = (key: string, name: string, group: string, per100: Record<string, string>) =>
  ({
    key,
    foodId: key,
    productId: null,
    name,
    brand: null,
    unit: "g",
    per100,
    uses: 1,
    lastQty: null,
    drawing: { group },
  }) as FoodChoice;
const patate = cibo("p", "Patate", "tubers", {
  kcal: "77",
  carbs: "17",
  sugars: "0.8",
  fibre: "2.2",
  protein: "2",
  fat: "0.1",
});
const pomodori = cibo("t", "Pomodori", "veg", { kcal: "18", carbs: "3.9", fibre: "1.2" });
const info = { group: "tubers", edible: null, start: "crudo" as const, own: undefined };
const line = (id: string, itemId: string, values: Record<string, string>) => ({
  id,
  name: id,
  itemId,
  productId: null,
  quantity: "200",
  unit: "g",
  values,
});
const meal = (pick: string[]) =>
  ({
    lines: [
      line("a", "p", eatenWith(patate.per100, info, pick)!),
      line("b", "t", { ...pomodori.per100 }),
    ],
  }) as unknown as DayItem;
// a stand-in judge: the pasto's fibre, so the voto moves only with what the pick changes
const fibre = (i: DayItem) =>
  Math.round(i.lines.reduce((a, l) => a + Number(l.values["fibre"] ?? 0), 0) * 100);

describe("keepingVoti (stato §30)", () => {
  it("judges the pasto after each tap: In frigo on the cooked Patate only, its fibre up", () => {
    const i = meal(["lessato"]);
    const v = keepingVoti(i, [patate, pomodori], fibre)!;
    // Scaldato needs a conservazione first on a fresh cottura: not offered
    expect(Object.keys(v)).toEqual(["inFrigo"]);
    const after = eatenWith(patate.per100, info, ["lessato", "inFrigo"])!;
    const before = eatenWith(patate.per100, info, ["lessato"])!;
    expect(Number(after["fibre"])).toBeGreaterThan(Number(before["fibre"]));
    expect(v["inFrigo"]).toBe(
      Math.round((Number(after["fibre"]) + Number(pomodori.per100["fibre"])) * 100),
    );
  });

  it("a tile on shows the pasto as it is; Scaldato then reaches Patate", () => {
    const i = meal(["lessato", "inFrigo"]);
    const v = keepingVoti(i, [patate, pomodori], fibre)!;
    expect(v["inFrigo"]).toBe(fibre(i));
    expect(v["scaldato"]).toBeLessThan(fibre(i)); // potatoes keep 35 % of the gain (Raatz 2016)
  });

  it("none for a pasto no keeping stato reaches", () => {
    expect(keepingVoti(meal([]), [patate, pomodori], fibre)).toBeUndefined();
  });
});
