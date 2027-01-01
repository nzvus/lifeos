import { describe, expect, it } from "vitest";
import type { CubeData } from "@lifeos/kit";
import {
  chipMarks,
  columns,
  restJudged,
  restPlan,
  setBars,
  setJudged,
  sessionView,
  stepSide,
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
    expect(setJudged(12, 12)).toBe("good");
    expect(setJudged(11, 12)).toBe("fair");
    expect(setJudged(9, 11)).toBe("bad");
    expect(setJudged(null, 11)).toBeUndefined();
    expect(restJudged(96, 90, "change")).toBe("good");
    expect(restJudged(120, 90, "change")).toBe("fair");
    expect(restJudged(150, 90, "change")).toBe("bad");
    expect(tonJudged(1.0, 1.0)).toBe("good");
    expect(tonJudged(0.95, 1.0)).toBe("fair");
    expect(tonJudged(0.5, 1.0)).toBe("bad");
    expect(tonJudged(0, 1.0)).toBeUndefined();
  });

  it("a working pausa wears TR-63's verdict, a warm-up's TR-12's band (Q-352 (a), Q-353 (a))", () => {
    // «nella fascia» 60 s – 3 min, whatever was planned
    expect(restJudged(60, 90)).toBe("good");
    expect(restJudged(150, 90)).toBe("good");
    expect(restJudged(180, 60)).toBe("good");
    // corta: yellow, red under half the floor
    expect(restJudged(45, 90)).toBe("fair");
    expect(restJudged(20, 90)).toBe("bad");
    // lunga: shown as time, never as an error
    expect(restJudged(200, 90)).toBeUndefined();
    // after a warm-up 60–120 s
    // the colour follows the number as written: 59 s is «1′», 182 s is «3′»
    expect(restJudged(59, 90)).toBe("good");
    expect(restJudged(182, 90)).toBe("good");
    expect(restJudged(54, 60, "warm")).toBe("fair");
    expect(restJudged(90, 60, "warm")).toBe("good");
    expect(restJudged(130, 60, "warm")).toBeUndefined();
  });

  it("a serie at another load is read as its reps at the planned load (Q-427 (a), TR-21, W-129 (19))", () => {
    // 8 × 45 kg is 57 kg of strength; at 40 kg that is 12,75 reps, 13 whole: the plan's 12 is met
    expect(setJudged(8, 12, { done: "45", plan: "40" })).toBe("good");
    // by reps alone it was red
    expect(setJudged(8, 12)).toBe("bad");
    // lighter with the same reps is no longer green: 12 × 35 kg is 6,75 reps at 40 kg, 7 whole
    expect(setJudged(12, 12, { done: "35", plan: "40" })).toBe("bad");
    // 11 × 42,5 kg is 13,6 reps at 40 kg, 14 whole; 10 × 40 against 12 stays red
    expect(setJudged(11, 12, { done: "42,5", plan: "40" })).toBe("good");
    expect(setJudged(10, 12, { done: "40", plan: "40" })).toBe("bad");
    // worth exactly the plan: 6 × 65 kg = 78 kg = 60 kg × (1 + 9 / 30); one short is yellow
    expect(setJudged(6, 9, { done: "65", plan: "60" })).toBe("good");
    expect(setJudged(11, 12, { done: "40", plan: "40" })).toBe("fair");
    // no load on a side (body weight, a plan with no kilos): reps against reps
    expect(setJudged(11, 12, { done: "", plan: "40" })).toBe("fair");
    expect(setJudged(12, 12, { done: "5" })).toBe("good");
  });

  it("the chip, the bar and each side carry the load into the colour (Q-427 (a), PAT-63)", () => {
    const heavier = {
      ...part,
      sets: [
        part.sets[0]!,
        { work: 360, label: "8 × 45 kg", load: "45", reps: 8, restS: 60 },
        { work: 420, label: "12 × 35 kg", load: "35", reps: 12, sides: [12, 9] as const },
      ],
    };
    expect(chipMarks(heavier).map((m) => m.done)).toEqual([
      true,
      "good",
      "bad",
      undefined,
    ]);
    const bars = setBars(heavier, { work: 90, warm: 60 }, true);
    expect(bars[1]!.judged).toBe("good");
    expect(bars[2]!.halves!.map((h) => h.judged)).toEqual(["bad", "bad"]);
  });

  it("a serie that reached his best and the keys under the plan are marks, never numbers (Q-432 (a), PAT-63, TR-23)", () => {
    // his most reps at 40 kg were 11: the first set reached it, the second did not
    const mine = { ...part, records: { "40": 11, "20": 15 } };
    const bars = setBars(mine, { work: 90, warm: 60 }, false, {
      aim: { reps: 12, load: "40" },
    });
    expect(bars.map((b) => b.reached)).toEqual([undefined, true, undefined, undefined]);
    // the set to do stands on 11: it would reach his best — and is one short of the plan's 12
    expect(bars[3]!.reach).toBe(true);
    expect(bars.map((b) => b.keyed)).toEqual([undefined, undefined, undefined, "fair"]);
    // on the plan: no colour; with no history at that load: no star
    const on = setBars(mine, { work: 90, warm: 60 }, false, {
      aim: { reps: 11, load: "40" },
    });
    expect(on[3]!.keyed).toBeUndefined();
    const none = setBars(part, { work: 90, warm: 60 });
    expect(none.some((b) => b.reached || b.reach)).toBe(false);
  });

  it("a bar hands its tap what its marks are of: the set, its plan, the last time and its day, the planned pausa (PAT-115, W-211)", () => {
    const mine = { ...part, records: { "40": 11 }, lastDay: "2026-12-14" };
    const bars = setBars(mine, { work: 90, warm: 60 }, false, {
      aim: { reps: 12, load: "40" },
    });
    expect(bars[1]!.of).toMatchObject({
      s: { label: "11 × 40 kg" },
      plan: { label: "12 × 40 kg" },
      last: { label: "10 × 40 kg" },
      day: "2026-12-14",
      best: 11,
    });
    expect(bars[2]!.gap).toMatchObject({ shown: "2,5′", plan: "1,5′", done: true });
    // to do: the keys' number in the bar, the plan they left beside it; its pausa is the planned one
    expect(bars[3]!.of!.plan).toMatchObject({ reps: 12 });
    expect(bars[3]!.of!.plan!.label.replace(/\u00a0/g, " ")).toBe("12 × 40 kg");
    expect(bars[3]!.gap!.plan).toBeUndefined();
    // today's column and each tile carry their own tonnes and name
    const cube = { parts: [mine], groups: [], sessions: [{ work: 400, today: true }] };
    const view = sessionView(cube as unknown as CubeData);
    expect(view.cols[0]!.tons).toBe(0.8);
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

  it("the last time stands beside a serie of its own kind, by its kilos (W-129 (6), (26), PAT-63)", () => {
    // today two warm-ups, the last time one: by place alone the second warm-up took the
    // last time's first working set
    const two = {
      ...part,
      sets: [part.sets[0]!, { ...part.sets[0]!, load: "30" }, ...part.sets.slice(1)],
      plan: [part.plan[0]!, ...part.plan],
      last: [
        { work: 160, label: "8 × 20 kg", load: "20", reps: 8, warmup: true },
        { work: 500, label: "10 × 50 kg", load: "50", reps: 10, restS: 90 },
      ],
    };
    const cols = columns(two);
    expect(cols.map((c) => c.last?.load)).toEqual([
      "20",
      undefined,
      "50",
      undefined,
      undefined,
    ]);
    const bars = setBars(two, { work: 90, warm: 60 });
    // 50 kg last time against 40 today: the mark is over the bar, both on one scale
    expect(bars[2]!.last! / bars[2]!.size).toBeCloseTo(50 / 40);
    expect(bars[1]!.last).toBeUndefined();
    // its own numbers, for the section inside the bar and the pausa (Q-426 (a), W-129 (29))
    expect(bars[2]!.was).toBe("10");
    expect(bars[2]!.gap).toMatchObject({ was: "1,5′" });
    expect(bars[1]!.was).toBeUndefined();
    expect(bars[1]!.gap?.was).toBeUndefined();
  });

  it("each bar has the pausa before it, judged when done, hatched when to do; a long break fills its block", () => {
    const bars = setBars(part, { work: 90, warm: 60 });
    expect(bars[0]!.gap).toBeUndefined();
    expect(bars[1]!.gap).toMatchObject({ done: true, judged: "good", shown: "1′" });
    // 150 s after a working set planned at 90: «nella fascia» (TR-63), no longer red
    expect(bars[2]!.gap).toMatchObject({ done: true, judged: "good" });
    expect(bars[3]!.gap).toMatchObject({ done: false, shown: "1,5′" });
    expect(bars[3]!.done).toBe(false);
    expect(bars[1]!.judged).toBe("fair");
    const long = setBars(
      { ...part, sets: [part.sets[0]!, { ...part.sets[1]!, restS: 1668 }] },
      {
        work: 90,
        warm: 60,
      },
    );
    expect(long[1]!.gap!.size).toBe(1);
    // lunga: its time, no colour (TR-63)
    expect(long[1]!.gap!.judged).toBeUndefined();
  });

  it("a serie a side at a time is one bar of two halves, sx · dx, each judged by itself (TR-13)", () => {
    const set = (sides: readonly [number | null, number | null], planned = false) => ({
      work: 100,
      label: "",
      load: "10",
      reps: Math.min(...sides.map((n) => n ?? 99)),
      sides,
      ...(planned ? { planned: true } : {}),
    });
    const plan = { work: 110, label: "", load: "10", reps: 11 };
    const two = setBars(
      {
        ...part,
        sets: [set([12, 12]), set([11, 9])],
        plan: [plan, plan, plan],
        last: [],
      },
      { work: 90, warm: 60 },
      true,
    );
    // the same on both sides: said once, at the bar's foot
    expect(two[0]).toMatchObject({
      foot: "12",
      halves: [{ done: true }, { done: true }],
    });
    expect(two[0]!.halves![0].foot).toBeUndefined();
    // they differ: each half its own number and colour, none at the bar's foot
    expect(two[1]!.foot).toBeUndefined();
    expect(two[1]!.halves).toEqual([
      { done: true, judged: "good", foot: "11" },
      { done: true, judged: "bad", foot: "9" },
    ]);
    // still to do: both halves hatched
    expect(two[2]!.halves).toEqual([{ done: false }, { done: false }]);
    // between his two taps: sx done, dx to do
    const half = setBars(
      { ...part, sets: [], plan: [{ ...plan, sides: [11, null] }], last: [] },
      { work: 90, warm: 60 },
      true,
    );
    expect(half[0]!.halves).toEqual([{ done: true, judged: "good" }, { done: false }]);
    // … and the keys stepped after sx's tap are dx's: each half its number
    const stepped = setBars(
      { ...part, sets: [], plan: [{ ...plan, reps: 9, sides: [11, null] }], last: [] },
      { work: 90, warm: 60 },
      true,
    );
    expect(stepped[0]!.foot).toBeUndefined();
    expect(stepped[0]!.halves).toEqual([
      { done: true, judged: "good", foot: "11" },
      { done: false, foot: "9" },
    ]);
    // an exercise of both sides together: no halves
    expect(setBars(part, { work: 90, warm: 60 }).every((b) => !b.halves)).toBe(true);
  });

  it("a count's tile knows its side: sx to his first tap, dx from the change on; a lit pair sx then dx (Q-434 (a), TR-13, W-129 (27))", () => {
    // the set of now on an exercise a side at a time, by `sideStage`
    expect(stepSide("reps", false, null)).toBe("sx");
    expect(stepSide("reps", false, 1)).toBe("sx");
    expect(stepSide("reps", false, 0)).toBe("dx");
    expect(stepSide("dur", false, 2)).toBe("dx");
    // a done pair lit: its two tiles, in the bar's order
    expect(stepSide("reps", true, undefined)).toBe("sx");
    expect(stepSide("repsDx", true, undefined)).toBe("dx");
    // both sides together, and every other number: no side
    expect(stepSide("reps", false, undefined)).toBeNull();
    expect(stepSide("kg", true, 2)).toBeNull();
  });

  it("the change of esercizio is a pausa too: a block before the first serie, measured or to do (PAT-63; W-129 (8))", () => {
    // a set of another exercise came before: its wait measured, judged against the change
    const done = setBars(part, { work: 90, warm: 60, change: 120, first: 130 });
    expect(done[0]!.gap).toMatchObject({ done: true, judged: "good", shown: "2,2′" });
    // not begun yet: the planned change, hatched
    const todo = setBars(
      { ...part, sets: [] },
      { work: 90, warm: 60, change: 120, first: null },
    );
    expect(todo[0]!.gap).toMatchObject({ done: false, shown: "2′" });
    // the session's first exercise: nothing before it
    expect(setBars(part, { work: 90, warm: 60 })[0]!.gap).toBeUndefined();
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
    // a planned set counts as it will once done: half for a muscle it trains indirectly (TR-25)
    const both = sessionView({
      ...cube,
      parts: [{ ...part, groups: ["dorsali", "petto"] }],
    } as CubeData);
    expect(both.rows.map((r) => [r.name, r.plan])).toEqual([
      ["dorsali", 1],
      ["petto", 0.5],
    ]);
    // none is dropped here: the card shows the first ones and says how many more (PAT-40)
    const many = sessionView({
      ...cube,
      parts: Array.from({ length: 11 }, (_, i) => ({ ...part, key: "p" + i })),
      groups: Array.from({ length: 7 }, (_, i) => ({
        ...cube.groups[0]!,
        name: "m" + i,
      })),
    } as CubeData);
    expect([many.rows.length, many.tiles.length]).toEqual([7, 11]);
  });
});
