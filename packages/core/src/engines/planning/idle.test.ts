import { describe, expect, it } from "vitest";
import type { Cycle, Occurrence, Step } from "./cycle";
import { idleSteps } from "./idle";

const steps: Step[] = [
  { position: 0, keys: ["push"], label: "Push" },
  { position: 1, keys: ["legs"], label: "Legs" },
  { position: 2, keys: [], label: "Riposo" },
  { position: 3, keys: ["pull"], label: "Pull" },
  { position: 4, keys: [], label: "Riposo" },
];
const cycle: Pick<Cycle, "steps" | "start" | "advance"> = {
  steps,
  start: "2026-10-08",
  advance: "occurrence",
};
const on = (day: string, key: string): Occurrence => ({ day, keys: [key] });
const labels = (done: Occurrence[], c = cycle) =>
  idleSteps(c, done).map((i) => [i.step.label, i.others, i.last]);

describe("a ciclo's step he no longer does (PL-52)", () => {
  it("a step not done in its last 4 turns is found, with the others' count since its last time", () => {
    // his own run: Legs on 20 Oct, then Push and Pull only
    const done = [
      on("2026-10-19", "push"),
      on("2026-10-20", "legs"),
      ...["22", "24", "26", "27", "29", "30"].map((d, i) =>
        on("2026-10-" + d, i % 2 ? "push" : "pull"),
      ),
    ];
    // three turns (6 sessions of the 2 other steps): not yet
    expect(labels(done)).toEqual([]);
    const more = [...done, on("2026-11-03", "push"), on("2026-11-05", "pull")];
    expect(labels(more)).toEqual([["Legs", 8, "2026-10-20"]]);
  });

  it("done once, it is not offered any more: the count starts again from that day", () => {
    const done = [
      ...["01", "02", "03", "04", "05", "06", "07", "08"].map((d, i) =>
        on("2026-11-" + d, i % 2 ? "push" : "pull"),
      ),
      on("2026-11-09", "legs"),
      on("2026-11-10", "push"),
    ];
    expect(labels(done)).toEqual([]);
  });

  it("a step never done counts from the ciclo's start; what came before it is not read", () => {
    const done = [
      on("2026-10-01", "legs"),
      ...["09", "10", "11", "12", "13", "14", "15", "16"].map((d) =>
        on("2026-10-" + d, "push"),
      ),
    ];
    // only Push for 8 sessions: both other steps had 4 turns
    expect(labels(done)).toEqual([
      ["Legs", 8, null],
      ["Pull", 8, null],
    ]);
  });

  it("a rest is never offered, nor a step of a ciclo by date, nor the only step that does something", () => {
    const done = ["09", "10", "11", "12", "13", "14", "15", "16"].map((d) =>
      on("2026-10-" + d, "push"),
    );
    expect(labels(done, { ...cycle, advance: "date" })).toEqual([]);
    expect(labels(done, { ...cycle, steps: [steps[0]!, steps[2]!] })).toEqual([]);
    // the same routine on two steps is one thing: neither is «another» for the other
    const twice = [steps[0]!, { position: 1, keys: ["push"], label: "Push" }];
    expect(labels(done, { ...cycle, steps: twice })).toEqual([]);
  });
});
