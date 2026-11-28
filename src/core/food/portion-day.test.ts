import { describe, expect, it } from "vitest";
import type { DayItem, FoodTargets } from "../day";
import { kindRegistry } from "../kinds";
import { hardDay, mealPortion } from "./portion-day";

/** FD-55, MOD-64, Q-70 (a): a pasto's porzione reads its whole day, before and after it. */
const reg = kindRegistry();
const item = (kind: string, more: Partial<DayItem> = {}): DayItem =>
  ({
    id: kind + (more.minute ?? ""),
    kind: reg.get(kind),
    family: "food",
    subcategory: null,
    status: "done",
    start: null,
    end: null,
    minute: null,
    item: null,
    blockId: null,
    values: {},
    lines: [],
    children: [],
    sets: [],
    money: null,
    fulfils: null,
    tags: [],
    source: "typed",
    confidence: "1",
    note: "",
    ...more,
  }) as DayItem;
/** A pasto of `kcal`, a quarter of them protein, half carbs, a quarter fat. */
const meal = (role: string, minute: number, kcal: number, more: Partial<DayItem> = {}) =>
  item("meal", {
    subcategory: role,
    minute: minute as DayItem["minute"],
    lines: [
      {
        id: role + minute,
        name: "x",
        quantity: "100",
        unit: "g",
        values: {
          kcal: String(kcal),
          protein: String(kcal / 16),
          carbs: String(kcal / 8),
          fat: String(kcal / 36),
          fibre: "8",
        },
      } as unknown as DayItem["lines"][number],
    ],
    ...more,
  });
const targets = { kcal: 2000 } as FoodTargets;
const usual = { breakfast: 0.25, lunch: 0.35, dinner: 0.4 };

describe("mealPortion (FD-55)", () => {
  it("his example: a small dinner after a big lunch scores better than after a usual one", () => {
    const dinner = meal("dinner", 20 * 60, 500);
    const plain = [meal("breakfast", 8 * 60, 500), meal("lunch", 13 * 60, 700), dinner];
    const excess = [meal("breakfast", 8 * 60, 500), meal("lunch", 13 * 60, 1000), dinner];
    const a = mealPortion(dinner, plain, targets, 80, usual, null)!;
    const b = mealPortion(dinner, excess, targets, 80, usual, null)!;
    expect(a.portion.centre).toBe(800);
    // 500 are left; the floor keeps the centre at 0,75 × his usual 800 (Q-74)
    expect(b.portion.centre).toBe(600);
    expect(b.score).toBeGreaterThan(a.score);
  });
  it("whatever the order: the lunch before reads the dinner after it, fatto or previsto", () => {
    const lunch = meal("lunch", 13 * 60, 700);
    const later = meal("dinner", 20 * 60, 1100, { status: "planned" });
    const p = mealPortion(lunch, [lunch, later], targets, 80, usual, 14 * 60)!;
    // 2 000 − 1 100 = 900 left, shared with nothing: breakfast's window is closed at 14:00
    expect(p.portion.centre).toBe(900);
  });
  it("a day still going: the ruoli not eaten yet keep their part", () => {
    const b = meal("breakfast", 8 * 60, 500);
    // 2 000 left, his 25 % against lunch 35 % + dinner 40 %
    expect(mealPortion(b, [b], targets, 80, usual, 9 * 60)!.portion.centre).toBe(500);
    // the same day once over: nothing else came, the cap decides (1,5 × 500)
    expect(mealPortion(b, [b], targets, 80, usual, null)!.portion.centre).toBe(750);
  });
  it("a ruolo's pasti are one part", () => {
    const one = meal("dinner", 20 * 60, 400);
    const two = meal("dinner", 20 * 60 + 20, 400);
    expect(mealPortion(one, [one, two], targets, 80, usual, null)!.got.kcal).toBe(800);
  });
  it("a sessione near it moves protein and carbs, fatta or prevista (Q-71 (a))", () => {
    const m = meal("snack", 16 * 60, 200);
    const gym = (minute: number, status: "done" | "planned") =>
      item("session", {
        minute: minute as DayItem["minute"],
        status,
        values: { durationMin: "60" },
      });
    const rest = meal("dinner", 21 * 60, 1700);
    const u = { snack: 0.1 };
    const after = mealPortion(
      m,
      [m, rest, gym(14 * 60 + 30, "done")],
      targets,
      80,
      u,
      null,
    )!;
    expect(after.portion.moved).toContain("afterSession");
    const before = mealPortion(
      m,
      [m, rest, gym(18 * 60, "planned")],
      targets,
      80,
      u,
      null,
    )!;
    expect(before.portion.moved).toContain("beforeSession");
    expect(hardDay([m, gym(18 * 60, "planned")])).toBe(true);
    expect(hardDay([m])).toBe(false);
  });
  it("none without a target, for a skipped pasto, or for another kind", () => {
    const m = meal("lunch", 13 * 60, 700);
    expect(mealPortion(m, [m], null, 80, usual, null)).toBeNull();
    const s = meal("lunch", 13 * 60, 700, { status: "skipped" });
    expect(mealPortion(s, [s], targets, 80, usual, null)).toBeNull();
    expect(mealPortion(item("water"), [m], targets, 80, usual, null)).toBeNull();
  });
});
