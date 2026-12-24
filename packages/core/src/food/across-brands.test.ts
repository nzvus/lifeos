// A food's uses over its brands, newest first (MOD-51, Q-302 (a)).
import { describe, expect, it } from "vitest";
import { acrossBrands } from "./across-brands";

const group = (productId: string | null, of: [string, number | null, number][]) => ({
  itemId: "rice",
  productId,
  uses: of.length,
  recentQty: of.map(([q]) => q),
  recentAt: of.map(([, t]) => t),
  recentDay: of.map(([, , day]) => day),
});

describe("a food's uses over all its brands (MOD-51)", () => {
  it("a use with no start keeps its day's place, last in it, never after an older day (W-250)", () => {
    const got = acrossBrands(
      [
        group("a", [
          ["10", null, 0],
          ["30", 1_000, -5],
        ]),
        group(null, [
          ["20", 5_000, 0],
          ["40", null, -5],
          ["50", null, -9],
        ]),
      ],
      4,
    ).get("rice")!;
    expect(got.qty).toEqual(["20", "10", "30", "40"]);
    expect(got.at).toEqual([5_000, null, 1_000, null]);
  });
});
