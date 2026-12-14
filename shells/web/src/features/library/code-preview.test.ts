import { describe, expect, it } from "vitest";
import { previewMarks } from "./code-preview";
import type { CodeOffer } from "./code-band";
import type { FoodView, LibraryRow } from "./library";

type Got = Extract<CodeOffer, { row: unknown }>;
const carrots = {
  values: {
    kcal: 34,
    protein: 0.9,
    carbs: 6,
    sugars: 4.7,
    fat: 0.2,
    fibre: 2.8,
    nova: 1,
  },
  score: { value: 70, parts: [], missing: [] },
};
const got = (values: Record<string, number>, score?: number, taken = false): Got => ({
  key: "c:new",
  taken,
  view: { food: { data: [] as never }, products: {} } as unknown as FoodView,
  row: {
    products: [
      {
        key: "c:new",
        name: "Ferrero",
        uses: 0,
        perKg: null,
        values,
        ...(score === undefined ? {} : { voto: score }),
      },
    ],
  } as unknown as LibraryRow,
});

describe("a barcode's preview marks each tile a change would move (PAT-13, Q-464 (P1))", () => {
  // the label of «Nutella» put on Carrots: the case the sheet drew (10 of 14 tiles)
  const nutella = {
    kcal: 539,
    protein: 6.3,
    carbs: 57.5,
    sugars: 56.3,
    fat: 30.9,
    fibre: 0,
    nova: 4,
  };

  it("each tile whose value would change is new; the voto follows, not tapped", () => {
    expect(previewMarks(carrots, got(nutella, 52), [])).toEqual({
      kcal: "new",
      protein: "new",
      carbs: "new",
      fat: "new",
      fiber: "new",
      nova: "new",
      voto: "drawn",
    });
  });

  it("a tile he kept is «keep» (its fields stay the cibo's), with its second number", () => {
    const m = previewMarks(carrots, got({ ...nutella, carbs: 6, sugars: 4.7 }), [
      "carbs",
      "sugars",
    ]);
    expect(m?.["carbs"]).toBe("keep");
    expect(m?.["kcal"]).toBe("new");
  });

  it("a value equal to his, or under a tenth from it, is not marked", () => {
    const m = previewMarks(carrots, got({ ...carrots.values, protein: 0.94 }, 70), []);
    expect(m).toEqual({});
  });

  it("a code on a marca already there changes no value: nothing marked", () => {
    expect(previewMarks(carrots, got(nutella, 52, true), [])).toBeNull();
  });
});
