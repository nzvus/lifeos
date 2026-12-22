// MOD-61, W-180: the voto's bar in numbers — parts add up to the criterion, criteria to the voto.
import { describe, expect, it } from "vitest";
import { weighedCut, weighingParts } from "../body/weighing";
import { waterCuts, waterParts } from "../hydration";
import { feelCut, sleepParts } from "../sleep/sleep";
import { sessionCuts, sessionParts, type ScoredExercise } from "../training/score";
import { roundedTo, sharesOf, shareCut, writtenScore, type Cut } from "./cuts";
import { score, type ScoringModel, type Score } from "./model";
import { DAY, FOOD, REGISTRY, SESSION, SLEEP, WATER, WEIGHING } from "./registry";

let seed = 180;
const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const int = (a: number, b: number) => a + Math.floor(next() * (b - a + 1));
const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

/** Every sum a voto promises, exact and written. */
function addsUp(s: Score) {
  if (s.value === null) return expect(writtenScore(s)).toBeNull();
  const given = sum(s.parts.map((p) => p.given));
  expect(Math.round(given)).toBe(s.value);
  expect(given + sum(s.parts.map((p) => p.lost))).toBeCloseTo(100, 9);
  for (const p of s.parts) {
    expect(p.given + p.lost).toBeCloseTo(p.weight * 100, 9);
    if (!p.pieces) continue;
    expect(sum(p.pieces.map((x) => x.share))).toBeCloseTo(1, 9);
    expect(sum(p.pieces.map((x) => x.given))).toBeCloseTo(p.given, 9);
    if (p.pieces[0]!.lost !== undefined)
      expect(sum(p.pieces.map((x) => x.lost!))).toBeCloseTo(p.lost, 9);
  }
  const w = writtenScore(s)!;
  expect(sum(w.parts.map((p) => p.given))).toBe(s.value);
  expect(sum(w.parts.map((p) => p.lost))).toBe(100 - s.value);
  expect(sum(w.parts.map((p) => p.weight))).toBe(100);
  w.parts.forEach((p, i) => {
    const e = s.parts[i]!;
    expect(p.given + p.lost).toBe(p.weight);
    expect(Math.abs(p.given - e.given)).toBeLessThan(1);
    expect(Math.abs(p.lost - e.lost)).toBeLessThan(1);
    if (!p.pieces) return;
    expect(sum(p.pieces.map((x) => x.given))).toBe(p.given);
    if (p.pieces[0]!.lost !== undefined)
      expect(sum(p.pieces.map((x) => x.lost!))).toBe(p.lost);
  });
}

/** A random grade and a cut of it, as the criterion declares it. */
function randomPart(p: ScoringModel["parts"][number]): [number, Cut | null] {
  const [by, kind] = (Object.entries(p.cuts ?? {})[0] ?? []) as [Cut["by"], Cut["kind"]];
  if (kind === "mean") {
    const parts = Array.from({ length: int(1, 9) }, (_, i) => ({
      key: "p" + i,
      grades: Array.from({ length: int(i ? 0 : 1, 3) }, () =>
        next() < 0.3 ? int(0, 1) : next(),
      ),
    }));
    const all = parts.flatMap((x) => x.grades);
    return [sum(all) / all.length, { by, kind, parts }];
  }
  const grade = next() < 0.3 ? int(0, 1) : next();
  if (kind !== "share") return [grade, null];
  return [
    grade,
    shareCut(
      by,
      Array.from({ length: int(1, 9) }, (_, i) => ({
        key: "p" + i,
        amount: next() < 0.2 ? 0 : next() * 100,
      })),
    ),
  ];
}

describe("a criterion declares how its parts make it (MOD-61, W-180)", () => {
  it("every criterion of every model has one cut, or says why it is drawn whole", () => {
    const all = REGISTRY.flatMap((m) =>
      m.parts.map((p) => [m.id + "." + p.key, p] as const),
    );
    expect(all).toHaveLength(28);
    for (const [name, p] of all) {
      expect(Object.keys(p.cuts ?? {}).length, name).toBe(p.whole ? 0 : 1);
    }
    expect(all.filter(([, p]) => p.whole).map(([n]) => n)).toEqual([
      "food.value",
      "food.variety",
      "sleep.duration",
      "sleep.regularity",
      "sleep.continuity",
      "weighing.reliable",
      "weighing.pace",
      "water.spread",
      "day.recovery",
    ]);
  });

  it("on random grades, weights and parts: parts = criterion, criteria = voto, exact and as written", () => {
    for (const m of REGISTRY)
      for (let n = 0; n < 400; n++) {
        const made = m.parts.map((p) => [p.key, randomPart(p)] as const);
        const grades = Object.fromEntries(
          made.map(([k, [g]]) => [k, next() < 0.2 ? null : g]),
        );
        const cuts = Object.fromEntries(
          made.flatMap(([k, [, c]]) => (c && next() < 0.8 ? [[k, c]] : [])),
        );
        const mine = {
          model: m.id,
          version: m.version,
          since: "2026-12-22",
          values: Object.fromEntries(
            m.parts.map((p) => [p.key, int(p.weight.min, p.weight.max)]),
          ),
        };
        const s = score(m, grades, next() < 0.5 ? mine : undefined, undefined, cuts);
        addsUp(s);
        // the parts never move the voto
        const bare = score(m, grades, s.weightsSince === "2026-12-22" ? mine : undefined);
        expect(s.value).toBe(bare.value);
        expect(s.parts.map(({ pieces: _, ...p }) => p)).toEqual(bare.parts);
      }
  });

  it("a cut the model does not declare, or that does not make its grade, is an error", () => {
    const line = shareCut("line", [{ key: "a", amount: 1 }]);
    expect(() =>
      score(FOOD, { value: 1 }, undefined, undefined, { value: line }),
    ).toThrow(RangeError);
    const mean = (x: number): Cut => ({
      by: "nutrient",
      kind: "mean",
      parts: [{ key: "kcal", grades: [x] }],
    });
    expect(() =>
      score(FOOD, { portion: 1 }, undefined, undefined, { portion: mean(0.5) }),
    ).toThrow(RangeError);
    expect(() =>
      score(FOOD, { density: 1 }, undefined, undefined, {
        density: { by: "line", kind: "share", parts: [{ key: "a", share: 0.5 }] },
      }),
    ).toThrow(RangeError);
  });
});

