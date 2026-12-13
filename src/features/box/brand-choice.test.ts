import { describe, expect, it } from "vitest";
import { brandOf, brandOptions, brandPick } from "./brand-choice";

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
  it("no voto on a choice (the riga's own changes); a confezione its price and € a kg", () => {
    const o = brandOptions(food, brandPick(null, null), "g");
    expect(o.map((x) => [x.label, x.score])).toEqual([
      ["Nessuna marca", undefined],
      ["500 g · Lidl", undefined],
    ]);
    expect(plain(o[1]!.sub)).toBe("0,89 € · 1,78 €/kg");
    expect(o[1]!.values).toEqual({ perKg: 1.78 });
  });
  it("a bare marca only where it is the riga's own", () => {
    const o = brandOptions(food, brandPick("m2", null), "ml");
    expect(o.map((x) => x.label)).toEqual(["Nessuna marca", "500 g · Lidl", "Coop"]);
    expect(plain(o[1]!.sub)).toBe("0,89 € · 1,78 €/l");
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
  it("a pick goes to its value and back", () => {
    expect(brandOf(brandPick("m1", "k1"))).toEqual({ product: "m1", pack: "k1" });
    expect(brandOf(brandPick(null, null))).toEqual({ product: null, pack: null });
  });
});
