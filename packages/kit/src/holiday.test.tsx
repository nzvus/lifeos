import { describe, expect, it } from "vitest";
import { holidayPieces } from "./holiday";

describe("a thing done whole, celebrated (W-152, Q-488 (f); VIS-90)", () => {
  it("forty pieces from inside the tile, each up first then down, the same every time", () => {
    const box = { left: 28, top: 460, width: 215, height: 48 };
    const a = holidayPieces(box);
    expect(a).toHaveLength(40);
    expect(a).toEqual(holidayPieces(box));
    for (const p of a) {
      expect(p.left).toBeGreaterThanOrEqual(box.left);
      expect(p.left).toBeLessThanOrEqual(box.left + box.width);
      expect(p.y).toBeLessThan(0);
      expect(p.fall).toBeGreaterThan(0);
    }
  });
});
