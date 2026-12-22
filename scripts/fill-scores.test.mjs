import { expect, it } from "vitest";
import { scoreLines } from "./fill-scores";

// W-241: a fill's dry run says which voti it makes and which it takes away
it("names each voto that goes, appears or moves, and no other", () => {
  const before = new Map([
    ["pasto A", 60],
    ["pasto B", null],
    ["cibo C", 70],
    ["cibo D", 50],
    ["cibo E", null],
  ]);
  const after = new Map([
    ["pasto A", null],
    ["pasto B", 49],
    ["cibo C", 69],
    ["cibo D", 50],
    ["cibo E", null],
    ["cibo F", 0],
  ]);
  expect(scoreLines(before, after)).toEqual([
    "voto GOES pasto A: 60 → none",
    "voto appears pasto B: none → 49",
    "voto appears cibo F: none → 0",
    "voto moves cibo C: 70 → 69",
  ]);
  expect(scoreLines(before, before)).toEqual(["no voto changes"]);
});
