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
