import { describe, expect, it } from "vitest";
import { doubts, type KindDoubt } from "@lifeos/core/food/plausible";
import { doubtWords } from "./boxes";

describe("«Da controllare» in his words (FD-08, his §227 (2))", () => {
  it("each doubt says what does not sit together, with its numbers", () => {
    const d = doubts({
      kcal: 100,
      protein: 40,
      carbs: 50,
      sugars: 60,
      fat: 15,
      saturatedFat: 1,
      fibre: 0,
      salt: 1,
      vitD: 1500,
    });
    expect(d.map(doubtWords)).toEqual([
      "più zuccheri che carboidrati",
      "106\u00a0g in 100 g",
      "le kcal non tornano con i macro (≈ 495\u00a0kcal)",
      "Vitamina D 15 volte il limite massimo",
    ]);
  });
  it("kinds over their macro: each named, their grams and the macro's (W-56)", () => {
    const v = { fibre: 6, fibre_pectin: 5, fibre_inulin: 4, fat: 1, fat_n3: 2 };
    const d = doubts(v, ["fibre_pectin", "fibre_inulin", "fat_n3"]);
    expect(d.map(doubtWords)).toEqual([
      "omega-3 2\u00a0g su 1\u00a0g di grassi",
      "pectine + inulina/FOS 9\u00a0g su 6\u00a0g di fibre",
    ]);
    // which marca, where the ingrediente has more than one
    expect(doubtWords({ ...(d[0] as KindDoubt), of: "Marca A" })).toBe(
      "Marca A: omega-3 2\u00a0g su 1\u00a0g di grassi",
    );
  });
});
