import { describe, expect, it } from "vitest";
import { median, standardOf, standardsByContext, type Use } from ".";

const u = (value: number, ctx: string | null = null): Use => ({ value, ctx });

describe("the standard of a number (MOD-51, Q-50 (a))", () => {
  it("his own value wins over any history", () => {
    expect(standardOf({ set: 40, uses: [u(80), u(80), u(80)] })).toEqual({
      value: 40,
      source: "set",
      n: 0,
    });
  });

  it("the median of the last 8 in the same context, from 3 up, never the last one", () => {
    const uses = [
      u(200, "dinner"),
      u(80, "breakfast"),
      u(90, "breakfast"),
      u(70, "breakfast"),
    ];
    expect(standardOf({ uses, ctx: "breakfast" })).toEqual({
      value: 80,
      source: "context",
      n: 3,
    });
    // dinner has one use: the last 8 of any context
    expect(standardOf({ uses, ctx: "dinner" })).toEqual({
      value: 85,
      source: "all",
      n: 4,
    });
  });

  it("only the newest 8 count", () => {
    const uses = [...Array(8).fill(u(50)), ...Array(10).fill(u(500))];
    expect(standardOf({ uses })?.value).toBe(50);
  });

  it("under 3 uses: the last one; none: the default as «stima»; nothing: null (PRD-22)", () => {
    expect(standardOf({ uses: [u(30), u(60)] })).toEqual({
      value: 30,
      source: "last",
      n: 1,
    });
    expect(standardOf({ uses: [], fallback: 100 })).toEqual({
      value: 100,
      source: "default",
      n: 0,
    });
    expect(standardOf({ uses: [u(0)] })).toBeNull();
  });

  it("the median keeps his own values (his 7,2 g capsule, 25 Nov export)", () => {
    expect(median([7.2, 7.2, 7.2, 14.4])).toBe(7.2);
    expect(median([10, 11])).toBe(10.5);
    expect(median([10, 10.33, 11])).toBe(10.33);
  });

  it("lists only the contexts with 3 of their own, in the given order", () => {
    const uses = [u(100, "lunch"), u(110, "lunch"), u(120, "lunch"), u(80, "breakfast")];
    expect(standardsByContext(uses, ["breakfast", "lunch", "dinner"])).toEqual([
      { ctx: "lunch", standard: { value: 110, source: "context", n: 3 } },
    ]);
  });
});
