import { describe, expect, it } from "vitest";
import { wheelSideways } from "./SidewaysWheel";

// his 27 Nov, W-15: «su pc non si puo scorrere lateralmente»
describe("SidewaysWheel (PAT-54: a sideways row moves with a mouse too)", () => {
  const row = { left: 0, width: 600, view: 300 };
  it("a wheel down moves the row right, up moves it left", () => {
    expect(wheelSideways(0, 40, row)).toBe(40);
    expect(wheelSideways(0, -40, { ...row, left: 100 })).toBe(-40);
  });
  it("at its end, or with nothing hidden, the page scrolls instead", () => {
    expect(wheelSideways(0, -40, row)).toBeNull();
    expect(wheelSideways(0, 40, { ...row, left: 300 })).toBeNull();
    expect(wheelSideways(0, 40, { left: 0, width: 300, view: 300 })).toBeNull();
  });
  it("a touchpad's sideways scroll is left to the browser", () => {
    expect(wheelSideways(30, 10, row)).toBeNull();
  });
});
