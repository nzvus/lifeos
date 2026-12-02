import { describe, expect, it } from "vitest";
import { asWeighed, edibleShare, pastLinesToWeigh } from "./edible";
import { lineTotals } from "./totals";
import { foodChoices, weighed } from "./choices";
import { lineEstimates } from "./kinds";
import { checkMealLines } from "./meal";

// USDA SR28 FOOD_DES, NDB 09433 «Clementines, raw»: refuse 23 % «Peel and seeds» (read 2 Dec).
const CLEMENTINE = {
  kcal: "47",
  carbs: "12.02",
  protein: "0.85",
  nova: "1",
  cents: "30",
};

describe("the part of what he weighs that is eaten (FD-09, W-49)", () => {
  it("scales every nutrient by the share, never the price nor NOVA", () => {
    expect(asWeighed(CLEMENTINE, "77")).toEqual({
      kcal: "36.19",
      carbs: "9.2554",
      protein: "0.6545",
      nova: "1",
      cents: "30",
    });
  });

  it("no share, 100 % or out of range: the values as they are", () => {
    for (const e of [null, undefined, "", "100", "0", "-5", "120", "abc"])
      expect(asWeighed(CLEMENTINE, e)).toBe(CLEMENTINE);
    expect(edibleShare("77")?.toString()).toBe("0.77");
  });

  it("totals = parts: 140 g weighed with the peel is the 107,8 g eaten", () => {
    const weighed = lineTotals([
      { quantity: "140", values: asWeighed(CLEMENTINE, "77") },
    ]);
    const eaten = lineTotals([{ quantity: "107.8", values: CLEMENTINE }]);
    expect(Number(weighed["kcal"])).toBeCloseTo(Number(eaten["kcal"]), 3);
    expect(Number(weighed["carbs"])).toBeCloseTo(Number(eaten["carbs"]), 3);
  });

  it("keeps text values (a fibre list, a group) as they are", () => {
    expect(asWeighed({ fibreTypes: "pectin", vitC: "48.8" }, "77")).toEqual({
      fibreTypes: "pectin",
      vitC: "37.576",
    });
  });
});

describe("every line made from a choice is as weighed (FD-09)", () => {
  const items = [
    { id: "c", catalog: "food", name: "Clementine", parentId: null },
    { id: "m", catalog: "product", name: "Bio", parentId: "c" },
  ];
  const v = (itemId: string, field: string, num: string) => ({
    itemId,
    field,
    num,
    text: null,
  });
  const values = [v("c", "kcal", "47"), v("c", "carbs", "12.02"), v("c", "edible", "77")];

  it("a cibo's choice carries its share; its marca's own wins over it (FD-01)", () => {
    const [cibo, marca] = foodChoices(items, values, []);
    expect(cibo?.edible).toBe("77");
    expect(cibo?.per100["kcal"]).toBe("47"); // its box: per 100 g eaten
    expect(weighed(cibo!)["kcal"]).toBe("36.19");
    expect(marca?.edible).toBe("77");
    const own = foodChoices(items, [...values, v("m", "edible", "70")], []);
    expect(own[1]?.edible).toBe("70");
  });

  it("a meal's line snapshots the weighed values (core/food/meal)", () => {
    const [cibo] = foodChoices(items, values, []);
    const r = checkMealLines([{ key: "c", quantity: "140" }], new Map([["c", cibo!]]));
    expect(r.ok && r.lines[0]?.per100["kcal"]).toBe("36.19");
  });

  it("a line's micros and caffeine are per 100 g weighed; its kinds scale together, their shares unchanged", () => {
    const est = new Map([
      ["c", { vitC: "48.8", carbs_intrinsic: "9", edible: "77" }],
      ["m", { vitC: "50" }],
    ]);
    expect(lineEstimates({ itemId: "c" }, est)).toEqual({
      vitC: "37.576",
      carbs_intrinsic: "6.93",
      edible: "77",
    });
    // its marca's own vitamin, the cibo's share
    expect(lineEstimates({ itemId: "c", productId: "m" }, est)?.["vitC"]).toBe("38.5");
    // its own box: per 100 g eaten
    expect(lineEstimates({ itemId: "c" }, est, true)?.["vitC"]).toBe("48.8");
  });
});

describe("his lines logged before the share (Q-232 (a), the data script)", () => {
  const snap = {
    kcal: "47.0000",
    protein: "0.8500",
    carbs: "12.0200",
    fat: "0.1500",
    cents: "13.9000",
  };
  const foods = new Map([
    [
      "c",
      {
        per100: { kcal: "47", carbs: "12.02", protein: "0.85", fat: "0.15" },
        edible: "77",
      },
    ],
  ]);

  it("weighs a line whose snapshot is the cibo's eaten values; its price kept", () => {
    const r = pastLinesToWeigh([{ id: "l1", itemId: "c", values: snap }], foods);
    expect(r).toEqual([
      {
        id: "l1",
        values: {
          kcal: "36.19",
          protein: "0.6545",
          carbs: "9.2554",
          fat: "0.1155",
          cents: "13.9000",
        },
      },
    ]);
  });

  it("twice changes nothing; another cibo's line or other values are left", () => {
    const once = pastLinesToWeigh([{ id: "l1", itemId: "c", values: snap }], foods);
    expect(pastLinesToWeigh([{ itemId: "c", ...once[0]! }], foods)).toEqual([]);
    expect(pastLinesToWeigh([{ id: "l2", itemId: "x", values: snap }], foods)).toEqual(
      [],
    );
    expect(
      pastLinesToWeigh(
        [{ id: "l3", itemId: "c", values: { ...snap, kcal: "50" } }],
        foods,
      ),
    ).toEqual([]);
  });
});