describe("the scorers' own parts make their grades", () => {
  it("a session by esercizio: the six criteria, each esercizio's points, the pauses counted one by one", () => {
    for (let n = 0; n < 300; n++) {
      const exercises: ScoredExercise[] = Array.from({ length: int(1, 9) }, () => ({
        role: next() < 0.5 ? "compound" : "isolation",
        range: next() < 0.5 ? [8, 12] : null,
        proposed: Array.from({ length: int(1, 5) }, () => ({ reps: 10, loadKg: "40" })),
        done: Array.from({ length: int(0, 5) }, () => ({
          reps: next() < 0.9 ? int(4, 14) : null,
          loadKg: next() < 0.8 ? "40" : "45",
          warmup: next() < 0.2,
          rir: next() < 0.6 ? int(0, 5) : null,
        })),
        restS: 120,
        rests: Array.from({ length: int(0, 4) }, () => int(10, 400)),
        constancy: next() < 0.2 ? null : int(0, 4) / 4,
      }));
      const s = score(
        SESSION,
        sessionParts(exercises),
        undefined,
        undefined,
        sessionCuts(exercises),
      );
      addsUp(s);
      for (const p of s.parts)
        if (p.key !== "volume" || exercises.some((e) => e.done.some((d) => !d.warmup)))
          expect(p.pieces?.length, p.key).toBeGreaterThan(0);
    }
  });
  it("a night's «come ti senti» by answer, a pesata's costanza by day, the water by drink", () => {
    for (let n = 0; n < 200; n++) {
      const said = {
        quality: next() < 0.3 ? null : int(1, 5),
        energy: next() < 0.3 ? null : int(1, 5),
      };
      const { gapMin: _, ...night } = sleepParts({
        night: { bed: -60, wake: int(300, 600) },
        before: [],
        ...said,
      });
      addsUp(score(SLEEP, night, undefined, undefined, { feel: feelCut(said) }));

      const series = Array.from({ length: int(1, 8) }, (_, i) => ({
        day: `2026-12-${String(14 + i).padStart(2, "0")}` as never,
        kg: 70,
      }));
      const today = "2026-12-21" as never;
      const { days, ...w } = weighingParts({
        reliability: next(),
        pace: null,
        series,
        today,
      });
      const ws = score(WEIGHING, w, undefined, undefined, {
        consistency: weighedCut(series, today),
      });
      addsUp(ws);
      expect(ws.parts.find((p) => p.key === "consistency")!.pieces ?? []).toHaveLength(
        days,
      );

      const water = {
        drinks: Array.from({ length: int(0, 8) }, () => ({
          minute: int(400, 1400),
          litres: next() / 2,
        })),
        needL: 2,
        wake: 420,
        bed: 1380,
        now: int(421, 1380),
        session: next() < 0.5 ? { endMinute: int(500, 1200), sweatL: 0.8 } : undefined,
      };
      addsUp(score(WATER, waterParts(water), undefined, undefined, waterCuts(water)));
    }
  });
  it("the day's own is tested where it is made (`features/day`)", () => {
    expect(DAY.parts.filter((p) => p.cuts).map((p) => p.key)).toEqual([
      "dayTargets",
      "habits",
      "proteinSpread",
    ]);
  });
});

describe("written numbers", () => {
  it("add up to the total, a zero stays zero, the largest remainders take the points left", () => {
    expect(roundedTo([33.3, 33.3, 33.4], 100)).toEqual([33, 33, 34]);
    expect(roundedTo([0.5, 0, 0], 1)).toEqual([1, 0, 0]);
    expect(roundedTo([1e-14, 2], 2)).toEqual([0, 2]);
    expect(sharesOf([0, 0])).toEqual([]);
  });
});
