import { describe, expect, it } from "vitest";
import { mean, meanOrNull, median, round2 } from "./stats";

describe("the small statistics (PRD-53)", () => {
  it("nothing to average is unknown, never 0 (PRD-22)", () => {
    expect(meanOrNull([])).toBeNull();
    expect(meanOrNull([1, 2])).toBe(1.5);
    expect(mean([1, 2, 6])).toBe(3);
  });
  it("the median of an odd count is one of the values; the list given is not changed", () => {
    const xs = [3, 1, 7.2];
    expect(median(xs)).toBe(3);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBeNaN();
    expect(xs).toEqual([3, 1, 7.2]);
  });
  it("two decimals", () => expect(round2(1.239)).toBe(1.24));
});
