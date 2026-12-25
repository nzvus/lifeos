import { describe, expect, it } from "vitest";
import { KIND_FIELDS, lineEstimates, macroKinds } from "./kinds";

describe("a macro split into its kinds", () => {
  it("keeps a kind said to be 0, and says nothing of one never said (FD-06)", () => {
    const k = macroKinds([
      { quantity: "100", values: { fibre: "3" }, estimates: { fibre_gos: "0" } },
    ]);
    expect(k.fibre).toEqual({ gos: 0, none: 3 });
  });
  it("takes the shares from the estimates and the grams from the snapshot", () => {
    const k = macroKinds([
      {
        quantity: "50",
        // logged with 13.5 g of protein per 100: the estimate only splits it
        values: { protein: "13.5", fat: "7" },
        estimates: { protein_high: "2", protein_low: "6", fat_mufa: "3", fat_sfa: "1" },
      },
    ]);
    expect(k.protein).toEqual({ high: 1.6875, low: 5.0625 });
    expect(k.protein.high! + k.protein.low!).toBeCloseTo(6.75);
    expect(k.fat).toEqual({ mufa: 2.625, sfa: 0.875 });
    expect(k.carbs).toEqual({});
  });

  it("counts a food without an estimate as none, and multiplies by the servings", () => {
    const k = macroKinds(
      [
        { quantity: "100", values: { fibre: "4" } },
        { quantity: "100", values: { fibre: "2" }, estimates: { fibre_pectin: "1" } },
      ],
      "2",
    );
    expect(k.fibre).toEqual({ none: 8, pectin: 4 });
  });

  it("splits fibre evenly among v1's listed types when no grams are estimated", () => {
    const k = macroKinds([
      {
        quantity: "100",
        values: { fibre: "6" },
        estimates: { fibreTypes: "inulin_fos,pectin,psyllium" },
      },
      { quantity: "100", values: { fibre: "2" }, estimates: { fibreTypes: "psyllium" } },
      // grams win over the list
      {
        quantity: "100",
        values: { fibre: "1" },
        estimates: { fibre_gos: "1", fibreTypes: "pectin" },
      },
    ]);
    expect(k.fibre).toEqual({ inulin: 3, pectin: 3, none: 2, gos: 1 });
  });

  it("names its catalog fields the way the converter writes them", () => {
    expect(KIND_FIELDS).toContain("fibre_insoluble");
    expect(KIND_FIELDS).toContain("carbs_intrinsic");
    expect(KIND_FIELDS).toHaveLength(18);
  });
});

describe("a line's estimates: its marca's own first, else its cibo's (PAT-17, R-312)", () => {
  const est = new Map([
    ["carote", { vitC: "5.9", group: "veg", fibre_pectin: "1.1" }],
    ["cotte", { vitC: "3.6" }],
  ]);
  it("a cooked marca lowers the vitamin it has, keeps its cibo's other fields", () => {
    expect(lineEstimates({ itemId: "carote", productId: "cotte" }, est)).toEqual({
      vitC: "3.6",
      group: "veg",
      fibre_pectin: "1.1",
    });
  });
  it("no marca, or a marca without estimates: the cibo's", () => {
    expect(lineEstimates({ itemId: "carote", productId: null }, est)?.vitC).toBe("5.9");
    expect(lineEstimates({ itemId: "carote", productId: "lidl" }, est)?.vitC).toBe("5.9");
    expect(lineEstimates({ itemId: null }, est)).toBeUndefined();
  });
});

