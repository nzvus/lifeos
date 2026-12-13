import { describe, expect, it } from "vitest";
import { doubts } from "@lifeos/core/food/plausible";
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
});
