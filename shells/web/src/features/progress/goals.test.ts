import { describe, expect, it } from "vitest";
import type { Goal } from "@lifeos/core/goals";
import { goalText, goalTitle, neededPace, paceWords } from "./goals";

const goal = (over: Partial<Goal>): Goal => ({
  id: "g",
  source: "steps",
  metric: {},
  target: "at_least",
  value: 8000,
  low: null,
  high: null,
  by: null,
  since: "2026-10-16",
  ...over,
});
const plain = (s: string) => s.replace(/ /g, " ");

describe("a goal in words", () => {
  it("says what it asks", () => {
    const steps = goal({
      metric: { what: "passi", unit: "passi", per: "day", days: "weekdays" },
    });
    expect(goalTitle(steps)).toBe("Passi");
    expect(plain(goalText(steps))).toBe(
      "almeno 8.000 passi al giorno, nei giorni feriali",
    );
    const w = goal({ source: "weight", target: "reach", value: 72.3, by: "2026-12-20" });
    expect(plain(goalText(w))).toMatch(/^arrivare a 72,3 kg entro il 20 dic/);
    expect(goalTitle(w)).toBe("Peso");
    const kept = { ...w, by: null, metric: { goalKind: "maintain" } };
    expect([goalTitle(kept), plain(goalText(kept))]).toEqual([
      "Peso: mantenere",
      "restare a 72,3 kg",
    ]);
    expect(
      plain(
        goalText(
          goal({
            source: "weightRatePctWeek",
            target: "range",
            low: -0.05,
            high: 0.05,
            value: null,
          }),
        ),
      ),
    ).toBe("tra −0,05 e 0,05 % a settimana");
  });
});

describe("the pace a weight goal asks", () => {
  it("is kg and % a week to the date", () => {
    const p = neededPace(80, "76", "2026-11-14", "2026-10-17")!;
    expect(p.kgWeek).toBeCloseTo(-1, 5);
    expect(p.pctWeek).toBeCloseTo(-1.25, 5);
    expect(neededPace(80, "76", "", "2026-10-17")).toBeNull();
    expect(neededPace(null, "76", "2026-11-14", "2026-10-17")).toBeNull();
  });

  it("W-271: each kind's pace against its own healthy range, unsafe said", () => {
    const say = (kind: string, value: string, by = "") =>
      paceWords({ kind, nowKg: 80, value, by, today: "2026-10-17" });
    expect(say("lose", "76", "2026-11-14")).toContain("più dell’1 %");
    expect(say("lose", "78", "2026-11-21")).toContain("sostenibile");
    // 0,5 % a week: right to lose, the edge for a recomposition, the most for a gain
    expect(say("recomp", "77", "2026-11-14")).toContain("troppo per una ricomposizione");
    expect(say("gain", "82", "2026-11-14")).toContain("più dello 0,5 %");
    expect(say("gain", "81", "2027-01-09")).toContain("sostenibile");
    expect(say("lose", "82")).toContain("serve un peso più basso");
    expect(say("gain", "78")).toContain("serve un peso più alto");
    expect(say("maintain", "80")).toContain("0,25 %");
    expect(say("", "76")).toContain("Con una data");
  });
});
