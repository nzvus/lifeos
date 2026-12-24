import { describe, expect, it } from "vitest";
import { loggedMeals, saidOf } from "./said-day";

describe("the day's bar (BD-46)", () => {
  it("holds what is logged: nothing planned, nothing of 0 kcal; a day with no food is empty", () => {
    expect(
      loggedMeals([
        { key: "a", kcal: 420, sub: "breakfast" },
        { key: "b", kcal: 640, sub: "lunch", planned: true },
        { key: "c", kcal: 0, sub: null },
        { key: "d", kcal: 90 },
      ]),
    ).toEqual([
      { key: "a", kcal: 420, moment: "breakfast" },
      { key: "d", kcal: 90, moment: null },
    ]);
    expect(loggedMeals(undefined)).toEqual([]);
  });

  it("closed whole says so; closed «in part» once is an open day, its range if one was said", () => {
    const r = { low: 3000, high: 4000 };
    expect(saidOf("complete", undefined)).toBe("whole");
    expect(saidOf("partial", undefined)).toBeNull();
    expect(saidOf("partial", r)).toEqual(r);
    expect(saidOf(null, r)).toEqual(r);
    expect(saidOf(null, undefined)).toBeNull();
  });
});
