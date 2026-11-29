import { describe, expect, it } from "vitest";
import type { DayItem } from "@/core/day";
import { addDays, type IsoDate } from "@/core/engines/time";
import { kindRegistry } from "@/core/kinds";
import { ENOUGH, SPAN, voceGrown } from "./voce-grown";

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
const panels = (g: ReturnType<typeof voceGrown>) => g?.at?.levels[0]?.panels ?? [];

describe("a voce grown by its ORCA row (PAT-108; types-left §4, his §273–§280)", () => {
  it("a reach (passi): the 28 days against his goal, a day lit when it got there", () => {
    const g = voceGrown(
      item("steps", { steps: "9000" }),
      before([12000, 7000, 10000]),
      aim(10000),
      DAY,
    );
    expect(g?.gauge.share).toBe(0.9);
    const strip = panels(g).find((p) => p.p === "strip");
    const cells = strip && "cells" in strip ? strip.cells : [];
    expect(cells).toHaveLength(SPAN);
    // the last four days, oldest first: 10000 · 7000 · 12000 · today's 9000
    expect(cells.slice(-4)).toEqual(["good", "warn", "good", "warn"]);
    expect(cells.slice(0, SPAN - 4).every((c) => c === "none")).toBe(true);
    // what is left, never the number the head already says (rule 3)
    expect(g?.at?.name).toBe("Ne mancano");
  });

  it("its burn is said in its panel, never as a pill (ATT-98, VIS-111)", () => {
    const facts = (burn: string | null) => {
      const g = voceGrown(
        item("steps", { steps: "9000" }),
        before([12000, 7000, 10000]),
        aim(10000),
        DAY,
        burn,
      );
      const p = panels(g).find((x) => x.p === "facts");
      return p && "facts" in p ? p.facts : [];
    };
    // the number on one line, its unit with its word (VIS-11; 72 px wide at 320)
    expect(facts("≈ 250\u00a0kcal").at(-1)).toEqual({
      v: "≈\u00a0250",
      w: "kcal di dispendio",
    });
    // a reading that does not speak for the day says none (BD-40)
    expect(facts(null).map((f) => f.w)).not.toContain("kcal di dispendio");
  });

  it("a weekday goal judges its own days only: a Saturday is never amber", () => {
    // 27 Nov 2026 is a Friday; the 21st and 22nd are Saturday and Sunday
    const week = before([9000, 9000, 9000, 9000, 2000, 2000]);
    const g = voceGrown(item("steps", { steps: "9000" }), week, aim(8000, true), DAY);
    const strip = panels(g).find((p) => p.p === "strip");
    const cells = strip && "cells" in strip ? strip.cells : [];
    expect(cells.slice(-7)).toEqual([
      "none",
      "none",
      "good",
      "good",
      "good",
      "good",
      "good",
    ]);
    const facts = panels(g).find((p) => p.p === "facts");
    expect(facts && "facts" in facts ? facts.facts[1] : null).toEqual({
      v: "5 su 5",
      w: "giorni feriali all’obiettivo",
    });
  });

  it("a reach with no goal gets no panel: no threshold is invented (PRD-22)", () => {
    expect(
      voceGrown(item("steps", { steps: "9000" }), before([1, 2, 3, 4]), null, DAY),
    ).toBeNull();
  });

  it("under four readings in the 28 days: no panel (his §307)", () => {
    expect(ENOUGH).toBe(4);
    const steps = item("steps", { steps: "9000" });
    expect(voceGrown(steps, before([8000, 8000]), aim(10000), DAY)).toBeNull();
    // a reading older than the 28 days does not count
    const old = [...before([8000, 8000]), { day: addDays(DAY, -SPAN), n: 8000 }];
    expect(voceGrown(steps, old, aim(10000), DAY)).toBeNull();
    expect(voceGrown(steps, before([8000, 8000, 8000]), aim(10000), DAY)).not.toBeNull();
  });

  it("a trend (come stai): the days' line over his own mean (ATT-34)", () => {
    const g = voceGrown(item("checkin", { mood: "4" }), before([2, 3, 3]), null, DAY);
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
      voceGrown(item("trip", { km: "4" }), before([1, 2, 3, 4]), aim(5), DAY),
    ).toBeNull();
    expect(voceGrown(item("steps", {}), before([1, 2, 3, 4]), aim(5), DAY)).toBeNull();
  });
});
