import { describe, expect, it } from "vitest";
import type { DayItem } from "@lifeos/core/day";
import { addDays, type IsoDate } from "@lifeos/core/engines/time";
import { kindRegistry } from "@lifeos/core/kinds";
import { ENOUGH, SPAN, entryGrown } from "./entry-grown";

const reg = kindRegistry();
const DAY = "2026-11-27" as IsoDate;
const item = (kind: string, values: DayItem["values"]): DayItem =>
  ({
    id: "x",
    kind: reg.get(kind),
    family: reg.get(kind).family,
    status: "done",
    values,
    lines: [],
    children: [],
    sets: [],
  }) as unknown as DayItem;
/** `ns` readings on the days just before the day, the nearest first. */
const before = (ns: number[]) => ns.map((n, k) => ({ day: addDays(DAY, -(k + 1)), n }));
const aim = (value: number, weekdaysOnly = false) => ({ value, weekdaysOnly });
const panels = (g: ReturnType<typeof entryGrown>) => g?.at?.levels[0]?.panels ?? [];

describe("a voce grown by its ORCA row (PAT-108; types-left §4, his §273–§280)", () => {
  it("a reach (passi): its days over time, his goal its band (Q-183 (a)); the head says the value once", () => {
    const g = entryGrown(
      item("steps", { steps: "9000" }),
      before([12000, 7000, 10000]),
      aim(10000),
      DAY,
    );
    expect(g?.gauge.share).toBe(0.9);
    // no dots, no «Oltre l'obiettivo»: the chart, oldest first, today last
    expect(g?.at).toBeUndefined();
    const line = g?.trend?.lines[0];
    expect(line?.values).toEqual([10000, 7000, 12000, 9000]);
    expect(g?.trend?.days.at(-1)).toBe(DAY);
    expect(line?.band).toEqual([10000, 10000]);
    expect(g?.trend?.windows).toEqual([7, 30, 90]);
  });

  it("its burn is a tile, never a pill (ATT-98, VIS-111); none when the day says none (BD-40)", () => {
    const facts = (burn: string | null) =>
      entryGrown(
        item("steps", { steps: "9000" }),
        before([12000, 7000, 10000]),
        aim(10000),
        DAY,
        burn,
      )?.facts ?? [];
    expect(facts("≈ 250\u00a0kcal").at(-1)).toEqual({
      key: "burn",
      label: "dispendio",
      shown: "≈ 250\u00a0kcal",
    });
    expect(facts(null).map((f) => f.key)).not.toContain("burn");
  });

  it("a weekday goal judges its own days only: a Saturday never counts", () => {
    // 27 Nov 2026 is a Friday; the 21st and 22nd are Saturday and Sunday
    const week = before([9000, 9000, 9000, 9000, 2000, 2000]);
    const g = entryGrown(item("steps", { steps: "9000" }), week, aim(8000, true), DAY);
    expect(g?.facts?.[0]).toEqual({
      key: "reached",
      label: "all’obiettivo",
      shown: "5/5 feriali",
    });
  });

  it("a reach with no goal gets no panel: no threshold is invented (PRD-22)", () => {
    expect(
      entryGrown(item("steps", { steps: "9000" }), before([1, 2, 3, 4]), null, DAY),
    ).toBeNull();
  });

  it("under four readings in the 28 days: no panel (his §307)", () => {
    expect(ENOUGH).toBe(4);
    const steps = item("steps", { steps: "9000" });
    expect(entryGrown(steps, before([8000, 8000]), aim(10000), DAY)).toBeNull();
    // a reading older than the 28 days does not count
    const old = [...before([8000, 8000]), { day: addDays(DAY, -SPAN), n: 8000 }];
    expect(entryGrown(steps, old, aim(10000), DAY)).toBeNull();
    expect(entryGrown(steps, before([8000, 8000, 8000]), aim(10000), DAY)).not.toBeNull();
  });

  it("a trend (come stai): the days' line over his own mean (ATT-34)", () => {
    const g = entryGrown(item("checkin", { mood: "4" }), before([2, 3, 3]), null, DAY);
    const ground = panels(g).find((p) => p.p === "ground");
    expect(ground && "goal" in ground ? ground.goal : null).toBe(3);
    expect(ground && "smooth" in ground ? ground.smooth : null).toEqual([3, 3, 2, 4]);
    expect(g?.gauge.share).toBe(4 / 5);
    // the head says the value, the panel how far from his mean: nothing twice (rule 3)
    expect(g?.value).toBe("4/5");
    expect(g?.at?.value.replace("\u2212", "-")).toBe("+1");
  });

  it("a type whose rows ask neither, or a voce without the value: nothing", () => {
    expect(
      entryGrown(item("trip", { km: "4" }), before([1, 2, 3, 4]), aim(5), DAY),
    ).toBeNull();
    expect(entryGrown(item("steps", {}), before([1, 2, 3, 4]), aim(5), DAY)).toBeNull();
  });
});
