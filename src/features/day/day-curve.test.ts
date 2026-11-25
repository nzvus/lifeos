import { describe, expect, it } from "vitest";
import type { DayItem } from "@/core/day";
import { kindRegistry } from "@/core/kinds";
import { dayCurve } from "./day-curve";

const reg = kindRegistry();
const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const meal = (
  at: string | null,
  kcal: string,
  status: DayItem["status"] = "done",
): DayItem => ({
  id: at ?? "u",
  kind: reg.get("meal"),
  family: reg.get("meal").family,
  subcategory: null,
  status,
  start: at ? new Date(at) : null,
  end: null,
  minute: null,
  item: null,
  blockId: null,
  values: {},
  lines: [
    {
      id: "l",
      name: "x",
      itemId: null,
      productId: null,
      quantity: "100",
      unit: "g",
      values: { kcal },
    },
  ],
  children: [],
  sets: [],
  money: null,
  fulfils: null,
  tags: [],
  source: "import",
  confidence: "1",
  note: "",
});

describe("the day's energy as it builds (his §264; MOD-56 frame day)", () => {
  it("eaten at its minute, accumulated; the planned continue from it; skipped left out", () => {
    const c = dayCurve(
      [
        meal("2026-11-10T07:00:00Z", "500"),
        meal("2026-11-10T12:00:00Z", "800"),
        meal("2026-11-10T19:00:00Z", "700", "planned"),
        meal("2026-11-10T16:00:00Z", "300", "skipped"),
        meal(null, "100"),
      ],
      "2026-11-10",
      clock,
    );
    expect(c.done).toEqual([
      [480, 500],
      [780, 1300],
    ]);
    expect(c.eaten).toBe(1400);
    expect(c.planned.at(-1)).toEqual([1200, 2100]);
    expect(c.withPlan).toBe(2100);
  });
});
