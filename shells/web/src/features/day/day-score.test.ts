import { describe, expect, it } from "vitest";
import type { Day, DayItem, FoodTargets } from "@lifeos/core/day";
import { day, item, line } from "@lifeos/core/day/test-day";
import { DAY, score } from "@lifeos/core/engines/judgements";
import { kindRegistry } from "@lifeos/core/kinds";
import {
  dayScore,
  habitsCut,
  habitsPart,
  presentWeek,
  proteinSpread,
  proteinSpreadPart,
  targetsCut,
  targetsPart,
  weekBars,
  weekScores,
  weightOn,
} from "./day-score";
import { presentDay } from "./nutrients";
import type { ScoreContext } from "./score";

// A day of the developer's size: 2 200 kcal, 146 g protein, 7.2 g salt.
const food = item("meal", {
  lines: [
    line("Giorno", "100", {
      kcal: "2198",
      protein: "146",
      carbs: "300.8",
      fat: "38",
      fibre: "30.3",
      saturatedFat: "10.1",
      salt: "7.2",
    }),
  ],
});
const n = (d: Day, t: FoodTargets | null = null) =>
  presentDay(d, t, new Map(), null, 75.6)?.nutrients ?? null;

const ctx: ScoreContext = {
  date: "2026-10-19",
  clock: { timeZone: "Europe/Rome", boundaryMin: 0 },
  weighings: null,
  weightGoal: null,
  nights: [],
  sex: null,
  foods: new Map(),
  now: null,
};

