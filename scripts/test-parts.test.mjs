// CI's test parts (test-parts.ts): every file in one part, whatever the table says.
import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { part } from "./test-parts.ts";
import seconds from "./test-seconds.json" with { type: "json" };

const heavy = Object.keys(seconds);
const files = [
  ...heavy.slice(3),
  ...Array.from({ length: 40 }, (_, i) => `new/${i}.test.ts`),
];
const parts = (list, count) =>
  Array.from({ length: count }, (_, i) => part(list, i + 1, count));

describe("CI's test parts", () => {
  it("gives every file to one part and to one only, in whatever order the files come", () => {
    for (const count of [1, 3, 4, files.length + 2]) {
      const cut = parts(files, count);
      expect(cut.flat().toSorted()).toEqual(files.toSorted());
      expect(parts(files.toReversed(), count)).toEqual(cut);
    }
  });

  it("cuts by seconds: no part is longer than another by more than its last file", () => {
    const took = parts(files, 3).map((p) => p.reduce((s, f) => s + (seconds[f] ?? 1), 0));
    expect(Math.max(...took) - Math.min(...took)).toBeLessThanOrEqual(1);
  });

  it("names files that are there (a renamed one counts 1 s: move its line)", () => {
    expect(heavy.filter((f) => !existsSync(f))).toEqual([]);
  });
});
