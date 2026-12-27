import { describe, expect, it } from "vitest";
import { brandFace, brandOf, brandOptions, brandPick, packPerKg } from "./brand-choice";

/** `F` writes a no-break space before a unit. */
const plain = (t: string | undefined) => t?.replace(/\u00a0/g, " ");
const food = {
  marche: [
    {
      id: "m1",
      name: "Lidl",
      packs: [{ id: "k1", name: "500 g", cents: 89, size: 500 }],
    },
    { id: "m2", name: "Coop", packs: [] },
  ],
};

describe("a riga's marca · confezione, one builder for the day and the Elenco (PAT-111)", () => {
  it("a confezione opens on its price and € a kg (W-214, Q-646 (a))", () => {
    const o = brandOptions(food, brandPick(null, null), "g");
    expect(o.map((x) => [x.label, x.score])).toEqual([
      ["Nessuna marca", undefined],
      ["500 g · Lidl", undefined],
    ]);
    expect(o[1]!.face?.more?.map(plain)).toEqual(["0,89 €", "1,78 €/kg"]);
    expect(o[0]!.face).toEqual({});
    expect(o[1]!.values).toEqual({ perKg: 1.78 });
  });
  it("a bare marca only where it is the riga's own", () => {
    const o = brandOptions(food, brandPick("m2", null), "ml");
    expect(o.map((x) => x.label)).toEqual(["Nessuna marca", "500 g · Lidl", "Coop"]);
    expect(o[1]!.face?.more?.map(plain)).toEqual(["0,89 €", "1,78 €/l"]);
  });
  it("one archived since stays only on the riga that has it, with no colour (MOD-20)", () => {
    const day = {
      marche: [
        {
          ...food.marche[0]!,
          packs: [
            ...food.marche[0]!.packs,
            { id: "k9", name: "800 g", gone: true as const },
          ],
        },
        { id: "m9", name: "Ferrero", gone: true as const, packs: [] },
      ],
    };
    const mine = brandOptions(day, brandPick("m1", "k9"), "g");
    expect(mine.map((x) => x.label)).toEqual([
      "Nessuna marca",
      "500 g · Lidl",
      "800 g · Lidl",
    ]);
    expect(mine[2]!.tint).toBe("var(--muted)");
    // another line of the same food is not offered it
    const other = brandOptions(day, brandPick("m1", "k1"), "g");
    expect(other.map((x) => x.label)).toEqual(["Nessuna marca", "500 g · Lidl"]);
    // a brand that went: its name on its own line
    expect(brandOptions(day, brandPick("m9", null), "g").at(-1)!.label).toBe("Ferrero");
  });
  it("small: kcal, voto and the strip of its macros by their energy (W-214, PAT-103)", () => {
    const f = brandFace({ protein: 5, carbs: 10, fat: 0, fibre: 10 }, [], 72);
    expect(f.values?.map(plain)).toEqual(["80 kcal"]);
    expect(f.voto).toBe(72);
    expect(f.more).toBeUndefined();
    expect(f.strip).toEqual([
      { w: 25, c: "var(--macro-protein)" },
      { w: 50, c: "var(--macro-carbs)" },
      { w: 25, c: "var(--macro-fiber)" },
    ]);
    // nothing known: nothing said, never a zero (PRD-22)
    expect(brandFace(undefined, [])).toEqual({});
  });
  it("the voto by the riga's preps; not told, only where no riga of the food has any", () => {
    const with2 = (scores: Record<string, number>) => ({
      marche: [{ ...food.marche[0]!, scores }],
    });
    const scoreOn = (b: ReturnType<typeof with2>, preps?: string[]) =>
      brandOptions(b, brandPick(null, null), "g", preps)[1]!.face?.voto;
    const b = with2({ "": 72, "boiled,peeled": 60 });
    expect(scoreOn(b, [])).toBe(72);
    expect(scoreOn(b, ["peeled", "boiled"])).toBe(60);
    expect(scoreOn(b, ["fried"])).toBeUndefined();
    expect(scoreOn(b)).toBeUndefined();
    expect(scoreOn(with2({ "": 72 }))).toBe(72);
  });
  it("a pick goes to its value and back", () => {
    expect(brandOf(brandPick("m1", "k1"))).toEqual({ product: "m1", pack: "k1" });
    expect(brandOf(brandPick(null, null))).toEqual({ product: null, pack: null });
  });
});

it("a pack's € a kg needs its price and its size (W-273 (3))", () => {
  expect(packPerKg({ cents: 149, size: 100 })).toBeCloseTo(14.9);
  expect(packPerKg({ cents: 149 })).toBeNull();
  expect(packPerKg({ size: 100 })).toBeNull();
});
