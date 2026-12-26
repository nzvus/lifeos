import { describe, expect, it } from "vitest";
import { isTyped, saidAs, sourceKind } from "./source";

describe("where a number comes from (MOD-12, VIS-23)", () => {
  it("reads every stored word as one of the three, or none", () => {
    const of = (s: string | null) => sourceKind(s);
    expect(["off", "label", "Open Food Facts 800123", "typed:label"].map(of)).toEqual(
      Array(4).fill("label"),
    );
    expect(["ciqual", "CREA", "usda", "USDA SR Legacy 1", "table"].map(of)).toEqual(
      Array(5).fill("table"),
    );
    expect(["estimate", "estimate: USDA 1", "chatbot"].map(of)).toEqual(
      Array(3).fill("estimate"),
    );
    expect(["typed", "v1", "brands:2", null].map(of)).toEqual(Array(4).fill(null));
  });

  it("a table's name stays when he says it is a table", () => {
    expect(saidAs("fe", "ciqual", "table")).toBeNull();
    expect(saidAs("fe", "ciqual", "label")).toBe("label");
  });

  it("a kind typed by hand stays grams, a share stays a share (Q-689 (a))", () => {
    expect(saidAs("fibre_pectin", "typed", "label")).toBe("typed:label");
    expect(saidAs("fibre_pectin", "typed:label", "estimate")).toBe("typed:estimate");
    expect(saidAs("fibre_pectin", null, "table")).toBe("typed:table");
    expect(saidAs("fibre_pectin", "usda", "label")).toBe("label");
    expect(saidAs("vitC", "typed", "label")).toBe("label");
    expect(isTyped("typed:table")).toBe(true);
  });
});
