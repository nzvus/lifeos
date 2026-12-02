import { describe, expect, it } from "vitest";
import { packOwnValue } from "./pack-label";

describe("packOwnValue (Q-194 (a), Q-153 (a))", () => {
  const marca = { salt: 0.9, kcal: 160 };
  it("keeps a value that differs from the marca's", () => {
    expect(packOwnValue(marca, "salt", 0.8)).toBe(0.8);
  });
  it("removes it when typed equal: the confezione follows the marca", () => {
    expect(packOwnValue(marca, "salt", 0.9)).toBeNull();
  });
  it("keeps a field the marca does not have", () => {
    expect(packOwnValue(marca, "fibre", 2)).toBe(2);
  });
});
