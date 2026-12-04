import { describe, expect, it } from "vitest";
import { disused, DISUSED, lifeOf, type Life } from "./disused";

const TODAY = "2026-12-04";
const life = (uses: number, last: string | null, made: string): Life => ({
  uses,
  last,
  made,
});

describe("disusato, computed on read (MOD-20, Q-300 (a))", () => {
  it("never used: disusato from the 30th day after it was made", () => {
    expect(disused(life(0, null, "2026-11-05"), TODAY)).toBe(false); // 29 days
    expect(disused(life(0, null, "2026-11-04"), TODAY)).toBe(true); // 30 days
    expect(DISUSED.neverDays).toBe(30);
  });

  it("used once or twice: disusato when the last use is 60 days old or more", () => {
    expect(disused(life(2, "2026-10-06", "2026-09-29"), TODAY)).toBe(false); // 59 days
    expect(disused(life(2, "2026-10-05", "2026-09-29"), TODAY)).toBe(true); // 60 days
    expect(disused(life(1, "2026-09-29", "2026-09-29"), TODAY)).toBe(true);
  });

  it("used three times or more: never, however long ago", () => {
    expect(disused(life(3, "2026-01-01", "2025-12-01"), TODAY)).toBe(false);
  });

  it("logged again, it comes back by itself: nothing was written", () => {
    const old = life(1, "2026-09-29", "2026-09-29");
    expect(disused(old, TODAY)).toBe(true);
    expect(disused({ ...old, uses: 2, last: TODAY }, TODAY)).toBe(false);
  });

  it("kept whatever its use: a pasto's ingredient, a preferito (W-65)", () => {
    expect(disused(life(0, null, "2026-09-29"), TODAY, true)).toBe(false);
  });

  it("a cibo with its marche is one life: uses added, newest use, oldest made", () => {
    expect(
      lifeOf([
        life(0, null, "2026-10-01"),
        life(1, "2026-10-03", "2026-10-02"),
        life(2, "2026-11-20", "2026-11-01"),
      ]),
    ).toEqual(life(3, "2026-11-20", "2026-10-01"));
    expect(lifeOf([])).toBeUndefined();
  });
});
