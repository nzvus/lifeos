import { describe, expect, it } from "vitest";
import { score, SESSION } from "../judgements";
import {
  constancy,
  repDrop,
  restScore,
  sessionParts,
  type ScoredExercise,
} from "./score";

const w = (reps: number, rir: number | null = null) => ({ reps, warmup: false, rir });
const p = (...reps: number[]) => reps.map((r) => ({ reps: r }));

describe("a session's parts for the session score", () => {
  const bench: ScoredExercise = {
    role: "compound",
    proposed: p(10, 9, 8),
    done: [{ reps: 8, warmup: true, rir: null }, w(10), w(9), w(8, 2)],
    restS: 80,
    rests: [78, 85, 140],
  };
  const curl: ScoredExercise = {
    role: "isolation",
    proposed: p(12, 11, 10),
    done: [w(9), w(8, 3)],
    restS: 60,
    rests: [],
  };

  it("progression, volume, effort, rests and holding, each 0–1, graded (MOD-43, Q-157 (a))", () => {
    const parts = sessionParts([bench, curl]);
    // Bench as proposed (1); curl 3 reps short on average: 2 past −1 of a tolerance of 3 → 1/3.
    expect(parts.progression).toBeCloseTo((1 + 1 / 3) / 2, 5);
    // 5 of 6 working sets: 83 %, 7 points under 90 % with a tolerance of 50 → 0.86.
    expect(parts.volume).toBeCloseTo(1 - (0.9 - 5 / 6) / 0.5, 5);
    // Bench RIR 2 in 1–3 (1); curl RIR 3, one over 0–2 of a tolerance of 2 (0.5).
    expect(parts.effort).toBeCloseTo(0.75, 5);
    // TR-50, TR-63 (Q-352 (a)): 78, 85 and 140 s are all «nella fascia» (60 s – 3 min).
    expect(parts.rests).toBe(1);
    // corta: 45 s is 15 under 60 of a tolerance of 30 → 0.5; lunga: 240 s is 60 over 180 of 120 → 0.5
    expect(sessionParts([{ ...bench, rests: [45, 240, 90] }]).rests).toBeCloseTo(
      2 / 3,
      5,
    );
    expect(restScore(30)).toBe(0);
    expect(restScore(300)).toBe(0);
    // No loads given: one run each — bench 10 → 8 = 20 % (1), curl 9 → 8 = 11 % (1).
    expect(parts.holding).toBe(1);
  });

  it("RIR 0 with the reps inside the range is in the band (Q-553 (a), TR-32)", () => {
    // his 16 Dec chest press: 11 · 10 · 7 at 65 kg, RIR 0 on the last; the guide's range 6–10
    const press = (last: number): ScoredExercise => ({
      ...bench,
      range: [6, 10],
      done: [w(11), w(10), w(last, 0)],
    });
    expect(sessionParts([press(7)]).effort).toBe(1);
    // under the range, RIR 0 stays one outside the band of 1–3 (tolerance 2)
    expect(sessionParts([press(5)]).effort).toBeCloseTo(0.5, 5);
    // no range known: as before
    expect(sessionParts([{ ...press(7), range: null }]).effort).toBeCloseTo(0.5, 5);
  });

  it("holding (tenuta, Q-170 (a)): the reps' drop at one load, per side, 0 at 50 %", () => {
    const at = (reps: number, loadKg: string, side: string | null = null) => ({
      reps,
      loadKg,
      warmup: false,
      rir: null,
      side,
    });
    // 12 → 7 at 40 kg: a 42 % drop, 22 past 20 of a tolerance of 30.
    expect(repDrop([at(12, "40"), at(10, "40"), at(7, "40")])).toBeCloseTo(5 / 12, 5);
    const lunge: ScoredExercise = {
      role: "compound",
      proposed: p(10, 10),
      done: [
        at(10, "20", "sx"),
        at(10, "20", "dx"),
        at(9, "20", "sx"),
        at(9, "20", "dx"),
      ],
      restS: 90,
      rests: [],
    };
    // Sides apart: sx 10 → 9, never sx 10 → dx 9 read as one run.
    expect(repDrop(lunge.done)).toBeCloseTo(0.1, 5);
    expect(sessionParts([lunge]).holding).toBe(1);
    const drop = sessionParts([{ ...lunge, done: [at(12, "40"), at(7, "40")] }]).holding;
    expect(drop).toBeCloseTo(1 - (5 / 12 - 0.2) / 0.3, 5);
    // One set at each load: nothing to compare, left out.
    expect(
      sessionParts([{ ...lunge, done: [at(10, "40"), at(8, "45")] }]).holding,
    ).toBeNull();
  });

  it("a set at another load is brought to the proposed one: 10 × 70 beats 8 × 62.5", () => {
    const leg: ScoredExercise = {
      role: "compound",
      proposed: [{ reps: 8, loadKg: "62.5" }],
      done: [{ reps: 6, loadKg: "70", warmup: false, rir: null }],
      restS: 90,
      rests: [],
    };
    // 6 × 70 is e1RM 84 → 10 reps at 62.5: above the proposal, not 2 short.
    expect(sessionParts([leg]).progression).toBe(1);
  });

  it("constancy (costanza, Q-176 (a)): the last 4 weeks against his usual share of the 12 before", () => {
    const weekly = Array.from({ length: 16 }, (_, k) =>
      new Date(Date.UTC(2026, 10, 30) - k * 7 * 864e5).toISOString().slice(0, 10),
    );
    expect(constancy(weekly, "2026-11-30")).toBe(1);
    // Every week before (usual 1); 2 of the last 4 → 0.5.
    expect(constancy([...weekly.slice(0, 2), ...weekly.slice(4)], "2026-11-30")).toBe(
      0.5,
    );
    // Once a fortnight before (6 of 12 = 0.5); 2 of the last 4 is his usual → full.
    expect(
      constancy(
        weekly.filter((_, k) => k % 2 === 0),
        "2026-11-30",
      ),
    ).toBe(1);
    // A new exercise: nothing in the 12 before, left out.
    expect(constancy(weekly.slice(0, 3), "2026-11-30")).toBeNull();
  });

  it("leaves out what was not said: no RIR, no timed rest", () => {
    const parts = sessionParts([{ ...curl, done: [w(12), w(11), w(10)] }]);
    // 12 → 10 at no load: a 17 % drop, inside 20 %.
    expect(parts).toEqual({
      progression: 1,
      volume: 1,
      effort: null,
      rests: null,
      holding: 1,
      constancy: null,
    });
    const s = score(SESSION, parts);
    expect(s.missing).toEqual(["effort", "rests", "constancy"]);
    expect(s.value).toBe(100);
  });
});
