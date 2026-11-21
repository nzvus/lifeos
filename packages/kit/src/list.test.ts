import { describe, expect, it } from "vitest";
import { listWindow } from "./list";

describe("a list's window (PAT-40, his §239)", () => {
  it("shows 10, then ten more for each tap of «+10»", () => {
    expect(listWindow(90, 0)).toEqual({ shown: 10, rest: 80, next: 10 });
    expect(listWindow(90, 1)).toEqual({ shown: 20, rest: 70, next: 10 });
    expect(listWindow(25, 1)).toEqual({ shown: 20, rest: 5, next: 5 });
    expect(listWindow(25, 2)).toEqual({ shown: 25, rest: 0, next: 0 });
  });
  it("never hides a single row behind the tile", () => {
    expect(listWindow(11, 0)).toEqual({ shown: 11, rest: 0, next: 0 });
    expect(listWindow(3, 0)).toEqual({ shown: 3, rest: 0, next: 0 });
  });
});
