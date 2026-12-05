import { describe, expect, it } from "vitest";
import { marcaOf, marcaOptions, marcaPick } from "./marca-choice";

/** `F` writes a no-break space before a unit. */
const plain = (t: string | undefined) => t?.replace(/\u00a0/g, " ");
const score = (value: number) => ({ value, parts: [], missing: [] });
const cibo = {
  score: score(62),
  marche: [
    {
      id: "m1",
      name: "Lidl",
      score: score(67),
      packs: [{ id: "k1", name: "500 g", cents: 89, size: 500 }],
    },
    { id: "m2", name: "Coop", packs: [] },
  ],
};

describe("a riga's marca · confezione, one builder for the day and the Elenco (PAT-111)", () => {
  it("every tile carries its voto: «Nessuna marca» the cibo's, a confezione its marca's", () => {
    const o = marcaOptions(cibo, marcaPick(null, null), "g");
    expect(o.map((x) => [x.label, x.score?.value])).toEqual([
      ["Nessuna marca", 62],
      ["500 g · Lidl", 67],
    ]);
    expect(plain(o[1]!.sub)).toBe("0,89 € · 1,78 €/kg");
    expect(o[1]!.values).toEqual({ perKg: 1.78, voto: 67 });
  });
  it("a bare marca only where it is the riga's own", () => {
    const o = marcaOptions(cibo, marcaPick("m2", null), "ml");
    expect(o.map((x) => x.label)).toEqual(["Nessuna marca", "500 g · Lidl", "Coop"]);
    expect(plain(o[1]!.sub)).toBe("0,89 € · 1,78 €/l");
  });
  it("a pick goes to its value and back", () => {
    expect(marcaOf(marcaPick("m1", "k1"))).toEqual({ product: "m1", pack: "k1" });
    expect(marcaOf(marcaPick(null, null))).toEqual({ product: null, pack: null });
  });
});
