import { describe, expect, it } from "vitest";
import { cookedOf, cookedPer100 } from "./cooked";

// FD-95: a riga's values per 100 g cooked
describe("cooked values (FD-95)", () => {
  it("reads «cooked.<field>» and nothing else", () => {
    expect(cookedOf("cooked.kcal")).toBe("kcal");
    expect(cookedOf("cookedRatio")).toBeNull();
    expect(cookedOf("kcal")).toBeNull();
  });

  it("takes the cooked values; the rest over the ratio; none without it", () => {
    const raw = { kcal: "350", protein: "12", cents: "20", nova: "1" };
    expect(cookedPer100(raw, { kcal: "140" }, "2.5")).toEqual({
      kcal: "140",
      protein: "4.8",
      cents: "8",
      nova: "1",
    });
    expect(cookedPer100(raw, { kcal: "140" })).toEqual({ kcal: "140", nova: "1" });
    expect(cookedPer100({ ...raw, cooked: "1" }, {}, "2")["cooked"]).toBeUndefined();
  });
});
