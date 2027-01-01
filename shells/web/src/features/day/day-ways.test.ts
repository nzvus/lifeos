import { describe, expect, it, vi } from "vitest";
import type { AddThing } from "@/features/add/things-view";
import { called, asMeal } from "./called";
import { dayWays, waysOf } from "./day-ways";
import type { Details } from "./details";

// Q-695 (a), W-286 (3): a dish's ricette in the box of a voce of it. Invented data.
const thing = (id: string, name: string, way?: AddThing["way"], more = {}) =>
  ({
    ...{ id, key: "item:" + id, name, type: "recipe", uses: [] },
    entry: { fam: "food", title: name, value: "400 kcal", ...more },
    ...(way ? { way } : {}),
  }) as unknown as AddThing;
const THINGS = [
  // the usual one first, by the dish's name
  thing(
    "b",
    "Porridge",
    { of: "d", label: "Con le noci" },
    { score: { value: 71 }, strip: [{ w: 100, c: "red" }] },
  ),
  thing("d", "Porridge · Porridge", { of: "d", label: "Senza noci" }),
  thing("x", "Toast"),
];
const of = (way?: string) =>
  ({
    stats: [],
    lines: [],
    foot: "",
    voce: {},
    ...(way ? { way } : {}),
  }) as unknown as Details;

describe("a dish's ricette in the box of a voce of it", () => {
  const by = waysOf(THINGS);
  it("one chip each, the one eaten lit, the most used first, its kcal and its voto", () => {
    for (const on of ["b", "d"]) {
      const { dish, chips } = dayWays(by, of(on), vi.fn())!;
      expect([dish, chips.picked, chips.variantsLabel]).toEqual([
        "Porridge",
        on,
        "Ricette di Porridge",
      ]);
      expect(
        chips.variants.map((v) => [v.key, v.label, v.values, v.voto, v.strip.length]),
      ).toEqual([
        ["b", "Con le noci", ["400 kcal"], 71, 1],
        ["d", "Senza noci", ["400 kcal"], undefined, 0],
      ]);
    }
  });

  it("none on a pasto with one ricetta, a food, one the add does not offer, or nothing saved", () => {
    for (const on of ["x", "gone", undefined])
      expect(dayWays(by, of(on), vi.fn())).toBeUndefined();
    expect(dayWays(by, null, vi.fn())).toBeUndefined();
  });

  it("a tap saves the one tapped, by its name, and answers whether it was", async () => {
    const save = vi.fn(async () => false);
    const { chips } = dayWays(by, of("b"), save)!;
    expect(await chips.onPicked("d")).toBe(false);
    expect(save).toHaveBeenCalledWith("d", "Senza noci");
    save.mockResolvedValue(true);
    expect(await chips.onPicked("d")).toBe(true);
  });

  it("open, the title is the dish's: its chip says the ricetta; a toast still names what was eaten", () => {
    const e = { title: "Cena", meta: "Con le noci · al volo" };
    expect(asMeal(e).title).toBe("Con le noci");
    expect(asMeal(e, 400, false, "Porridge").title).toBe("Porridge");
    expect(called(e)).toBe("Con le noci");
  });
});
