import { describe, expect, it } from "vitest";
import { bandScore, checkModel, editWeights, score, usualBand } from "./model";
import { FOOD, partDef, REGISTRY, SLEEP } from "./registry";

describe("the registry", () => {
  it("every model is well declared: defaults within ranges, locked limits above zero, no shared pattern", () => {
    for (const m of REGISTRY) expect(checkModel(m)).toEqual([]);
    const patterns = REGISTRY.map((m) => m.parts.map((p) => p.weight.default).join("/"));
    expect(new Set(patterns).size).toBe(patterns.length);
    for (const m of REGISTRY)
      expect(m.parts.reduce((a, p) => a + p.weight.default, 0)).toBe(100);
  });
  it("a part read on his history alone is named with its reason: his usual never judges by itself where a standard exists (MOD-43, Q-446 (a), W-162)", () => {
    const alone = REGISTRY.flatMap((m) =>
      m.parts
        .filter((p) => p.ref.length === 1 && p.ref[0] === "history")
        .map((p) => m.id + "." + p.key),
    );
    expect(alone.sort()).toEqual(
      [
        // already a standard: the gap from his mean hours on a fixed scale (Windred 2024)
        "sleep.regularity",
        // by nature against himself: no norm says one person's next step
        "session.progression",
        // weigh-ins in the last 7 days: a fixed count
        "weighing.consistency",
        // sources only rank foods by nutrients per euro: no line for everyone (22 Dec study)
        "food.value",
      ].sort(),
    );
  });
  it("the criteria whose numbers are the app's own are named so, the rest stand on a source or on him (W-162)", () => {
    const own = REGISTRY.flatMap((m) =>
      m.parts.filter((p) => p.own).map((p) => m.id + "." + p.key),
    );
    // nine of the study's twelve; the other three are no criterion: the kcal's edges
    // (`kcalRange`), the reps of a movement (`GUIDES`), the 6 h of a short night (`readiness`)
    expect(own.sort()).toEqual([
      "food.carbsQuality",
      "food.density",
      "food.fatQuality",
      "food.satiety",
      "food.variety",
      "session.holding",
      "water.spread",
      "weighing.consistency",
      "weighing.reliable",
    ]);
    // the 7–9 h are the same for every adult; the euro's line is his own foods'
    expect(partDef("sleep", "duration")!.ref).toEqual(["fixed"]);
    expect(partDef("food", "value")!.ref).toEqual(["history"]);
    // his rhythm is held by the muscle every week (Q-631 (a)): the worse counts
    expect(partDef("session", "constancy")!.ref).toEqual(["fixed", "history"]);
  });
  it("a label moves no voto: reference, reason, sources and whose numbers are never read by `score` (W-162)", () => {
    let seed = 162;
    const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const m of REGISTRY) {
      const bare = {
        ...m,
        sources: [],
        parts: m.parts.map((p) => ({
          key: p.key,
          weight: p.weight,
          ref: ["self"] as const,
          why: "",
        })),
      };
      for (let i = 0; i < 200; i++) {
        const parts = Object.fromEntries(
          m.parts.map((p) => [p.key, next() < 0.2 ? null : next()]),
        );
        expect(score(m, parts)).toEqual(score(bare, parts));
      }
    }
    // and the weights a voto is made of stay as they were before the labels
    expect(
      Object.fromEntries(
        REGISTRY.map((m) => [
          m.id + " v" + m.version,
          m.parts.map((p) => p.weight.default).join(" "),
        ]),
      ),
    ).toEqual({
      "food v3": "30 20 10 14 8 7 7 4",
      "sleep v2": "35 35 10 20",
      "session v2": "30 25 15 10 10 10",
      "weighing v1": "30 40 30",
      "water v1": "50 30 20",
      "day v2": "40 30 15 15",
    });
  });
  it("one domain per model", () => {
    expect(new Set(REGISTRY.map((m) => m.domain)).size).toBe(REGISTRY.length);
  });
});

describe("score", () => {
  it("weighs the parts, 0–100, and says which version made it", () => {
    const s = score(SLEEP, { duration: 0.75, regularity: 0.5, continuity: 1, feel: 1 });
    expect(s.value).toBe(74); // 0.35 × 75 + 0.35 × 50 + 0.1 × 100 + 0.2 × 100 = 73.75
    expect([s.version, s.weightsSince]).toEqual([2, "2026-10-30"]);
    expect(s.missing).toEqual([]);
  });
  it("a part that cannot be computed is left out and named; the rest are weighed among themselves", () => {
    const s = score(SLEEP, { duration: 0.75, regularity: 0.5, feel: null });
    expect(s.missing).toEqual(["continuity", "feel"]);
    expect(s.value).toBe(63); // (35 × 75 + 35 × 50) ÷ 70 = 62.5
    expect(score(SLEEP, {}).value).toBeNull();
  });
  it("a scorer out of 0–1 is an error", () => {
    expect(() => score(SLEEP, { duration: 1.2 })).toThrow(RangeError);
  });
});

describe("weights", () => {
  it("move within their range; a health limit cannot go under its minimum", () => {
    const e = editWeights(FOOD, { density: 70, limits: 0, value: 10 }, "2026-10-20");
    // FOOD v2's ranges: density 20–50, limits 15–100 (locked).
    expect(e.weights.values).toEqual({ density: 50, limits: 15, value: 10 });
    expect(e.rejected).toEqual([
      { key: "density", asked: 70, kept: 50 },
      { key: "limits", asked: 0, kept: 15 },
    ]);
  });
  it("a dated edit makes the score, and the score says so", () => {
    const { weights } = editWeights(SLEEP, { duration: 50, feel: 0 }, "2026-10-20");
    const s = score(SLEEP, { duration: 1, regularity: 0, feel: 1 }, weights);
    expect(s.value).toBe(59); // 50 ÷ 85, continuity not computed
    expect(s.weightsSince).toBe("2026-10-20");
  });
  it("an edit for another version or model is not used", () => {
    const { weights } = editWeights(SLEEP, { duration: 50 }, "2026-10-20");
    expect(
      score(SLEEP, { duration: 1, regularity: 0, feel: 0 }, { ...weights, version: 0 })
        .value,
    ).toBe(39); // 35 ÷ 90 with the defaults
    expect(editWeights(SLEEP, { nope: 5 }, "2026-10-20").rejected).toEqual([
      { key: "nope", asked: 5, kept: 0 },
    ]);
  });
});

describe("bandScore", () => {
  it("1 inside the band, falling linearly to 0 at the tolerance beyond its edge", () => {
    expect(bandScore(8, { low: 7, high: 9 }, 2)).toBe(1);
    expect(bandScore(6, { low: 7, high: 9 }, 2)).toBe(0.5);
    expect(bandScore(4, { low: 7, high: 9 }, 2)).toBe(0);
    expect(bandScore(12, { low: 7 }, 2)).toBe(1); // at least
    expect(bandScore(6, { high: 5 }, 4)).toBe(0.75); // at most
  });
});

describe("usualBand: his usual range on a criterion (MOD-43, his §300)", () => {
  it("the middle half of his own scores, from four up", () => {
    expect(usualBand([0.2, 0.4, 0.6, 0.8, 1])).toEqual([0.4, 0.8]);
    expect(usualBand([0.5, null, 0.7, 0.9])).toBeNull();
  });
});