describe("the day's score (dossiers/ranges.md §5)", () => {
  it("a day said roughly is not judged on its food, and is in no other day's mean (BD-46)", () => {
    // it says every limit: one it did not say would keep the day out of the mean too (FD-06)
    const d = day([
      {
        ...food,
        lines: food.lines.map((l) => ({
          ...l,
          values: { sugars: "1", saturatedFat: "1", salt: "1", ...l.values },
        })),
      },
    ]);
    const p = { day: d, nutrients: n(d), night: 80, now: null };
    expect(dayScore(p)!.parts.map((x) => x.name)).toContain("obiettivi del giorno");
    const said = dayScore({ ...p, rough: true })!;
    expect(said.parts.map((x) => x.name)).toEqual(["recupero"]);
    expect(said.value).toBe(80);
    const days = [
      { ...d, day: "2026-12-24" },
      { ...d, day: "2026-12-25" },
      { ...d, day: "2026-12-26" },
    ];
    const week = (rough?: Set<string>, of = "2026-12-26") =>
      presentWeek({
        days,
        targets: new Map(),
        estimates: new Map(),
        micros: null,
        weighings: [],
        ...(rough ? { rough } : {}),
      }).get(of)!.nutrients.limits!;
    expect(week()[0]!.meanDays).toBe(3);
    const feast = new Set(["2026-12-25"]);
    expect(week(feast)[0]!.meanDays).toBe(2);
    // in its own, or closed whole it would be judged on a mean without it
    expect(week(feast, "2026-12-25")[0]!.meanDays).toBe(2);
    expect(
      week(new Set(["2026-12-24", "2026-12-25"]), "2026-12-25")[0]!.meanDays,
    ).toBeUndefined();
  });

  it("a day said roughly is never better than the same day closed whole on its log (BD-46)", () => {
    const of = (d: ReturnType<typeof day>, night: number | null = 95) => {
      const p = { day: d, nutrients: n(d), night, now: null };
      return [dayScore(p), dayScore({ ...p, rough: true })] as const;
    };
    const eat = (g: string, kcal: string) =>
      day([
        item("meal", {
          lines: [line("Panettone", g, { kcal, protein: "6", carbs: "50", fat: "20" })],
        }),
      ]);
    // a feast: what is logged alone is far over, its food would pull the day down and still does
    const [feast, feastSaid] = of(eat("2000", "400"));
    expect(feast!.value).toBeLessThan(90);
    expect(feastSaid).toEqual(feast);
    // an ordinary day under a poor night: its good food no longer lifts it
    const [plain, plainSaid] = of(day([food]), 40);
    expect(plain!.value).toBeGreaterThan(40);
    expect(plainSaid!.value).toBe(40);
    expect(plainSaid!.parts.map((x) => x.name)).toEqual(["recupero"]);
    // nothing logged: nothing but the night either way; no night, no score
    const [none, noneSaid] = of(day([]), 70);
    expect([none!.value, noneSaid!.value]).toEqual([70, 70]);
    expect(of(day([]), null)[1]).toBeUndefined();
  });

  it("dayTargets: the mean of each number's zone score", () => {
    const part = targetsPart(n(day([food])), false)!;
    // protein, carbs good (1); fat 38 g fair under 48.8; fibre fair under 30.8;
    // sugars (total, no zones) left out; saturated good; salt fair over 5.
    // (1 + 1 + 0.557 + 0.973 + 1 + 0.56) / 6
    expect(part).toBeCloseTo(0.848, 2);
    expect(targetsPart(n(day([])), false)).toBeNull();
  });

  it("a limit a stima does not say is in no mean, nor judged (FD-06, Q-690)", () => {
    const said = { kcal: "600", protein: "40", carbs: "70", fat: "18", fibre: "9" };
    const cut = (values: Record<string, string>) =>
      targetsCut(
        n(day([item("meal", { lines: [line("Panino", "100", values)] })])),
        false,
      );
    const salt = (values: Record<string, string>) =>
      cut(values).parts.find((p) => p.key === "salt")?.grades.length;
    expect(salt({ ...said, salt: "1" })).toBe(1);
    expect(salt(said)).toBe(0);
  });

  it("a day still going is not judged for what it has yet to reach", () => {
    const little = item("meal", {
      lines: [line("Pane", "100", { kcal: "270", protein: "9" })],
    });
    expect(targetsPart(n(day([little])), true)).toBe(1);
    expect(targetsPart(n(day([little])), false)).toBeLessThan(0.6);
  });

  it("habits: of what was planned, the share done; a day going counts what is due", () => {
    const steps = item("activity", { status: "done", source: "template", minute: 600 });
    const skipped = item("activity", { status: "skipped", minute: 700 });
    const later = item("activity", { status: "planned", minute: 1200 });
    const unplanned = item("activity", { status: "done", minute: 800 });
    const all = [steps, skipped, later, unplanned];
    expect(habitsPart(all, null)).toBeCloseTo(1 / 3);
    expect(habitsPart(all, 900)).toBe(0.5);
    expect(habitsPart([unplanned], null)).toBeNull();
    // A planned meal left over (v1 logged the eaten one apart): not a habit.
    expect(habitsPart([item("meal", { status: "planned" }), steps], null)).toBe(1);
  });

  it("weighs the parts 40/30/15/15 (v2) and names what is missing", () => {
    const s = dayScore({
      day: day([food]),
      nutrients: n(day([food])),
      night: 82,
      now: null,
    })!;
    expect(s.parts.map((p) => p.name)).toEqual(["obiettivi del giorno", "recupero"]);
    expect(s.missing).toEqual([
      "abitudini (mancano i dati)",
      "proteine distribuite (mancano i dati)",
    ]);
    expect(s.parts[1]!.weight).toBeCloseTo(30 / 70);
  });

  it("the week strip: a score for each day up to today", () => {
    const d = (iso: string, timed: DayItem[]) => ({ ...day(timed), day: iso });
    const days = [d("2026-10-19", [food]), d("2026-10-20", []), d("2026-10-26", [food])];
    const scores = weekScores({
      days,
      present: presentWeek({
        days,
        targets: new Map(),
        estimates: new Map(),
        micros: null,
        weighings: [{ day: "2026-10-19", kg: 75.6 }],
      }),
      ctx,
      today: "2026-10-24",
      nowMinute: 600,
    });
    expect(Object.keys(scores)).toEqual(["2026-10-19"]);
  });

  it("the week strip's thin bars: food from the score, a planned session hatched", () => {
    const d = (iso: string, timed: DayItem[]) => ({ ...day(timed), day: iso });
    const gym = {
      ...food,
      id: "s",
      kind: kindRegistry().get("session"),
      status: "planned",
    } as DayItem;
    const days = [d("2026-10-19", [food]), d("2026-10-20", [gym])];
    const bars = weekBars({
      days,
      present: presentWeek({
        days,
        targets: new Map(),
        estimates: new Map(),
        micros: null,
        weighings: [],
      }),
      ctx,
      today: "2026-10-24",
      nowMinute: 600,
    });
    expect(bars["2026-10-20"]).toEqual({
      food: null,
      limits: null,
      train: "planned",
      habits: 0,
    });
    expect(bars["2026-10-19"]?.train).toBeNull();
  });

  it("the reference weight: the mean of the 7 days up to the day", () => {
    const ws = [
      { day: "2026-10-10", kg: 80 },
      { day: "2026-10-18", kg: 76 },
      { day: "2026-10-20", kg: 75 },
    ];
    expect(weightOn(ws, "2026-10-20")).toBe(75.5);
    expect(weightOn(ws, "2026-10-09")).toBeNull();
  });

  it("limits carry the week's mean up to each day, and the score reads it", () => {
    const d = (iso: string, salt: string) => ({
      ...day([item("meal", { lines: [line("X", "100", { kcal: "2000", salt })] })]),
      day: iso,
    });
    const days = [d("2026-10-19", "4"), d("2026-10-20", "4"), d("2026-10-21", "11")];
    const w = presentWeek({
      days,
      targets: new Map(),
      estimates: new Map(),
      micros: null,
      weighings: [],
    });
    const salt = (iso: string) =>
      w.get(iso)!.nutrients.limits!.find((l) => l.key === "salt")!;
    expect(salt("2026-10-19").mean).toBeUndefined();
    expect(salt("2026-10-21")).toMatchObject({ v: 11, mean: 19 / 3, meanDays: 3 });
  });

  it("a salmon and a wine through the week: the fish on its mean, the wine never a point (FD-65)", () => {
    const food = (id: string, g: string, values = {}) =>
      line(id, g, { kcal: "100", protein: "10", ...values }, { itemId: id });
    const on = (iso: string, ...lines: ReturnType<typeof food>[]) => ({
      ...day([item("meal", { lines })]),
      day: iso,
    });
    const week = (wine: string, first = "salmon") =>
      presentWeek({
        days: [
          on("2026-10-19", food(first, "150")),
          on("2026-10-20", food("bread", "100", { fibre: "20" }), food("wine", wine)),
        ],
        targets: new Map(),
        estimates: new Map<string, Record<string, string>>([
          ["salmon", { epa_dha: "1200" }],
          ["bread", { epa_dha: "0", fibre_fos: "6", fibre_insoluble: "14" }],
          ["wine", { epa_dha: "0", alcohol: "9.6" }],
        ]),
        micros: [],
        weighings: [],
        alcoholLine: 24,
      }).get("2026-10-20")!.nutrients;
    const rows = (x: ReturnType<typeof week>) =>
      x.micros!.groups.flatMap((g) => g.items.map((i) => [i.key, i] as const));
    const glass = new Map(rows(week("125")));
    expect(glass.get("epa_dha")).toMatchObject({ v: 0, mean: 900, meanDays: 2 });
    expect(glass.get("epa_dha")!.atLeast).toBeUndefined();
    expect(glass.get("alcohol")).toMatchObject({ v: 12, t: 24 });
    const grades = (x: ReturnType<typeof week>, key: string) =>
      targetsCut(x, false).parts.find((p) => p.key === key)!.grades;
    expect(grades(week("125"), "epa_dha")).toEqual([1]);
    expect(grades(week("125"), "alcohol")).toEqual([]);
    expect(grades(week("500"), "alcohol")[0]).toBeLessThan(0.5);
    // no fish and every food says so: 0 is known, and judged; one that does not say it: not judged
    expect(grades(week("125", "bread"), "epa_dha")[0]).toBeLessThan(1);
    const unsaid = week("125", "rice").micros!.groups.flatMap((g) => g.items);
    expect(unsaid.find((i) => i.key === "epa_dha")).toMatchObject({
      mean: 0,
      atLeast: true,
    });
    expect(grades(week("125", "rice"), "epa_dha")).toEqual([]);
  });

  it("a day still going is judged with what is planned for the rest of it", () => {
    const lunch = item("meal", {
      lines: [line("Pane", "100", { kcal: "900", salt: "4" })],
    });
    const dinner = item("meal", {
      status: "planned",
      lines: [line("Pizza", "100", { kcal: "1300", salt: "5" })],
    });
    const nn = n(day([lunch, dinner]))!;
    expect(nn.limits!.find((l) => l.key === "salt")).toMatchObject({ v: 4, planned: 5 });
    // 9 g of salt with the pizza: over 7.5, bad; the day so far alone would be fine.
    expect(targetsPart(nn, true)!).toBeLessThan(targetsPart(n(day([lunch])), true)!);
  });
});

