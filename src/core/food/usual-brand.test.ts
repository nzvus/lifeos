import { describe, expect, it } from "vitest";
import { usualBrand, type PackUse } from "./usual-brand";

// Q-302 (a), PAT-111: a new line starts on the marca · confezione he uses most
describe("the marca · confezione a new line starts on (Q-302 (a), PAT-111)", () => {
  const m = (product: string | null, uses: number, all = uses) => ({
    key: product ? "oats:" + product : "oats",
    foodId: "oats",
    productId: product,
    uses,
    life: { uses: all, last: null, made: "2026-01-01" as const },
  });
  const none = new Map<string, PackUse>();

  it("the marca used most in the days counted, then ever, then the first made", () => {
    const packs = new Map<string, { id: string }[]>();
    expect(
      usualBrand("oats", [m(null, 9), m("lidl", 2), m("conad", 5)], packs, none),
    ).toEqual({ key: "oats:conad", product: "conad", format: null });
    // level in the window: the one used more ever
    expect(
      usualBrand("oats", [m("lidl", 2, 3), m("conad", 2, 8)], packs, none)?.product,
    ).toBe("conad");
    // none ever used: the first made, never «Nessuna marca» (his W-65)
    expect(
      usualBrand("oats", [m(null, 9), m("lidl", 0), m("conad", 0)], packs, none),
    ).toEqual({ key: "oats:lidl", product: "lidl", format: null });
  });

  it("that marca's pack by the same rule; the only one when it has one", () => {
    const packs = new Map([
      ["lidl", [{ id: "500g" }, { id: "1kg" }]],
      ["conad", [{ id: "750g" }]],
    ]);
    const used = new Map<string, PackUse>([
      ["500g", { uses: 1, all: 4 }],
      ["1kg", { uses: 3, all: 3 }],
    ]);
    expect(usualBrand("oats", [m("lidl", 4)], packs, used)?.format).toBe("1kg");
    expect(usualBrand("oats", [m("lidl", 4)], packs, none)?.format).toBe("500g");
    expect(usualBrand("oats", [m("lidl", 1), m("conad", 6)], packs, used)?.format).toBe(
      "750g",
    );
  });

  it("a marca he named is kept: only its pack is chosen", () => {
    const packs = new Map([["lidl", [{ id: "500g" }]]]);
    expect(
      usualBrand("oats", [m("lidl", 1), m("conad", 6)], packs, none, "lidl"),
    ).toEqual({ key: "oats:lidl", product: "lidl", format: "500g" });
    expect(usualBrand("oats", [m("conad", 6)], packs, none, "lidl")).toBeNull();
  });

  it("a cibo with no marca stays on itself", () => {
    expect(usualBrand("oats", [m(null, 9)], new Map(), none)).toBeNull();
    expect(usualBrand("rice", [m("lidl", 4)], new Map(), none)).toBeNull();
  });
});
