import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { REACT_KEY, ROLL_REST, ROLL_SPEED, restLeft, rollAt } from "./RollText";

// his 5 Dec, W-117: «se in una tile non entra un testo… scorre il testo perennemente in loop»
describe("RollText (VIS-10: a line too long for its tile rolls in a loop)", () => {
  const over = 60; // px hidden
  const run = (over / ROLL_SPEED) * 1000;
  it("rests at the start, then slides to the end at its speed", () => {
    expect(rollAt(ROLL_REST - 1, over)).toBe(0);
    expect(rollAt(ROLL_REST + run / 2, over)).toBeCloseTo(over / 2);
    expect(rollAt(ROLL_REST + run + 10, over)).toBe(over);
  });
  it("slides back and starts again, for ever", () => {
    const loop = 2 * (ROLL_REST + run);
    expect(rollAt(2 * ROLL_REST + run + run / 2, over)).toBeCloseTo(over / 2);
    expect(rollAt(loop + 10, over)).toBe(0);
    expect(rollAt(5 * loop + ROLL_REST + run / 2, over)).toBeCloseTo(over / 2);
  });
  it("sleeps through a rest, and only then: the page left alone draws nothing (W-237)", () => {
    const loop = 2 * (ROLL_REST + run);
    for (let t = 0; t < 2 * loop; t += 7) {
      const left = restLeft(t, over);
      if (left === 0) continue; // it slides
      const here = rollAt(t, over);
      for (let s = t; s < t + left; s += 7) expect(rollAt(s, over)).toBeCloseTo(here);
    }
    expect(restLeft(0, over)).toBe(ROLL_REST);
    expect(restLeft(ROLL_REST + run / 2, over)).toBe(0);
    expect(restLeft(ROLL_REST + run + 100, over)).toBeCloseTo(ROLL_REST - 100);
    expect(restLeft(10, 0)).toBe(Infinity); // a line that fits wakes nobody
  });
  it("a line that fits never moves", () => {
    expect(rollAt(ROLL_REST + 500, 0)).toBe(0);
  });
});

// 22 Dec: a line marked before React took it over raised the dev «Issue» on the Elenco's titles
it("the React that Next ships still names its key on a node as RollText reads it", () => {
  const client = "next/dist/compiled/react-dom/cjs/react-dom-client.production.js";
  expect(readFileSync(createRequire(import.meta.url).resolve(client), "utf8")).toContain(
    REACT_KEY,
  );
});
