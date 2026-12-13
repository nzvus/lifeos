// PAT-102 (§139–§141): a meal's foods and nutrients are its bars; the day's meal is an entry (ATT-144).
import { describe, expect, it } from "vitest";
import { mealCost, mealPlan, mealSlots } from "./meal";

const details = {
  stats: [
    { label: "Costo", value: "≈ 1,40 €" },
    { label: "Porzioni", value: "0,5" },
    { label: "Nota", value: "dopo la corsa" },
  ],
  lines: [{ label: "Fiocchi d'avena", value: "60 g" }],
  foot: "aggiunto al volo",
};

describe("mealSlots (PAT-102, ATT-08…ATT-11, ATT-144)", () => {
  it("the day's pasto: porzioni only; its stima, origine, contesto are tiles, no words", () => {
    expect(mealSlots({ details }).map((s) => s.key)).toEqual(["servings"]);
  });

  it("no porzioni where the place steps them (the day)", () => {
    expect(mealSlots({ details, stepper: true }).map((s) => s.key)).toEqual([]);
  });

  it("the day's pasto hands its contesto as a tile, its nota as a band (rule 07)", () => {
    const p = mealPlan("meal", {
      details,
      stepper: true,
      facts: [{ slot: "context", key: "context", label: "Contesto", shown: "prima" }],
      bands: [{ slot: "note", key: "note", note: { text: "dopo la corsa" } }],
    });
    expect(p.facts?.map((f) => f.key)).toEqual(["context"]);
    expect(p.bands?.map((b) => b.key)).toEqual(["note"]);
  });

  it("the Elenco's pasto says where it comes from in words, never the cost", () => {
    const ctx = mealPlan("recipe", { details }).slots.find((s) => s.key === "context");
    expect(ctx && "words" in ctx && ctx.words).toEqual([
      "Nota dopo la corsa",
      "aggiunto al volo",
    ]);
    expect(mealCost(details)?.value).toBe("≈ 1,40 €");
  });

  it("nothing to say: no slots (PRD-22)", () => {
    expect(mealSlots({})).toEqual([]);
  });
});
