import { describe, expect, it } from "vitest";
import { apply } from "./apply";
import type { Cycle, CycleInput } from "./cycle";
import { cyclePlan } from "./cycle";
import type { Block } from "./model";

const steps = [
  { position: 0, keys: ["push"] },
  { position: 1, keys: ["pull"] },
  { position: 2, keys: [] },
  { position: 3, keys: ["legs"] },
];
const program: Cycle = {
  steps,
  start: "2026-10-01",
  advance: "occurrence",
  onSkip: "lose",
};
const names = (input: CycleInput) =>
  cyclePlan(input).plan.map(
    (d) =>
      `${d.day.slice(8)} ${d.step.keys[0] ?? "rest"}${d.late ? "!" : ""}${d.skipped ? " skipped" : ""}`,
  );

describe("cycle by occurrence: a skipped day shifts or loses the step", () => {
  const base = {
    today: "2026-10-02",
    done: [{ day: "2026-10-01", keys: ["push"] }],
    days: 4,
  };
  it("lose (v1): the step passes", () => {
    expect(names({ ...base, cycle: program, skips: ["2026-10-02"] })).toEqual([
      "02 pull skipped",
      "03 rest",
      "04 legs",
      "05 push",
    ]);
  });
  it("shift: the step waits for the next day, and it is not late", () => {
    const shift = { ...program, onSkip: "shift" as const };
    expect(names({ ...base, cycle: shift, skips: ["2026-10-02"] })).toEqual([
      "02 pull skipped",
      "03 pull",
      "04 rest",
      "05 legs",
    ]);
    const past = { ...base, today: "2026-10-03", days: 2 };
    expect(names({ ...past, cycle: shift, skips: ["2026-10-02"] })).toEqual([
      "03 pull",
      "04 rest",
    ]);
  });
});

describe("cycle by date: dinner rotates four recipes", () => {
  const dinners: Cycle = {
    steps: ["pasta", "fish", "legumes", "pizza"].map((k, i) => ({
      position: i,
      keys: [k],
    })),
    start: "2026-10-01",
    advance: "date",
    onSkip: "lose",
  };
  it("day k holds step k mod n, whatever was done", () => {
    const done = [{ day: "2026-10-05", keys: ["pizza"] }];
    expect(names({ cycle: dinners, today: "2026-10-05", done, days: 3 })).toEqual([
      "05 pasta",
      "06 fish",
      "07 legumes",
    ]);
  });
  it("a skip loses the day's step, or shifts the rotation", () => {
    const skips = ["2026-10-03", "2026-10-06"];
    const base = { today: "2026-10-05", done: [], days: 3, skips };
    expect(names({ ...base, cycle: dinners })).toEqual([
      "05 pasta",
      "06 fish skipped",
      "07 legumes",
    ]);
    // Shift: the 3rd held the rotation back by one, and so does the 6th.
    expect(names({ ...base, cycle: { ...dinners, onSkip: "shift" } })).toEqual([
      "05 pizza",
      "06 pasta skipped",
      "07 pasta",
    ]);
  });
  it("an override changes its day only", () => {
    const overrides = [{ day: "2026-10-06", position: 3 }];
    expect(
      names({ cycle: dinners, today: "2026-10-05", done: [], days: 3, overrides }),
    ).toEqual(["05 pasta", "06 pizza", "07 legumes"]);
  });
});

describe("a block bound to a cycle", () => {
  const training: Block = {
    id: "t",
    kind: "session",
    when: { type: "at", min: 1080 },
    cycle: "prog",
  };
  const ctx = (step: { position: number; keys: string[] } | undefined) => ({
    date: "2026-10-02",
    entries: [],
    history: [],
    ...(step ? { steps: new Map([["prog", step]]) } : {}),
  });
  let n = 0;
  const id = () => `e${++n}`;
  it("takes the step due as its item; a rest or an unknown step plans nothing", () => {
    expect(
      apply([training], ctx({ position: 1, keys: ["pull"] }), id).map((e) => e.item),
    ).toEqual(["pull"]);
    expect(apply([training], ctx({ position: 2, keys: [] }), id)).toEqual([]);
    expect(apply([training], ctx(undefined), id)).toEqual([]);
  });
});
