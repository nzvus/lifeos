import { describe, expect, it } from "vitest";
import { day, item } from "@lifeos/core/day/test-day";
import { weekRhythm } from "./rhythm";
import type { ScoreContext } from "./score";

const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const ctxOf = (date: string): ScoreContext => ({
  date,
  clock,
  weighings: null,
  weightGoal: null,
  nights: [
    {
      day: "2026-10-15",
      start: new Date("2026-10-14T22:00:00Z"),
      end: new Date("2026-10-15T05:30:00Z"),
    },
  ],
  sex: null,
  foods: new Map(),
  now: null,
});

describe("a day's 24 hours (UI-76)", () => {
  it("draws the night, the meals in their role's colour and the sessions done, by the clock", () => {
    const d = day([
      item("meal", { minute: 13 * 60, values: { role: "lunch" } }),
      item("meal", { minute: 20 * 60, values: { role: "dinner" }, status: "planned" }),
      item("session", {
        start: new Date("2026-10-15T15:00:00Z"),
        end: new Date("2026-10-15T16:00:00Z"),
      }),
    ]);
    const r = weekRhythm([d], ctxOf, clock)["2026-10-15"]!;
    // 00:00–07:30 local (Rome is UTC+2 on 15 Oct): the night ending that morning.
    expect(r.bands).toEqual([{ from: 0, to: 450 }]);
    // Planned meals are not drawn.
    expect(r.meals).toEqual([{ at: 780, c: "var(--moment-lunch)" }]);
    expect(r.sessions).toEqual([{ from: 17 * 60, to: 18 * 60 }]);
  });
});
