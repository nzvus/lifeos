import { describe, expect, it } from "vitest";
import type { CubeData } from "@lifeos/kit";
import {
  chipMarks,
  columns,
  restJudged,
  restPlan,
  serieBars,
  serieJudged,
  sessionView,
  tonJudged,
} from "./gym-k";

const part: CubeData["parts"][number] = {
  key: "x:0",
  name: "Pulley row",
  groups: ["dorsali"],
  hue: "back",
  sets: [
    { work: 0, label: "8 × 20 kg", load: "20", reps: 8, warmup: true },
    { work: 440, label: "11 × 40 kg", load: "40", reps: 11, restS: 60 },
    { work: 360, label: "9 × 40 kg", load: "40", reps: 9, restS: 150 },
  ],
  plan: [
    { work: 0, label: "", warmup: true },
    { work: 480, label: "12 × 40 kg", load: "40", reps: 12 },
    { work: 440, label: "11 × 40 kg", load: "40", reps: 11 },
    { work: 440, label: "11 × 40 kg", load: "40", reps: 11 },
  ],
  last: [
    { work: 0, label: "", warmup: true },
    { work: 400, label: "10 × 40 kg", load: "40", reps: 10 },
    { work: 400, label: "10 × 40 kg", load: "40", reps: 10 },
    { work: 400, label: "10 × 40 kg", load: "40", reps: 10 },
  ],
  over: [],
};

describe("gym round K data (PAT-63, W-108 (6))", () => {
  it("judges a serie by its plan, a pausa by the planned one, a tonnage by the last time", () => {
    expect(serieJudged(12, 12)).toBe("good");
    expect(serieJudged(11, 12)).toBe("fair");
    expect(serieJudged(9, 11)).toBe("bad");
    expect(serieJudged(null, 11)).toBeUndefined();
    expect(restJudged(96, 90)).toBe("good");
    expect(restJudged(120, 90)).toBe("fair");
    expect(restJudged(150, 90)).toBe("bad");
    expect(tonJudged(1.0, 1.0)).toBe("good");
    expect(tonJudged(0.95, 1.0)).toBe("fair");
    expect(tonJudged(0.5, 1.0)).toBe("bad");
    expect(tonJudged(0, 1.0)).toBeUndefined();
  });

  it("the columns are the cube's: its sets, then the planned serie past them (PAT-106)", () => {
    const cols = columns(part);
    expect(cols).toHaveLength(4);
    expect(cols[3]!.s.planned).toBe(true);
    expect(chipMarks(part)).toEqual([
      { warmup: true, done: true },
      { done: "fair" },
      { done: "bad" },
      {},
    ]);
  });

  it("each bar has the pausa before it, judged when done, hatched when to do; a long break fills its block", () => {
    const bars = serieBars(part, { work: 90, warm: 60 });
    expect(bars[0]!.gap).toBeUndefined();
    expect(bars[1]!.gap).toMatchObject({ done: true, judged: "good", shown: "1′" });
    expect(bars[2]!.gap).toMatchObject({ done: true, judged: "bad" });
    expect(bars[3]!.gap).toMatchObject({ done: false, shown: "1,5′" });
    expect(bars[3]!.done).toBe(false);
    expect(bars[1]!.judged).toBe("fair");
    const long = serieBars(
      { ...part, sets: [part.sets[0]!, { ...part.sets[1]!, restS: 1668 }] },
      {
        work: 90,
        warm: 60,
      },
    );
    expect(long[1]!.gap!.size).toBe(1);
  });

  it("the change of esercizio is a pausa too: a block before the first serie, measured or to do (PAT-63; W-129 (8))", () => {
    // a serie of another esercizio came before: its wait measured, judged against the change
    const done = serieBars(part, { work: 90, warm: 60, change: 120, first: 130 });
    expect(done[0]!.gap).toMatchObject({ done: true, judged: "good", shown: "2,2′" });
    // not begun yet: the planned change, hatched
    const todo = serieBars(
      { ...part, sets: [] },
      { work: 90, warm: 60, change: 120, first: null },
    );
    expect(todo[0]!.gap).toMatchObject({ done: false, shown: "2′" });
    // the sessione's first esercizio: nothing before it
    expect(serieBars(part, { work: 90, warm: 60 })[0]!.gap).toBeUndefined();
    const t = { warmupRestS: 60, transitionS: 120 };
    const a = { done: [{ restBeforeS: null }] };
    const b = { done: [] };
    expect(restPlan(a, 90, t, a)).toEqual({ work: 90, warm: 60 });
    expect(restPlan(b, 90, t, a)).toEqual({
      work: 90,
      warm: 60,
      change: 120,
      first: null,
    });
    expect(restPlan({ done: [{ restBeforeS: 95 }] }, 90, t, undefined).first).toBe(95);
  });

  it("the sessione view: today live, the muscles of today first, never red while the week runs (FD-34)", () => {
    const cube = {
      parts: [part],
      groups: [
        { name: "petto", sets: 2, band: [10, 20] as [number, number] },
        { name: "dorsali", sets: 4, band: [10, 20] as [number, number] },
      ],
      sessions: [{ work: 3000 }, { work: 0, today: true, parts: { "x:0": 1 } }],
    } as unknown as CubeData;
    const v = sessionView(cube);
    expect(v.cols.at(-1)).toMatchObject({ now: true });
    expect(v.cols.at(-1)!.size).toBeCloseTo(800 / 3000);
    expect(v.rows[0]).toMatchObject({ name: "dorsali", plan: 1 });
    expect(v.rows.every((r) => !("judged" in r))).toBe(true);
    expect(v.before).toBe(3);
    expect(v.tiles[0]).toMatchObject({ done: 0.8, was: 1.2, judged: "bad" });
  });
});
