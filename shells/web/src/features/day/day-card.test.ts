import { describe, expect, it } from "vitest";
import type { DayItem } from "@lifeos/core/day";
import { item as entry } from "@lifeos/core/day/test-day";
import { lanesOf, mealsOf, smallFactsOf } from "./day-card";

const midnight = new Date("2026-11-30T00:00:00Z").getTime();
const at = (h: number) => new Date(midnight + h * 3_600_000);
const minuteOf = (t: Date) => (t.getTime() - midnight) / 60_000;
const item = (o: Partial<DayItem> & { id: string; family: string }) =>
  entry("meal", { ...o, kind: { key: o.family, family: o.family } as DayItem["kind"] });
const PROGRESS = {
  fam: "fam-sleep",
  name: "Notte",
  value: "00:28–06:44",
  say: "di solito 00:33–07:27",
  levels: [],
};

describe("The day card's pieces (W-47 task 4; PRD-23, MOD-65, VIS-70)", () => {
  it("each pasto keeps its moment, start and whether it is still planned", () => {
    const items = [
      item({ id: "a", family: "food", subcategory: "lunch", start: at(13) }),
      item({ id: "b", family: "food", status: "planned", subcategory: "dinner" }),
    ];
    const p = mealsOf(
      [
        { key: "a", name: "Pranzo", amount: "", kcal: 600, macros: {} },
        { key: "b", name: "Cena", amount: "", kcal: 500, macros: {} },
      ],
      items,
    );
    expect(p.map((x) => [x.sub, x.planned, x.start?.getTime() ?? null])).toEqual([
      ["lunch", false, at(13).getTime()],
      ["dinner", true, null],
    ]);
  });

  it("lanes by the kind's family: sonno and moto as spans clipped to the frame, caffè a level", () => {
    const lanes = lanesOf({
      items: [
        item({ id: "s", family: "sleep", start: at(-1), end: at(7) }),
        item({ id: "g", family: "train", start: at(17), end: at(18) }),
        item({ id: "x", family: "train", status: "planned", start: at(19), end: at(20) }),
      ],
      minuteOf,
      frame: { at: 0, end: 1440 },
      doses: [{ at: at(8), mg: 100 }],
      mark: 50,
    });
    expect(lanes.map((l) => l.key)).toEqual(["sonno", "moto", "caffe"]);
    expect(lanes[0]!.spans).toEqual([{ from: 0, to: 420, fam: "sleep" }]);
    // a planned session is not a span (only what was done)
    expect(lanes[1]!.spans).toHaveLength(1);
    const lv = lanes[2]!.level!;
    expect(lv.mark).toBe(50);
    expect(lv.pts.find(([m]) => m === 480)![1]).toBeCloseTo(100, 5);
    // five hours on, half is left (the half-life)
    expect(lv.pts.find(([m]) => m === 780)![1]).toBeCloseTo(50, 5);
  });

  it("small facts in round 6's order; sonno's usual band from the 14 nights before, wrapped over midnight", () => {
    const nights = Array.from({ length: 5 }, (_, k) => ({
      day: ("2026-11-2" + (k + 1)) as `${number}-${number}-${number}`,
      start: new Date(
        midnight - (10 - k) * 86_400_000 + (k % 2 ? 23.5 : 24.5) * 3_600_000,
      ),
      end: new Date(midnight - (9 - k) * 86_400_000 + 7 * 3_600_000),
    }));
    const f = smallFactsOf({
      night: item({ id: "n", family: "sleep", start: at(0.5), end: at(6.75) }),
      nights,
      date: "2026-11-30",
      clockOf: (t) => ((minuteOf(t) % 1440) + 1440) % 1440,
      sleepAt: PROGRESS,
      creatine: { level: 0.97, at: { ...PROGRESS, say: "in aumento" } },
      goal: { v: "76,8 → 72,3 kg", w: "20 dic" },
      cost: "≈ 4,60 €",
    });
    expect(f.map((x) => x.key)).toEqual(["sonno", "crea", "goal", "cost"]);
    const s = f[0]!;
    expect(s.v.replace(/\s/g, " ")).toBe("6 h 15");
    expect(s.draw).toMatchObject({ kind: "dial", bed: 30, wake: 405, ok: false });
    // beds at 23:30 and 00:30: the band spans midnight, never the whole day
    expect((s.draw as { usualBed: [number, number] }).usualBed).toEqual([1410, 30]);
    // its words in the Progress's head, never a text tile twice (Q-250 (a), rule 03)
    expect(s).not.toHaveProperty("text");
    // shut (Q-251 (a)): the times its word, the 14 nights' hours its chip, tonight last
    expect(s.w).toBe("00:30–06:45");
    const hours = s.spark!.lines[0]!.values;
    expect(hours).toHaveLength(14);
    expect(hours.at(-1)).toBeCloseTo(6.25);
    expect(hours.filter((v) => v !== null)).toHaveLength(6);
    expect(s.spark!.lines[0]!.band).toEqual([7, 9]);
    // its band says whose it is where it is tapped (PAT-115)
    expect(s.spark!.lines[0]!.sign).toEqual({
      ...{ unit: "h", name: "Sonno" },
      band: { by: "norm" },
    });
    expect(f[1]!.w).toBe("scorte · in aumento");
    expect(f[2]!.at).toBeUndefined();
    // his §8: no «costo», the € and the wallet say it
    expect(f[3]!.w).toBe("");
  });

  it("with its chart, creatina says no words: the arrow and the chip do (his §8)", () => {
    const trend = {
      days: ["2026-11-29", "2026-11-30"],
      lines: [{ key: "scorte", name: "scorte", values: [90, 97] }],
      windows: [7],
      words: { window: "", chart: "" },
      glyph: { fam: "drink" },
      head: { value: "97", unit: "%", arrow: "up" as const, tone: "good" as const },
    };
    const f = smallFactsOf({
      night: null,
      nights: [],
      date: "2026-11-30",
      clockOf: () => 0,
      sleepAt: null,
      creatine: { level: 0.97, at: { ...PROGRESS, say: "in aumento" }, trend },
      goal: null,
      cost: null,
    });
    expect(f[0]).toMatchObject({ key: "crea", w: "", trend });
  });

  it("no night, no creatine, no goal, no cost: no facts", () => {
    expect(
      smallFactsOf({
        night: null,
        nights: [],
        date: "2026-11-30",
        clockOf: () => 0,
        sleepAt: null,
        creatine: null,
        goal: null,
        cost: null,
      }),
    ).toEqual([]);
  });
});
