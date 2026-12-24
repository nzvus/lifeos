import { describe, expect, it } from "vitest";
import { numOf, storedServings } from "./stored";

describe("a stored value read back (PRD-22, PRD-53)", () => {
  it("a number as text or as a number; nothing, a flag or a word is unknown, never NaN", () => {
    expect(numOf("7.20")).toBe(7.2);
    expect(numOf(0)).toBe(0);
    expect(numOf("0")).toBe(0);
    for (const v of ["", null, undefined, true, "abc", NaN]) expect(numOf(v)).toBeNull();
  });
  it("the servings as stored; none said is null, not «1»", () => {
    expect(storedServings({ values: { servings: "2.0000" } })).toBe("2.0000");
    expect(storedServings({ values: {} })).toBeNull();
  });
});
