import { describe, expect, it } from "vitest";
import type { DayItem } from "@/core/day";
import { kindRegistry } from "@/core/kinds";
import { sessionGrown } from "./session-grown";

const reg = kindRegistry();
const item = (kind: string, more: Partial<DayItem> = {}): DayItem => ({
  id: "x",
  kind: reg.get(kind),
  family: reg.get(kind).family,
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
});
const set = (reps: number, kg: string, warmup = false) =>
  ({ reps, loadKg: kg, warmup, durationS: null }) as unknown as DayItem["sets"][number];
const exercise = (id: string, name: string, sets: DayItem["sets"]) =>
  item("session", { id, item: { id, name } as DayItem["item"], sets });

describe("a session is its instrument (§283; ATT-19/20, VIS-111)", () => {
  it("its tile filled to the exercises done; grown to one column of volume per exercise", () => {
    const s = item("session", {
      children: [
        exercise("a", "Panca", [set(10, "20", true), set(8, "60"), set(8, "60")]),
        exercise("b", "Rematore", [set(10, "50")]),
        exercise("c", "Crunch", []),
      ],
    });
    const g = sessionGrown(s)!;
    expect(g.gauge.share).toBeCloseTo(2 / 3);
    // the warm-up is not a working set: 3 sets, 2 of 3 exercises
    expect([g.at.name, g.at.value, g.at.say]).toEqual(["Serie", "3", "2 esercizi su 3"]);
    const bars = g.at.levels[0]!.panels[0]!;
    if (bars.p !== "bars") throw new Error("no bars");
    expect(bars.values).toEqual([960, 500, 0]);
    expect(g.facts!.map((f) => [f.label, f.shown.length > 0])).toEqual([
      ["Panca", true],
      ["Rematore", true],
      ["Crunch", true],
    ]);
    expect(g.facts![2]!.shown).toBe("saltato");
  });

  it("a session with no set yet keeps its box («Inizia»)", () => {
    expect(
      sessionGrown(item("session", { children: [exercise("a", "Panca", [])] })),
    ).toBeNull();
  });
});
