import { describe, expect, it } from "vitest";
import { ROLL_REST, ROLL_SPEED, rollAt } from "./RollText";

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
  it("a line that fits never moves", () => {
    expect(rollAt(ROLL_REST + 500, 0)).toBe(0);
  });
});