describe("the day's protein spread (FD-54)", () => {
  const meal = (id: string, protein: string, status: DayItem["status"] = "done") =>
    item("meal", { id, status, lines: [line("Pollo", "100", { protein })] });

  it("a day still going counts its previsti, a day that is over only what was eaten (FD-34, Q-482 (a))", () => {
    const items = [
      meal("a", "30"),
      meal("b", "30", "planned"),
      meal("c", "30", "planned"),
    ];
    // one meal eaten: no number yet; with the two planned, three full meals
    expect(proteinSpreadPart(items, null)).toBeNull();
    expect(proteinSpreadPart(items, null, true)).toBe(1);
    // a skipped never counts
    expect(
      proteinSpreadPart([meal("a", "30"), meal("b", "30", "skipped")], null, true),
    ).toBeNull();
  });
});

// MOD-61, W-180: the day's criteria by nutrient, voce and pasto make their grades
describe("the day's voto by its parts", () => {
  it("each cut makes the grade it is given with, on a day over and a day going", () => {
    const d = day([
      food,
      item("meal", {
        id: "second",
        lines: [line("Pollo", "100", { kcal: "200", protein: "30" })],
      }),
      item("activity", { status: "done", source: "template", minute: 600 }),
      item("activity", { status: "skipped", minute: 700 }),
    ]);
    const items = [...d.timed, ...d.untimed];
    for (const now of [null, 900]) {
      const going = now !== null;
      const spread = proteinSpread(items, 70, going);
      const grades = {
        dayTargets: targetsPart(n(d), going),
        habits: habitsPart(items, now),
        proteinSpread: spread.grade,
      };
      const s = score(DAY, grades, undefined, undefined, {
        dayTargets: targetsCut(n(d), going),
        habits: habitsCut(items, now),
        proteinSpread: spread.cut,
      });
      expect(s.parts.map((p) => p.key)).toEqual([
        "dayTargets",
        "habits",
        "proteinSpread",
      ]);
      for (const p of s.parts) {
        expect(p.pieces!.length).toBeGreaterThan(0);
        expect(p.pieces!.reduce((a, x) => a + x.given, 0)).toBeCloseTo(p.given, 9);
      }
    }
  });
});