// Q-332 (a), Q-331 (a): a line's saved preps apply to what is read from its food (micros)
describe("a line's estimates with its saved stati (FD-96)", () => {
  const potatoes = { group: "tubers", vitC: "20", folate: "10", edible: "83" };

  it("a riga logged before the stati: the share applies, as FD-09 always did", () => {
    const est = lineEstimates({ itemId: "p", values: {} }, new Map([["p", potatoes]]));
    expect(Number(est!["vitC"])).toBeCloseTo(16.6, 4);
  });

  it("peeled and boiled: the share, then the gruppo's retention (tubers lessato C 75 %)", () => {
    const values = { "stato.parteEdibile": "83", "stato.lessato": "1" };
    const est = lineEstimates({ itemId: "p", values }, new Map([["p", potatoes]]));
    expect(Number(est!["vitC"])).toBeCloseTo(20 * 0.83 * 0.75, 4);
  });

  it("the cibo's own factor wins over its gruppo's; the share off keeps all", () => {
    const own = { ...potatoes, "stato.lessato.vitC": "50" };
    const values = { "stato.parteEdibile": "100", "stato.lessato": "1" };
    const est = lineEstimates({ itemId: "p", values }, new Map([["p", own]]));
    expect(Number(est!["vitC"])).toBeCloseTo(10, 4);
    // folate: no own factor, the group's 75 %
    expect(Number(est!["folate"])).toBeCloseTo(7.5, 4);
  });

  it("a food a study measured: the riga reads its cibo's name (Q-449 (a): Patate lessate C 50 %)", () => {
    const values = { "stato.parteEdibile": "100", "stato.lessato": "1" };
    const named = { ...potatoes, "@name": "Patate" };
    const est = lineEstimates({ itemId: "p", values }, new Map([["p", named]]));
    expect(Number(est!["vitC"])).toBeCloseTo(10, 4);
    // the name is the food's, never its brand's
    const brand = lineEstimates(
      { itemId: "p", productId: "m", values },
      new Map<string, Record<string, string>>([
        ["p", named],
        ["m", { "@name": "Selenella" }],
      ]),
    );
    expect(Number(brand!["vitC"])).toBeCloseTo(10, 4);
    // his own factor still wins
    const own = { ...named, "stato.lessato.vitC": "80" };
    const mine = lineEstimates({ itemId: "p", values }, new Map([["p", own]]));
    expect(Number(mine!["vitC"])).toBeCloseTo(16, 4);
  });
});

// Q-689 (a), W-56, W-179: on an ingrediente a kind typed is grams; one from a source stays a share
describe("a kind typed by hand on an ingrediente", () => {
  const of = (est: Record<string, string>, fibre = "3") =>
    macroKinds([{ quantity: "100", values: { fibre }, estimates: est }]).fibre;
  const hand = (f: string) => ({ "@typedKinds": f });

  it("2 of pectine on 3 of fibre stay 2, the rest is not known", () => {
    expect(of({ fibre_pectin: "2", ...hand("fibre_pectin") })).toEqual({
      pectin: 2,
      none: 1,
    });
  });
  it("the same kind from a source is a share: the whole macro, as before", () => {
    expect(of({ fibre_pectin: "2" })).toEqual({ pectin: 3 });
  });
  it("beside kinds from a source: it stays, they share what is left", () => {
    const est = { fibre_pectin: "2", fibre_insoluble: "3", fibre_gos: "1" };
    const got = of({ ...est, ...hand("fibre_pectin") }, "4");
    expect(got.pectin).toBe(2);
    expect(got.insoluble).toBeCloseTo(1.5, 6);
    expect(got.gos).toBeCloseTo(0.5, 6);
    expect(got.none).toBeUndefined();
  });
  it("typed 0 is known, and the kinds always make the macro", () => {
    expect(of({ fibre_pectin: "0", ...hand("fibre_pectin") })).toEqual({
      pectin: 0,
      none: 3,
    });
    let seed = 7;
    const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 300; i++) {
      const ks = ["insoluble", "pectin", "gos"].filter(() => next() > 0.4);
      const typed = ks.filter(() => next() > 0.5).map((k) => "fibre_" + k);
      const est = Object.fromEntries(ks.map((k) => ["fibre_" + k, String(next() * 4)]));
      const got = of({ ...est, ...(typed.length ? hand(typed.join()) : {}) }, "5");
      expect(Object.values(got).reduce((a, g) => a + g, 0)).toBeCloseTo(5, 6);
      const said = typed.reduce((a, f) => a + Number(est[f]), 0);
      if (said <= 5)
        for (const f of typed) expect(got[f.slice(6)]).toBeCloseTo(Number(est[f]), 6);
    }
  });
  it("a brand's kind wins over its food's, typed or not", () => {
    const est = new Map<string, Record<string, string>>([
      ["f", { fibre_pectin: "2", fibre_gos: "1", ...hand("fibre_pectin,fibre_gos") }],
      ["usda", { fibre_pectin: "1" }],
      ["all", { fibre_pectin: "1", fibre_gos: "1" }],
      ["mine", { fibre_inulin: "1", ...hand("fibre_inulin") }],
    ]);
    const read = (productId: string) =>
      lineEstimates({ itemId: "f", productId }, est)?.["@typedKinds"];
    expect(read("usda")).toBe("fibre_gos");
    expect(read("all")).toBeUndefined();
    expect(read("mine")).toBe("fibre_pectin,fibre_gos,fibre_inulin");
  });
});
