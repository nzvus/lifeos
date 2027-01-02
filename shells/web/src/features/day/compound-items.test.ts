/** Alcohol and EPA+DHA on the day, the week and a food's own box (FD-65, W-288; R-61). */
import { describe, expect, it } from "vitest";
import type { NutrientsData } from "@lifeos/kit";
import { alcoholDayRange, alcoholLine, levelAt } from "@lifeos/core/engines/targets";
import { mealCompounds, noCompounds } from "@lifeos/core/food/compounds";
import {
  compoundItems,
  compoundMeans,
  COMPOUNDS_GROUP,
  ownCompounds,
} from "./compound-items";
import { targetsCut, targetsPart } from "./day-score";

const of = (x: Partial<ReturnType<typeof noCompounds>>) => ({ ...noCompounds(), ...x });
const day = (
  x: Partial<ReturnType<typeof noCompounds>>,
  o: Parameters<typeof compoundItems>[2] = {},
): NutrientsData => {
  const items = compoundItems(of(x), noCompounds(), o);
  return {
    kcal: { v: 2000 },
    // one macro at 0,5 of its grade: a day that is neither perfect nor empty
    macros: [
      {
        key: "protein",
        v: 50,
        zones: [
          { from: 0, level: "bad" },
          { from: 100, level: "good" },
        ],
      },
    ],
    micros: {
      summary: "",
      groups: items.length ? [{ name: COMPOUNDS_GROUP, items }] : [],
    },
  } as unknown as NutrientsData;
};
const row = (n: NutrientsData | { micros?: NutrientsData["micros"] }, key: string) =>
  n.micros?.groups.flatMap((g) => g.items).find((i) => i.key === key);

describe("alcohol (CREA 2018, WHO Europe 2023)", () => {
  it("the line: 24 g men, 12 women and from 65, none under 18, the lower when not known", () => {
    expect(
      [
        { sex: "male", age: 40 },
        { sex: "male", age: 64 },
        { sex: "male", age: 65 },
        { sex: "female", age: 40 },
        { sex: "male", age: 17 },
        { sex: "male", age: null },
        {},
      ].map(alcoholLine),
    ).toEqual([24, 24, 12, 12, 0, 12, 12]);
  });
  it("no amount is «ottimo»: ok to the line itself, pessimo past it, da evitare from 60 g", () => {
    const r = alcoholDayRange(24);
    expect([0, 0.1, 24, 24.1, 59.9, 60].map((v) => levelAt(v, r))).toEqual([
      "good",
      "fair",
      "fair",
      "bad",
      "bad",
      "danger",
    ]);
    expect(levelAt(1, alcoholDayRange(0))).toBe("bad");
  });
  it("a glass of wine is its grams, and its units with the risk said", () => {
    const wine = { itemId: "w", quantity: "125" };
    const c = mealCompounds([wine], null, new Map([["w", { alcohol: "9.6" }]]));
    expect(c.alcohol).toBeCloseTo(12, 6);
    const i = compoundItems(c, noCompounds(), { alcoholLine: 24 })[0]!;
    expect([i.name, i.t, i.says]).toEqual([
      "Alcol",
      24,
      "1 unità: rischio basso, non nullo.",
    ]);
    expect(
      compoundItems(of({ alcohol: 36 }), undefined, { alcoholLine: 24 })[0]!.says,
    ).toBe("3 unità: oltre il rischio basso.");
  });
  it("never earns a point: none up to the line, past it the day's voto never goes up", () => {
    const at = (g: number) =>
      targetsPart(day({ alcohol: g }, { alcoholLine: 24 }), false)!;
    const none = targetsPart(day({}), false)!;
    for (let g = 0; g <= 24; g += 2) expect(at(g)).toBe(none);
    for (let g = 25; g <= 120; g += 1) expect(at(g)).toBeLessThanOrEqual(none);
    expect(at(60)).toBeLessThan(none);
    const cut = targetsCut(day({ alcohol: 12 }, { alcoholLine: 24 }), false);
    expect(cut.parts.find((p) => p.key === "alcohol")?.grades).toEqual([]);
  });
});

describe("EPA+DHA, judged on the week (EFSA 2010)", () => {
  const floor = { floor: true };
  it("a day with no fish is judged on the week, which one salmon fills", () => {
    const week = [
      day({ epa_dha: 1800 }, floor),
      ...Array.from({ length: 6 }, () => day({})),
    ];
    const m = compoundMeans(week[6]!.micros, week)!;
    const i = row({ micros: m }, "epa_dha")!;
    expect([i.v, Math.round(i.mean!), i.meanDays, i.atLeast, i.byMean]).toEqual([
      0,
      257,
      7,
      true,
      true,
    ]);
    const grade = (n: NutrientsData) =>
      targetsCut(n, false).parts.find((p) => p.key === "epa_dha")?.grades;
    expect(grade({ ...week[6]!, micros: m })).toEqual([1]);
  });
  it("too little is not judged while some food does not say it, «ok» when all do", () => {
    const grades = (f: boolean) => {
      const n = day({ epa_dha: 100 }, { floor: f });
      const m = compoundMeans(n.micros, [n, n])!;
      return targetsCut({ ...n, micros: m }, false).parts.find(
        (p) => p.key === "epa_dha",
      )!.grades;
    };
    expect(grades(true)).toEqual([]);
    expect(grades(false)[0]).toBeLessThan(1);
  });
  it("a week with neither adds nothing; alcohol says its week", () => {
    expect(compoundMeans(day({}).micros, [day({}), day({})])).toBeUndefined();
    const a = day({ alcohol: 12 }, { alcoholLine: 24 });
    const m = compoundMeans(a.micros, [a, a, day({})])!;
    expect(row({ micros: m }, "alcohol")!.says).toBe(
      "1 unità, 2 unità nella settimana: rischio basso, non nullo.",
    );
  });
});

describe("a food's own box", () => {
  const keys = (e: Record<string, string>, g?: string) =>
    ownCompounds(e, g, 24).map((i) => [i.key, i.unknown ? null : i.v]);
  it("a drink asks its alcohol, a fish its EPA+DHA; «—» while not known, never 0", () => {
    expect(keys({}, "drinks")).toEqual([["alcohol", null]]);
    expect(keys({ alcohol: "0" }, "drinks")).toEqual([["alcohol", 0]]);
    expect(keys({}, "fish")).toEqual([["epa_dha", null]]);
    expect(keys({ fat_n3: "9" }, "nuts")).toEqual([["epa_dha", null]]);
    expect(keys({}, "grains_whole")).toEqual([]);
    expect(keys({ alcohol: "3" }, "sweets")).toEqual([["alcohol", 3]]);
  });
});
