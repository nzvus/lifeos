import { describe, expect, it } from "vitest";
import type { DayItem } from "@lifeos/core/day";
import { item, line } from "@lifeos/core/day/test-day";
import { costTrend, foodCost } from "./day-cost";

// a meal of 100 g of a food priced 2 € per 100 g (200 cents), 100 kcal
const meal = (status: DayItem["status"], cents = 200) =>
  item("meal", {
    id: status + cents,
    status,
    lines: [line("x", "100", { kcal: "100", cents: String(cents) })],
  });

describe("The day's cost and its days (Q-241 (a); dossiers/costs.md §6)", () => {
  it("eaten apart from planned", () => {
    const items = [meal("done"), meal("planned", 100)];
    expect(Number(foodCost(items, "done").cents)).toBeGreaterThan(0);
    expect(Number(foodCost(items, "done", "planned").cents)).toBeGreaterThan(
      Number(foodCost(items, "done").cents),
    );
  });
  it("one line of its days on Trend (Q-250 (a)): today with its planned, an unpriced day a gap; the mean a band", () => {
    const days = [
      { day: "2026-11-27" as const, items: [meal("done")] },
      { day: "2026-11-28" as const, items: [] },
      { day: "2026-11-29" as const, items: [meal("done")] },
      { day: "2026-11-30" as const, items: [meal("done"), meal("planned")] },
    ];
    const t = costTrend(days, "2026-11-30")!;
    const v = t.lines[0]!.values;
    expect(t.days).toEqual(days.map((d) => d.day));
    expect(v).toHaveLength(4);
    expect(v[1]).toBeNull();
    expect(v[3]).toBeCloseTo(2 * v[0]!, 6);
    // the mean of the three priced days, not of four
    expect(t.lines[0]!.band![0]).toBeCloseTo((v[0]! * 4) / 3, 6);
    // the mean has no owner: a tap names it, never «consigliato» (PAT-115)
    expect(t.lines[0]!.sign).toMatchObject({ unit: "€", band: { by: "level" } });
    expect(t.glyph).toEqual({ fam: "money" });
    expect(t.head).toMatchObject({ unit: "€", arrow: "up", tone: "warn" });
    expect(t.head!.value).toMatch(/^≈ \d+,\d0$/);
    expect(costTrend(days.slice(0, 2), "2026-11-30")).toBeNull();
  });
});
