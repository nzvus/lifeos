import { describe, expect, it } from "vitest";
import { expandParts, type Part } from "./family";

// MOD-23, ADR-0065: a meal held by another is one of its lines × k.
const p = (food: string, q: string, d: Record<string, unknown> = {}): Part => ({
  partItemId: food,
  quantity: q,
  unit: "g",
  defaults: d,
});
const gelato = [p("milk", "400"), p("whey", "15")];

describe("expandParts (MOD-23)", () => {
  const own: Record<string, Part[]> = {
    gelato,
    pistacchio: [p("gelato", "1"), p("pistachio", "40")],
    doppio: [p("pistacchio", "2"), p("whey", "5")],
    loopA: [p("loopB", "1"), p("milk", "100")],
    loopB: [p("loopA", "1"), p("whey", "10")],
  };
  const partsOf = (id: string) => own[id] ?? null;

  it("a parent line counts as its foods × k, at any depth; equal foods are summed", () => {
    expect(expandParts("pistacchio", partsOf)).toEqual([...gelato, p("pistachio", "40")]);
    expect(expandParts("doppio", partsOf)).toEqual([
      p("milk", "800"),
      p("whey", "35"),
      p("pistachio", "80"),
    ]);
  });

  it("a line in a loop is left out, never followed forever", () => {
    expect(expandParts("loopA", partsOf)).toEqual([p("whey", "10"), p("milk", "100")]);
  });
});
