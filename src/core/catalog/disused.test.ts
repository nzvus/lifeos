import { describe, expect, it } from "vitest";
import {
  disused,
  USE_RULE,
  useRuleOf,
  lifeOf,
  preferredFrom,
  preferredIds,
  type Life,
} from "./disused";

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
    expect(USE_RULE.neverDays).toBe(30);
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

describe("preferito by use, computed on read (MOD-20, Q-313 (a))", () => {
  const TODAY = "2026-12-04";
  const days = (n: number) =>
    Array.from({ length: n }, (_, i) => `2026-11-${String(30 - i).padStart(2, "0")}`);
  const thing = (id: string, n: number, uses = n) => ({
    id,
    life: { uses, last: "2026-11-30", made: "2026-09-29", recent: days(n) },
  });

  it("the window is the last 28 days, today among them", () => {
    expect(USE_RULE).toMatchObject({ top: 5, days: 28 });
    expect(preferredFrom(TODAY, USE_RULE.days)).toBe("2026-11-07");
    // unset, the widest window a rule may ask: what every reader collects
    expect(preferredFrom(TODAY)).toBe("2026-09-06");
  });

  it("the five logged on the most days; one day is not enough", () => {
    const out = preferredIds(
      [
        thing("a", 12),
        thing("b", 9),
        thing("c", 8),
        thing("d", 7),
        thing("e", 6),
        thing("f", 5),
        thing("once", 1),
      ],
      TODAY,
    );
    expect([...out]).toEqual(["a", "b", "c", "d", "e"]);
    expect(preferredIds([thing("once", 1), { id: "unread" }], TODAY).size).toBe(0);
  });

  it("level at the last place: the one used more ever (the gym's esercizi at 7 days)", () => {
    const out = preferredIds(
      [
        thing("a", 12),
        thing("b", 8),
        thing("row", 7, 20),
        thing("press", 7, 31),
        thing("curl", 7, 25),
        thing("fly", 7, 9),
      ],
      TODAY,
    );
    expect([...out]).toEqual(["a", "b", "press", "curl", "row"]);
  });

  it("a cibo's marche make one life: their days joined, never counted twice", () => {
    const one = lifeOf([
      {
        uses: 3,
        last: "2026-11-30",
        made: "2026-09-29",
        recent: ["2026-11-29", "2026-11-30"],
      },
      {
        uses: 2,
        last: "2026-11-30",
        made: "2026-10-05",
        recent: ["2026-11-30", "2026-11-20"],
      },
    ])!;
    expect([...one.recent!].sort()).toEqual(["2026-11-20", "2026-11-29", "2026-11-30"]);
    expect(one.uses).toBe(5);
  });
});

describe("his numbers, set in Impostazioni (MOD-20; his W-78, Q-315 (a))", () => {
  const TODAY = "2026-12-04";
  it("unset or out of range, each number is the default; set, his", () => {
    expect(useRuleOf(null)).toEqual(USE_RULE);
    expect(
      useRuleOf({ use: { top: 3, days: 500, neverDays: "x", rareDays: 90 } }),
    ).toEqual({ ...USE_RULE, top: 3, rareDays: 90 });
  });
  it("a shorter window and fewer places change who is a preferito", () => {
    const thing = (id: string, recent: string[]) => ({
      id,
      life: { uses: recent.length, last: recent[0]!, made: "2026-09-29", recent },
    });
    const all = [
      thing("old", ["2026-11-10", "2026-11-11", "2026-11-12"]),
      thing("new", ["2026-12-02", "2026-12-03"]),
    ];
    expect([...preferredIds(all, TODAY)]).toEqual(["old", "new"]);
    expect([...preferredIds(all, TODAY, { ...USE_RULE, days: 7 })]).toEqual(["new"]);
    expect([...preferredIds(all, TODAY, { ...USE_RULE, top: 1 })]).toEqual(["old"]);
    expect(preferredIds(all, TODAY, { ...USE_RULE, top: 0 }).size).toBe(0);
  });
  it("his days decide who is a disusato", () => {
    const never = { uses: 0, last: null, made: "2026-11-20" };
    expect(disused(never, TODAY)).toBe(false);
    expect(disused(never, TODAY, false, { ...USE_RULE, neverDays: 14 })).toBe(true);
    const rare = { uses: 3, last: "2026-10-20", made: "2026-09-29" };
    expect(disused(rare, TODAY)).toBe(false);
    expect(disused(rare, TODAY, false, { ...USE_RULE, rareUses: 3, rareDays: 30 })).toBe(
      true,
    );
  });
});
