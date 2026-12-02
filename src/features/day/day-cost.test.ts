import { describe, expect, it } from "vitest";
import type { DayItem } from "@/core/day";
import { costTrend, foodCost } from "./day-cost";

// a meal of 100 g of a cibo priced 2 € per 100 g (200 cents), 100 kcal
const meal = (status: string, cents = 200): DayItem =>
  ({
    id: status + cents,
    status,
    kind: { key: "meal", family: "food" },
    values: {},
    lines: [
      { name: "x", quantity: "100", values: { kcal: "100", cents: String(cents) } },
    ],
  }) as unknown as DayItem;

describe("The day's cost and its days (Q-241 (a); dossiers/costs.md §6)", () => {
  it("eaten apart from planned", () => {
    const items = [meal("done"), meal("planned", 100)];
    expect(Number(foodCost(items, "done").cents)).toBeGreaterThan(0);
    expect(Number(foodCost(items, "done", "planned").cents)).toBeGreaterThan(
      Number(foodCost(items, "done").cents),
    );
  });
  it("a bar per day, today with its planned, a day with nothing priced a gap; the mean a line", () => {
    const days = [
      { day: "2026-11-27" as const, items: [meal("done")] },
      { day: "2026-11-28" as const, items: [] },
      { day: "2026-11-29" as const, items: [meal("done")] },
      { day: "2026-11-30" as const, items: [meal("done"), meal("planned")] },
    ];
    const at = costTrend(days, "2026-11-30")!;
    const bars = at.levels[0]!.panels[0]!;
    expect(bars.p).toBe("bars");
    if (bars.p !== "bars") return;
    expect(bars.values).toHaveLength(4);
    expect(bars.values[1]).toBe(0);
    expect(bars.values[3]).toBeCloseTo(2 * bars.values[0]!, 6);
    // the mean of the three priced days, not of four
    expect(bars.line!.v).toBeCloseTo((bars.values[0]! * 4) / 3, 6);
    expect(costTrend(days.slice(0, 2), "2026-11-30")).toBeNull();
  });
});
